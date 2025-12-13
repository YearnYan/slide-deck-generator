const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const OpenAI = require('openai').default;
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const app = express();
const PORT = process.env.PORT || 8080;

// 中间件配置
app.use(cors());
app.use(express.json({ limit: '2gb' }));
app.use(express.urlencoded({ extended: true, limit: '2gb' }));
app.use(express.static('public'));

// 确保上传目录存在
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// 配置文件上传
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage, limits: { fileSize: 1024 * 1024 * 1024 } }); // 1GB

// API配置
const DEEPSEEK_CONFIG = {
    baseURL: 'https://api.deepseek.com',
    apiKey: 'sk-fa3eaabfeccb400e81ad7a909fc6b525'
};

const OPENAI_CONFIG = {
    baseURL: 'https://nanoapi.poloai.top/v1',
    apiKey: 'sk-3wZWjc0SkK8PTz0FxRFkpBObExZKdqo2aSW0znfNnjC4U6cD'
};

// 初始化API客户端
const deepseekClient = new OpenAI({
    baseURL: DEEPSEEK_CONFIG.baseURL,
    apiKey: DEEPSEEK_CONFIG.apiKey
});

const imageClient = new OpenAI({
    baseURL: OPENAI_CONFIG.baseURL,
    apiKey: OPENAI_CONFIG.apiKey
});

// 上传老师形象图片
app.post('/api/upload-teacher-image', upload.single('teacherImage'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: '没有上传文件' });
        }

        const imagePath = req.file.path;
        const imageBuffer = fs.readFileSync(imagePath);
        const base64Image = imageBuffer.toString('base64');
        const mimeType = req.file.mimetype;

        res.json({
            success: true,
            filename: req.file.filename,
            base64: `data:${mimeType};base64,${base64Image}`,
            path: imagePath
        });
    } catch (error) {
        console.error('上传错误:', error);
        res.status(500).json({ error: '上传失败' });
    }
});

// 解析内容库文件（PDF/Word）
app.post('/api/parse-content-library', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: '没有上传文件' });
        }

        const filePath = req.file.path;
        const ext = path.extname(req.file.originalname).toLowerCase();
        let content = '';

        console.log(`解析内容库文件: ${req.file.originalname}`);

        if (ext === '.pdf') {
            // 解析PDF
            const dataBuffer = fs.readFileSync(filePath);
            const pdfData = await pdfParse(dataBuffer);
            content = pdfData.text;
        } else if (ext === '.doc' || ext === '.docx') {
            // 解析Word
            const result = await mammoth.extractRawText({ path: filePath });
            content = result.value;
        } else {
            return res.status(400).json({ error: '不支持的文件格式' });
        }

        // 清理临时文件
        fs.unlinkSync(filePath);

        console.log(`内容库解析完成，字数: ${content.length}`);

        res.json({
            success: true,
            content: content,
            charCount: content.length,
            fileName: req.file.originalname
        });

    } catch (error) {
        console.error('解析内容库错误:', error);
        res.status(500).json({ error: '解析失败: ' + error.message });
    }
});

// 生成Slide文案
app.post('/api/generate-content', async (req, res) => {
    try {
        const { textContent, slideCount, styleDescription, contentLibrary, extraPrompt } = req.body;

        // 确定内容来源
        let sourceContent = textContent;
        let contentInstruction = '';

        // 如果有内容库和提示词指令，让AI从内容库中提取相关章节
        if (contentLibrary && extraPrompt) {
            contentInstruction = `
用户上传了一个内容库文档，并给出了以下指令：
"${extraPrompt}"

请根据用户的指令，从以下内容库中提取相关的章节内容来生成幻灯片。
只提取用户指定的部分，不要生成整个文档的内容。

【内容库全文】
${contentLibrary.substring(0, 50000)}
${contentLibrary.length > 50000 ? '\n...(内容过长已截断)' : ''}

【用户直接输入的补充内容】
${textContent || '无'}
`;
            sourceContent = contentInstruction;
        } else if (contentLibrary) {
            // 有内容库但没有特定指令，使用全部内容
            sourceContent = contentLibrary.substring(0, 30000) + (textContent ? '\n\n' + textContent : '');
        }

        const prompt = `你是一位专业的教育内容策划专家。请根据以下内容，创作${slideCount}页知识讲解幻灯片的文案。

${contentInstruction ? '【任务说明】\n' + contentInstruction : '原始内容：\n' + sourceContent}

风格要求：${styleDescription || '专业、清晰、教育性强'}

要求：
1. 将内容合理分配到${slideCount}页幻灯片中
2. 每页包含一个主标题和2-4个要点
3. 语言简洁有力，适合教学展示
4. 确保逻辑连贯，层层递进
5. 第一页是封面，最后一页是总结
${extraPrompt && !contentLibrary ? `6. 额外要求：${extraPrompt}` : ''}

请以JSON格式返回，格式如下：
{
  "slides": [
    {
      "pageNumber": 1,
      "title": "封面标题",
      "subtitle": "副标题（可选）",
      "points": []
    },
    {
      "pageNumber": 2,
      "title": "页面标题",
      "points": ["要点1", "要点2", "要点3"]
    }
  ]
}

只返回JSON，不要其他文字。`;

        const response = await deepseekClient.chat.completions.create({
            model: 'deepseek-chat',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.7,
            max_tokens: 4000
        });

        let content = response.choices[0].message.content;
        content = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

        const slidesData = JSON.parse(content);
        res.json({ success: true, slides: slidesData.slides });

    } catch (error) {
        console.error('生成文案错误:', error);
        res.status(500).json({ error: '生成文案失败: ' + error.message });
    }
});

// 生成合并的双Slide图片（3:4比例）
app.post('/api/generate-combined-slide', async (req, res) => {
    try {
        const {
            slide1,
            slide2,
            teacherImageBase64,
            styleImageBase64,
            styleDescription,
            extraPrompt,
            customApiKey,
            customApiUrl,
            customApiModel,
            pageNumber,
            totalPages
        } = req.body;

        // 使用用户自定义的API配置或默认配置
        const apiKey = customApiKey || OPENAI_CONFIG.apiKey;
        const baseURL = customApiUrl || OPENAI_CONFIG.baseURL;
        const modelName = customApiModel || 'gemini-3-pro-image-preview';

        const customImageClient = new OpenAI({
            baseURL: baseURL,
            apiKey: apiKey
        });

        // 构建图片生成prompt - 3:4比例，包含两个slide
        let imagePrompt = `Create a VERTICAL presentation slide image with 3:4 aspect ratio (portrait orientation).

This single image contains TWO slide sections stacked vertically:

=== TOP SLIDE (Upper Half) ===
Title: "${slide1.title}"
${slide1.subtitle ? `Subtitle: "${slide1.subtitle}"` : ''}
${slide1.points?.length ? `Points:\n${slide1.points.map((p, i) => `• ${p}`).join('\n')}` : ''}

=== BOTTOM SLIDE (Lower Half) ===
${slide2 ? `Title: "${slide2.title}"
${slide2.subtitle ? `Subtitle: "${slide2.subtitle}"` : ''}
${slide2.points?.length ? `Points:\n${slide2.points.map((p, i) => `• ${p}`).join('\n')}` : ''}` : 'This section can show a decorative element or continuation'}

DESIGN REQUIREMENTS:
- Aspect ratio: 3:4 (vertical/portrait)
- Two distinct slide areas, clearly separated
- Style: ${styleDescription || 'Professional, modern, clean educational design'}
- Page ${pageNumber} of ${totalPages}
- Large, readable Chinese text
- Professional color scheme
- Visual hierarchy between the two slides
- Each slide section should be complete and readable

IMPORTANT RULES:
- DO NOT add any page numbers anywhere on the image (no numbers in corners or edges)
- NO pagination indicators or slide numbers visible
${extraPrompt ? `
ADDITIONAL INSTRUCTIONS:
${extraPrompt}` : ''}`;

        // 添加风格和老师信息到prompt
        if (styleImageBase64) {
            imagePrompt += `\n\nSTYLE REFERENCE:
- Match the visual style, colors, and design elements of the reference image exactly
- Replicate the typography style, decorations, and layout patterns
- Keep the same aesthetic feeling and mood`;
        }

        if (teacherImageBase64) {
            imagePrompt += `\n\nTEACHER CHARACTER:
- Include the teacher character from the reference image in this slide
- The teacher's size, position, pose and expression should be FLEXIBLE and DYNAMIC
- Adjust the teacher's size to be proportional to the content (not too large)
- Match the teacher's expression and gesture to the slide content
- Teacher can appear smaller, in different poses, pointing, thinking, explaining, etc.
- Maintain the teacher's appearance consistency (face, clothing) but vary poses/expressions
- Position the teacher naturally within the composition`;
        }

        // 准备API请求
        const requestBody = {
            model: modelName,
            messages: [{
                role: 'user',
                content: []
            }]
        };

        // 添加风格参考图
        if (styleImageBase64) {
            const base64Data = styleImageBase64.includes(',')
                ? styleImageBase64.split(',')[1]
                : styleImageBase64;

            requestBody.messages[0].content.push({
                type: 'image_url',
                image_url: { url: `data:image/jpeg;base64,${base64Data}` }
            });
        }

        // 添加老师形象
        if (teacherImageBase64) {
            const base64Data = teacherImageBase64.includes(',')
                ? teacherImageBase64.split(',')[1]
                : teacherImageBase64;

            requestBody.messages[0].content.push({
                type: 'image_url',
                image_url: { url: `data:image/jpeg;base64,${base64Data}` }
            });
        }

        requestBody.messages[0].content.push({ type: 'text', text: imagePrompt });

        console.log(`正在生成第${pageNumber}/${totalPages}张合并幻灯片...`);
        console.log(`API: ${baseURL}, 模型: ${modelName}`);
        if (customApiKey) console.log('使用用户自定义API配置');

        const response = await customImageClient.chat.completions.create(requestBody);
        let imageResult = extractImageFromResponse(response);

        // 如果返回的是 URL 对象，需要下载图片并转为 base64
        if (imageResult && typeof imageResult === 'object' && imageResult.type === 'url') {
            console.log('正在下载图片:', imageResult.url);
            const https = require('https');
            const http = require('http');
            const imageUrl = imageResult.url;
            const protocol = imageUrl.startsWith('https') ? https : http;

            imageResult = await new Promise((resolve, reject) => {
                protocol.get(imageUrl, (resp) => {
                    const chunks = [];
                    resp.on('data', (chunk) => chunks.push(chunk));
                    resp.on('end', () => {
                        const buffer = Buffer.concat(chunks);
                        const base64 = buffer.toString('base64');
                        console.log('图片下载成功，大小:', buffer.length, 'bytes');
                        resolve(`data:image/jpeg;base64,${base64}`);
                    });
                    resp.on('error', reject);
                }).on('error', reject);
            });
        }

        if (imageResult && typeof imageResult === 'string') {
            res.json({ success: true, imageBase64: imageResult, pageNumber });
        } else {
            console.log('未能提取到图片，完整响应:', JSON.stringify(response, null, 2).substring(0, 500));
            console.log('API响应:', JSON.stringify(response, null, 2));
            res.status(500).json({ error: '无法从API响应中提取图片' });
        }

    } catch (error) {
        console.error('生成图片错误:', error);
        res.status(500).json({ error: '生成图片失败: ' + error.message });
    }
});

// 辅助函数：从API响应中提取图片
function extractImageFromResponse(response) {
    console.log('解析API响应...');

    if (!response) {
        console.log('响应为空');
        return null;
    }

    // 尝试从 choices[0].message 提取
    if (response.choices?.[0]?.message) {
        const message = response.choices[0].message;
        console.log('Message 类型:', typeof message.content);

        // 情况1: content 是字符串
        if (typeof message.content === 'string') {
            const content = message.content;

            // 检查是否是 data:image 格式
            if (content.startsWith('data:image')) {
                console.log('找到 data:image 格式图片');
                return content;
            }

            // 检查是否包含 markdown 格式的图片链接 ![image](URL)
            const markdownImageMatch = content.match(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/);
            if (markdownImageMatch) {
                console.log('找到 markdown 格式图片链接:', markdownImageMatch[1]);
                return { type: 'url', url: markdownImageMatch[1] };
            }

            // 检查是否是纯 base64
            if (content.match(/^[A-Za-z0-9+/=]{100,}$/)) {
                console.log('找到纯 base64 格式图片');
                return `data:image/png;base64,${content}`;
            }

            // 尝试解析为JSON（有时候图片数据嵌套在JSON字符串中）
            try {
                const parsed = JSON.parse(content);
                if (parsed.image) {
                    console.log('从JSON字符串中提取到图片');
                    return parsed.image.startsWith('data:') ? parsed.image : `data:image/png;base64,${parsed.image}`;
                }
            } catch (e) {
                // 不是JSON，继续其他尝试
            }
        }

        // 情况2: content 是数组
        if (Array.isArray(message.content)) {
            console.log('Content 是数组，长度:', message.content.length);

            for (const item of message.content) {
                console.log('数组项类型:', item.type);

                // image_url 格式
                if (item.type === 'image_url' && item.image_url?.url) {
                    console.log('找到 image_url 格式');
                    return item.image_url.url;
                }

                // image 格式 (Anthropic style)
                if (item.type === 'image' && item.source?.data) {
                    console.log('找到 image source 格式');
                    return `data:${item.source.media_type || 'image/png'};base64,${item.source.data}`;
                }

                // inline_data 格式 (Gemini style)
                if (item.inline_data?.data) {
                    console.log('找到 inline_data 格式');
                    const mime = item.inline_data.mime_type || 'image/png';
                    return `data:${mime};base64,${item.inline_data.data}`;
                }

                // 直接的 data 字段
                if (item.data && typeof item.data === 'string') {
                    console.log('找到直接 data 格式');
                    if (item.data.startsWith('data:image')) {
                        return item.data;
                    }
                    return `data:image/png;base64,${item.data}`;
                }
            }
        }

        // 情况3: message 上直接有 image 字段
        if (message.image) {
            console.log('找到 message.image');
            return message.image.startsWith('data:') ? message.image : `data:image/png;base64,${message.image}`;
        }
    }

    // 尝试从 data[0] 提取 (DALL-E style)
    if (response.data?.[0]) {
        const data = response.data[0];

        if (data.b64_json) {
            console.log('找到 data.b64_json 格式');
            return `data:image/png;base64,${data.b64_json}`;
        }

        if (data.url) {
            console.log('找到 data.url 格式');
            return data.url;
        }
    }

    // 尝试遍历整个响应对象寻找 base64 数据
    const responseStr = JSON.stringify(response);

    // 寻找嵌入的 base64 图片数据（通常很长的 base64 字符串）
    const base64Match = responseStr.match(/"data":"([A-Za-z0-9+/=]{1000,})"/);
    if (base64Match) {
        console.log('从响应字符串中提取到 base64 数据');
        return `data:image/png;base64,${base64Match[1]}`;
    }

    // 寻找 inline_data 模式
    const inlineMatch = responseStr.match(/"inline_data":\s*{\s*"mime_type":\s*"([^"]+)",\s*"data":\s*"([^"]+)"/);
    if (inlineMatch) {
        console.log('从响应字符串中提取到 inline_data');
        return `data:${inlineMatch[1]};base64,${inlineMatch[2]}`;
    }

    console.log('未能提取到图片，完整响应:', responseStr.substring(0, 500) + '...');
    return null;
}

// 启动服务器
app.listen(PORT, () => {
    console.log(`🚀 服务器运行在 http://localhost:${PORT}`);
    console.log(`📁 上传目录: ${uploadsDir}`);
    console.log(`📐 Slide格式: 3:4比例，双Slide合并布局`);
});
