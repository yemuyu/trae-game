/**
 * 像素化核心算法
 */

/**
 * 计算两个颜色之间的欧氏距离平方
 */
function colorDistance(c1, c2) {
  const dr = c1[0] - c2[0];
  const dg = c1[1] - c2[1];
  const db = c1[2] - c2[2];
  return dr * dr + dg * dg + db * db;
}

/**
 * 在调色板中找到最接近的颜色
 */
function findClosestColor(pixel, palette) {
  let minDist = Infinity;
  let closest = palette[0];
  for (let i = 0; i < palette.length; i++) {
    const dist = colorDistance(pixel, palette[i]);
    if (dist < minDist) {
      minDist = dist;
      closest = palette[i];
    }
  }
  return closest;
}

/**
 * 中位切分算法 - 从图片中提取主色调
 * @param {ImageData} imageData - 原始图像数据
 * @param {number} maxColors - 提取的颜色数量
 * @returns {number[][]} 调色板数组
 */
function medianCut(imageData, maxColors) {
  const pixels = [];
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    pixels.push([data[i], data[i + 1], data[i + 2]]);
  }

  if (pixels.length === 0) return [[0, 0, 0]];

  const boxes = [pixels];

  while (boxes.length < maxColors) {
    let maxRange = -1;
    let maxBoxIdx = -1;
    let maxChannel = 0;

    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].length <= 1) continue;
      const ranges = getColorRange(boxes[i]);
      const maxR = Math.max(ranges[0], ranges[1], ranges[2]);
      if (maxR > maxRange) {
        maxRange = maxR;
        maxBoxIdx = i;
        maxChannel = ranges.indexOf(maxR);
      }
    }

    if (maxBoxIdx === -1) break;

    const box = boxes[maxBoxIdx];
    box.sort((a, b) => a[maxChannel] - b[maxChannel]);
    const mid = Math.floor(box.length / 2);
    const box1 = box.slice(0, mid);
    const box2 = box.slice(mid);
    boxes.splice(maxBoxIdx, 1, box1, box2);
  }

  const palette = boxes.map(box => {
    let r = 0, g = 0, b = 0;
    for (const p of box) {
      r += p[0];
      g += p[1];
      b += p[2];
    }
    const len = box.length || 1;
    return [Math.round(r / len), Math.round(g / len), Math.round(b / len)];
  });

  return palette;
}

/**
 * 获取颜色盒的范围
 */
function getColorRange(pixels) {
  let rMin = 255, gMin = 255, bMin = 255;
  let rMax = 0, gMax = 0, bMax = 0;
  for (const p of pixels) {
    if (p[0] < rMin) rMin = p[0];
    if (p[0] > rMax) rMax = p[0];
    if (p[1] < gMin) gMin = p[1];
    if (p[1] > gMax) gMax = p[1];
    if (p[2] < bMin) bMin = p[2];
    if (p[2] > bMax) bMax = p[2];
  }
  return [rMax - rMin, gMax - gMin, bMax - bMin];
}

/**
 * 降采样 - 将图片缩小到指定像素尺寸
 * @param {HTMLCanvasElement} sourceCanvas - 源画布
 * @param {number} targetSize - 目标尺寸（宽=高）
 * @returns {ImageData} 缩小后的图像数据
 */
function downsample(sourceCanvas, targetSize) {
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = targetSize;
  tempCanvas.height = targetSize;
  const tempCtx = tempCanvas.getContext('2d');
  tempCtx.imageSmoothingEnabled = false;
  tempCtx.drawImage(sourceCanvas, 0, 0, targetSize, targetSize);
  return tempCtx.getImageData(0, 0, targetSize, targetSize);
}

/**
 * 像素化主函数
 * @param {HTMLCanvasElement} sourceCanvas - 源画布（已裁剪的正方形图片）
 * @param {Object} options - 配置选项
 * @param {number} options.pixelSize - 像素粒度（目标尺寸，如 32 表示 32x32）
 * @param {string} options.paletteKey - 调色板 key
 * @param {number} options.colorCount - 自动模式下的颜色数量
 * @returns {HTMLCanvasElement} 像素化后的画布
 */
function pixelate(sourceCanvas, options) {
  const { pixelSize, paletteKey = 'auto', colorCount = 32 } = options;

  // 1. 降采样
  const smallImageData = downsample(sourceCanvas, pixelSize);

  // 2. 确定调色板
  let palette;
  if (paletteKey === 'auto') {
    palette = medianCut(smallImageData, colorCount);
  } else {
    palette = PALETTES[paletteKey]?.colors || NES_PALETTE;
  }

  // 3. 颜色量化 - 将每个像素映射到调色板中最接近的颜色
  const data = smallImageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const pixel = [data[i], data[i + 1], data[i + 2]];
    const closest = findClosestColor(pixel, palette);
    data[i] = closest[0];
    data[i + 1] = closest[1];
    data[i + 2] = closest[2];
  }

  // 4. 放大回原始尺寸（用最近邻插值保持像素感）
  const resultCanvas = document.createElement('canvas');
  const sourceSize = sourceCanvas.width;
  resultCanvas.width = sourceSize;
  resultCanvas.height = sourceSize;
  const resultCtx = resultCanvas.getContext('2d');
  resultCtx.imageSmoothingEnabled = false;

  // 把量化后的小图先放到临时画布
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = pixelSize;
  tempCanvas.height = pixelSize;
  tempCanvas.getContext('2d').putImageData(smallImageData, 0, 0);

  // 放大绘制
  resultCtx.drawImage(tempCanvas, 0, 0, pixelSize, pixelSize, 0, 0, sourceSize, sourceSize);

  return resultCanvas;
}

/**
 * 导出画布为 PNG Blob
 * @param {HTMLCanvasElement} canvas
 * @param {number} scale - 放大倍数（1x, 2x, 4x）
 * @returns {Promise<Blob>}
 */
function exportCanvas(canvas, scale = 1) {
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = canvas.width * scale;
  exportCanvas.height = canvas.height * scale;
  const ctx = exportCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0, exportCanvas.width, exportCanvas.height);

  return new Promise(resolve => {
    exportCanvas.toBlob(resolve, 'image/png');
  });
}
