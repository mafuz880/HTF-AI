export type ResolutionPresetId =
  | '2k'
  | '3k'
  | '4k-uhd'
  | '4k-cinema'
  | '5k'
  | '6k'
  | '7k'
  | '8k-uhd'
  | '8k-cinema'
  | '2x'
  | '4x';

export type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp';

export type BlurFixStrength = 'gentle' | 'crisp' | 'max';

export interface ResolutionPreset {
  id: ResolutionPresetId;
  label: string;
  shortTag: string;
  description: string;
  targetLongEdge?: number;
  scaleMultiplier?: number;
}

export interface EnhanceOptions {
  deblur: number;    // 0 - 100 (iterative deconvolution focus recovery)
  sharpness: number; // 0 - 100 (multi-scale crispness)
  denoise: number;   // 0 - 100 (edge-preserving skin & grain smooth)
  clarity: number;   // 0 - 100 (adaptive local contrast)
  vibrance: number;  // 0 - 100 (skin-safe natural color lift)
  blurFixStrength: BlurFixStrength;
}

export interface EnhancementProfile {
  id: string;
  name: string;
  summary: string;
  options: EnhanceOptions;
}

export interface TargetDimensions {
  width: number;
  height: number;
  scaleFactor: number;
  sourceMegapixels: number;
  targetMegapixels: number;
  tierLabel: string;
}

export const MAX_CANVAS_EDGE = 8192;

export const RESOLUTION_PRESETS: ResolutionPreset[] = [
  {
    id: '2k',
    label: '2K QHD',
    shortTag: '2560 px',
    description: 'Fast export for web & social',
    targetLongEdge: 2560,
  },
  {
    id: '3k',
    label: '3K Studio',
    shortTag: '3072 px',
    description: 'High-clarity print & retina displays',
    targetLongEdge: 3072,
  },
  {
    id: '4k-uhd',
    label: '4K UHD',
    shortTag: '3840 px',
    description: 'Standard 4K display & crisp editing',
    targetLongEdge: 3840,
  },
  {
    id: '4k-cinema',
    label: '4K Cinema',
    shortTag: '4096 px',
    description: 'DCI 4K master detail',
    targetLongEdge: 4096,
  },
  {
    id: '5k',
    label: '5K Studio',
    shortTag: '5120 px',
    description: '5K display clarity & crisp portrait cropping',
    targetLongEdge: 5120,
  },
  {
    id: '6k',
    label: '6K Studio',
    shortTag: '6144 px',
    description: '6K grading & large-format print sharpness',
    targetLongEdge: 6144,
  },
  {
    id: '7k',
    label: '7K Ultra',
    shortTag: '7168 px',
    description: 'Ultra-high 7K detail bridging 6K and 8K',
    targetLongEdge: 7168,
  },
  {
    id: '8k-uhd',
    label: '8K UHD',
    shortTag: '7680 px',
    description: 'Maximum 8K screen & poster detail',
    targetLongEdge: 7680,
  },
  {
    id: '8k-cinema',
    label: '8K Cinema',
    shortTag: '8192 px',
    description: 'Full 8K DCI master resolution',
    targetLongEdge: 8192,
  },
];

export const BLUR_FIX_LEVELS: {
  id: BlurFixStrength;
  label: string;
  deblur: number;
  iterations: number;
}[] = [
  { id: 'gentle', label: 'Gentle', deblur: 42, iterations: 1 },
  { id: 'crisp', label: 'Crisp', deblur: 68, iterations: 2 },
  { id: 'max', label: 'Max De-Blur', deblur: 90, iterations: 3 },
];

export const ENHANCEMENT_PROFILES: EnhancementProfile[] = [
  {
    id: 'portrait',
    name: 'Face & Portrait',
    summary: 'Sharpens eyes, brows, and hair while keeping skin smooth and natural',
    options: {
      deblur: 70,
      sharpness: 58,
      denoise: 42,
      clarity: 32,
      vibrance: 18,
      blurFixStrength: 'crisp',
    },
  },
  {
    id: 'max-deblur',
    name: 'Max De-Blur',
    summary: 'Strongest focus recovery for soft, out-of-focus, or compressed shots',
    options: {
      deblur: 92,
      sharpness: 76,
      denoise: 34,
      clarity: 44,
      vibrance: 18,
      blurFixStrength: 'max',
    },
  },
  {
    id: 'natural',
    name: 'Natural Balance',
    summary: 'Clean edge recovery without over-sharpening',
    options: {
      deblur: 50,
      sharpness: 52,
      denoise: 26,
      clarity: 30,
      vibrance: 16,
      blurFixStrength: 'gentle',
    },
  },
  {
    id: 'landscape',
    name: 'Landscape HDR',
    summary: 'Rich micro-contrast for foliage, stone, and sky',
    options: {
      deblur: 62,
      sharpness: 68,
      denoise: 20,
      clarity: 54,
      vibrance: 34,
      blurFixStrength: 'crisp',
    },
  },
  {
    id: 'architecture',
    name: 'Detail & Text',
    summary: 'Maximum edge crispness for geometry, labels, and product shots',
    options: {
      deblur: 82,
      sharpness: 84,
      denoise: 18,
      clarity: 46,
      vibrance: 14,
      blurFixStrength: 'max',
    },
  },
  {
    id: 'denoise',
    name: 'Low-Light Clean',
    summary: 'Smooths grain and JPEG blocks while recovering main contours',
    options: {
      deblur: 48,
      sharpness: 44,
      denoise: 74,
      clarity: 28,
      vibrance: 20,
      blurFixStrength: 'gentle',
    },
  },
];

export function clampByte(val: number): number {
  if (val <= 0) return 0;
  if (val >= 255) return 255;
  return Math.round(val);
}

export function getTierLabel(longEdge: number): string {
  if (longEdge >= 8100) return '8K Cinema';
  if (longEdge >= 7500) return '8K UHD';
  if (longEdge >= 6900) return '7K Ultra';
  if (longEdge >= 5900) return '6K Studio';
  if (longEdge >= 4900) return '5K Studio';
  if (longEdge >= 4000) return '4K Cinema';
  if (longEdge >= 3600) return '4K UHD';
  if (longEdge >= 2950) return '3K Studio';
  if (longEdge >= 2400) return '2K QHD';
  if (longEdge >= 1800) return '1080p HD';
  return 'Standard';
}

export function calculateTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  presetId: ResolutionPresetId
): TargetDimensions {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));
  const longEdge = Math.max(safeW, safeH);
  const aspect = safeW / safeH;

  let targetLongEdge = 3840;
  if (presetId === '2k') targetLongEdge = 2560;
  else if (presetId === '3k') targetLongEdge = 3072;
  else if (presetId === '4k-uhd') targetLongEdge = 3840;
  else if (presetId === '4k-cinema') targetLongEdge = 4096;
  else if (presetId === '5k') targetLongEdge = 5120;
  else if (presetId === '6k') targetLongEdge = 6144;
  else if (presetId === '7k') targetLongEdge = 7168;
  else if (presetId === '8k-uhd') targetLongEdge = 7680;
  else if (presetId === '8k-cinema') targetLongEdge = 8192;
  else if (presetId === '2x') targetLongEdge = longEdge * 2;
  else if (presetId === '4x') targetLongEdge = longEdge * 4;

  const effectiveLongEdge = Math.min(MAX_CANVAS_EDGE, Math.max(longEdge, targetLongEdge));

  let width: number;
  let height: number;

  if (safeW >= safeH) {
    width = effectiveLongEdge;
    height = Math.max(1, Math.round(effectiveLongEdge / aspect));
  } else {
    height = effectiveLongEdge;
    width = Math.max(1, Math.round(effectiveLongEdge * aspect));
  }

  if (width > 2 && width % 2 !== 0) width += 1;
  if (height > 2 && height % 2 !== 0) height += 1;

  const scaleFactor = Number((width / safeW).toFixed(2));
  const sourceMegapixels = Number(((safeW * safeH) / 1_000_000).toFixed(2));
  const targetMegapixels = Number(((width * height) / 1_000_000).toFixed(2));

  return {
    width,
    height,
    scaleFactor,
    sourceMegapixels,
    targetMegapixels,
    tierLabel: getTierLabel(Math.max(width, height)),
  };
}

export function getFormatToken(format: ExportFormat): 'png' | 'jpg' | 'webp' {
  if (format === 'image/png') return 'png';
  if (format === 'image/webp') return 'webp';
  return 'jpg';
}

/**
 * Builds the downloaded filename starting with `htf-`, keeping the sanitized
 * original base name, and ending directly with `.png`, `.jpg`, or `.webp`
 * (e.g. `photo.jpg` + PNG -> `htf-photo.png`).
 * Prevents duplicate `htf-` prefixes on re-export and cleanly converts legacy `.htf` names.
 */
export function buildHtfDownloadFilename(sourceName: string, format: ExportFormat): string {
  const token = getFormatToken(format);
  let name = sourceName.trim();
  const hadHtf = /\.htf$/i.test(name);
  if (hadHtf) {
    name = name.replace(/\.htf$/i, '');
  }
  name = name.replace(/\.(png|jpe?g|webp|avif|bmp|gif|svg|tiff?)$/i, '');
  if (hadHtf) {
    name = name.replace(/(?:png|jpe?g|webp)$/i, '');
  }
  let cleanBase = name
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .replace(/^-+|-+$/g, '');

  cleanBase = cleanBase.replace(/^(?:htf[-_]+)+/i, '').replace(/^-+|-+$/g, '');

  return `htf-${cleanBase || 'image'}.${token}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function estimateExportSizeLabel(
  width: number,
  height: number,
  format: ExportFormat,
  quality: number
): string {
  const pixels = Math.max(1, width * height);
  if (format === 'image/png') {
    return `~${formatBytes(pixels * 1.35)}`;
  }
  const qNorm = Math.max(0.5, Math.min(1, quality / 100));
  const bytesPerPixel = format === 'image/webp' ? 0.16 + qNorm * 0.28 : 0.22 + qNorm * 0.44;
  return `~${formatBytes(pixels * bytesPerPixel)}`;
}

/**
 * Lanczos-3 windowed sinc kernel weight for distance x (|x| < 3).
 */
export function lanczos3Kernel(x: number): number {
  const ax = Math.abs(x);
  if (ax < 1e-6) return 1;
  if (ax >= 3) return 0;
  const pix = Math.PI * ax;
  const pix3 = pix / 3;
  return (Math.sin(pix) / pix) * (Math.sin(pix3) / pix3);
}

interface TapLookup {
  starts: Int32Array;
  counts: Uint8Array;
  weights: Float32Array;
  maxTaps: number;
}

function buildLanczosLookup(srcSize: number, dstSize: number): TapLookup {
  const a = 3;
  const scale = dstSize / srcSize;
  const support = scale < 1 ? a / scale : a;
  const step = scale < 1 ? scale : 1;
  const maxTaps = Math.ceil(support * 2) + 2;

  const starts = new Int32Array(dstSize);
  const counts = new Uint8Array(dstSize);
  const weights = new Float32Array(dstSize * maxTaps);

  for (let i = 0; i < dstSize; i++) {
    const center = (i + 0.5) / scale - 0.5;
    const left = Math.max(0, Math.floor(center - support));
    const right = Math.min(srcSize - 1, Math.ceil(center + support));

    starts[i] = left;
    let sum = 0;
    let count = 0;
    const base = i * maxTaps;

    for (let j = left; j <= right && count < maxTaps; j++) {
      const w = lanczos3Kernel((j - center) * step);
      weights[base + count] = w;
      sum += w;
      count++;
    }

    counts[i] = count;
    if (sum !== 0) {
      const invSum = 1 / sum;
      for (let k = 0; k < count; k++) {
        weights[base + k] *= invSum;
      }
    }
  }

  return { starts, counts, weights, maxTaps };
}

const yieldToEventLoop = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

const checkCancelled = (signal?: AbortSignal) => {
  if (signal?.aborted) {
    throw new DOMException('Render superseded by newer settings', 'AbortError');
  }
};

/**
 * True separable 6-tap Lanczos-3 resampler over RGBA Uint8ClampedArray buffers.
 * Preserves sharp edges and high-frequency transitions without bilinear blur.
 */
export function lanczos3ResizeRgba(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8ClampedArray {
  if (srcW === dstW && srcH === dstH) {
    return new Uint8ClampedArray(src);
  }

  const xLookup = buildLanczosLookup(srcW, dstW);
  const yLookup = buildLanczosLookup(srcH, dstH);

  // Horizontal pass into Float32Array intermediate (dstW x srcH x 4) to prevent rounding loss
  const horiz = new Float32Array(dstW * srcH * 4);
  const srcStride = srcW * 4;
  const hStride = dstW * 4;

  for (let y = 0; y < srcH; y++) {
    const srcRow = y * srcStride;
    const hRow = y * hStride;

    for (let x = 0; x < dstW; x++) {
      const start = xLookup.starts[x];
      const count = xLookup.counts[x];
      const wBase = x * xLookup.maxTaps;

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let k = 0; k < count; k++) {
        const w = xLookup.weights[wBase + k];
        const idx = srcRow + (start + k) * 4;
        r += src[idx] * w;
        g += src[idx + 1] * w;
        b += src[idx + 2] * w;
        a += src[idx + 3] * w;
      }

      const outIdx = hRow + x * 4;
      horiz[outIdx] = r;
      horiz[outIdx + 1] = g;
      horiz[outIdx + 2] = b;
      horiz[outIdx + 3] = a;
    }
  }

  // Vertical pass into final clamped RGBA buffer
  const dst = new Uint8ClampedArray(dstW * dstH * 4);

  for (let y = 0; y < dstH; y++) {
    const start = yLookup.starts[y];
    const count = yLookup.counts[y];
    const wBase = y * yLookup.maxTaps;
    const dstRow = y * hStride;

    for (let x = 0; x < dstW; x++) {
      const xOff = x * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let k = 0; k < count; k++) {
        const w = yLookup.weights[wBase + k];
        const idx = (start + k) * hStride + xOff;
        r += horiz[idx] * w;
        g += horiz[idx + 1] * w;
        b += horiz[idx + 2] * w;
        a += horiz[idx + 3] * w;
      }

      const outIdx = dstRow + xOff;
      dst[outIdx] = clampByte(r);
      dst[outIdx + 1] = clampByte(g);
      dst[outIdx + 2] = clampByte(b);
      dst[outIdx + 3] = clampByte(a);
    }
  }

  return dst;
}

/**
 * Cooperative chunked Lanczos-3 resampler for 3K/4K/8K frames so UI stays responsive
 * and supports instant abort.
 */
export async function lanczos3ResizeRgbaAsync(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  signal?: AbortSignal,
  onFraction?: (fraction: number) => void
): Promise<Uint8ClampedArray> {
  if (srcW === dstW && srcH === dstH) {
    return new Uint8ClampedArray(src);
  }

  const xLookup = buildLanczosLookup(srcW, dstW);
  const yLookup = buildLanczosLookup(srcH, dstH);

  const horiz = new Float32Array(dstW * srcH * 4);
  const srcStride = srcW * 4;
  const hStride = dstW * 4;
  const rowChunkH = Math.max(64, Math.floor(450_000 / Math.max(1, dstW)));

  for (let y = 0; y < srcH; y++) {
    const srcRow = y * srcStride;
    const hRow = y * hStride;

    for (let x = 0; x < dstW; x++) {
      const start = xLookup.starts[x];
      const count = xLookup.counts[x];
      const wBase = x * xLookup.maxTaps;

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let k = 0; k < count; k++) {
        const w = xLookup.weights[wBase + k];
        const idx = srcRow + (start + k) * 4;
        r += src[idx] * w;
        g += src[idx + 1] * w;
        b += src[idx + 2] * w;
        a += src[idx + 3] * w;
      }

      const outIdx = hRow + x * 4;
      horiz[outIdx] = r;
      horiz[outIdx + 1] = g;
      horiz[outIdx + 2] = b;
      horiz[outIdx + 3] = a;
    }

    if ((y + 1) % rowChunkH === 0) {
      checkCancelled(signal);
      onFraction?.(0.35 * ((y + 1) / srcH));
      await yieldToEventLoop();
      checkCancelled(signal);
    }
  }

  const dst = new Uint8ClampedArray(dstW * dstH * 4);
  const rowChunkV = Math.max(64, Math.floor(650_000 / Math.max(1, dstW)));

  for (let y = 0; y < dstH; y++) {
    const start = yLookup.starts[y];
    const count = yLookup.counts[y];
    const wBase = y * yLookup.maxTaps;
    const dstRow = y * hStride;

    for (let x = 0; x < dstW; x++) {
      const xOff = x * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let k = 0; k < count; k++) {
        const w = yLookup.weights[wBase + k];
        const idx = (start + k) * hStride + xOff;
        r += horiz[idx] * w;
        g += horiz[idx + 1] * w;
        b += horiz[idx + 2] * w;
        a += horiz[idx + 3] * w;
      }

      const outIdx = dstRow + xOff;
      dst[outIdx] = clampByte(r);
      dst[outIdx + 1] = clampByte(g);
      dst[outIdx + 2] = clampByte(b);
      dst[outIdx + 3] = clampByte(a);
    }

    if ((y + 1) % rowChunkV === 0) {
      checkCancelled(signal);
      onFraction?.(0.35 + 0.65 * ((y + 1) / dstH));
      await yieldToEventLoop();
      checkCancelled(signal);
    }
  }

  onFraction?.(1);
  return dst;
}

function separableBlurInto(
  src: Uint8ClampedArray,
  scratch: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number
): void {
  const stride = width * 4;
  const r = Math.max(1, Math.min(3, radius));

  if (r === 1) {
    for (let y = 0; y < height; y++) {
      const row = y * stride;
      scratch[row] = src[row];
      scratch[row + 1] = src[row + 1];
      scratch[row + 2] = src[row + 2];

      const end = row + (width - 1) * 4;
      scratch[end] = src[end];
      scratch[end + 1] = src[end + 1];
      scratch[end + 2] = src[end + 2];

      for (let x = 1; x < width - 1; x++) {
        const i = row + x * 4;
        scratch[i] = (src[i - 4] + (src[i] << 1) + src[i + 4]) >> 2;
        scratch[i + 1] = (src[i - 3] + (src[i + 1] << 1) + src[i + 5]) >> 2;
        scratch[i + 2] = (src[i - 2] + (src[i + 2] << 1) + src[i + 6]) >> 2;
      }
    }

    for (let x = 0; x < width; x++) {
      const top = x * 4;
      dst[top] = scratch[top];
      dst[top + 1] = scratch[top + 1];
      dst[top + 2] = scratch[top + 2];

      const bot = (height - 1) * stride + x * 4;
      dst[bot] = scratch[bot];
      dst[bot + 1] = scratch[bot + 1];
      dst[bot + 2] = scratch[bot + 2];
    }

    for (let y = 1; y < height - 1; y++) {
      const row = y * stride;
      for (let x = 0; x < width; x++) {
        const i = row + x * 4;
        dst[i] = (scratch[i - stride] + (scratch[i] << 1) + scratch[i + stride]) >> 2;
        dst[i + 1] = (scratch[i + 1 - stride] + (scratch[i + 1] << 1) + scratch[i + 1 + stride]) >> 2;
        dst[i + 2] = (scratch[i + 2 - stride] + (scratch[i + 2] << 1) + scratch[i + 2 + stride]) >> 2;
      }
    }
    return;
  }

  const span = r * 2 + 1;
  const invSpan = 1 / span;

  for (let y = 0; y < height; y++) {
    const row = y * stride;
    for (let x = 0; x < width; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let k = -r; k <= r; k++) {
        const cx = x + k < 0 ? 0 : x + k >= width ? width - 1 : x + k;
        const idx = row + cx * 4;
        sr += src[idx];
        sg += src[idx + 1];
        sb += src[idx + 2];
      }
      const out = row + x * 4;
      scratch[out] = sr * invSpan;
      scratch[out + 1] = sg * invSpan;
      scratch[out + 2] = sb * invSpan;
    }
  }

  for (let y = 0; y < height; y++) {
    const row = y * stride;
    for (let x = 0; x < width; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let k = -r; k <= r; k++) {
        const cy = y + k < 0 ? 0 : y + k >= height ? height - 1 : y + k;
        const idx = cy * stride + x * 4;
        sr += scratch[idx];
        sg += scratch[idx + 1];
        sb += scratch[idx + 2];
      }
      const out = row + x * 4;
      dst[out] = sr * invSpan;
      dst[out + 1] = sg * invSpan;
      dst[out + 2] = sb * invSpan;
    }
  }
}

function applyDenoiseRow(
  src: Uint8ClampedArray,
  working: Uint8ClampedArray,
  y: number,
  width: number,
  stride: number,
  edgeThreshold: number,
  invThreshold: number,
  strength: number
): void {
  const rowOffset = y * stride;
  for (let x = 1; x < width - 1; x++) {
    const idx = rowOffset + x * 4;
    const r0 = src[idx];
    const g0 = src[idx + 1];
    const b0 = src[idx + 2];

    let accR = r0;
    let accG = g0;
    let accB = b0;
    let weightSum = 1;

    const n0 = idx - 4;
    const n1 = idx + 4;
    const n2 = idx - stride;
    const n3 = idx + stride;

    const d0 = (Math.abs(src[n0] - r0) + Math.abs(src[n0 + 1] - g0) + Math.abs(src[n0 + 2] - b0)) * 0.3333;
    if (d0 < edgeThreshold) {
      const w = (1 - d0 * invThreshold) * strength;
      accR += src[n0] * w; accG += src[n0 + 1] * w; accB += src[n0 + 2] * w; weightSum += w;
    }
    const d1 = (Math.abs(src[n1] - r0) + Math.abs(src[n1 + 1] - g0) + Math.abs(src[n1 + 2] - b0)) * 0.3333;
    if (d1 < edgeThreshold) {
      const w = (1 - d1 * invThreshold) * strength;
      accR += src[n1] * w; accG += src[n1 + 1] * w; accB += src[n1 + 2] * w; weightSum += w;
    }
    const d2 = (Math.abs(src[n2] - r0) + Math.abs(src[n2 + 1] - g0) + Math.abs(src[n2 + 2] - b0)) * 0.3333;
    if (d2 < edgeThreshold) {
      const w = (1 - d2 * invThreshold) * strength;
      accR += src[n2] * w; accG += src[n2 + 1] * w; accB += src[n2 + 2] * w; weightSum += w;
    }
    const d3 = (Math.abs(src[n3] - r0) + Math.abs(src[n3 + 1] - g0) + Math.abs(src[n3 + 2] - b0)) * 0.3333;
    if (d3 < edgeThreshold) {
      const w = (1 - d3 * invThreshold) * strength;
      accR += src[n3] * w; accG += src[n3 + 1] * w; accB += src[n3 + 2] * w; weightSum += w;
    }

    const invW = 1 / weightSum;
    working[idx] = accR * invW;
    working[idx + 1] = accG * invW;
    working[idx + 2] = accB * invW;
  }
}

function applyShockDeblurRow(
  iterBuf: Uint8ClampedArray,
  working: Uint8ClampedArray,
  y: number,
  width: number,
  height: number,
  stride: number,
  strength: number
): void {
  const rowOffset = y * stride;
  for (let x = 1; x < width - 1; x++) {
    const i = rowOffset + x * 4;
    const r = iterBuf[i];
    const g = iterBuf[i + 1];
    const b = iterBuf[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    const nL = i - 4;
    const nR = i + 4;
    const nU = i - stride;
    const nD = i + stride;

    const lL = 0.299 * iterBuf[nL] + 0.587 * iterBuf[nL + 1] + 0.114 * iterBuf[nL + 2];
    const lR = 0.299 * iterBuf[nR] + 0.587 * iterBuf[nR + 1] + 0.114 * iterBuf[nR + 2];
    const lU = 0.299 * iterBuf[nU] + 0.587 * iterBuf[nU + 1] + 0.114 * iterBuf[nU + 2];
    const lD = 0.299 * iterBuf[nD] + 0.587 * iterBuf[nD + 1] + 0.114 * iterBuf[nD + 2];

    let minL = Math.min(lum, lL, lR, lU, lD);
    let maxL = Math.max(lum, lL, lR, lU, lD);
    let minIdx = lum <= lL && lum <= lR && lum <= lU && lum <= lD ? i
      : lL <= lR && lL <= lU && lL <= lD ? nL
      : lR <= lU && lR <= lD ? nR
      : lU <= lD ? nU : nD;
    let maxIdx = lum >= lL && lum >= lR && lum >= lU && lum >= lD ? i
      : lL >= lR && lL >= lU && lL >= lD ? nL
      : lR >= lU && lR >= lD ? nR
      : lU >= lD ? nU : nD;

    if (x >= 2) {
      const nL2 = i - 8;
      const lL2 = 0.299 * iterBuf[nL2] + 0.587 * iterBuf[nL2 + 1] + 0.114 * iterBuf[nL2 + 2];
      if (lL2 < minL) { minL = lL2; minIdx = nL2; }
      if (lL2 > maxL) { maxL = lL2; maxIdx = nL2; }
    }
    if (x < width - 2) {
      const nR2 = i + 8;
      const lR2 = 0.299 * iterBuf[nR2] + 0.587 * iterBuf[nR2 + 1] + 0.114 * iterBuf[nR2 + 2];
      if (lR2 < minL) { minL = lR2; minIdx = nR2; }
      if (lR2 > maxL) { maxL = lR2; maxIdx = nR2; }
    }
    if (y >= 2) {
      const nU2 = i - stride * 2;
      const lU2 = 0.299 * iterBuf[nU2] + 0.587 * iterBuf[nU2 + 1] + 0.114 * iterBuf[nU2 + 2];
      if (lU2 < minL) { minL = lU2; minIdx = nU2; }
      if (lU2 > maxL) { maxL = lU2; maxIdx = nU2; }
    }
    if (y < height - 2) {
      const nD2 = i + stride * 2;
      const lD2 = 0.299 * iterBuf[nD2] + 0.587 * iterBuf[nD2 + 1] + 0.114 * iterBuf[nD2 + 2];
      if (lD2 < minL) { minL = lD2; minIdx = nD2; }
      if (lD2 > maxL) { maxL = lD2; maxIdx = nD2; }
    }

    const span = maxL - minL;
    if (span > 14) {
      const mid = (minL + maxL) * 0.5;
      const edgeGate = Math.min(1, (span - 14) / 36);
      const alpha = strength * edgeGate;
      const targetIdx = lum < mid ? minIdx : maxIdx;

      working[i] = clampByte(r + (iterBuf[targetIdx] - r) * alpha);
      working[i + 1] = clampByte(g + (iterBuf[targetIdx + 1] - g) * alpha);
      working[i + 2] = clampByte(b + (iterBuf[targetIdx + 2] - b) * alpha);
    }
  }
}

function applyFinalClarityRange(
  working: Uint8ClampedArray,
  blurred: Uint8ClampedArray,
  alphaSrc: Uint8ClampedArray,
  startByte: number,
  endByte: number,
  sharpGain: number,
  localClarityGain: number,
  toneLiftGain: number,
  vibGain: number
): void {
  for (let i = startByte; i < endByte; i += 4) {
    let r = working[i];
    let g = working[i + 1];
    let b = working[i + 2];

    const dr = r - blurred[i];
    const dg = g - blurred[i + 1];
    const db = b - blurred[i + 2];

    if (sharpGain > 0 || localClarityGain > 0) {
      const detailMult = sharpGain + localClarityGain;
      r += Math.max(-52, Math.min(52, dr * detailMult));
      g += Math.max(-52, Math.min(52, dg * detailMult));
      b += Math.max(-52, Math.min(52, db * detailMult));
    }

    if (toneLiftGain > 0) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const sLift = (lum - 0.46) * (1 - Math.abs(lum - 0.5) * 1.45) * toneLiftGain * 110;
      r += sLift;
      g += sLift;
      b += sLift;
    }

    if (vibGain > 0) {
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
      const isSkinHue = r > g && g > b && (r - b) > 18;
      const hueProtect = isSkinHue ? 0.55 : 1.0;
      const boost = (1 - sat) * vibGain * hueProtect;
      const avg = (r + g + b) * 0.3333;
      r += (r - avg) * boost;
      g += (g - avg) * boost;
      b += (b - avg) * boost;
    }

    working[i] = clampByte(r);
    working[i + 1] = clampByte(g);
    working[i + 2] = clampByte(b);
    working[i + 3] = alphaSrc[i + 3];
  }
}

/**
 * Pure pixel-level restoration & clarity pipeline:
 * 1. Edge-preserving bilateral denoise (keeps eyes/brows/contours sharp while smoothing JPEG blocks & flat skin)
 * 2. Iterative edge-damped Shock De-Blurring that tightens soft out-of-focus edges
 * 3. Multi-scale unsharp detail recovery, local micro-contrast lift, and skin-safe vibrance
 */
export function enhanceRgbaBuffer(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: EnhanceOptions
): Uint8ClampedArray {
  const pixelCount = width * height;
  if (rgba.length !== pixelCount * 4 || width < 2 || height < 2) {
    return rgba;
  }

  const deblur = Math.max(0, Math.min(100, options.deblur ?? 60)) / 100;
  const sharpness = Math.max(0, Math.min(100, options.sharpness)) / 100;
  const denoise = Math.max(0, Math.min(100, options.denoise)) / 100;
  const clarity = Math.max(0, Math.min(100, options.clarity)) / 100;
  const vibrance = Math.max(0, Math.min(100, options.vibrance)) / 100;

  const working = new Uint8ClampedArray(rgba);
  const scratch = new Uint8ClampedArray(working.length);
  const stride = width * 4;

  // Step 1: Edge-preserving bilateral denoise (reuses scratch buffer)
  if (denoise > 0.02) {
    const strength = denoise * 0.72;
    const edgeThreshold = 14 + denoise * 36;
    const invThreshold = 1 / edgeThreshold;
    scratch.set(working);

    for (let y = 1; y < height - 1; y++) {
      applyDenoiseRow(scratch, working, y, width, stride, edgeThreshold, invThreshold, strength);
    }
  }

  // Step 2: Halo-free iterative Shock De-Blurring (reuses scratch buffer)
  if (deblur > 0.02) {
    const iterations =
      options.blurFixStrength === 'max' ? 3 : options.blurFixStrength === 'crisp' ? 2 : 1;
    const strength = (0.24 + deblur * 0.42) / Math.sqrt(iterations);

    for (let iter = 0; iter < iterations; iter++) {
      scratch.set(working);
      for (let y = 1; y < height - 1; y++) {
        applyShockDeblurRow(scratch, working, y, width, height, stride, strength);
      }
    }
  }

  // Step 3: Multi-scale detail sharpness, adaptive local clarity, and skin-safe vibrance
  if (sharpness > 0.01 || clarity > 0.01 || vibrance > 0.01) {
    const blurred = new Uint8ClampedArray(working.length);
    const longEdge = Math.max(width, height);
    const blurRadius = longEdge >= 2200 ? 3 : longEdge >= 1000 ? 2 : 1;

    separableBlurInto(working, scratch, blurred, width, height, blurRadius);

    applyFinalClarityRange(
      working,
      blurred,
      rgba,
      0,
      working.length,
      sharpness * 1.45,
      clarity * 0.58,
      clarity * 0.34,
      vibrance * 0.65
    );
  }

  return working;
}

/**
 * Memory-lean cooperative async clarity pipeline for up to 8K Cinema (50 MP) frames.
 * Modifies `working` in place to avoid duplicating a 200 MB base copy at 8K.
 */
export async function enhanceRgbaBufferAsync(
  working: Uint8ClampedArray,
  width: number,
  height: number,
  options: EnhanceOptions,
  signal?: AbortSignal
): Promise<Uint8ClampedArray> {
  const pixelCount = width * height;
  if (working.length !== pixelCount * 4 || width < 2 || height < 2) {
    return working;
  }

  const deblur = Math.max(0, Math.min(100, options.deblur ?? 60)) / 100;
  const sharpness = Math.max(0, Math.min(100, options.sharpness)) / 100;
  const denoise = Math.max(0, Math.min(100, options.denoise)) / 100;
  const clarity = Math.max(0, Math.min(100, options.clarity)) / 100;
  const vibrance = Math.max(0, Math.min(100, options.vibrance)) / 100;

  const stride = width * 4;
  const rowChunk = Math.max(120, Math.floor(800_000 / Math.max(1, width)));
  const scratch = new Uint8ClampedArray(working.length);

  if (denoise > 0.02) {
    const strength = denoise * 0.72;
    const edgeThreshold = 14 + denoise * 36;
    const invThreshold = 1 / edgeThreshold;
    scratch.set(working);

    for (let y = 1; y < height - 1; y++) {
      applyDenoiseRow(scratch, working, y, width, stride, edgeThreshold, invThreshold, strength);
      if (y % rowChunk === 0) {
        checkCancelled(signal);
        await yieldToEventLoop();
        checkCancelled(signal);
      }
    }
  }

  if (deblur > 0.02) {
    const iterations =
      options.blurFixStrength === 'max' ? 3 : options.blurFixStrength === 'crisp' ? 2 : 1;
    const strength = (0.24 + deblur * 0.42) / Math.sqrt(iterations);

    for (let iter = 0; iter < iterations; iter++) {
      scratch.set(working);
      for (let y = 1; y < height - 1; y++) {
        applyShockDeblurRow(scratch, working, y, width, height, stride, strength);
        if (y % rowChunk === 0) {
          checkCancelled(signal);
          await yieldToEventLoop();
          checkCancelled(signal);
        }
      }
    }
  }

  if (sharpness > 0.01 || clarity > 0.01 || vibrance > 0.01) {
    const blurred = new Uint8ClampedArray(working.length);
    const longEdge = Math.max(width, height);
    const blurRadius = longEdge >= 2200 ? 3 : longEdge >= 1000 ? 2 : 1;
    const span = blurRadius * 2 + 1;
    const invSpan = 1 / span;

    for (let y = 0; y < height; y++) {
      const row = y * stride;
      for (let x = 0; x < width; x++) {
        let sr = 0;
        let sg = 0;
        let sb = 0;
        for (let k = -blurRadius; k <= blurRadius; k++) {
          const cx = x + k < 0 ? 0 : x + k >= width ? width - 1 : x + k;
          const idx = row + cx * 4;
          sr += working[idx];
          sg += working[idx + 1];
          sb += working[idx + 2];
        }
        const out = row + x * 4;
        scratch[out] = sr * invSpan;
        scratch[out + 1] = sg * invSpan;
        scratch[out + 2] = sb * invSpan;
      }
      if ((y + 1) % rowChunk === 0) {
        checkCancelled(signal);
        await yieldToEventLoop();
        checkCancelled(signal);
      }
    }

    for (let y = 0; y < height; y++) {
      const row = y * stride;
      for (let x = 0; x < width; x++) {
        let sr = 0;
        let sg = 0;
        let sb = 0;
        for (let k = -blurRadius; k <= blurRadius; k++) {
          const cy = y + k < 0 ? 0 : y + k >= height ? height - 1 : y + k;
          const idx = cy * stride + x * 4;
          sr += scratch[idx];
          sg += scratch[idx + 1];
          sb += scratch[idx + 2];
        }
        const out = row + x * 4;
        blurred[out] = sr * invSpan;
        blurred[out + 1] = sg * invSpan;
        blurred[out + 2] = sb * invSpan;
      }
      if ((y + 1) % rowChunk === 0) {
        checkCancelled(signal);
        await yieldToEventLoop();
        checkCancelled(signal);
      }
    }

    const byteChunk = rowChunk * stride;
    for (let startByte = 0; startByte < working.length; startByte += byteChunk) {
      const endByte = Math.min(working.length, startByte + byteChunk);
      applyFinalClarityRange(
        working,
        blurred,
        working,
        startByte,
        endByte,
        sharpness * 1.45,
        clarity * 0.58,
        clarity * 0.34,
        vibrance * 0.65
      );
      checkCancelled(signal);
      await yieldToEventLoop();
      checkCancelled(signal);
    }
  }

  return working;
}
