/**
 * 图片裁剪模块
 * 支持拖动和缩放，裁剪为正方形
 */
function initCropper(containerId, img) {
  const container = document.getElementById(containerId);
  if (!container) return null;

  const containerWidth = container.clientWidth || 400;
  const cropSize = Math.min(containerWidth, 400);
  const cropLeft = (containerWidth - cropSize) / 2;

  const imgRatio = img.width / img.height;
  let imgW, imgH;
  if (imgRatio > 1) {
    imgH = cropSize;
    imgW = cropSize * imgRatio;
  } else {
    imgW = cropSize;
    imgH = cropSize / imgRatio;
  }

  let offsetX = (containerWidth - imgW) / 2;
  let offsetY = (cropSize - imgH) / 2;
  let scale = 1;

  container.innerHTML = '';
  container.style.position = 'relative';
  container.style.height = cropSize + 'px';
  container.style.overflow = 'hidden';
  container.style.background = '#0a0a1a';
  container.style.touchAction = 'none';

  const imgEl = document.createElement('img');
  imgEl.src = img.src;
  imgEl.style.position = 'absolute';
  imgEl.style.width = imgW + 'px';
  imgEl.style.height = imgH + 'px';
  imgEl.style.left = offsetX + 'px';
  imgEl.style.top = offsetY + 'px';
  imgEl.style.userSelect = 'none';
  imgEl.style.pointerEvents = 'none';
  imgEl.draggable = false;
  container.appendChild(imgEl);

  const border = document.createElement('div');
  border.style.position = 'absolute';
  border.style.left = cropLeft + 'px';
  border.style.top = '0px';
  border.style.width = cropSize + 'px';
  border.style.height = cropSize + 'px';
  border.style.border = '2px solid #ffd93d';
  border.style.boxSizing = 'border-box';
  border.style.pointerEvents = 'none';
  border.style.zIndex = '10';
  container.appendChild(border);

  const grid = document.createElement('div');
  grid.style.position = 'absolute';
  grid.style.left = cropLeft + 'px';
  grid.style.top = '0px';
  grid.style.width = cropSize + 'px';
  grid.style.height = cropSize + 'px';
  grid.style.pointerEvents = 'none';
  grid.style.zIndex = '9';
  grid.style.backgroundImage = 'linear-gradient(rgba(255,217,61,0.2) 1px, transparent 1px),linear-gradient(90deg, rgba(255,217,61,0.2) 1px, transparent 1px)';
  grid.style.backgroundSize = (cropSize / 3) + 'px ' + (cropSize / 3) + 'px';
  container.appendChild(grid);

  let isDragging = false;
  let startX = 0, startY = 0;
  let startOffsetX = 0, startOffsetY = 0;
  let isPinching = false;
  let startPinchDist = 0;
  let startScale = 1;

  function updateImgPosition() {
    const w = imgW * scale;
    const h = imgH * scale;
    const cropRight = cropLeft + cropSize;
    if (w > cropSize) {
      if (offsetX > cropLeft) offsetX = cropLeft;
      if (offsetX + w < cropRight) offsetX = cropRight - w;
    } else {
      offsetX = cropLeft + (cropSize - w) / 2;
    }
    if (h > cropSize) {
      if (offsetY > 0) offsetY = 0;
      if (offsetY + h < cropSize) offsetY = cropSize - h;
    } else {
      offsetY = (cropSize - h) / 2;
    }
    imgEl.style.width = w + 'px';
    imgEl.style.height = h + 'px';
    imgEl.style.left = offsetX + 'px';
    imgEl.style.top = offsetY + 'px';
  }

  function getEventPos(e) {
    if (e.touches && e.touches.length > 0) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  function getPinchDist(e) {
    if (e.touches.length < 2) return 0;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function onStart(e) {
    e.preventDefault();
    if (e.touches && e.touches.length >= 2) {
      isPinching = true;
      isDragging = false;
      startPinchDist = getPinchDist(e);
      startScale = scale;
    } else {
      isDragging = true;
      const pos = getEventPos(e);
      startX = pos.x;
      startY = pos.y;
      startOffsetX = offsetX;
      startOffsetY = offsetY;
    }
  }

  function onMove(e) {
    e.preventDefault();
    if (isPinching && e.touches.length >= 2) {
      const dist = getPinchDist(e);
      scale = startScale * (dist / startPinchDist);
      scale = Math.max(0.5, Math.min(5, scale));
      updateImgPosition();
    } else if (isDragging) {
      const pos = getEventPos(e);
      offsetX = startOffsetX + (pos.x - startX);
      offsetY = startOffsetY + (pos.y - startY);
      updateImgPosition();
    }
  }

  function onEnd(e) {
    if (!e.touches || e.touches.length === 0) {
      isDragging = false;
      isPinching = false;
    } else if (e.touches.length === 1) {
      isPinching = false;
      const pos = getEventPos(e);
      startX = pos.x;
      startY = pos.y;
      startOffsetX = offsetX;
      startOffsetY = offsetY;
      isDragging = true;
    }
  }

  container.addEventListener('mousedown', onStart);
  container.addEventListener('mousemove', onMove);
  container.addEventListener('mouseup', onEnd);
  container.addEventListener('mouseleave', onEnd);
  container.addEventListener('touchstart', onStart, { passive: false });
  container.addEventListener('touchmove', onMove, { passive: false });
  container.addEventListener('touchend', onEnd);

  updateImgPosition();

  return {
    crop: function() {
      const w = imgW * scale;
      const h = imgH * scale;
      const relX = cropLeft - offsetX;
      const relY = 0 - offsetY;
      const srcX = (relX / w) * img.width;
      const srcY = (relY / h) * img.height;
      const srcSize = (cropSize / w) * img.width;
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, srcX, srcY, srcSize, srcSize, 0, 0, 512, 512);
      return canvas;
    }
  };
}
