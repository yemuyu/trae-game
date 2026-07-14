/**
 * 像素肖像馆 - 主应用逻辑
 */

const state = {
  currentImage: null,
  croppedCanvas: null,
  cropper: null,
  currentStyle: '8bit',
  currentSize: 32,
  currentPalette: 'nes',
  resultCanvas: null,
};

function generateSampleImage(type, color1, color2) {
  let svg = '';
  if (type === 'portrait') {
    svg = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="#3a3a5a"/><circle cx="128" cy="100" r="50" fill="' + color1 + '"/><rect x="78" y="150" width="100" height="80" rx="15" fill="' + color2 + '"/><circle cx="110" cy="95" r="6" fill="#1a1a2e"/><circle cx="146" cy="95" r="6" fill="#1a1a2e"/><path d="M110 115 Q128 128 146 115" stroke="#1a1a2e" stroke-width="3" fill="none"/></svg>';
  } else if (type === 'landscape') {
    svg = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="' + color2 + '"/><circle cx="200" cy="50" r="25" fill="#ffd93d"/><rect x="0" y="180" width="256" height="76" fill="' + color1 + '"/><polygon points="50,180 100,100 150,180" fill="#2a6b3a"/><polygon points="120,180 180,80 240,180" fill="#2a6b3a"/></svg>';
  } else if (type === 'cat') {
    svg = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="#2a2a4a"/><polygon points="80,80 100,40 130,80" fill="' + color1 + '"/><polygon points="130,80 160,40 180,80" fill="' + color1 + '"/><circle cx="130" cy="130" r="55" fill="' + color2 + '"/><circle cx="110" cy="120" r="8" fill="#1a1a2e"/><circle cx="150" cy="120" r="8" fill="#1a1a2e"/><polygon points="125,135 135,135 130,145" fill="#ff6b6b"/><path d="M115 150 Q130 160 145 150" stroke="#1a1a2e" stroke-width="2" fill="none"/></svg>';
  }
  return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
}

const SAMPLE_IMAGES = [
  generateSampleImage('portrait', '#e0a060', '#c08050'),
  generateSampleImage('landscape', '#6bcb77', '#4d96ff'),
  generateSampleImage('cat', '#ffd93d', '#ff9f43'),
];

function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + pageId).classList.add('active');
  window.scrollTo(0, 0);
}

function showToast(message, isError) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = 'toast show' + (isError ? ' error' : '');
  setTimeout(() => { toast.className = 'toast' + (isError ? ' error' : ''); }, 2500);
}

function showLoading(text) {
  document.getElementById('loadingText').textContent = text || '正在生成...';
  document.getElementById('loading').classList.add('show');
}
function hideLoading() {
  document.getElementById('loading').classList.remove('show');
}

function initUpload() {
  const uploadArea = document.getElementById('uploadArea');
  const fileInput = document.getElementById('fileInput');
  uploadArea.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) loadImageFile(file);
  });
  uploadArea.addEventListener('dragover', (e) => { e.preventDefault(); uploadArea.style.borderColor = '#ffd93d'; });
  uploadArea.addEventListener('dragleave', () => { uploadArea.style.borderColor = ''; });
  uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '';
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) loadImageFile(file);
  });
}

function loadImageFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      state.currentImage = img;
      showPage('crop');
      setTimeout(() => { initCropPage(); }, 50);
    };
    img.onerror = () => showToast('图片加载失败', true);
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function initCropPage() {
  if (!state.currentImage) return;
  state.cropper = initCropper('cropContainer', state.currentImage);
}

function onCropConfirm() {
  if (!state.cropper) return;
  state.croppedCanvas = state.cropper.crop();
  if (!state.croppedCanvas) { showToast('裁剪失败', true); return; }
  initEditPage();
  showPage('edit');
  setTimeout(() => updatePreview(), 100);
}

function resetToHome() {
  state.currentImage = null;
  state.croppedCanvas = null;
  state.cropper = null;
  state.resultCanvas = null;
  state.currentStyle = '8bit';
  state.currentSize = 32;
  state.currentPalette = 'nes';
  document.getElementById('fileInput').value = '';
  showPage('upload');
}
function initEditPage() {
  const styleSelector = document.getElementById('styleSelector');
  styleSelector.innerHTML = '';
  Object.entries(STYLES).forEach(([key, style]) => {
    const btn = document.createElement('button');
    btn.className = 'style-btn' + (key === state.currentStyle ? ' active' : '');
    btn.textContent = style.label;
    btn.onclick = () => {
      state.currentStyle = key;
      document.querySelectorAll('.style-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const s = STYLES[key];
      state.currentSize = s.defaultSize;
      state.currentPalette = s.defaultPalette;
      updateSizeSlider();
      updatePaletteSelector();
      updatePreview();
    };
    styleSelector.appendChild(btn);
  });
  updateSizeSlider();
  updatePaletteSelector();
  const sizeSlider = document.getElementById('sizeSlider');
  sizeSlider.oninput = () => {
    state.currentSize = parseInt(sizeSlider.value);
    document.getElementById('sizeValue').textContent = state.currentSize + ' x ' + state.currentSize;
    debounceUpdate();
  };
  document.getElementById('generateBtn').onclick = generateResult;
}

function updateSizeSlider() {
  const style = STYLES[state.currentStyle];
  const slider = document.getElementById('sizeSlider');
  slider.min = style.minSize;
  slider.max = style.maxSize;
  slider.value = state.currentSize;
  document.getElementById('sizeValue').textContent = state.currentSize + ' x ' + state.currentSize;
}

function updatePaletteSelector() {
  const container = document.getElementById('paletteSelector');
  container.innerHTML = '';
  Object.entries(PALETTES).forEach(([key, palette]) => {
    const btn = document.createElement('button');
    btn.className = 'palette-btn' + (key === state.currentPalette ? ' active' : '');
    btn.textContent = palette.name;
    btn.onclick = () => {
      state.currentPalette = key;
      document.querySelectorAll('.palette-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      updatePreview();
    };
    container.appendChild(btn);
  });
}

let updateTimer = null;
function debounceUpdate() {
  if (updateTimer) clearTimeout(updateTimer);
  updateTimer = setTimeout(() => updatePreview(), 200);
}

function updatePreview() {
  if (!state.croppedCanvas) return;
  const previewCanvas = document.getElementById('previewCanvas');
  const ctx = previewCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 512, 512);
  const colorCount = state.currentStyle === '16bit' ? 64 : (state.currentStyle === 'hd' ? 128 : 32);
  const result = pixelate(state.croppedCanvas, {
    pixelSize: state.currentSize,
    paletteKey: state.currentPalette,
    colorCount: colorCount,
  });
  ctx.drawImage(result, 0, 0, 512, 512);
  state.resultCanvas = result;
}

function generateResult() {
  if (!state.resultCanvas) return;
  showLoading('正在生成作品...');
  setTimeout(() => {
    const resultCanvas = document.getElementById('resultCanvas');
    const ctx = resultCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 512, 512);
    ctx.drawImage(state.resultCanvas, 0, 0, 512, 512);
    const style = STYLES[state.currentStyle];
    const palette = PALETTES[state.currentPalette];
    document.getElementById('resultInfo').textContent = '风格: ' + style.label + ' | 尺寸: ' + state.currentSize + 'x' + state.currentSize + ' | 调色板: ' + palette.name;
    initDownloadOptions();
    hideLoading();
    showPage('result');
    showToast('生成成功！');
  }, 500);
}

function initDownloadOptions() {
  const container = document.getElementById('downloadOptions');
  container.innerHTML = '';
  [1, 2, 4].forEach(scale => {
    const btn = document.createElement('button');
    btn.className = 'download-btn';
    btn.textContent = scale + 'x (' + (512 * scale) + 'px)';
    btn.onclick = () => downloadResult(scale);
    container.appendChild(btn);
  });
}

async function downloadResult(scale) {
  if (!state.resultCanvas) return;
  showLoading('正在导出...');
  const blob = await exportCanvas(state.resultCanvas, scale);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'pixel-portrait-' + state.currentStyle + '-' + state.currentSize + 'px-' + scale + 'x.png';
  a.click();
  URL.revokeObjectURL(url);
  hideLoading();
  showToast('已保存到下载文件夹');
}

async function shareResult() {
  if (!state.resultCanvas) return;
  const blob = await exportCanvas(state.resultCanvas, 2);
  const file = new File([blob], 'pixel-portrait.png', { type: 'image/png' });
  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ title: '我的像素肖像', text: '来看看我用像素肖像馆生成的像素画！', files: [file] });
    } catch (e) {}
  } else {
    downloadResult(2);
    showToast('已保存图片，可手动分享');
  }
}

function initSamples() {
  const grid = document.getElementById('samplesGrid');
  grid.innerHTML = '';
  const labels = ['人像', '风景', '猫咪'];
  SAMPLE_IMAGES.forEach((src, i) => {
    const img = document.createElement('img');
    img.className = 'sample-img';
    img.src = src;
    img.alt = labels[i];
    img.title = labels[i];
    img.onclick = () => {
      const fullImg = new Image();
      fullImg.onload = () => {
        state.currentImage = fullImg;
        showPage('crop');
        setTimeout(() => { initCropPage(); }, 50);
      };
      fullImg.src = src;
    };
    grid.appendChild(img);
  });
}

function init() {
  initUpload();
  initSamples();
  document.getElementById('cropConfirmBtn').onclick = onCropConfirm;
  document.getElementById('shareBtn').onclick = shareResult;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
