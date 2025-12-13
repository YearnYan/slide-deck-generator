// ==================== 全局状态 ====================
const state = {
    teacherImageBase64: null,
    teacherImageFile: null,
    styleImageBase64: null,
    styleImageFile: null,
    contentLibrary: null,
    contentLibraryFileName: null,
    customApiKey: null, // 用户自定义的API Key
    customApiUrl: null, // 用户自定义的API URL
    customApiModel: null, // 用户自定义的模型名称
    slides: [],
    generatedImages: [],
    isGenerating: false
};

// ==================== DOM 元素 ====================
const elements = {
    // 老师形象上传
    teacherUploadArea: document.getElementById('teacherUploadArea'),
    teacherImageInput: document.getElementById('teacherImageInput'),
    uploadPlaceholder: document.getElementById('uploadPlaceholder'),
    uploadPreview: document.getElementById('uploadPreview'),
    teacherPreviewImg: document.getElementById('teacherPreviewImg'),
    removeImageBtn: document.getElementById('removeImageBtn'),

    // 风格参考图上传
    styleUploadArea: document.getElementById('styleUploadArea'),
    styleImageInput: document.getElementById('styleImageInput'),
    styleUploadPlaceholder: document.getElementById('styleUploadPlaceholder'),
    styleUploadPreview: document.getElementById('styleUploadPreview'),
    stylePreviewImg: document.getElementById('stylePreviewImg'),
    removeStyleBtn: document.getElementById('removeStyleBtn'),
    styleValidationMsg: document.getElementById('styleValidationMsg'),

    // 表单
    textContent: document.getElementById('textContent'),
    styleDescription: document.getElementById('styleDescription'),
    slideCount: document.getElementById('slideCount'),
    extraPrompt: document.getElementById('extraPrompt'),
    generateBtn: document.getElementById('generateBtn'),

    // 内容库上传
    contentLibraryArea: document.getElementById('contentLibraryArea'),
    contentLibraryInput: document.getElementById('contentLibraryInput'),
    libraryPlaceholder: document.getElementById('libraryPlaceholder'),
    libraryPreview: document.getElementById('libraryPreview'),
    libraryFileName: document.getElementById('libraryFileName'),
    libraryStatus: document.getElementById('libraryStatus'),
    removeLibraryBtn: document.getElementById('removeLibraryBtn'),

    // 进度
    progressContainer: document.getElementById('progressContainer'),
    progressFill: document.getElementById('progressFill'),
    progressText: document.getElementById('progressText'),

    // 预览
    emptyState: document.getElementById('emptyState'),
    slidesGallery: document.getElementById('slidesGallery'),
    downloadButtons: document.getElementById('downloadButtons'),
    downloadAllBtn: document.getElementById('downloadAllBtn'),
    downloadPdfBtn: document.getElementById('downloadPdfBtn'),
    downloadPptBtn: document.getElementById('downloadPptBtn')
};

// ==================== 初始化 ====================
const CONTENT_LIBRARY_STORAGE_KEY = 'slideDeckContentLibrary';

document.addEventListener('DOMContentLoaded', () => {
    initTeacherUpload();
    initStyleUpload();
    initContentLibrary();
    initSlideCounter();
    initGenerateButton();
    initDownloadButtons();
    initSaveStyleButton();
    initApiSettings();
    loadSavedStyle();
    loadSavedApiKey();
    loadSavedContentLibrary(); // 加载保存的内容库
});

// ==================== 老师形象上传 ====================
function initTeacherUpload() {
    const { teacherUploadArea, teacherImageInput, removeImageBtn } = elements;

    teacherUploadArea.addEventListener('click', (e) => {
        if (e.target !== removeImageBtn && !removeImageBtn.contains(e.target)) {
            teacherImageInput.click();
        }
    });

    teacherImageInput.addEventListener('change', (e) => {
        if (e.target.files[0]) handleTeacherFile(e.target.files[0]);
    });

    teacherUploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        teacherUploadArea.classList.add('drag-over');
    });

    teacherUploadArea.addEventListener('dragleave', () => {
        teacherUploadArea.classList.remove('drag-over');
    });

    teacherUploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        teacherUploadArea.classList.remove('drag-over');
        if (e.dataTransfer.files[0]?.type.startsWith('image/')) {
            handleTeacherFile(e.dataTransfer.files[0]);
        }
    });

    removeImageBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        clearTeacherImage();
    });
}

function handleTeacherFile(file) {
    if (!file.type.startsWith('image/')) return;
    state.teacherImageFile = file;

    const reader = new FileReader();
    reader.onload = (e) => {
        state.teacherImageBase64 = e.target.result;
        elements.teacherPreviewImg.src = e.target.result;
        elements.uploadPlaceholder.style.display = 'none';
        elements.uploadPreview.style.display = 'flex';
    };
    reader.readAsDataURL(file);
}

function clearTeacherImage() {
    state.teacherImageBase64 = null;
    state.teacherImageFile = null;
    elements.teacherImageInput.value = '';
    elements.uploadPlaceholder.style.display = 'flex';
    elements.uploadPreview.style.display = 'none';
}

// ==================== 风格参考图上传 ====================
function initStyleUpload() {
    const { styleUploadArea, styleImageInput, removeStyleBtn } = elements;

    styleUploadArea.addEventListener('click', (e) => {
        if (e.target !== removeStyleBtn && !removeStyleBtn.contains(e.target)) {
            styleImageInput.click();
        }
    });

    styleImageInput.addEventListener('change', (e) => {
        if (e.target.files[0]) handleStyleFile(e.target.files[0]);
    });

    removeStyleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        clearStyleImage();
    });
}

function handleStyleFile(file) {
    if (!file.type.startsWith('image/')) return;
    state.styleImageFile = file;

    const reader = new FileReader();
    reader.onload = (e) => {
        state.styleImageBase64 = e.target.result;
        elements.stylePreviewImg.src = e.target.result;
        elements.styleUploadPlaceholder.style.display = 'none';
        elements.styleUploadPreview.style.display = 'flex';
        elements.styleValidationMsg.style.display = 'none';
    };
    reader.readAsDataURL(file);
}

function clearStyleImage() {
    state.styleImageBase64 = null;
    state.styleImageFile = null;
    elements.styleImageInput.value = '';
    elements.styleUploadPlaceholder.style.display = 'block';
    elements.styleUploadPreview.style.display = 'none';
}

// ==================== 内容库上传 ====================
function initContentLibrary() {
    const { contentLibraryArea, contentLibraryInput, removeLibraryBtn } = elements;

    if (!contentLibraryArea) return;

    contentLibraryArea.addEventListener('click', (e) => {
        if (e.target !== removeLibraryBtn && !removeLibraryBtn?.contains(e.target)) {
            contentLibraryInput.click();
        }
    });

    contentLibraryInput.addEventListener('change', async (e) => {
        if (e.target.files[0]) {
            await handleLibraryFile(e.target.files[0]);
        }
    });

    if (removeLibraryBtn) {
        removeLibraryBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            clearContentLibrary();
        });
    }
}

async function handleLibraryFile(file) {
    const validTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    if (!validTypes.includes(file.type)) {
        alert('请上传PDF或Word文件');
        return;
    }

    // 显示加载状态
    elements.libraryPlaceholder.style.display = 'none';
    elements.libraryPreview.style.display = 'flex';
    elements.libraryFileName.textContent = file.name;
    elements.libraryStatus.textContent = '解析中...';
    elements.libraryStatus.style.color = '#f59e0b';

    try {
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch('/api/parse-content-library', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error('文件解析失败');
        }

        const result = await response.json();
        state.contentLibrary = result.content;
        state.contentLibraryFileName = file.name;

        elements.libraryStatus.textContent = `已解析 (${result.charCount}字)`;
        elements.libraryStatus.style.color = '#34d399';

        // 自动保存内容库到 localStorage
        saveContentLibraryToStorage(result.content, file.name, result.charCount);

        console.log('内容库已解析并保存，字数:', result.charCount);

    } catch (error) {
        console.error('解析内容库失败:', error);
        elements.libraryStatus.textContent = '解析失败';
        elements.libraryStatus.style.color = '#ef4444';
        alert('文件解析失败: ' + error.message);
    }
}

function clearContentLibrary() {
    state.contentLibrary = null;
    state.contentLibraryFileName = null;
    elements.contentLibraryInput.value = '';
    elements.libraryPlaceholder.style.display = 'flex';
    elements.libraryPreview.style.display = 'none';
    // 同步清除 localStorage 中的内容库
    localStorage.removeItem(CONTENT_LIBRARY_STORAGE_KEY);
    console.log('内容库已清除');
}

// ==================== 内容库持久化 ====================
function saveContentLibraryToStorage(content, fileName, charCount) {
    const data = {
        content: content,
        fileName: fileName,
        charCount: charCount,
        savedAt: new Date().toISOString()
    };
    localStorage.setItem(CONTENT_LIBRARY_STORAGE_KEY, JSON.stringify(data));
    console.log('内容库已保存到本地存储');
}

function loadSavedContentLibrary() {
    const savedData = localStorage.getItem(CONTENT_LIBRARY_STORAGE_KEY);
    if (!savedData) return;

    try {
        const data = JSON.parse(savedData);
        if (data.content && data.fileName) {
            state.contentLibrary = data.content;
            state.contentLibraryFileName = data.fileName;

            // 更新UI显示
            elements.libraryPlaceholder.style.display = 'none';
            elements.libraryPreview.style.display = 'flex';
            elements.libraryFileName.textContent = data.fileName;
            elements.libraryStatus.textContent = `已加载 (${data.charCount}字)`;
            elements.libraryStatus.style.color = '#34d399';

            console.log('已加载保存的内容库:', data.fileName, data.charCount + '字');
        }
    } catch (e) {
        console.error('加载保存的内容库失败:', e);
        localStorage.removeItem(CONTENT_LIBRARY_STORAGE_KEY);
    }
}

// ==================== 页数选择器 ====================
function initSlideCounter() {
    const { slideCount } = elements;

    document.querySelectorAll('.count-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            let value = parseInt(slideCount.value) || 6;
            if (btn.dataset.action === 'increase' && value < 20) value++;
            else if (btn.dataset.action === 'decrease' && value > 4) value--;
            slideCount.value = value;
        });
    });

    slideCount.addEventListener('change', () => {
        let value = parseInt(slideCount.value) || 6;
        slideCount.value = Math.max(4, Math.min(20, value));
    });
}

// ==================== 生成功能 ====================
function initGenerateButton() {
    elements.generateBtn.addEventListener('click', startGeneration);
}

function validateForm() {
    // 检查内容：讲解内容文本或内容库至少有一项
    const hasTextContent = elements.textContent.value.trim();
    const hasContentLibrary = state.contentLibrary;

    if (!hasTextContent && !hasContentLibrary) {
        alert('请输入讲解内容文本或上传内容库文件');
        return false;
    }

    // 风格设置现在是选填项，不做强制验证
    elements.styleValidationMsg.style.display = 'none';
    return true;
}

async function startGeneration() {
    if (!validateForm() || state.isGenerating) return;

    state.isGenerating = true;
    elements.generateBtn.disabled = true;
    showProgress('正在准备生成...', 0);

    try {
        // 确保slide数量为偶数（因为每张图包含2页）
        let slideCount = parseInt(elements.slideCount.value);
        if (slideCount % 2 !== 0) slideCount++;

        // 第一步：生成文案内容
        updateProgress('正在生成Slide文案...', 10);
        const slidesContent = await generateContent(slideCount);
        state.slides = slidesContent;

        // 计算合并后的图片数量（每2页合成1张）
        const combinedCount = Math.ceil(slidesContent.length / 2);

        // 初始化画廊
        initGallery(slidesContent, combinedCount);
        updateProgress(`文案完成(${slidesContent.length}页)，正在生成${combinedCount}张图片...`, 20);

        // 第二步：逐个生成合并图片
        for (let i = 0; i < combinedCount; i++) {
            const slide1 = slidesContent[i * 2];
            const slide2 = slidesContent[i * 2 + 1] || null;
            const progress = 20 + ((i + 1) / combinedCount) * 75;
            updateProgress(`正在生成第 ${i + 1}/${combinedCount} 张图片...`, progress);

            try {
                const imageResult = await generateCombinedSlideImage(
                    slide1, slide2, i + 1, combinedCount
                );
                updateSlideCard(i, imageResult.imageBase64, true);
                state.generatedImages[i] = imageResult.imageBase64;
            } catch (err) {
                console.error(`生成第${i + 1}张失败:`, err);
                updateSlideCard(i, null, false, err.message);
            }

            if (i < combinedCount - 1) await sleep(500);
        }

        updateProgress('生成完成！', 100);
        elements.downloadButtons.style.display = 'flex';

        setTimeout(hideProgress, 2000);

    } catch (error) {
        console.error('生成错误:', error);
        alert('生成失败: ' + error.message);
        hideProgress();
    } finally {
        state.isGenerating = false;
        elements.generateBtn.disabled = false;
    }
}

async function generateContent(slideCount) {
    const response = await fetch('/api/generate-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            textContent: elements.textContent.value.trim(),
            slideCount: slideCount,
            styleDescription: elements.styleDescription.value.trim(),
            contentLibrary: state.contentLibrary || null,
            extraPrompt: elements.extraPrompt?.value?.trim() || ''
        })
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || '生成文案失败');
    }

    return (await response.json()).slides;
}

async function generateCombinedSlideImage(slide1, slide2, pageNumber, totalPages) {
    const response = await fetch('/api/generate-combined-slide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            slide1,
            slide2,
            teacherImageBase64: state.teacherImageBase64,
            styleImageBase64: state.styleImageBase64,
            styleDescription: elements.styleDescription.value.trim(),
            extraPrompt: elements.extraPrompt?.value?.trim() || '',
            customApiKey: state.customApiKey || null,
            customApiUrl: state.customApiUrl || null,
            customApiModel: state.customApiModel || null,
            pageNumber,
            totalPages
        })
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || '生成图片失败');
    }

    return await response.json();
}

// ==================== 画廊显示 ====================
function initGallery(slides, combinedCount) {
    elements.emptyState.style.display = 'none';
    elements.slidesGallery.style.display = 'grid';
    elements.slidesGallery.innerHTML = '';
    state.generatedImages = new Array(combinedCount).fill(null);

    for (let i = 0; i < combinedCount; i++) {
        const slide1 = slides[i * 2];
        const slide2 = slides[i * 2 + 1];
        const title = slide2 ? `${slide1.title} / ${slide2.title}` : slide1.title;
        const card = createSlideCard(title, i);
        elements.slidesGallery.appendChild(card);
    }
}

function createSlideCard(title, index) {
    const card = document.createElement('div');
    card.className = 'slide-card generating';
    card.id = `slide-card-${index}`;

    card.innerHTML = `
        <div class="slide-image-container">
            <span class="slide-placeholder">⏳</span>
        </div>
        <div class="slide-info">
            <span class="slide-title" title="${title}">${title}</span>
            <span class="slide-number">第${index + 1}张</span>
            <button class="slide-download-btn" onclick="downloadSlide(${index})" disabled>下载</button>
        </div>
    `;

    return card;
}

function updateSlideCard(index, imageBase64, success, errorMsg = '') {
    const card = document.getElementById(`slide-card-${index}`);
    if (!card) return;

    card.classList.remove('generating');
    const container = card.querySelector('.slide-image-container');
    const downloadBtn = card.querySelector('.slide-download-btn');

    if (success && imageBase64) {
        container.innerHTML = `<img src="${imageBase64}" alt="Slide ${index + 1}">`;
        downloadBtn.disabled = false;
    } else {
        card.classList.add('error');
        container.innerHTML = `<span class="slide-placeholder">❌</span>`;
    }
}

// ==================== 下载功能 ====================
function initDownloadButtons() {
    elements.downloadAllBtn.addEventListener('click', downloadAllImages);
    elements.downloadPdfBtn.addEventListener('click', downloadPdf);
    elements.downloadPptBtn.addEventListener('click', downloadPpt);
}

function downloadSlide(index) {
    const imageBase64 = state.generatedImages[index];
    if (!imageBase64) return;

    const link = document.createElement('a');
    link.download = `slide_${index + 1}.png`;
    link.href = imageBase64;
    link.click();
}

async function downloadAllImages() {
    for (let i = 0; i < state.generatedImages.length; i++) {
        if (state.generatedImages[i]) {
            downloadSlide(i);
            await sleep(300);
        }
    }
}

async function downloadPdf() {
    if (state.generatedImages.filter(Boolean).length === 0) {
        alert('没有可下载的Slide');
        return;
    }

    const { jsPDF } = window.jspdf;
    // 3:4 比例，A4纸张适配
    const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    // 计算图片在页面中的尺寸（保持3:4比例）
    const imgWidth = pageWidth - 20; // 留边距
    const imgHeight = imgWidth * (4 / 3);
    const x = 10;
    const y = (pageHeight - imgHeight) / 2;

    for (let i = 0; i < state.generatedImages.length; i++) {
        const imgData = state.generatedImages[i];
        if (!imgData) continue;

        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', x, y, imgWidth, imgHeight);
    }

    pdf.save('slide_deck.pdf');
}

async function downloadPpt() {
    try {
        console.log('开始生成PPT...');

        const validImages = state.generatedImages.filter(Boolean);
        if (validImages.length === 0) {
            alert('没有可下载的Slide');
            return;
        }

        // 检查PptxGenJS是否可用
        if (typeof PptxGenJS === 'undefined') {
            alert('PPT库未加载，请刷新页面后重试');
            console.error('PptxGenJS is undefined');
            return;
        }

        console.log('创建PPT对象...');
        const pptx = new PptxGenJS();

        // 设置为竖版 3:4 比例 (自定义尺寸)
        pptx.defineLayout({
            name: 'CUSTOM_3x4',
            width: 7.5,  // 英寸
            height: 10   // 英寸 (7.5 * 4/3 = 10)
        });
        pptx.layout = 'CUSTOM_3x4';
        pptx.author = '教师Slide Deck生成器';
        pptx.title = 'Slide Deck';
        pptx.subject = '知识讲解';

        console.log(`添加 ${validImages.length} 张幻灯片...`);

        for (let i = 0; i < state.generatedImages.length; i++) {
            const imgData = state.generatedImages[i];
            if (!imgData) continue;

            console.log(`添加第 ${i + 1} 张...`);
            const slide = pptx.addSlide();

            slide.addImage({
                data: imgData,
                x: 0,
                y: 0,
                w: '100%',
                h: '100%',
                sizing: { type: 'cover', w: '100%', h: '100%' }
            });
        }

        console.log('正在保存PPT文件...');
        await pptx.writeFile({ fileName: 'slide_deck.pptx' });
        console.log('PPT下载完成！');

    } catch (error) {
        console.error('PPT生成失败:', error);
        alert('PPT生成失败: ' + error.message);
    }
}

// ==================== 进度显示 ====================
function showProgress(text, percent) {
    elements.progressContainer.style.display = 'block';
    elements.progressFill.style.width = `${percent}%`;
    elements.progressText.textContent = text;
}

function updateProgress(text, percent) {
    elements.progressFill.style.width = `${percent}%`;
    elements.progressText.textContent = text;
}

function hideProgress() {
    elements.progressContainer.style.display = 'none';
    elements.progressFill.style.width = '0%';
}

// ==================== 工具函数 ====================
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ==================== 保存风格功能 ====================
const STYLE_STORAGE_KEY = 'slideDeckSavedStyle';

function initSaveStyleButton() {
    const saveBtn = document.getElementById('saveStyleBtn');
    const savedHint = document.getElementById('savedStyleHint');

    if (saveBtn) {
        saveBtn.addEventListener('click', saveCurrentStyle);
    }

    // 检查是否有已保存的风格
    if (localStorage.getItem(STYLE_STORAGE_KEY)) {
        if (savedHint) savedHint.style.display = 'inline';
    }
}

function saveCurrentStyle() {
    const savedStyle = {
        teacherImageBase64: state.teacherImageBase64,
        styleImageBase64: state.styleImageBase64,
        styleDescription: elements.styleDescription.value.trim(),
        extraPrompt: elements.extraPrompt?.value?.trim() || '',
        savedAt: new Date().toISOString()
    };

    localStorage.setItem(STYLE_STORAGE_KEY, JSON.stringify(savedStyle));

    // 显示保存成功提示
    const savedHint = document.getElementById('savedStyleHint');
    if (savedHint) {
        savedHint.style.display = 'inline';
        savedHint.textContent = '✅ 已保存风格设置';
    }

    console.log('风格已保存:', savedStyle);
    alert('当前风格设置已保存！下次打开页面将自动加载。');
}

function loadSavedStyle() {
    const savedData = localStorage.getItem(STYLE_STORAGE_KEY);
    if (!savedData) return;

    try {
        const savedStyle = JSON.parse(savedData);
        console.log('加载保存的风格:', savedStyle);

        // 加载老师形象
        if (savedStyle.teacherImageBase64) {
            state.teacherImageBase64 = savedStyle.teacherImageBase64;
            elements.teacherPreviewImg.src = savedStyle.teacherImageBase64;
            elements.uploadPlaceholder.style.display = 'none';
            elements.uploadPreview.style.display = 'flex';
        }

        // 加载风格参考图
        if (savedStyle.styleImageBase64) {
            state.styleImageBase64 = savedStyle.styleImageBase64;
            elements.stylePreviewImg.src = savedStyle.styleImageBase64;
            elements.styleUploadPlaceholder.style.display = 'none';
            elements.styleUploadPreview.style.display = 'flex';
        }

        // 加载风格描述
        if (savedStyle.styleDescription) {
            elements.styleDescription.value = savedStyle.styleDescription;
        }

        // 加载提示词补充
        if (savedStyle.extraPrompt && elements.extraPrompt) {
            elements.extraPrompt.value = savedStyle.extraPrompt;
        }

        // 显示已加载提示
        const savedHint = document.getElementById('savedStyleHint');
        if (savedHint) {
            savedHint.style.display = 'inline';
            savedHint.textContent = '✅ 已加载保存的风格';
        }

    } catch (e) {
        console.error('加载保存的风格失败:', e);
    }
}

// 检测用户是否修改了风格设置（用于清除保存状态提示）
function initStyleChangeDetection() {
    const inputs = [elements.styleDescription, elements.extraPrompt];

    inputs.forEach(input => {
        if (input) {
            input.addEventListener('input', () => {
                const savedHint = document.getElementById('savedStyleHint');
                if (savedHint) {
                    savedHint.style.display = 'none';
                }
            });
        }
    });
}

// ==================== API设置功能 ====================
const API_KEY_STORAGE = 'slideDeckCustomApiKey';
const API_URL_STORAGE = 'slideDeckCustomApiUrl';
const API_MODEL_STORAGE = 'slideDeckCustomApiModel';

function initApiSettings() {
    const settingsBtn = document.getElementById('apiSettingsBtn');
    const modal = document.getElementById('apiModal');
    const closeBtn = document.getElementById('closeApiModal');
    const saveBtn = document.getElementById('saveApiKey');
    const clearBtn = document.getElementById('clearApiKey');
    const apiKeyInput = document.getElementById('customApiKey');
    const apiUrlInput = document.getElementById('customApiUrl');
    const apiModelInput = document.getElementById('customApiModel');
    const apiStatus = document.getElementById('apiStatus');

    if (!settingsBtn || !modal) return;

    // 打开模态框
    settingsBtn.addEventListener('click', () => {
        modal.style.display = 'flex';
        if (state.customApiUrl) apiUrlInput.value = state.customApiUrl;
        if (state.customApiKey) apiKeyInput.value = state.customApiKey;
        if (state.customApiModel) apiModelInput.value = state.customApiModel;

        if (state.customApiKey || state.customApiUrl || state.customApiModel) {
            apiStatus.textContent = '✅ 已配置自定义API';
            apiStatus.style.color = '#34d399';
        }
    });

    // 关闭模态框
    closeBtn.addEventListener('click', () => {
        modal.style.display = 'none';
    });

    // 点击遮罩关闭
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });

    // 保存API配置
    saveBtn.addEventListener('click', () => {
        const apiUrl = apiUrlInput.value.trim();
        const apiKey = apiKeyInput.value.trim();
        const apiModel = apiModelInput.value.trim();

        if (!apiKey) {
            apiStatus.textContent = '❌ 请至少填写API Key';
            apiStatus.style.color = '#ef4444';
            return;
        }

        state.customApiUrl = apiUrl || null;
        state.customApiKey = apiKey;
        state.customApiModel = apiModel || null;

        if (apiUrl) localStorage.setItem(API_URL_STORAGE, apiUrl);
        else localStorage.removeItem(API_URL_STORAGE);

        localStorage.setItem(API_KEY_STORAGE, apiKey);

        if (apiModel) localStorage.setItem(API_MODEL_STORAGE, apiModel);
        else localStorage.removeItem(API_MODEL_STORAGE);

        apiStatus.textContent = '✅ API配置已保存';
        apiStatus.style.color = '#34d399';

        setTimeout(() => {
            modal.style.display = 'none';
        }, 1000);
    });

    // 清除API配置
    clearBtn.addEventListener('click', () => {
        state.customApiUrl = null;
        state.customApiKey = null;
        state.customApiModel = null;
        localStorage.removeItem(API_URL_STORAGE);
        localStorage.removeItem(API_KEY_STORAGE);
        localStorage.removeItem(API_MODEL_STORAGE);
        apiUrlInput.value = '';
        apiKeyInput.value = '';
        apiModelInput.value = '';
        apiStatus.textContent = '已清除，将使用默认API';
        apiStatus.style.color = '#f59e0b';
    });
}

function loadSavedApiKey() {
    const savedUrl = localStorage.getItem(API_URL_STORAGE);
    const savedKey = localStorage.getItem(API_KEY_STORAGE);
    const savedModel = localStorage.getItem(API_MODEL_STORAGE);
    if (savedUrl) {
        state.customApiUrl = savedUrl;
        console.log('已加载保存的API URL:', savedUrl);
    }
    if (savedKey) {
        state.customApiKey = savedKey;
        console.log('已加载保存的API Key');
    }
    if (savedModel) {
        state.customApiModel = savedModel;
        console.log('已加载保存的模型名称:', savedModel);
    }
}
