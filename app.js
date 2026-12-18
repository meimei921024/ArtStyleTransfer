/**
 * ============================================================================
 * 線上圖片風格轉換器 - 純前端本地電腦視覺與繪畫渲染引擎
 * ============================================================================
 * 核心架構（100% 瀏覽器客戶端執行，免後端、免 API Key，可直接部署至 GitHub Pages）：
 * 1. TensorFlow.js (@magenta/image) 與 HTML5 Canvas 高階像素級電腦視覺與繪畫渲染演算法。
 * 2. 六大高辨識度藝術風格管線：
 *    - 💧 水彩風：真實手繪透明水彩模擬（雙尺度濕畫暈染、高光飛白留白、外圍水漬消融、冷壓紙顏料沉澱、水痕邊界與清淡鉛筆起稿線）
 *    - 💥 日系漫畫風：智慧偵測樹、草地、花園花圃自動簡化防黑雜 ＋ 純淨黑白線條、二分陰影與大黑區網點
 *    - 🎞️ 90年代復古港風：王家衛青橙色調矩陣 ＋ 柔焦高光紅暈 (Halation) ＋ 經典 35mm 膠片顆粒
 *    - 🎨 線條畫風：平滑結構切線與旋渦流場雙向積分修長流線長筆觸 ＋ 高對比濃烈色彩
 *    - ⚡ JoJo奇妙冒險風：荒木飛呂彥高反差雙分流撞色 ＋ 135° 硬派排線與「ゴゴゴゴ」特效
 *    - 👾 像素風：支援 16-bit（32色經典限色盤）／24-bit（街機真彩）／32-bit（次世代高彩）三段自由切換
 * ============================================================================
 */

(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 全域常數與風格說明設定
  // --------------------------------------------------------------------------
  const MAX_WORKING_DIMENSION = 840;

  const STYLE_METADATA = {
    watercolor: {
      name: '💧 水彩風',
      fileTag: 'handpainted-watercolor',
      note: '💧 <strong>水彩風原理：</strong>模擬真實手繪透明水彩物理特性——結合<strong>主體精細／背景奔放雙尺度濕畫暈染</strong>、毛細水份微流動、<strong>高光飛白與外圍水漬自然留白</strong>、透明疊色冷紫藍陰影、300g 冷壓紙<strong>顏料沉澱顆粒 (Granulation)</strong> 與清淡鉛筆起稿細線。'
    },
    manga: {
      name: '💥 黑白漫畫風',
      fileTag: 'bw-manga',
      note: '💥 <strong>黑白漫畫風原理：</strong>透過局部對比度增強與<strong>四階灰階分層</strong>（高光純白、中亮極細淺網點、中暗動態半徑高頻 45° 網點、深暗純黑墨水），結合<strong>輕微雙邊保邊平滑 ＋ 色彩/明度 NMS Sobel 與精細 DoG 高斯差分</strong>抽出 <code>1~1.5px</code> 細緻墨線，清晰保留草地道路交界、樹形、五官與衣物字樣。'
    },
    hk90s: {
      name: '🎞️ 90年代復古港風',
      fileTag: '90s-hk-cinema',
      note: '🎞️ <strong>90年代復古港風原理：</strong>模擬王家衛／杜可風電影攝影美學——暗部注入<strong>祖母綠冷青色調</strong>、亮部注入<strong>鎢絲燈暖橙紅</strong>，疊加底片高光紅暈擴散 (Halation)、寬銀幕暗角與 35mm 銀鹽顆粒。'
    },
    impasto: {
      name: '🎨 線條畫風',
      fileTag: 'line-art-strokes',
      note: '🎨 <strong>線條畫風原理：</strong>沿影像<strong>平滑結構切線與旋渦流場雙向積分</strong>，揮灑修長流暢的<strong>流線長筆觸</strong>與高彩度分色並列線條，呈現優雅律動與高對比濃烈色彩質感。'
    },
    jojo: {
      name: '⚡ JoJo奇妙冒險風',
      fileTag: 'jojo-bizarre-style',
      note: '⚡ <strong>JoJo奇妙冒險風原理：</strong>重現荒木飛呂彥大膽超現實反差撞色（深紫／翡翠青／豔桃紅／耀眼金黃高對比跳色），搭配強烈粗黑塊面陰影、<strong>135° 硬派荒木排線</strong>與「ゴゴゴゴ」威壓感擬聲字特效。'
    },
    pixel: {
      name: '👾 像素風',
      fileTag: '24bit-pixel-art',
      note: '👾 <strong>像素風（24-bit）原理：</strong>先以保邊聚類淨化色塊再降採樣至 <strong>24-bit 街機黃金比例像素網格</strong>，結合 <strong>RGB 12 階真彩階梯量化、適度 4×4 Bayer 抖動</strong>與<strong>單像素同色系深色描邊 (Sel-Out)</strong> 後鄰近銳利放大。'
    }
  };

  // 像素風三世代位元深度參數與說明設定 (16-bit / 24-bit / 32-bit)
  const PIXEL_BIT_CONFIG = {
    16: {
      pill: '16-bit 限色',
      fileTag: '16bit-pixel-art',
      badgeSuffix: '16bit',
      note: '👾 <strong>像素風（16-bit）原理：</strong>區域平均降採樣至 16-bit 經典遊戲大像素網格，套用 <strong>4×4 Bayer 有序抖動矩陣</strong>製造復古交錯漸層，並以人眼感知加權距離映射至 <strong>32 色經典 RPG 限色盤</strong>後鄰近放大。'
    },
    24: {
      pill: '24-bit 真彩',
      fileTag: '24bit-pixel-art',
      badgeSuffix: '24bit',
      note: '👾 <strong>像素風（24-bit）原理：</strong>先以保邊聚類淨化色塊再降採樣至 <strong>24-bit 街機黃金比例像素網格</strong>，結合 <strong>RGB 12 階真彩階梯量化、適度 4×4 Bayer 抖動</strong>與<strong>單像素同色系深色描邊 (Sel-Out)</strong> 後鄰近銳利放大。'
    },
    32: {
      pill: '32-bit 高彩',
      fileTag: '32bit-pixel-art',
      badgeSuffix: '32bit',
      note: '👾 <strong>像素風（32-bit）原理：</strong>先以保邊聚類淨化色塊再降採樣至 <strong>32-bit 次世代精細像素網格</strong>，結合 <strong>4,096 色高彩度漸層量化、輕柔 Bayer 微抖動</strong>與<strong>單像素同色系深色描邊 (Sel-Out)</strong> 後鄰近銳利放大。'
    }
  };

  // 32 色 16-Bit 經典 RPG 遊戲限色盤（供 16bit 模式使用）
  const PALETTE_16BIT = [
    [20, 16, 28],   [38, 32, 56],   [62, 53, 86],   [95, 87, 119],
    [139, 145, 174],[194, 205, 224],[244, 246, 250],[255, 236, 204],
    [246, 198, 126],[228, 148, 72], [194, 98, 52],  [142, 58, 46],
    [92, 36, 44],   [176, 48, 72],  [228, 92, 108], [244, 158, 164],
    [42, 74, 136],  [59, 117, 189], [88, 168, 228], [146, 216, 248],
    [32, 86, 78],   [48, 132, 98],  [88, 178, 108], [156, 216, 122],
    [110, 82, 58],  [154, 118, 82], [196, 162, 118],[224, 198, 158],
    [76, 46, 98],   [124, 74, 148], [178, 116, 194],[235, 184, 102]
  ];

  // 4x4 Bayer 有序抖動矩陣
  const BAYER_4X4 = [
    [ 0 / 16 - 0.5,  8 / 16 - 0.5,  2 / 16 - 0.5, 10 / 16 - 0.5],
    [12 / 16 - 0.5,  4 / 16 - 0.5, 14 / 16 - 0.5,  6 / 16 - 0.5],
    [ 3 / 16 - 0.5, 11 / 16 - 0.5,  1 / 16 - 0.5,  9 / 16 - 0.5],
    [15 / 16 - 0.5,  7 / 16 - 0.5, 13 / 16 - 0.5,  5 / 16 - 0.5]
  ];

  // --------------------------------------------------------------------------
  // 應用程式狀態管理 (AppState)
  // --------------------------------------------------------------------------
  const state = {
    hasImage: false,
    sourceCanvas: document.createElement('canvas'),     // 正規化後的原始圖片
    rawStyledCanvas: document.createElement('canvas'),  // 100% 強度的風格化結果快取

    currentStyle: null,
    pendingStyle: null,
    pixelBit: 24,       // 像素風當前選取位元數：16 / 24 / 32
    strength: 100,
    isProcessing: false,
    hasStylizedResult: false
  };

  // --------------------------------------------------------------------------
  // DOM 元素參照
  // --------------------------------------------------------------------------
  const dom = {
    fileInput: document.getElementById('fileInput'),
    styleCards: document.querySelectorAll('.style-card'),
    pixelBitSubmenu: document.getElementById('pixelBitSubmenu'),
    pixelTechPill: document.getElementById('pixelTechPill'),
    bitOptionBtns: document.querySelectorAll('.bit-option-btn'),
    strengthSlider: document.getElementById('strengthSlider'),
    strengthValueLabel: document.getElementById('strengthValueLabel'),
    stageViewport: document.getElementById('stageViewport'),
    emptyUploadCard: document.getElementById('emptyUploadCard'),
    canvasFrame: document.getElementById('canvasFrame'),
    previewCanvas: document.getElementById('previewCanvas'),
    dragOverlay: document.getElementById('dragOverlay'),
    replacePhotoBtn: document.getElementById('replacePhotoBtn'),
    downloadBtn: document.getElementById('downloadBtn'),
    processingOverlay: document.getElementById('processingOverlay'),
    progressTitle: document.getElementById('progressTitle'),
    progressDetail: document.getElementById('progressDetail'),
    progressFill: document.getElementById('progressFill'),
    activeStyleBadge: document.getElementById('activeStyleBadge'),
    imageMetaLabel: document.getElementById('imageMetaLabel'),
    algorithmNote: document.getElementById('algorithmNote'),
    engineStatusBadge: document.getElementById('engineStatusBadge'),
    engineStatusText: document.getElementById('engineStatusText')
  };

  const yieldToUI = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 16)));
  const clampByte = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
  const smoothstep = (edge0, edge1, x) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  // ==========================================================================
  // 模組一：HTML5 Canvas 共用電腦視覺基礎算子
  // ==========================================================================

  /**
   * 積分圖加速 O(1) Kuwahara 四象限保邊平滑濾鏡（消除細碎雜訊，轉為乾淨平塗手繪色塊）
   */
  function applyFastKuwaharaFilter(srcData, width, height, radius = 3) {
    const src = srcData.data;
    const out = new Uint8ClampedArray(src.length);
    const w1 = width + 1;
    const size = w1 * (height + 1);

    const sumR = new Float64Array(size);
    const sumG = new Float64Array(size);
    const sumB = new Float64Array(size);
    const sumL = new Float64Array(size);
    const sumL2 = new Float64Array(size);

    for (let y = 1; y <= height; y++) {
      let rowR = 0, rowG = 0, rowB = 0, rowL = 0, rowL2 = 0;
      const srcRowOffset = (y - 1) * width * 4;
      const currRow = y * w1;
      const prevRow = (y - 1) * w1;

      for (let x = 1; x <= width; x++) {
        const idx = srcRowOffset + (x - 1) * 4;
        const r = src[idx];
        const g = src[idx + 1];
        const b = src[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        rowR += r;
        rowG += g;
        rowB += b;
        rowL += lum;
        rowL2 += lum * lum;

        const p = currRow + x;
        const up = prevRow + x;
        sumR[p] = sumR[up] + rowR;
        sumG[p] = sumG[up] + rowG;
        sumB[p] = sumB[up] + rowB;
        sumL[p] = sumL[up] + rowL;
        sumL2[p] = sumL2[up] + rowL2;
      }
    }

    for (let y = 0; y < height; y++) {
      const y0 = Math.max(0, y - radius);
      const y1 = y;
      const y2 = Math.min(height - 1, y + radius);

      for (let x = 0; x < width; x++) {
        const x0 = Math.max(0, x - radius);
        const x1 = x;
        const x2 = Math.min(width - 1, x + radius);

        let minVariance = Infinity;
        let bestR = 0, bestG = 0, bestB = 0;

        const quads = [
          [x0, y0, x1, y1],
          [x1, y0, x2, y1],
          [x0, y1, x1, y2],
          [x1, y1, x2, y2]
        ];

        for (let q = 0; q < 4; q++) {
          const ax = quads[q][0];
          const ay = quads[q][1];
          const bx = quads[q][2] + 1;
          const by = quads[q][3] + 1;
          const count = (bx - ax) * (by - ay);
          if (count <= 0) continue;

          const pA = ay * w1 + ax;
          const pB = ay * w1 + bx;
          const pC = by * w1 + ax;
          const pD = by * w1 + bx;

          const lSum = sumL[pD] - sumL[pB] - sumL[pC] + sumL[pA];
          const l2Sum = sumL2[pD] - sumL2[pB] - sumL2[pC] + sumL[pA];
          const meanL = lSum / count;
          const variance = l2Sum / count - meanL * meanL;

          if (variance < minVariance) {
            minVariance = variance;
            bestR = (sumR[pD] - sumR[pB] - sumR[pC] + sumR[pA]) / count;
            bestG = (sumG[pD] - sumG[pB] - sumG[pC] + sumG[pA]) / count;
            bestB = (sumB[pD] - sumB[pB] - sumB[pC] + sumB[pA]) / count;
          }
        }

        const outIdx = (y * width + x) * 4;
        out[outIdx] = bestR;
        out[outIdx + 1] = bestG;
        out[outIdx + 2] = bestB;
        out[outIdx + 3] = 255;
      }
    }

    return new ImageData(out, width, height);
  }

  /**
   * 3x3 高頻銳化卷積濾鏡
   */
  function applySharpenFilter(srcData, width, height, amount = 1.2) {
    const src = srcData.data;
    const out = new Uint8ClampedArray(src.length);
    const centerW = 1 + 4 * amount;
    const sideW = -amount;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        if (x === 0 || x === width - 1 || y === 0 || y === height - 1) {
          out[idx] = src[idx];
          out[idx + 1] = src[idx + 1];
          out[idx + 2] = src[idx + 2];
          out[idx + 3] = 255;
          continue;
        }

        const up = idx - width * 4;
        const dn = idx + width * 4;
        const lf = idx - 4;
        const rt = idx + 4;

        for (let c = 0; c < 3; c++) {
          out[idx + c] = clampByte(
            src[idx + c] * centerW + (src[up + c] + src[dn + c] + src[lf + c] + src[rt + c]) * sideW
          );
        }
        out[idx + 3] = 255;
      }
    }
    return new ImageData(out, width, height);
  }

  /**
   * Sobel 3x3 雙向梯度算子（可同時回傳 gx, gy 供厚塗油畫流場計算使用）
   */
  function computeSobelGradients(srcData, width, height) {
    const src = srcData.data;
    const total = width * height;
    const lum = new Float32Array(total);
    for (let i = 0, p = 0; i < src.length; i += 4, p++) {
      lum[p] = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
    }

    const edges = new Float32Array(total);
    const gxArr = new Float32Array(total);
    const gyArr = new Float32Array(total);

    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      const rowUp = (y - 1) * width;
      const rowDn = (y + 1) * width;

      for (let x = 1; x < width - 1; x++) {
        const tl = lum[rowUp + x - 1];
        const tc = lum[rowUp + x];
        const tr = lum[rowUp + x + 1];
        const ml = lum[row + x - 1];
        const mr = lum[row + x + 1];
        const bl = lum[rowDn + x - 1];
        const bc = lum[rowDn + x];
        const br = lum[rowDn + x + 1];

        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const idx = row + x;
        gxArr[idx] = gx;
        gyArr[idx] = gy;
        edges[idx] = Math.hypot(gx, gy);
      }
    }
    return { lum, edges, gxArr, gyArr };
  }

  /**
   * 高斯近似柔焦模糊輔助產生器
   */
  function createBlurredImageData(inputCanvasOrData, width, height, blurPx = 14, scale = 0.5) {
    let srcCanvas = inputCanvasOrData;
    if (inputCanvasOrData instanceof ImageData) {
      srcCanvas = document.createElement('canvas');
      srcCanvas.width = width;
      srcCanvas.height = height;
      srcCanvas.getContext('2d').putImageData(inputCanvasOrData, 0, 0);
    }

    const w = Math.max(16, Math.round(width * scale));
    const h = Math.max(16, Math.round(height * scale));
    const small = document.createElement('canvas');
    small.width = w;
    small.height = h;
    const sCtx = small.getContext('2d');
    sCtx.filter = `blur(${Math.max(1.5, blurPx * scale)}px)`;
    sCtx.drawImage(srcCanvas, 0, 0, w, h);

    const full = document.createElement('canvas');
    full.width = width;
    full.height = height;
    const fCtx = full.getContext('2d');
    fCtx.imageSmoothingEnabled = true;
    fCtx.imageSmoothingQuality = 'high';
    fCtx.drawImage(small, 0, 0, width, height);
    return fCtx.getImageData(0, 0, width, height);
  }

  /**
   * 非極大值抑制 (Non-Maximum Suppression, NMS) 邊緣細化算子
   * 沿梯度法線方向比較左右鄰近像素，僅保留局部梯度峰值脊線，將寬糊邊緣收束為 1~1.5px 極銳利動畫墨線！
   */
  function computeSharpNMSEdges(gxArr, gyArr, edges, width, height) {
    const nms = new Float32Array(width * height);
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const idx = row + x;
        const mag = edges[idx];
        if (mag < 20) continue;

        const gx = gxArr[idx];
        const gy = gyArr[idx];
        const absX = Math.abs(gx);
        const absY = Math.abs(gy);

        let n1 = 0, n2 = 0;
        if (absX > absY * 2.0) {
          // 水平梯度為主 -> 比較左右像素
          n1 = edges[idx - 1];
          n2 = edges[idx + 1];
        } else if (absY > absX * 2.0) {
          // 垂直梯度為主 -> 比較上下像素
          n1 = edges[idx - width];
          n2 = edges[idx + width];
        } else if ((gx > 0 && gy > 0) || (gx < 0 && gy < 0)) {
          // 主對角線方向
          n1 = edges[idx - width - 1];
          n2 = edges[idx + width + 1];
        } else {
          // 副對角線方向
          n1 = edges[idx - width + 1];
          n2 = edges[idx + width - 1];
        }

        // 僅保留梯度峰值脊線（允許極小容差以維持線條連續不斷裂）
        if (mag >= n1 * 0.92 && mag >= n2 * 0.92) {
          nms[idx] = mag;
        }
      }
    }
    return nms;
  }

  /**
   * 輔助算子：偵測「大面積同一顏色區域」與「人物臉部／膚色區域」之線條抑制遮罩 (0.0 ~ 1.0)
   * 目的：避免在日系漫畫風中，於人臉臉頰、額頭、衣服同色塊、牆面或天空等大面積同色區產生多餘雜亂黑線！
   * 原理：
   * 1. 比對像素與大範圍鄰域 (24px) 的正規化色度 (Normalized Chromaticity)，識別同色系大面積區塊（不受柔和光影明暗影響）。
   * 2. 結合平滑 YCbCr 人臉膚色偵測，保護臉部平滑度；同時檢測 2px 近鄰真實色差跳躍，確保眼睛、眉毛、眼鏡與外輪廓依然銳利描線！
   */
  function computeUniformColorSuppressionMap(cleanData, width, height) {
    const px = cleanData.data;
    const wideMean = createBlurredImageData(cleanData, width, height, 24, 0.3).data;

    // 建立平滑人臉／皮膚遮罩
    const rawSkin = new Uint8ClampedArray(px.length);
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      const skin =
        r > g && r > b && r > 50 && cb >= 75 && cb <= 129 && cr >= 131 && cr <= 177 ? 255 : 0;
      rawSkin[i] = skin;
      rawSkin[i + 1] = skin;
      rawSkin[i + 2] = skin;
      rawSkin[i + 3] = 255;
    }
    const smoothSkin = createBlurredImageData(
      new ImageData(rawSkin, width, height),
      width,
      height,
      10,
      0.35
    ).data;

    const total = width * height;
    const suppressMap = new Float32Array(total);
    const skinMap = new Float32Array(total);

    for (let y = 0; y < height; y++) {
      const yU = Math.max(0, y - 2);
      const yD = Math.min(height - 1, y + 2);
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const i = p * 4;
        const r = px[i], g = px[i + 1], b = px[i + 2];

        // 1. 與 24px 寬廣鄰域比較正規化色度 (R/Sum, G/Sum)，判定是否處於「大面積同一顏色區域」
        const sum = r + g + b + 1;
        const nr = r / sum, ng = g / sum;

        const wR = wideMean[i], wG = wideMean[i + 1], wB = wideMean[i + 2];
        const wSum = wR + wG + wB + 1;
        const wideChromaDiff = Math.hypot(nr - wR / wSum, ng - wG / wSum);

        // 2. 檢查上下左右 2px 處是否有「真實跨色塊邊界」（如眼珠、眉毛、髮際線、衣服領口）
        const xL = Math.max(0, x - 2);
        const xR = Math.min(width - 1, x + 2);
        const iL = (y * width + xL) * 4;
        const iR = (y * width + xR) * 4;
        const iU = (yU * width + x) * 4;
        const iD = (yD * width + x) * 4;

        const horizJump = Math.hypot(px[iR] - px[iL], px[iR + 1] - px[iL + 1], px[iR + 2] - px[iL + 2]);
        const vertJump = Math.hypot(px[iD] - px[iU], px[iD + 1] - px[iU + 1], px[iD + 2] - px[iU + 2]);
        const localColorJump = Math.max(horizJump, vertJump);

        const sumL = px[iL] + px[iL + 1] + px[iL + 2] + 1;
        const sumR = px[iR] + px[iR + 1] + px[iR + 2] + 1;
        const sumU = px[iU] + px[iU + 1] + px[iU + 2] + 1;
        const sumD = px[iD] + px[iD + 1] + px[iD + 2] + 1;
        const localChromaJump = Math.max(
          Math.hypot(px[iR] / sumR - px[iL] / sumL, px[iR + 1] / sumR - px[iL + 1] / sumL),
          Math.hypot(px[iD] / sumD - px[iU] / sumU, px[iD + 1] / sumD - px[iU + 1] / sumU)
        );

        // 大面積同色度分數：色度一致且無明顯異色邊界時趨近 1.0
        const sameColorScore =
          (1 - smoothstep(0.024, 0.055, wideChromaDiff)) *
          (1 - smoothstep(0.022, 0.050, localChromaJump));

        const skinW = smoothSkin[i] / 255;
        skinMap[p] = skinW;

        let suppress = Math.max(sameColorScore * 0.94, skinW * 0.96);

        // 若遇到高反差五官特徵或真實異色交界（如黑眼珠、眉毛、鏡框、外輪廓，色差跳躍 > 54），釋放抑制以確保主輪廓銳利！
        const trueBoundaryRelease = smoothstep(50, 84, localColorJump);
        suppress *= 1 - trueBoundaryRelease;

        suppressMap[p] = suppress;
      }
    }

    return { suppressMap, skinMap };
  }

  /**
   * 精確 1D 分離式高斯卷積算子 (Exact Separable Gaussian Convolution)
   */
  function convolveSeparableGaussian(rgbaArr, width, height, sigma = 1.6) {
    const radius = Math.max(2, Math.ceil(sigma * 3));
    const kernel = new Float32Array(radius * 2 + 1);
    let kSum = 0;
    for (let d = -radius; d <= radius; d++) {
      const w = Math.exp(-(d * d) / (2 * sigma * sigma));
      kernel[d + radius] = w;
      kSum += w;
    }
    for (let i = 0; i < kernel.length; i++) {
      kernel[i] /= kSum;
    }

    const temp = new Float32Array(rgbaArr.length);
    const out = new Uint8ClampedArray(rgbaArr.length);

    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        let rAcc = 0, gAcc = 0, bAcc = 0;
        for (let d = -radius; d <= radius; d++) {
          const sx = Math.max(0, Math.min(width - 1, x + d));
          const sIdx = (row + sx) * 4;
          const kw = kernel[d + radius];
          rAcc += rgbaArr[sIdx] * kw;
          gAcc += rgbaArr[sIdx + 1] * kw;
          bAcc += rgbaArr[sIdx + 2] * kw;
        }
        const oIdx = (row + x) * 4;
        temp[oIdx] = rAcc;
        temp[oIdx + 1] = gAcc;
        temp[oIdx + 2] = bAcc;
      }
    }

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let rAcc = 0, gAcc = 0, bAcc = 0;
        for (let d = -radius; d <= radius; d++) {
          const sy = Math.max(0, Math.min(height - 1, y + d));
          const sIdx = (sy * width + x) * 4;
          const kw = kernel[d + radius];
          rAcc += temp[sIdx] * kw;
          gAcc += temp[sIdx + 1] * kw;
          bAcc += temp[sIdx + 2] * kw;
        }
        const oIdx = (y * width + x) * 4;
        out[oIdx] = clampByte(rAcc);
        out[oIdx + 1] = clampByte(gAcc);
        out[oIdx + 2] = clampByte(bAcc);
        out[oIdx + 3] = 255;
      }
    }
    return out;
  }

  /**
   * 建立真實非週期性 2D 多重八度價值雜訊場 (2D Multi-Octave Fractal Value Noise)
   * 用途：
   * 1. 產生無任何人工網格條紋的真實 300g 冷壓水彩紙凹凸纖維高度場（供顏料沉澱 Granulation 與高光飛白使用）。
   * 2. 產生水份在棉紙毛細孔間自然擴散的有機雲團水漬邊緣與微流動位移場。
   */
  function sample2DValueNoise(x, y, scale, seedOffset) {
    const sx = x / scale;
    const sy = y / scale;
    const x0 = Math.floor(sx);
    const y0 = Math.floor(sy);
    const fx = sx - x0;
    const fy = sy - y0;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);

    const hash2D = (ix, iy) => {
      let h = (ix * 374761393 + iy * 668265263 + seedOffset * 1442695041) | 0;
      h = ((h ^ (h >>> 13)) * 1274126177) | 0;
      return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
    };

    const n00 = hash2D(x0, y0);
    const n10 = hash2D(x0 + 1, y0);
    const n01 = hash2D(x0, y0 + 1);
    const n11 = hash2D(x0 + 1, y0 + 1);

    const nx0 = n00 + (n10 - n00) * ux;
    const nx1 = n01 + (n11 - n01) * ux;
    return nx0 + (nx1 - nx0) * uy;
  }

  // ==========================================================================
  // 模組二：六大藝術風格核心轉換管線
  // ==========================================================================

  /**
   * 風格 1：💧 水彩風 (Master Hand-Painted Transparent Watercolor Synthesis)
   * 對照真實手繪水彩畫（人像、街景、花卉、湖畔）六大物理與美學特徵實作：
   * 1. 雙尺度主體保真與濕畫暈染：五官與關鍵結構採用精細筆觸保留神韻，髮絲、衣物、樹叢與背景採用大筆觸濕中濕暈開。
   * 2. 毛細水份有機流動 (Capillary Wet Wobble)：打破照片生硬直線，讓色塊邊緣呈現水份在紙張纖維滲透的自然不規則水韻。
   * 3. 透明水彩紙白留白與飛白 (Paper Reserve & Dry-Brush Sparkle)：高光處直接透出暖白水彩紙底色，不覆蓋死白顏料；
   *    畫面外圍與淺色背景自然化為有機雲朵狀水漬邊緣消融於畫紙，並點綴細微水彩噴點。
   * 4. 水漬邊線 (Cauliflower Watermark Rim)：於濕畫色塊交界與外圍水漬邊緣形成清透有色顏料濃縮水痕。
   * 5. 顏料沉澱顆粒感 (Pigment Granulation)：中暗部（如深藍毛衣、遠山樹影）顏料自然沉澱於冷壓水彩紙凹谷肌理。
   * 6. 清淡 2B 鉛筆起稿細線 (Delicate Graphite Underdrawing)：僅於關鍵輪廓與五官保留隨紙紋斷續的淡雅鉛筆手繪起稿線。
   */
  async function stylizeWatercolor(srcData, width, height, onProgress) {
    onProgress('生成 300g 冷壓水彩紙纖維高度場與主體焦點分佈...', 18);
    await yieldToUI();

    const total = width * height;
    const sPx = srcData.data;

    // 1. 建立雙尺度 Kuwahara 水彩筆觸層：
    //    fineBrush (R=2)：保留人像眼神、鼻唇、船隻與街道建築的靈動精準細節
    //    broadWash (R=5)：營造頭髮暗部、衣物皺摺、樹林花叢與背景的大塊面濕畫水彩筆觸
    const fineBrush = applyFastKuwaharaFilter(srcData, width, height, 2);
    const broadRadius = Math.max(4, Math.min(6, Math.round(Math.max(width, height) / 160)));
    const broadWash1 = applyFastKuwaharaFilter(fineBrush, width, height, broadRadius);
    const broadWash = createBlurredImageData(broadWash1, width, height, 2.2, 0.85);

    onProgress('模擬毛細水份濕中濕擴散與主體焦點融合...', 42);
    await yieldToUI();

    // 2. 計算「主體細節焦點遮罩 (focusMap)」與清淡鉛筆起稿線來源
    const { lum: fineLum, edges: fineEdges, gxArr, gyArr } = computeSobelGradients(fineBrush, width, height);
    const nmsPencil = computeSharpNMSEdges(gxArr, gyArr, fineEdges, width, height);

    // 將邊緣密度與膚色區域平滑聚合，識別出需要細膩刻畫的主體核心（如五官、花瓣中心、建築主結構）
    const focusRaw = new Uint8ClampedArray(total * 4);
    for (let p = 0, i = 0; p < total; p++, i += 4) {
      const r = sPx[i], g = sPx[i + 1], b = sPx[i + 2];
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      const isSkin = r > g && r > b && r > 55 && cb >= 75 && cb <= 129 && cr >= 131 && cr <= 177 ? 1 : 0;
      const eScore = Math.min(1, fineEdges[p] / 135);
      const fVal = clampByte(Math.min(1, eScore * 0.8 + isSkin * 0.65) * 255);
      focusRaw[i] = fVal;
      focusRaw[i + 1] = fVal;
      focusRaw[i + 2] = fVal;
      focusRaw[i + 3] = 255;
    }

    const focusBlur = createBlurredImageData(
      new ImageData(focusRaw, width, height),
      width,
      height,
      18,
      0.35
    ).data;

    // 3. 預計算真實 2D 冷壓棉紙纖維高度場 (paperField) 與毛細水份微流動後的濕畫圖層 (wobbledWash)
    const paperField = new Float32Array(total);
    const wobbledWash = new Uint8ClampedArray(total * 4);
    const fPx = fineBrush.data;
    const bPx = broadWash.data;

    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const p = row + x;
        const i = p * 4;

        // 三層不同空間頻率的 2D 非週期棉紙凹凸紋理（完全無條紋網格感！）
        const coarseGrain = sample2DValueNoise(x, y, 16.0, 11);
        const medGrain = sample2DValueNoise(x, y, 5.2, 37);
        const microTooth = sample2DValueNoise(x, y, 1.9, 73);
        paperField[p] = coarseGrain * 0.25 + medGrain * 0.45 + microTooth * 0.30;

        // 毛細水份流動位移：主體五官處位移極小保持精準，外圍頭髮／樹葉／背景處自然水暈搖曳！
        const focusW = focusBlur[i] / 255;
        const wobbleAmp = (1 - focusW * 0.78) * 3.8;
        const wx = (sample2DValueNoise(x, y, 13.5, 101) - 0.5) * 2 * wobbleAmp;
        const wy = (sample2DValueNoise(x, y, 13.5, 199) - 0.5) * 2 * wobbleAmp;

        const sx = Math.max(0, Math.min(width - 1, Math.round(x + wx)));
        const sy = Math.max(0, Math.min(height - 1, Math.round(y + wy)));
        const sIdx = (sy * width + sx) * 4;

        // 主體細節區融合精細筆觸 (fineBrush)，背景與大色塊採用濕畫大筆觸 (broadWash)
        const detailKeep = Math.min(0.88, focusW * 0.92);
        wobbledWash[i] = bPx[sIdx] * (1 - detailKeep) + fPx[sIdx] * detailKeep;
        wobbledWash[i + 1] = bPx[sIdx + 1] * (1 - detailKeep) + fPx[sIdx + 1] * detailKeep;
        wobbledWash[i + 2] = bPx[sIdx + 2] * (1 - detailKeep) + fPx[sIdx + 2] * detailKeep;
        wobbledWash[i + 3] = 255;
      }
    }

    onProgress('計算濕畫水漬水痕邊界、高光飛白留白與顏料沉澱顆粒...', 72);
    await yieldToUI();

    // 4. 偵測濕畫色塊交界，模擬水彩乾燥時的「水漬邊線 (Cauliflower Watermark Rim)」
    const { edges: washEdges } = computeSobelGradients(
      new ImageData(wobbledWash, width, height),
      width,
      height
    );
    const diffusedWash = convolveSeparableGaussian(wobbledWash, width, height, 1.6);

    // 暖象牙 300g 手工水彩紙原色（所有留白與透明疊色的發光基底）
    const paperR = 248, paperG = 245, paperB = 237;
    const out = new Uint8ClampedArray(total * 4);
    const minDim = Math.min(width, height);

    for (let y = 0; y < height; y++) {
      const row = y * width;

      for (let x = 0; x < width; x++) {
        const p = row + x;
        const i = p * 4;
        const pH = paperField[p]; // 0(紙谷：易積存顏料) ~ 1(紙峰：易乾筆飛白與沾附鉛筆)
        const focusW = focusBlur[i] / 255;

        // (a) 濕畫交界微融合與水漬濃縮強度 (Cauliflower Pigment Rim)
        const wEdge = smoothstep(22, 105, washEdges[p]);
        const wetBleed = wEdge * 0.36;

        let r = wobbledWash[i] * (1 - wetBleed) + diffusedWash[i] * wetBleed;
        let g = wobbledWash[i + 1] * (1 - wetBleed) + diffusedWash[i + 1] * wetBleed;
        let b = wobbledWash[i + 2] * (1 - wetBleed) + diffusedWash[i + 2] * wetBleed;

        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const normLum = lum / 255;

        // (b) 透明水彩色彩美學：
        //     - 保持中暗部清透飽滿的色度（如參考圖 2, 4, 7 的深靛藍毛衣與秀髮、圖 8 的紫藍繡球花）
        //     - 陰影與淺冷灰區注入透明水彩特有的「群青／薰衣草冷紫藍韻味」（如參考圖 5 白衣折皺與圖 10 路面樹影）
        const avg = (r + g + b) / 3;
        const watercolorSat = 1.18;
        r = avg + (r - avg) * watercolorSat;
        g = avg + (g - avg) * watercolorSat;
        b = avg + (b - avg) * watercolorSat;

        const shadowCool = Math.pow(1 - normLum, 1.45) * (1 - normLum * 0.5);
        r += shadowCool * 4;
        g += shadowCool * 6;
        b += shadowCool * 18; // 暗部透明群青紫藍水彩底韻，避免死灰混濁

        // (c) 顏料沉澱顆粒感 (Pigment Granulation)：
        //     在中等至深色水彩渲染區，重顏料微粒沉澱於棉紙凹谷 (pH < 0.5)，紙峰則較清透！
        const granulationMask = (1 - Math.abs(normLum - 0.42) * 1.45);
        if (granulationMask > 0) {
          const valleyDepth = (0.5 - pH) * 28 * granulationMask;
          r -= valleyDepth * 0.92;
          g -= valleyDepth * 0.95;
          b -= valleyDepth * 0.85;
        }

        // (d) 水漬水痕邊界濃縮 (Cauliflower Edge Darkening — 依原色加深，絕非黑線！)
        if (wEdge > 0.04) {
          const rim = wEdge * 0.17;
          const cAvg = (r + g + b) / 3;
          r = (cAvg + (r - cAvg) * (1 + rim * 1.1)) * (1 - rim);
          g = (cAvg + (g - cAvg) * (1 + rim * 1.1)) * (1 - rim);
          b = (cAvg + (b - cAvg) * (1 + rim * 1.1)) * (1 - rim);
        }

        // (e) 透明水彩「高光飛白留白 (Paper Reserve & Dry-Brush Skipping)」：
        //     真實水彩高光不塗白顏料，而是直接留出紙白！結合紙峰高度 pH 產生自然的乾筆飛白過渡（如圖 1 水面波光與圖 4 臉龐受光面）
        const highlightPaperMix = smoothstep(196, 246, lum + (pH - 0.45) * 26);

        // (f) 畫面極外緣細緻水彩毛邊留白 (Subtle Deckle-Edge Wet Border)：
        //     僅於距離畫布最外圍約 2%~4% 的極窄邊緣產生自然不規則水彩收筆毛邊與微水漬線，保留絕大部分完整畫面內容！
        const marginPx = Math.min(x, width - 1 - x, y, height - 1 - y);
        const normMargin = marginPx / (minDim * 0.055);
        const cloudNoise =
          sample2DValueNoise(x, y, minDim * 0.09, 311) * 0.6 +
          sample2DValueNoise(x, y, minDim * 0.032, 419) * 0.4;

        const washField = normMargin + (cloudNoise - 0.45) * 0.48 + focusW * 0.65;
        const outerPaperFade = (1 - smoothstep(0.18, 0.42, washField)) * 0.88;

        // 在外緣水彩收筆交界處保留極細緻的淡淡水漬濃縮邊線
        const puddleRim =
          smoothstep(0.30, 0.42, washField) * (1 - smoothstep(0.42, 0.56, washField)) * (1 - outerPaperFade);
        if (puddleRim > 0.01) {
          const pr = puddleRim * 0.18;
          r *= 1 - pr;
          g *= 1 - pr;
          b *= 1 - pr * 0.88;
        }

        // 合併「高光留白」與「外圍畫幅水漬留白」，與暖象牙水彩紙基底進行透明水彩疊合
        // 一般中暗部亦保留 10% 透明水彩紙底透光感
        const baseTranslucency = 0.09 + normLum * 0.08;
        const totalPaperReveal = Math.min(
          1.0,
          Math.max(baseTranslucency, highlightPaperMix * 0.88, outerPaperFade)
        );

        // 水彩紙本身的細膩棉紙明暗立體紙紋
        const rawPaperShade = (pH - 0.5) * 9.5;
        const pR = clampByte(paperR + rawPaperShade);
        const pG = clampByte(paperG + rawPaperShade);
        const pB = clampByte(paperB + rawPaperShade * 0.9);

        r = r * (1 - totalPaperReveal) + pR * totalPaperReveal;
        g = g * (1 - totalPaperReveal) + pG * totalPaperReveal;
        b = b * (1 - totalPaperReveal) + pB * totalPaperReveal;

        // (g) 清淡 2B 鉛筆手繪起稿細線 (Delicate Graphite Pencil Underdrawing)：
        //     如同附圖 2, 3, 4, 5, 6, 7, 9, 10：僅於五官、髮絲與主結構邊緣浮現清淡暖灰褐鉛筆線，且鉛筆只擦過紙峰 (pH > 0.36) 呈現真實手繪斷續紙感！
        const pencilScore = nmsPencil[p] * (1 - outerPaperFade);
        if (pencilScore > 58 && pH > 0.34) {
          const paperCatch = smoothstep(0.34, 0.75, pH);
          const pencilAlpha = Math.min(0.42, ((pencilScore - 58) / 135) * paperCatch);
          // 溫暖石墨褐鉛筆色 (#4c433c)，清淡自然絕非生硬黑線
          r = r * (1 - pencilAlpha) + 76 * pencilAlpha;
          g = g * (1 - pencilAlpha) + 67 * pencilAlpha;
          b = b * (1 - pencilAlpha) + 60 * pencilAlpha;
        }

        out[i] = clampByte(r);
        out[i + 1] = clampByte(g);
        out[i + 2] = clampByte(b);
        out[i + 3] = 255;
      }
    }

    // 5. 點綴極少量手繪水彩自然噴濺小水滴 (Delicate Artist Watercolor Splatters，如附圖 4 與附圖 7 外圍留白處)
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = width;
    finalCanvas.height = height;
    const fCtx = finalCanvas.getContext('2d');
    fCtx.putImageData(new ImageData(out, width, height), 0, 0);

    let dropSeed = 202507;
    const nextRand = () => {
      dropSeed = (dropSeed * 1664525 + 1013904223) % 4294967296;
      return dropSeed / 4294967296;
    };

    const dropCount = 8;
    for (let d = 0; d < dropCount; d++) {
      // 僅於極靠近畫框最外緣收筆處點綴極少量微小水彩噴點
      const angle = nextRand() * Math.PI * 2;
      const radRatio = 0.44 + nextRand() * 0.05;
      const dx = Math.round(width * 0.5 + Math.cos(angle) * width * radRatio);
      const dy = Math.round(height * 0.5 + Math.sin(angle) * height * radRatio);
      if (dx < 6 || dx >= width - 6 || dy < 6 || dy >= height - 6) continue;

      // 向畫面內側偏移取樣主色調，使噴點顏色與鄰近水彩渲染色自然呼應
      const sampleX = Math.round(dx * 0.82 + width * 0.09);
      const sampleY = Math.round(dy * 0.82 + height * 0.09);
      const sIdx = (sampleY * width + sampleX) * 4;
      const sr = wobbledWash[sIdx], sg = wobbledWash[sIdx + 1], sb = wobbledWash[sIdx + 2];
      const sLum = 0.299 * sr + 0.587 * sg + 0.114 * sb;
      if (sLum > 225) continue; // 避免噴白點看不見

      const dropR = 1.6 + nextRand() * 3.4;
      const alpha = 0.22 + nextRand() * 0.24;

      fCtx.save();
      fCtx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${alpha.toFixed(2)})`;
      fCtx.strokeStyle = `rgba(${clampByte(sr * 0.78)}, ${clampByte(sg * 0.78)}, ${clampByte(sb * 0.82)}, ${(alpha * 0.85).toFixed(2)})`;
      fCtx.lineWidth = 0.7;
      fCtx.beginPath();
      fCtx.ellipse(dx, dy, dropR, dropR * (0.78 + nextRand() * 0.35), nextRand() * Math.PI, 0, Math.PI * 2);
      fCtx.fill();
      fCtx.stroke(); // 水滴外圈微深水漬邊
      fCtx.restore();
    }

    return fCtx.getImageData(0, 0, width, height);
  }

  /**
   * 輕量分離式雙邊保邊平滑濾波 (Light Edge-Preserving Bilateral Blur)
   * 用於黑白漫畫風預處理：自動濾除草地細碎雜草噪點與感光雜訊，但完整保留草地與道路交界、
   * 錐形樹外輪廓、娃娃五官與衣服字樣等真實結構邊界！
   */
  function applyLightBilateralBlur(srcData, width, height, radius = 3, sigmaRange = 26) {
    const sigmaSpace = radius * 0.85;
    const spatialLUT = new Float32Array(radius + 1);
    for (let d = 0; d <= radius; d++) {
      spatialLUT[d] = Math.exp(-(d * d) / (2 * sigmaSpace * sigmaSpace));
    }

    const rangeLUT = new Float32Array(766);
    const rangeDenom = 2 * sigmaRange * sigmaRange * 3;
    for (let diff = 0; diff <= 765; diff++) {
      rangeLUT[diff] = Math.exp(-(diff * diff) / rangeDenom);
    }

    const src = srcData.data;
    const temp = new Uint8ClampedArray(src.length);
    const out = new Uint8ClampedArray(src.length);

    for (let y = 0; y < height; y++) {
      const rowOffset = y * width;
      for (let x = 0; x < width; x++) {
        const cIdx = (rowOffset + x) * 4;
        const cR = src[cIdx], cG = src[cIdx + 1], cB = src[cIdx + 2];
        let sumW = 0, sumR = 0, sumG = 0, sumB = 0;
        const x0 = Math.max(0, x - radius);
        const x1 = Math.min(width - 1, x + radius);

        for (let nx = x0; nx <= x1; nx++) {
          const nIdx = (rowOffset + nx) * 4;
          const nR = src[nIdx], nG = src[nIdx + 1], nB = src[nIdx + 2];
          const diff = Math.abs(nR - cR) + Math.abs(nG - cG) + Math.abs(nB - cB);
          const w = spatialLUT[Math.abs(nx - x)] * rangeLUT[diff];
          sumW += w;
          sumR += nR * w;
          sumG += nG * w;
          sumB += nB * w;
        }
        temp[cIdx] = sumR / sumW;
        temp[cIdx + 1] = sumG / sumW;
        temp[cIdx + 2] = sumB / sumW;
        temp[cIdx + 3] = 255;
      }
    }

    for (let y = 0; y < height; y++) {
      const y0 = Math.max(0, y - radius);
      const y1 = Math.min(height - 1, y + radius);
      for (let x = 0; x < width; x++) {
        const cIdx = (y * width + x) * 4;
        const cR = temp[cIdx], cG = temp[cIdx + 1], cB = temp[cIdx + 2];
        let sumW = 0, sumR = 0, sumG = 0, sumB = 0;

        for (let ny = y0; ny <= y1; ny++) {
          const nIdx = (ny * width + x) * 4;
          const nR = temp[nIdx], nG = temp[nIdx + 1], nB = temp[nIdx + 2];
          const diff = Math.abs(nR - cR) + Math.abs(nG - cG) + Math.abs(nB - cB);
          const w = spatialLUT[Math.abs(ny - y)] * rangeLUT[diff];
          sumW += w;
          sumR += nR * w;
          sumG += nG * w;
          sumB += nB * w;
        }
        out[cIdx] = sumR / sumW;
        out[cIdx + 1] = sumG / sumW;
        out[cIdx + 2] = sumB / sumW;
        out[cIdx + 3] = 255;
      }
    }

    return new ImageData(out, width, height);
  }

  /**
   * 多通道色彩＋明度向量 Sobel 梯度算子 (Chromatic + Luminance Vector Sobel)
   * 解決傳統純灰階 Sobel 在「等亮度異色交界（如翠綠草地與淺灰道路交界）」偵測不到輪廓的盲點！
   */
  function computeChromaticSobelGradients(srcData, width, height) {
    const px = srcData.data;
    const total = width * height;
    const lum = new Float32Array(total);
    for (let i = 0, p = 0; i < px.length; i += 4, p++) {
      lum[p] = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    }

    const edges = new Float32Array(total);
    const gxArr = new Float32Array(total);
    const gyArr = new Float32Array(total);

    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      const rU = (y - 1) * width;
      const rD = (y + 1) * width;

      for (let x = 1; x < width - 1; x++) {
        const p = row + x;

        // 明度梯度
        const lGx =
          -lum[rU + x - 1] + lum[rU + x + 1] -
          2 * lum[row + x - 1] + 2 * lum[row + x + 1] -
          lum[rD + x - 1] + lum[rD + x + 1];
        const lGy =
          -lum[rU + x - 1] - 2 * lum[rU + x] - lum[rU + x + 1] +
          lum[rD + x - 1] + 2 * lum[rD + x] + lum[rD + x + 1];
        const lumMag = Math.hypot(lGx, lGy);

        // RGB 三通道向量梯度（確保草地綠與道路灰即使明度相近也能精準抽出交界輪廓！）
        let maxChanMag = lumMag;
        let bestGx = lGx;
        let bestGy = lGy;

        for (let c = 0; c < 3; c++) {
          const tl = px[(rU + x - 1) * 4 + c];
          const tc = px[(rU + x) * 4 + c];
          const tr = px[(rU + x + 1) * 4 + c];
          const ml = px[(row + x - 1) * 4 + c];
          const mr = px[(row + x + 1) * 4 + c];
          const bl = px[(rD + x - 1) * 4 + c];
          const bc = px[(rD + x) * 4 + c];
          const br = px[(rD + x + 1) * 4 + c];

          const cgx = -tl + tr - 2 * ml + 2 * mr - bl + br;
          const cgy = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const cMag = Math.hypot(cgx, cgy) * 0.82;
          if (cMag > maxChanMag) {
            maxChanMag = cMag;
            bestGx = cgx;
            bestGy = cgy;
          }
        }

        gxArr[p] = bestGx;
        gyArr[p] = bestGy;
        edges[p] = maxChanMag;
      }
    }

    return { lum, edges, gxArr, gyArr };
  }

  /**
   * 風格 2：💥 黑白漫畫風 (4-Level Grayscale + Dynamic Fine 45° Halftone + Multi-Scale Fine Lineart)
   * 核心演算法架構：
   * 1. 局部對比度增強 (Multi-Scale Local Contrast) ＋ 四階灰階分層：
   *    - 最亮區（亮度 > 82%）：純白紙色 (#FFFFFF)，如天空、盤子高光。
   *    - 中亮區（亮度 52% ~ 82%）：極細高頻低密度（15%~25%）淺灰網點與淡灰底調，清晰區隔道路、淺色草地與亮部層次。
   *    - 中暗區（亮度 25% ~ 52%）：高頻細緻 45° 圓形半色調網點（間距縮小至 3.1px、半徑隨亮度動態連續縮放），完整保留背景、草地陰影與頭髮層次。
   *    - 最暗區（亮度 < 25%）：純黑漫畫墨水 (#1A1A1A)，僅用於深影、眼珠與最暗處。
   * 2. 多層次細緻線稿（1~1.5px 俐落漫畫墨線）：
   *    先做輕微雙邊保邊平滑濾除細碎雜草噪點，再結合「色彩/明度向量 NMS 細化 Sobel」與「精細 DoG 高斯差分」，
   *    完整保留草地與道路交界線、錐形樹輪廓、娃娃五官與衣服字樣！
   */
  async function stylizeManga(srcData, width, height, onProgress) {
    onProgress('執行輕微雙邊保邊平滑，濾除雜草微噪並保留結構輪廓...', 24);
    await yieldToUI();

    const total = width * height;
    // 1. 輕微雙邊保邊平滑 (radius=3, sigmaRange=25)：撫平草地細碎單葉雜訊，同時 100% 鎖住道路交界、樹形、五官與字樣邊緣！
    const smoothBase = applyLightBilateralBlur(srcData, width, height, 3, 25);
    const smPx = smoothBase.data;

    onProgress('執行局部對比度增強 (Local Contrast) 與多層次細線偵測...', 54);
    await yieldToUI();

    // 2. 計算正色性灰階 (Orthochromatic Grayscale)：微幅區隔植物綠意與中性灰色道路的色階，避免草地與道路灰階重疊！
    const baseGray = new Float32Array(total);
    const grayRgba = new Uint8ClampedArray(total * 4);

    for (let p = 0, i = 0; p < total; p++, i += 4) {
      const r = smPx[i], g = smPx[i + 1], b = smPx[i + 2];
      let lum = 0.299 * r + 0.587 * g + 0.114 * b;

      // 漫畫分色濾鏡效應：翠綠草地與樹葉微幅壓深色階，與淺灰／暖色道路拉開天然明暗層次！
      const greenExcess = g - Math.max(r, b);
      if (greenExcess > 4) {
        lum -= Math.min(22, greenExcess * 0.34);
      }

      const gByte = clampByte(lum);
      baseGray[p] = gByte;
      grayRgba[i] = gByte;
      grayRgba[i + 1] = gByte;
      grayRgba[i + 2] = gByte;
      grayRgba[i + 3] = 255;
    }

    // 3. 多尺度局部對比度增強 (Local Contrast Enhancement / CLAHE 近似)：
    //    強化局部色塊之間的明暗區隔，確保亮度相近的草地、石板路、衣物皺摺與背景皆有豐富四階層次！
    const grayImg = new ImageData(grayRgba, width, height);
    const localMeanWide = createBlurredImageData(grayImg, width, height, 26, 0.35).data;
    const localMeanMed = createBlurredImageData(grayImg, width, height, 7, 0.6).data;

    // 4. 線稿偵測雙引擎（維持 1 ~ 1.5px 細緻俐落漫畫墨線）：
    //    (a) 色彩＋明度向量 Sobel 搭配 NMS 非極大值抑制（精準捕捉草地與道路交界、錐形樹與大輪廓，線寬嚴格收束於 1~1.5px）
    const { edges: chromaEdges, gxArr, gyArr } = computeChromaticSobelGradients(smoothBase, width, height);
    const nmsContour = computeSharpNMSEdges(gxArr, gyArr, chromaEdges, width, height);

    //    (b) 精細尺度高斯差分 DoG (σ1 ≈ 0.8px vs σ2 = 2.0px)：專門精準擷取娃娃五官、衣服字樣與細部紋理線！
    const dogFine = convolveSeparableGaussian(smPx, width, height, 0.8);
    const dogBroad = convolveSeparableGaussian(smPx, width, height, 2.1);

    onProgress('繪製四階灰階分層與動態高頻細緻 45° 漫畫網點...', 82);
    await yieldToUI();

    const out = new Uint8ClampedArray(total * 4);
    const cos45 = Math.SQRT1_2;
    const sin45 = Math.SQRT1_2;

    // 高頻率日系漫畫雜誌精緻網點間距（3.15px 極細網格，圓點半徑依灰階動態連續變化，絕不產生粗糙大格紋！）
    const PITCH_LIGHT = 3.3; // 中亮區極細網點週期 (px)
    const PITCH_DARK = 3.1;  // 中暗區高頻細網點週期 (px)

    // 色彩定義：最亮區純白 #FFFFFF (255) 與最暗區純黑墨水 #1A1A1A (26)
    const PAPER_WHITE = 255;
    const INK_BLACK = 26;

    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const p = row + x;
        const i = p * 4;

        // --- A. 計算局部對比增強後的正規化亮度 normL (0.0 ~ 1.0) ---
        const g0 = baseGray[p];
        const mWide = localMeanWide[i];
        const mMed = localMeanMed[i];
        const enhancedLum = clampByte(g0 + (g0 - mWide) * 0.48 + (g0 - mMed) * 0.20);
        const normL = enhancedLum / 255;

        // --- B. 四階灰階分層 ＋ 動態半徑次像素抗鋸齒 45° 圓形半色調網點 ---
        let toneGray = PAPER_WHITE;

        if (normL > 0.82) {
          // 【第 1 階：最亮高光區 (> 82%)】純白紙色 #FFFFFF（天空、盤子亮面）
          toneGray = PAPER_WHITE;
        } else if (normL >= 0.52) {
          // 【第 2 階：中亮淺灰區 (52% ~ 82%)】極細低密度 (15% ~ 25%) 淺灰網點 ＋ 極淡柔灰層次（呈現道路、淺色草地與物體亮面）
          const u = (x * cos45 - y * sin45) / PITCH_LIGHT;
          const v = (x * sin45 + y * cos45) / PITCH_LIGHT;
          const du = u - Math.round(u);
          const dv = v - Math.round(v);
          const distPx = Math.hypot(du, dv) * PITCH_LIGHT;

          // 隨亮度由 82% 降至 52%，網點面積密度由 13% 平滑遞增至 25%
          const tLight = (0.82 - normL) / 0.30; // 0.0 (亮) -> 1.0 (接近 52%)
          const dotAreaFraction = 0.13 + tLight * 0.12;
          const dotRadius = PITCH_LIGHT * Math.sqrt(dotAreaFraction / Math.PI);

          // 次像素抗鋸齒圓點覆蓋率，搭配極淡 #EFEFEF ~ #E4E4E4 淺底調讓淺灰區塊溫潤細膩不刺眼
          const dotCov = 1 - smoothstep(dotRadius - 0.45, dotRadius + 0.45, distPx);
          const baseLightTint = 247 - tLight * 13; // #F7F7F7 -> #EAEAEA
          toneGray = baseLightTint * (1 - dotCov * 0.68) + INK_BLACK * (dotCov * 0.68);
        } else if (normL >= 0.25) {
          // 【第 3 階：中暗中灰區 (25% ~ 52%)】高頻細緻 45° 半色調網點，半徑隨灰階亮度動態連續放大！
          const u = (x * cos45 - y * sin45) / PITCH_DARK;
          const v = (x * sin45 + y * cos45) / PITCH_DARK;
          const du = u - Math.round(u);
          const dv = v - Math.round(v);
          const distPx = Math.hypot(du, dv) * PITCH_DARK;

          // 隨亮度由 52% 降至 25%，網點覆蓋率由 28% 動態增長至 78%（越暗點越大、越亮點越小）
          const tMid = (0.52 - normL) / 0.27; // 0.0 (52%) -> 1.0 (25%)
          const dotAreaFraction = 0.28 + tMid * 0.50;
          const dotRadius = PITCH_DARK * Math.sqrt(dotAreaFraction / Math.PI);

          const dotCov = 1 - smoothstep(dotRadius - 0.48, dotRadius + 0.48, distPx);
          toneGray = PAPER_WHITE * (1 - dotCov) + INK_BLACK * dotCov;
        } else {
          // 【第 4 階：最暗深影區 (< 25%)】純黑漫畫墨水 #1A1A1A（眼珠、深影、髮絲最暗處）
          toneGray = INK_BLACK;
        }

        // --- C. 多層次細緻漫畫線稿疊合（1 ~ 1.5px 俐落墨線） ---
        // 1. NMS 細化後的色彩/明度輪廓線（草地與道路交界、錐形樹外輪廓、主體邊界）
        const nmsVal = nmsContour[p];
        const contourInk = nmsVal > 42 ? Math.min(0.95, (nmsVal - 42) / 46) : 0;

        // 2. 精細 DoG 高斯差分線（娃娃五官、衣服字樣、細膩結構線）
        const lumFine = 0.299 * dogFine[i] + 0.587 * dogFine[i + 1] + 0.114 * dogFine[i + 2];
        const lumBroad = 0.299 * dogBroad[i] + 0.587 * dogBroad[i + 1] + 0.114 * dogBroad[i + 2];
        const dogDiff = lumBroad - lumFine; // 正值代表細部暗線筆畫（如字樣與五官線條）
        const dogInk = dogDiff > 4.2 ? Math.min(0.92, (dogDiff - 4.2) / 8.5) : 0;

        const lineAlpha = Math.max(contourInk, dogInk);
        const finalGray = clampByte(toneGray * (1 - lineAlpha) + INK_BLACK * lineAlpha);

        out[i] = finalGray;
        out[i + 1] = finalGray;
        out[i + 2] = finalGray;
        out[i + 3] = 255;
      }
    }

    return new ImageData(out, width, height);
  }

  /**
   * 風格 3：🎞️ 90年代復古港風 (恢復初版經典王家衛電影質感)
   * 技術組合：王家衛青橙色調矩陣 ＋ 適度柔焦高光紅暈 (Halation) ＋ 自然暗角與 35mm 膠片顆粒
   */
  async function stylizeHK90s(srcData, width, height, onProgress) {
    onProgress('萃取高光區域並運算柔焦底片紅暈 (Halation)...', 36);
    await yieldToUI();

    const blurData = createBlurredImageData(state.sourceCanvas, width, height, 18, 0.45);

    onProgress('套用王家衛電影青綠／暖橙色調矩陣與 35mm 膠片顆粒...', 74);
    await yieldToUI();

    const src = srcData.data;
    const blur = blurData.data;
    const out = new Uint8ClampedArray(src.length);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const maxDist = Math.hypot(cx, cy);
    let grainSeed = 901994;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const shiftX = Math.min(width - 1, x + 3);
        const shiftIdx = (y * width + shiftX) * 4;

        const rIn = src[i] * 0.86 + src[shiftIdx] * 0.14;
        const gIn = src[i + 1] * 0.88 + src[shiftIdx + 1] * 0.12;
        const bIn = src[i + 2] * 0.90 + src[shiftIdx + 2] * 0.10;

        const contrast = 1.16;
        let r = (rIn - 128) * contrast + 128;
        let g = (gIn - 128) * contrast + 128;
        let b = (bIn - 128) * contrast + 128;

        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const normLum = Math.max(0, Math.min(1, lum / 255));

        // 暗部祖母綠／冷青色調
        const shadowW = Math.pow(1 - normLum, 1.45);
        r -= shadowW * 34;
        g += shadowW * 24;
        b += shadowW * 20;

        // 亮部鎢絲燈暖琥珀金橙色
        const warmW = Math.pow(normLum, 1.15);
        r += warmW * 44;
        g += warmW * 16;
        b -= warmW * 36;

        // 柔焦高光紅暈擴散 (Film Halation)
        const bLum = 0.299 * blur[i] + 0.587 * blur[i + 1] + 0.114 * blur[i + 2];
        if (bLum > 125) {
          const bloomStrength = ((bLum - 125) / 130) * 0.62;
          r += blur[i] * bloomStrength * 0.85;
          g += blur[i + 1] * bloomStrength * 0.48;
          b += blur[i + 2] * bloomStrength * 0.16;
        }

        // 自然寬銀幕橢圓暗角
        const dx = (x - cx) * 1.05;
        const dy = (y - cy) * 1.22;
        const distRatio = Math.hypot(dx, dy) / maxDist;
        const vignette = 1 - Math.pow(distRatio, 2.3) * 0.54;
        r *= vignette;
        g *= vignette;
        b *= vignette;

        r = Math.max(14, r);
        g = Math.max(24, g);
        b = Math.max(23, b);

        // 經典細膩 35mm 中間調銀鹽顆粒
        grainSeed = (grainSeed * 1664525 + 1013904223) & 0xffffffff;
        const randUnit = ((grainSeed >>> 8) & 0xffff) / 65535 - 0.5;
        const midtoneMask = 1 - Math.abs(normLum - 0.5) * 1.1;
        const grain = randUnit * 32 * midtoneMask;

        out[i] = clampByte(r + grain * 1.08);
        out[i + 1] = clampByte(g + grain * 0.98);
        out[i + 2] = clampByte(b + grain * 0.88);
        out[i + 3] = 255;
      }
    }

    return new ImageData(out, width, height);
  }

  /**
   * 風格 4：🎨 厚塗油畫風 (Long Sweeping Streamline Impasto Oil Painting)
   * 核心特色：
   * 1. 修長流暢的律動油畫長筆觸 (Streamline Ribbon Strokes, 42px ~ 88px 長度)：
   *    沿平滑結構等高切線流場逐步積分推進，完全消除短小點狀顆粒的不適感，呈現優雅奔放的梵谷／薩金特式長筆觸！
   * 2. 真實油畫豬鬃刷毛肌理與厚塗光澤：每道長曲線筆觸內含多股平行刷毛亮紋與油彩微高光脊線。
   * 3. 高對比與濃烈色彩：強化明暗戲劇張力與濃郁油畫顏料彩度，並以修長流線分色筆觸交織印象派色彩震動感。
   */
  async function stylizeImpasto(srcData, width, height, onProgress) {
    onProgress('調配高對比濃烈油畫顏料基底與平滑流線向量場...', 22);
    await yieldToUI();

    // 1. 以較大範圍 (16px) 建立絲滑連續的結構等高切線流場，確保長筆觸轉折柔順優美不雜亂！
    const flowRef = createBlurredImageData(srcData, width, height, 16, 0.4);
    const { edges: flowMag, gxArr, gyArr } = computeSobelGradients(flowRef, width, height);

    // 2. 建立高對比與濃烈色彩油彩底色層 (Rich Pigment Underpainting)
    const oilBase = applyFastKuwaharaFilter(srcData, width, height, 3);
    const bPx = oilBase.data;

    for (let i = 0; i < bPx.length; i += 4) {
      let r = bPx[i], g = bPx[i + 1], b = bPx[i + 2];

      const applyContrast = (v) => {
        let t = v / 255;
        t = t < 0.5 ? 2.22 * Math.pow(t, 2.05) : 1 - Math.pow(-2 * t + 2, 2.05) / 2;
        return Math.max(0, Math.min(255, t * 255));
      };
      r = applyContrast(r);
      g = applyContrast(g);
      b = applyContrast(b);

      const avg = (r + g + b) / 3;
      const sat = 1.74;
      r = avg + (r - avg) * sat;
      g = avg + (g - avg) * sat;
      b = avg + (b - avg) * sat;

      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < 115) {
        const sw = (115 - lum) / 115;
        r -= sw * 10;
        g -= sw * 8;
        b += sw * 26;
      } else {
        const hw = (lum - 115) / 140;
        r += hw * 22;
        g += hw * 12;
        b -= hw * 16;
      }

      bPx[i] = clampByte(r);
      bPx[i + 1] = clampByte(g);
      bPx[i + 2] = clampByte(b);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.putImageData(oilBase, 0, 0);

    // 查詢座標 (x, y) 的平滑流線切線方向向量 (ux, uy)
    const getFlowVector = (x, y) => {
      const ix = Math.max(1, Math.min(width - 2, x | 0));
      const iy = Math.max(1, Math.min(height - 2, y | 0));
      const idx = iy * width + ix;
      const mag = flowMag[idx];

      // 等高線切線方向 (-gy, gx)
      let tx = -gyArr[idx];
      let ty = gxArr[idx];
      const tLen = Math.hypot(tx, ty) || 1;
      tx /= tLen;
      ty /= tLen;

      // 低梯度平坦區（天空、牆面、背景）融入大尺度優雅波浪渦流，賦予修長流動韻律感
      const swirlTheta =
        Math.sin(x * 0.011 + y * 0.008) * 0.95 + Math.cos(y * 0.012 - x * 0.007) * 0.75;
      const sx = Math.cos(swirlTheta);
      const sy = Math.sin(swirlTheta);

      const edgeW = Math.min(1.0, mag / 48);
      let vx = tx * edgeW + sx * (1 - edgeW);
      let vy = ty * edgeW + sy * (1 - edgeW);
      const vLen = Math.hypot(vx, vy) || 1;
      return [vx / vLen, vy / vLen];
    };

    let seed = 188906;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    /**
     * 沿流場雙向積分追蹤一條修長優美的油畫流線軌跡，並以多股豬鬃刷毛肌理繪製厚塗長筆觸！
     */
    const paintLongStreamlineStroke = (
      x0,
      y0,
      halfSteps,
      stepDist,
      thick,
      r,
      g,
      b,
      maxColorTol
    ) => {
      const i0 = ((y0 | 0) * width + (x0 | 0)) * 4;
      const baseR = bPx[i0], baseG = bPx[i0 + 1], baseB = bPx[i0 + 2];

      const traceDir = (dirSign) => {
        const pts = [];
        let cx = x0, cy = y0;
        let [pxDir, pyDir] = getFlowVector(cx, cy);
        pxDir *= dirSign;
        pyDir *= dirSign;

        for (let s = 0; s < halfSteps; s++) {
          let [vx, vy] = getFlowVector(cx, cy);
          // 保持切線方向連續不翻轉 (超過 90° 時自動對齊同向)
          if (vx * pxDir + vy * pyDir < 0) {
            vx = -vx;
            vy = -vy;
          }
          // 慣性平滑濾波，確保長筆觸弧度優雅修長不抖動
          vx = pxDir * 0.45 + vx * 0.55;
          vy = pyDir * 0.45 + vy * 0.55;
          const len = Math.hypot(vx, vy) || 1;
          vx /= len;
          vy /= len;

          const nx = cx + vx * stepDist;
          const ny = cy + vy * stepDist;
          if (nx < 1 || nx >= width - 1 || ny < 1 || ny >= height - 1) break;

          // 若跨越劇烈色塊邊界則自然收筆，避免長筆觸把黑髮抹到臉上
          const ni = ((ny | 0) * width + (nx | 0)) * 4;
          const cDiff = Math.hypot(bPx[ni] - baseR, bPx[ni + 1] - baseG, bPx[ni + 2] - baseB);
          if (s >= 2 && cDiff > maxColorTol) break;

          pts.push([nx, ny, -vy, vx]); // 同時記錄法線向量 (-vy, vx) 供刷毛偏移使用
          cx = nx;
          cy = ny;
          pxDir = vx;
          pyDir = vy;
        }
        return pts;
      };

      const backPts = traceDir(-1).reverse();
      const [v0x, v0y] = getFlowVector(x0, y0);
      const centerPt = [x0, y0, -v0y, v0x];
      const fwdPts = traceDir(1);
      const path = backPts.concat([centerPt], fwdPts);
      if (path.length < 4) return;

      const strokeOffsetCurve = (normalOffset) => {
        ctx.beginPath();
        ctx.moveTo(
          path[0][0] + path[0][2] * normalOffset,
          path[0][1] + path[0][3] * normalOffset
        );
        for (let k = 1; k < path.length - 1; k++) {
          const mx =
            (path[k][0] + path[k + 1][0]) * 0.5 +
            (path[k][2] + path[k + 1][2]) * 0.5 * normalOffset;
          const my =
            (path[k][1] + path[k + 1][1]) * 0.5 +
            (path[k][3] + path[k + 1][3]) * 0.5 * normalOffset;
          ctx.quadraticCurveTo(
            path[k][0] + path[k][2] * normalOffset,
            path[k][1] + path[k][3] * normalOffset,
            mx,
            my
          );
        }
        const last = path[path.length - 1];
        ctx.lineTo(last[0] + last[2] * normalOffset, last[1] + last[3] * normalOffset);
        ctx.stroke();
      };

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1. 濃郁主油彩長筆觸帶
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.92)`;
      ctx.lineWidth = thick;
      strokeOffsetCurve(0);

      // 2. 刷毛暗溝肌理絲線 (Oil Bristle Striation Groove)
      ctx.strokeStyle = `rgba(${clampByte(r - 24)}, ${clampByte(g - 24)}, ${clampByte(b - 20)}, 0.45)`;
      ctx.lineWidth = Math.max(1.0, thick * 0.22);
      strokeOffsetCurve(thick * 0.24);

      // 3. 厚塗刮刀／刷毛連續高光脊線 (Impasto Long Specular Ridge)
      ctx.strokeStyle = `rgba(${clampByte(r + 44)}, ${clampByte(g + 44)}, ${clampByte(b + 38)}, 0.55)`;
      ctx.lineWidth = Math.max(1.0, thick * 0.24);
      strokeOffsetCurve(-thick * 0.26);

      ctx.restore();
    };

    const makeShuffledGrid = (step) => {
      const list = [];
      for (let y = step * 0.5; y < height; y += step) {
        for (let x = step * 0.5; x < width; x += step) {
          list.push([
            Math.max(1, Math.min(width - 2, x + (rand() - 0.5) * step)),
            Math.max(1, Math.min(height - 2, y + (rand() - 0.5) * step))
          ]);
        }
      }
      for (let k = list.length - 1; k > 0; k--) {
        const j = (rand() * (k + 1)) | 0;
        const tmp = list[k];
        list[k] = list[j];
        list[j] = tmp;
      }
      return list;
    };

    // 3. 第一層：大氣修長的底層厚塗流線長筆觸 (長度約 65px ~ 95px)
    onProgress('揮灑第一層修長厚塗底層油畫長筆觸...', 48);
    await yieldToUI();

    const coarseList = makeShuffledGrid(13);
    for (let k = 0; k < coarseList.length; k++) {
      const [x, y] = coarseList[k];
      const idx = ((y | 0) * width + (x | 0)) * 4;
      const shift = (rand() - 0.5) * 24;
      const r = clampByte(bPx[idx] + shift);
      const g = clampByte(bPx[idx + 1] + (rand() - 0.5) * 16);
      const b = clampByte(bPx[idx + 2] - shift * 0.75);

      const halfSteps = 8 + ((rand() * 4) | 0); // 雙向共 16~22 步 (~75-95px 長筆觸！)
      const thick = 7.5 + rand() * 3.8;
      paintLongStreamlineStroke(x, y, halfSteps, 4.4, thick, r, g, b, 92);
    }

    // 4. 第二層：順著結構流動的中層韻律長筆觸 (長度約 45px ~ 68px)
    onProgress('順應形體輪廓描繪中層流線油畫筆觸...', 72);
    await yieldToUI();

    const medList = makeShuffledGrid(8);
    for (let k = 0; k < medList.length; k++) {
      const [x, y] = medList[k];
      const idx = ((y | 0) * width + (x | 0)) * 4;
      const jitter = (rand() - 0.5) * 20;
      const r = clampByte(bPx[idx] + jitter);
      const g = clampByte(bPx[idx + 1] + jitter * 0.4);
      const b = clampByte(bPx[idx + 2] - jitter * 0.65);

      const halfSteps = 6 + ((rand() * 4) | 0); // 雙向共 12~18 步 (~48-68px 長筆觸)
      const thick = 4.2 + rand() * 2.4;
      paintLongStreamlineStroke(x, y, halfSteps, 3.8, thick, r, g, b, 68);
    }

    // 5. 第三層：後印象派高彩度並列流線細長筆觸 (長度約 34px ~ 54px，取代短小圓點！)
    onProgress('交織高彩度並列流線油彩筆觸...', 90);
    await yieldToUI();

    const accentList = makeShuffledGrid(9);
    for (let k = 0; k < accentList.length; k++) {
      if (rand() < 0.25) continue;
      const [x, y] = accentList[k];
      const idx = ((y | 0) * width + (x | 0)) * 4;

      // 後印象派分色並列：以修長流暢的寶石色絲線筆觸交織出濃烈色彩震動感
      const mode = (rand() * 3) | 0;
      let dr = 0, dg = 0, db = 0;
      if (mode === 0) {
        dr = 32; dg = 10; db = -22; // 暖鎘橙金長筆觸
      } else if (mode === 1) {
        dr = -22; dg = 20; db = 30; // 鈷藍孔雀青長筆觸
      } else {
        dr = 16; dg = 24; db = -20; // 鉻黃翠綠長筆觸
      }

      const r = clampByte(bPx[idx] + dr);
      const g = clampByte(bPx[idx + 1] + dg);
      const b = clampByte(bPx[idx + 2] + db);

      const halfSteps = 5 + ((rand() * 3) | 0); // 雙向共 10~14 步 (~36-52px 修長筆觸)
      const thick = 2.4 + rand() * 1.5;
      paintLongStreamlineStroke(x, y, halfSteps, 3.6, thick, r, g, b, 58);
    }

    return ctx.getImageData(0, 0, width, height);
  }

  /**
   * 風格 5：⚡ JoJo 的奇妙冒險風（針對臉部膚色區域微幅精簡荒木線與排線，保留五官神韻同時更乾淨帥氣）
   */
  async function stylizeJojo(srcData, width, height, onProgress) {
    onProgress('切分荒木飛呂彥高反差光影塊面與輪廓墨線...', 36);
    await yieldToUI();

    const sharpened = applySharpenFilter(srcData, width, height, 1.15);
    const posterBase = applyFastKuwaharaFilter(sharpened, width, height, 2);
    const { edges } = computeSobelGradients(sharpened, width, height);

    // 建立平滑的 YCbCr 人物臉部／膚色遮罩，用於稍微減少臉部多餘碎線與排線
    const rawSkin = new Uint8ClampedArray(srcData.data.length);
    const sPx = srcData.data;
    for (let i = 0; i < sPx.length; i += 4) {
      const sr = sPx[i], sg = sPx[i + 1], sb = sPx[i + 2];
      const cb = 128 - 0.168736 * sr - 0.331264 * sg + 0.5 * sb;
      const cr = 128 + 0.5 * sr - 0.418688 * sg - 0.081312 * sb;
      const isSkin =
        sr > sg && sr > sb && sr > 55 && cb >= 76 && cb <= 128 && cr >= 132 && cr <= 176
          ? 255
          : 0;
      rawSkin[i] = isSkin;
      rawSkin[i + 1] = isSkin;
      rawSkin[i + 2] = isSkin;
      rawSkin[i + 3] = 255;
    }
    const smoothSkin = createBlurredImageData(
      new ImageData(rawSkin, width, height),
      width,
      height,
      8,
      0.4
    ).data;

    onProgress('執行 JoJo 超現實大膽撞色映射與 135° 荒木排線...', 74);
    await yieldToUI();

    const px = posterBase.data;
    const out = new Uint8ClampedArray(px.length);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const i = p * 4;
        const skinW = smoothSkin[i] / 255; // 0 = 衣物／背景，1 = 臉部／皮膚區域

        const r0 = px[i], g0 = px[i + 1], b0 = px[i + 2];
        const lum0 = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;

        let t = lum0 / 255;
        t = t < 0.5 ? 2.6 * Math.pow(t, 2.2) : 1 - Math.pow(-2 * t + 2, 2.2) / 2;
        t = Math.max(0, Math.min(1, t));

        const warmBias = (r0 - b0) / 255;
        let r, g, b;

        if (t < 0.16) {
          r = 16; g = 8; b = 28;
        } else if (t < 0.42) {
          const k = (t - 0.16) / 0.26;
          if (warmBias >= 0) {
            r = 45 + k * 115;
            g = 12 + k * 24;
            b = 96 + k * 104;
          } else {
            r = 22 + k * 20;
            g = 38 + k * 110;
            b = 112 + k * 115;
          }
        } else if (t < 0.74) {
          const k = (t - 0.42) / 0.32;
          if (warmBias >= -0.02) {
            r = 195 + k * 55;
            g = 42 + k * 108;
            b = 158 - k * 70;
          } else {
            r = 24 + k * 75;
            g = 178 + k * 62;
            b = 168 + k * 42;
          }
        } else {
          const k = (t - 0.74) / 0.26;
          r = 250 + k * 5;
          g = 204 + k * 46;
          b = 38 + k * 192;
        }

        const hatchWave = Math.sin((x + y) * 0.92);
        const crossWave = Math.sin((x - y) * 0.92);
        let inkAlpha = 0;

        // 臉部區域收斂排線範圍與密度，減少臉頰多餘黑線，保留輪廓與五官主線條
        const hatchUpperT = 0.36 - skinW * 0.11;
        const hatchCut = 0.42 + skinW * 0.28;
        if (t >= 0.16 && t < hatchUpperT && hatchWave > hatchCut) {
          inkAlpha = 0.82 * (1 - skinW * 0.25);
        }
        if (t >= 0.16 && t < 0.25 - skinW * 0.06 && crossWave > 0.55 + skinW * 0.25) {
          inkAlpha = Math.max(inkAlpha, 0.9 * (1 - skinW * 0.3));
        }

        const edgeMag = edges[p];
        const edgeThreshold = 68 + skinW * 34; // 臉部微幅拉高門檻以濾除細碎法令紋／皮膚雜線
        if (edgeMag > edgeThreshold) {
          inkAlpha = Math.max(inkAlpha, Math.min(1.0, (edgeMag - edgeThreshold) / 30));
        }

        out[i] = clampByte(r * (1 - inkAlpha) + 14 * inkAlpha);
        out[i + 1] = clampByte(g * (1 - inkAlpha) + 7 * inkAlpha);
        out[i + 2] = clampByte(b * (1 - inkAlpha) + 24 * inkAlpha);
        out[i + 3] = 255;
      }
    }

    const jojoCanvas = document.createElement('canvas');
    jojoCanvas.width = width;
    jojoCanvas.height = height;
    const jCtx = jojoCanvas.getContext('2d');
    jCtx.putImageData(new ImageData(out, width, height), 0, 0);

    jCtx.save();
    jCtx.strokeStyle = 'rgba(18, 8, 30, 0.55)';
    const cx = width * 0.5, cy = height * 0.5;
    const outerR = Math.hypot(cx, cy);
    for (let a = 0; a < 72; a++) {
      const angle = (a / 72) * Math.PI * 2;
      const innerR = outerR * (0.74 + ((a * 13) % 7) * 0.025);
      jCtx.lineWidth = 1.5 + (a % 3);
      jCtx.beginPath();
      jCtx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
      jCtx.lineTo(cx + Math.cos(angle) * outerR * 1.05, cy + Math.sin(angle) * outerR * 1.05);
      jCtx.stroke();
    }

    const baseFont = Math.max(26, Math.round(Math.min(width, height) * 0.085));
    const menacingGlyphs = [
      { x: width * 0.06, y: height * 0.16, rot: -0.14, scale: 1.05 },
      { x: width * 0.13, y: height * 0.28, rot: -0.08, scale: 0.88 },
      { x: width * 0.86, y: height * 0.22, rot: 0.12,  scale: 1.08 },
      { x: width * 0.80, y: height * 0.35, rot: 0.09,  scale: 0.90 },
      { x: width * 0.90, y: height * 0.48, rot: 0.15,  scale: 0.78 }
    ];

    menacingGlyphs.forEach((g) => {
      jCtx.save();
      jCtx.translate(g.x, g.y);
      jCtx.rotate(g.rot);
      jCtx.scale(g.scale, g.scale);
      jCtx.font = `900 ${baseFont}px "Noto Sans TC", sans-serif`;
      jCtx.lineJoin = 'round';

      jCtx.lineWidth = Math.max(5, baseFont * 0.18);
      jCtx.strokeStyle = '#fdf4ff';
      jCtx.strokeText('ゴ', 0, 0);

      jCtx.fillStyle = '#a21caf';
      jCtx.fillText('ゴ', 3, 3);

      jCtx.fillStyle = '#140720';
      jCtx.fillText('ゴ', 0, 0);
      jCtx.restore();
    });
    jCtx.restore();

    return jCtx.getImageData(0, 0, width, height);
  }

  /**
   * 風格 6：👾 像素風（支援 16bit / 24bit / 32bit 三世代動態切換）
   * - 16bit：長邊約 168px 大顆粒網格 ＋ 32 色經典奇幻 RPG 限色盤 ＋ 強烈 4×4 Bayer 復古抖動
   * - 24bit：長邊約 196px 街機黃金網格 ＋ RGB 12 階真彩階梯量化 ＋ 適度抖動與單像素深色描邊 (Sel-Out)
   * - 32bit：長邊約 232px 次世代精細網格 ＋ 4,096 色高彩漸層量化 ＋ 輕柔微抖動與單像素深色描邊 (Sel-Out)
   */
  async function stylizePixel(srcData, width, height, onProgress) {
    const bitMode = state.pixelBit || 24;

    if (bitMode === 16) {
      onProgress('降採樣至 16-Bit 經典遊戲大像素網格...', 35);
      await yieldToUI();

      const pixelScale = Math.max(4, Math.round(Math.max(width, height) / 168));
      const gridW = Math.max(32, Math.floor(width / pixelScale));
      const gridH = Math.max(32, Math.floor(height / pixelScale));

      const lowCanvas = document.createElement('canvas');
      lowCanvas.width = gridW;
      lowCanvas.height = gridH;
      const lowCtx = lowCanvas.getContext('2d');
      lowCtx.imageSmoothingEnabled = true;
      lowCtx.drawImage(state.sourceCanvas, 0, 0, gridW, gridH);

      const lowImage = lowCtx.getImageData(0, 0, gridW, gridH);
      const lPx = lowImage.data;

      onProgress('套用 4×4 Bayer 有序抖動與 16-Bit 32 色經典 RPG 限色盤量化...', 72);
      await yieldToUI();

      const ditherSpread = 28;
      for (let y = 0; y < gridH; y++) {
        const bayerRow = BAYER_4X4[y & 3];
        for (let x = 0; x < gridW; x++) {
          const i = (y * gridW + x) * 4;
          const bayerOffset = bayerRow[x & 3] * ditherSpread;

          let r = lPx[i], g = lPx[i + 1], b = lPx[i + 2];
          const avg = (r + g + b) / 3;
          r = clampByte(avg + (r - avg) * 1.22 + bayerOffset);
          g = clampByte(avg + (g - avg) * 1.22 + bayerOffset);
          b = clampByte(avg + (b - avg) * 1.22 + bayerOffset);

          let bestDist = Infinity;
          let bestColor = PALETTE_16BIT[0];

          for (let c = 0; c < PALETTE_16BIT.length; c++) {
            const pal = PALETTE_16BIT[c];
            const dr = r - pal[0];
            const dg = g - pal[1];
            const db = b - pal[2];
            const dist = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
            if (dist < bestDist) {
              bestDist = dist;
              bestColor = pal;
            }
          }

          lPx[i] = bestColor[0];
          lPx[i + 1] = bestColor[1];
          lPx[i + 2] = bestColor[2];
          lPx[i + 3] = 255;
        }
      }

      lowCtx.putImageData(lowImage, 0, 0);

      const upCanvas = document.createElement('canvas');
      upCanvas.width = width;
      upCanvas.height = height;
      const upCtx = upCanvas.getContext('2d');
      upCtx.imageSmoothingEnabled = false;
      upCtx.drawImage(lowCanvas, 0, 0, width, height);
      return upCtx.getImageData(0, 0, width, height);
    }

    // 24-bit 與 32-bit 模式共用高彩度管線（依位元深度動態切換解析度、色階步進與抖動幅度）
    const is32Bit = bitMode === 32;
    const targetGridAxis = is32Bit ? 232 : 196;
    const minScale = is32Bit ? 3 : 4;
    const ditherSpread = is32Bit ? 9 : 12;
    const colorStep = is32Bit ? 17 : 23; // 32bit: 16階/通道; 24bit: 12階/通道

    onProgress(`執行色塊預聚類並降採樣至 ${bitMode}-Bit 像素網格...`, 32);
    await yieldToUI();

    const cleanSpriteSrc = applyFastKuwaharaFilter(srcData, width, height, 2);
    const cleanCanvas = document.createElement('canvas');
    cleanCanvas.width = width;
    cleanCanvas.height = height;
    cleanCanvas.getContext('2d').putImageData(cleanSpriteSrc, 0, 0);

    const pixelScale = Math.max(minScale, Math.round(Math.max(width, height) / targetGridAxis));
    const gridW = Math.max(40, Math.floor(width / pixelScale));
    const gridH = Math.max(40, Math.floor(height / pixelScale));

    const lowCanvas = document.createElement('canvas');
    lowCanvas.width = gridW;
    lowCanvas.height = gridH;
    const lowCtx = lowCanvas.getContext('2d');
    lowCtx.imageSmoothingEnabled = true;
    lowCtx.imageSmoothingQuality = 'high';
    lowCtx.drawImage(cleanCanvas, 0, 0, gridW, gridH);

    const lowImage = lowCtx.getImageData(0, 0, gridW, gridH);
    const lPx = lowImage.data;

    onProgress(`執行 ${bitMode}-Bit 色階量化與單像素選擇性輪廓描邊 (Sel-Out)...`, 72);
    await yieldToUI();

    const quantized = new Uint8ClampedArray(lPx.length);

    for (let y = 0; y < gridH; y++) {
      const bayerRow = BAYER_4X4[y & 3];
      for (let x = 0; x < gridW; x++) {
        const i = (y * gridW + x) * 4;
        const bayerOffset = bayerRow[x & 3] * ditherSpread;

        let r = lPx[i], g = lPx[i + 1], b = lPx[i + 2];

        // 街機級鮮明對比與彩度微增豔
        r = (r - 128) * 1.08 + 128;
        g = (g - 128) * 1.08 + 128;
        b = (b - 128) * 1.08 + 128;

        const avg = (r + g + b) / 3;
        r = avg + (r - avg) * 1.25 + bayerOffset;
        g = avg + (g - avg) * 1.25 + bayerOffset;
        b = avg + (b - avg) * 1.25 + bayerOffset;

        quantized[i] = clampByte(Math.round(clampByte(r) / colorStep) * colorStep);
        quantized[i + 1] = clampByte(Math.round(clampByte(g) / colorStep) * colorStep);
        quantized[i + 2] = clampByte(Math.round(clampByte(b) / colorStep) * colorStep);
        quantized[i + 3] = 255;
      }
    }

    // 4. 32-Bit 時代招牌「單像素同色系選擇性描邊 (1px Selective Outlining, Sel-Out)」：
    //    在低解析像素網格上偵測顯著物件邊界，對較暗側邊緣像素以自身色相壓深，放大後呈現極度俐落的 1 顆像素精準輪廓！
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const i = (y * gridW + x) * 4;
        let r = quantized[i], g = quantized[i + 1], b = quantized[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        let maxJump = 0;
        let isDarkerSide = false;

        if (x + 1 < gridW) {
          const ir = i + 4;
          const jump = Math.hypot(r - quantized[ir], g - quantized[ir + 1], b - quantized[ir + 2]);
          const nLum = 0.299 * quantized[ir] + 0.587 * quantized[ir + 1] + 0.114 * quantized[ir + 2];
          if (jump > maxJump) {
            maxJump = jump;
            isDarkerSide = lum <= nLum;
          }
        }
        if (y + 1 < gridH) {
          const id = i + gridW * 4;
          const jump = Math.hypot(r - quantized[id], g - quantized[id + 1], b - quantized[id + 2]);
          const nLum = 0.299 * quantized[id] + 0.587 * quantized[id + 1] + 0.114 * quantized[id + 2];
          if (jump > maxJump) {
            maxJump = jump;
            isDarkerSide = lum <= nLum;
          }
        }

        if (maxJump > 76 && isDarkerSide) {
          const selShade = 0.62;
          r = Math.round((r * selShade) / colorStep) * colorStep;
          g = Math.round((g * selShade) / colorStep) * colorStep;
          b = Math.round((b * selShade) / colorStep) * colorStep;
        }

        lPx[i] = clampByte(r);
        lPx[i + 1] = clampByte(g);
        lPx[i + 2] = clampByte(b);
        lPx[i + 3] = 255;
      }
    }

    lowCtx.putImageData(lowImage, 0, 0);

    // 5. Nearest-Neighbor 無插值銳利放大回原畫布尺寸，顆顆像素方正清晰
    const upCanvas = document.createElement('canvas');
    upCanvas.width = width;
    upCanvas.height = height;
    const upCtx = upCanvas.getContext('2d');
    upCtx.imageSmoothingEnabled = false;
    upCtx.drawImage(lowCanvas, 0, 0, width, height);

    return upCtx.getImageData(0, 0, width, height);
  }

  // ==========================================================================
  // 模組四：主預覽畫布載入、即時強度混合 (Alpha Blending) 與事件控制
  // ==========================================================================

  function loadUploadedImageToStage(img, fileName = '') {
    const rawW = img.naturalWidth || img.width;
    const rawH = img.naturalHeight || img.height;
    if (!rawW || !rawH) return;

    const scale = Math.min(1, MAX_WORKING_DIMENSION / Math.max(rawW, rawH));
    const targetW = Math.round(rawW * scale);
    const targetH = Math.round(rawH * scale);

    [state.sourceCanvas, state.rawStyledCanvas, dom.previewCanvas].forEach((c) => {
      c.width = targetW;
      c.height = targetH;
    });

    const sCtx = state.sourceCanvas.getContext('2d');
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';
    sCtx.drawImage(img, 0, 0, targetW, targetH);

    dom.previewCanvas.getContext('2d').drawImage(state.sourceCanvas, 0, 0);
    state.rawStyledCanvas.getContext('2d').drawImage(state.sourceCanvas, 0, 0);

    state.hasImage = true;
    state.hasStylizedResult = false;

    dom.emptyUploadCard.classList.add('hidden');
    dom.canvasFrame.classList.remove('hidden');
    dom.replacePhotoBtn.classList.remove('hidden');
    dom.downloadBtn.disabled = true;

    const shortName = fileName.length > 22 ? fileName.slice(0, 20) + '…' : fileName;
    dom.imageMetaLabel.textContent = `${shortName ? shortName + ' • ' : ''}${targetW} × ${targetH} px`;
    dom.activeStyleBadge.textContent = '✨ 照片已載入，請點選左側風格開始轉換';
  }

  function renderBlendedPreview() {
    if (!state.hasImage) return;

    const w = dom.previewCanvas.width;
    const h = dom.previewCanvas.height;
    const ctx = dom.previewCanvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.drawImage(state.sourceCanvas, 0, 0, w, h);

    if (state.hasStylizedResult && state.strength > 0) {
      ctx.globalAlpha = state.strength / 100;
      ctx.drawImage(state.rawStyledCanvas, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }
  }

  function updateProgressUI(detailText, percent, titleText = null) {
    if (titleText) dom.progressTitle.textContent = titleText;
    dom.progressDetail.textContent = detailText;
    dom.progressFill.style.width = `${Math.min(100, Math.max(5, percent))}%`;
  }

  async function applyArtStyle(styleKey) {
    if (state.isProcessing || !STYLE_METADATA[styleKey]) return;

    // 僅在選擇「像素風」時展開下方的 16bit / 24bit / 32bit 三顆按鈕，選其他風格時自動收合
    dom.pixelBitSubmenu.classList.toggle('hidden', styleKey !== 'pixel');

    const isPixel = styleKey === 'pixel';
    const bitCfg = PIXEL_BIT_CONFIG[state.pixelBit] || PIXEL_BIT_CONFIG[24];
    const displayStyleName = isPixel ? `👾 像素風 (${bitCfg.badgeSuffix})` : STYLE_METADATA[styleKey].name;
    const displayNote = isPixel ? bitCfg.note : STYLE_METADATA[styleKey].note;

    if (!state.hasImage) {
      state.pendingStyle = styleKey;
      dom.styleCards.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.style === styleKey);
      });
      dom.activeStyleBadge.textContent = `📷 請選擇一張照片以套用「${displayStyleName}」`;
      dom.fileInput.click();
      return;
    }

    state.isProcessing = true;
    state.currentStyle = styleKey;
    state.pendingStyle = null;

    dom.styleCards.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.style === styleKey);
      btn.disabled = true;
    });
    dom.bitOptionBtns.forEach((b) => {
      b.disabled = true;
    });
    dom.engineStatusBadge.classList.add('busy');
    dom.processingOverlay.classList.remove('hidden');
    updateProgressUI('準備影像緩衝區與運算管線...', 10, `正在轉換：${displayStyleName}`);

    try {
      await yieldToUI();

      const width = state.sourceCanvas.width;
      const height = state.sourceCanvas.height;
      const srcData = state.sourceCanvas.getContext('2d').getImageData(0, 0, width, height);

      let resultImageData = null;

      switch (styleKey) {
        case 'watercolor':
          resultImageData = await stylizeWatercolor(srcData, width, height, updateProgressUI);
          break;
        case 'manga':
          resultImageData = await stylizeManga(srcData, width, height, updateProgressUI);
          break;
        case 'hk90s':
          resultImageData = await stylizeHK90s(srcData, width, height, updateProgressUI);
          break;
        case 'impasto':
          resultImageData = await stylizeImpasto(srcData, width, height, updateProgressUI);
          break;
        case 'jojo':
          resultImageData = await stylizeJojo(srcData, width, height, updateProgressUI);
          break;
        case 'pixel':
          resultImageData = await stylizePixel(srcData, width, height, updateProgressUI);
          break;
      }

      updateProgressUI('渲染最終風格化畫布...', 98);
      await yieldToUI();

      state.rawStyledCanvas.getContext('2d').putImageData(resultImageData, 0, 0);
      state.hasStylizedResult = true;
      renderBlendedPreview();

      dom.activeStyleBadge.textContent = `${displayStyleName}（已完成）`;
      dom.algorithmNote.innerHTML = displayNote;
      dom.downloadBtn.disabled = false;
    } catch (err) {
      console.error('[AI Art Style Studio] 風格轉換錯誤：', err);
      dom.activeStyleBadge.textContent = '⚠️ 轉換發生錯誤，請重試或更換圖片';
    } finally {
      state.isProcessing = false;
      dom.engineStatusBadge.classList.remove('busy');
      dom.processingOverlay.classList.add('hidden');
      dom.styleCards.forEach((btn) => {
        btn.disabled = false;
      });
      dom.bitOptionBtns.forEach((b) => {
        b.disabled = false;
      });
    }
  }

  function handleUploadedFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      alert('請上傳 JPG、PNG 或 WebP 格式的圖片檔案！');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = async () => {
        loadUploadedImageToStage(img, file.name);

        const targetStyle = state.pendingStyle || state.currentStyle;
        if (targetStyle) {
          await applyArtStyle(targetStyle);
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function bindStudioEvents() {
    dom.emptyUploadCard.addEventListener('click', () => dom.fileInput.click());
    dom.emptyUploadCard.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.fileInput.click();
      }
    });

    dom.replacePhotoBtn.addEventListener('click', () => {
      if (!state.isProcessing) dom.fileInput.click();
    });

    dom.fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        handleUploadedFile(e.target.files[0]);
        e.target.value = '';
      }
    });

    let dragCounter = 0;

    dom.stageViewport.addEventListener('dragenter', (e) => {
      e.preventDefault();
      if (state.isProcessing) return;
      dragCounter++;
      dom.dragOverlay.classList.remove('hidden');
    });

    dom.stageViewport.addEventListener('dragover', (e) => {
      e.preventDefault();
    });

    dom.stageViewport.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) {
        dom.dragOverlay.classList.add('hidden');
      }
    });

    dom.stageViewport.addEventListener('drop', (e) => {
      e.preventDefault();
      dragCounter = 0;
      dom.dragOverlay.classList.add('hidden');
      if (state.isProcessing) return;
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleUploadedFile(e.dataTransfer.files[0]);
      }
    });

    dom.styleCards.forEach((btn) => {
      btn.addEventListener('click', () => {
        applyArtStyle(btn.dataset.style);
      });
    });

    // 像素風下方的 16bit / 24bit / 32bit 三段切換按鈕事件
    dom.bitOptionBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.isProcessing) return;
        const selectedBit = Number(btn.dataset.bit);
        if (!PIXEL_BIT_CONFIG[selectedBit]) return;

        state.pixelBit = selectedBit;
        dom.bitOptionBtns.forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.bit) === selectedBit);
        });
        if (dom.pixelTechPill) {
          dom.pixelTechPill.textContent = PIXEL_BIT_CONFIG[selectedBit].pill;
        }
        applyArtStyle('pixel');
      });
    });

    dom.strengthSlider.addEventListener('input', (e) => {
      state.strength = Number(e.target.value);
      dom.strengthValueLabel.textContent = `${state.strength}%`;
      renderBlendedPreview();
    });

    dom.downloadBtn.addEventListener('click', () => {
      if (!state.hasImage || !state.hasStylizedResult) return;
      const styleTag =
        state.currentStyle === 'pixel'
          ? (PIXEL_BIT_CONFIG[state.pixelBit] || PIXEL_BIT_CONFIG[24]).fileTag
          : (STYLE_METADATA[state.currentStyle] && STYLE_METADATA[state.currentStyle].fileTag) ||
            'stylized';
      const link = document.createElement('a');
      link.download = `ai-art-studio-${styleTag}-${state.strength}pct.png`;
      link.href = dom.previewCanvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  }

  function initStudio() {
    bindStudioEvents();

    if (window.tf && window.tf.getBackend) {
      const backend = window.tf.getBackend() || 'webgl';
      dom.engineStatusText.textContent = `本地 AI 引擎待命 (${backend.toUpperCase()} / WASM)`;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStudio);
  } else {
    initStudio();
  }
})();
