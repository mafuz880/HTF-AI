import {
  calculateTargetDimensions,
  enhanceRgbaBufferAsync,
  EnhanceOptions,
  ExportFormat,
  lanczos3ResizeRgbaAsync,
  ResolutionPresetId,
} from './imageMath';

export interface LoadedImageSource {
  id: string;
  name: string;
  srcUrl: string;
  width: number;
  height: number;
  fileSizeBytes?: number;
  isObjectUrl: boolean;
}

export interface UpscaleResult {
  blobUrl: string;
  blob: Blob;
  width: number;
  height: number;
  fileSizeBytes: number;
  format: ExportFormat;
  elapsedMs: number;
}

const yieldFrame = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 12);
  });

export function detectImageMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 4) return null;

  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  // GIF: GIF8
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'image/gif';
  }
  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }
  // AVIF / HEIF ftyp box
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (brand === 'avif' || brand === 'avis' || brand === 'heic' || brand === 'mif1') {
      return 'image/avif';
    }
  }
  // SVG text signature
  const headText = new TextDecoder().decode(bytes.slice(0, Math.min(bytes.length, 64))).trimStart();
  if (headText.startsWith('<svg') || headText.startsWith('<?xml')) {
    return 'image/svg+xml';
  }

  return null;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          'Could not decode this file as an image. Please upload PNG, JPG, WebP, AVIF, or an HTF AI .htf image file.'
        )
      );
    img.src = src;
  });
}

export async function loadImageFromFile(file: File): Promise<LoadedImageSource> {
  const isHtf = /\.htf$/i.test(file.name);
  const headBuf = await file.slice(0, 64).arrayBuffer();
  const detectedMime = detectImageMimeFromBytes(new Uint8Array(headBuf));

  const mime =
    detectedMime || (file.type && file.type.startsWith('image/') ? file.type : null);

  if (!mime && !isHtf) {
    throw new Error(
      'Unsupported file type. Please upload an image file (PNG, JPG, WebP, AVIF) or a .htf image export.'
    );
  }

  const blobForDecode: Blob =
    mime && mime !== file.type ? new Blob([file], { type: mime }) : file;

  const objectUrl = URL.createObjectURL(blobForDecode);
  try {
    const img = await loadImageElement(objectUrl);
    return {
      id: `upload-${Date.now()}`,
      name: file.name,
      srcUrl: objectUrl,
      width: img.naturalWidth,
      height: img.naturalHeight,
      fileSizeBytes: file.size,
      isObjectUrl: true,
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export interface UpscaleProgress {
  percent: number;
  stage: string;
}

/**
 * Upscales using true separable Lanczos-3 sinc interpolation followed by
 * bilateral denoise, iterative de-blurring, multi-scale detail recovery, and skin-safe clarity.
 */
export async function upscaleAndEnhanceImage(
  sourceUrl: string,
  presetId: ResolutionPresetId,
  options: EnhanceOptions,
  format: ExportFormat,
  quality: number,
  onProgress?: (progress: UpscaleProgress) => void,
  signal?: AbortSignal
): Promise<UpscaleResult> {
  const checkAbort = () => {
    if (signal?.aborted) {
      throw new DOMException('Render superseded by newer settings', 'AbortError');
    }
  };

  const startTime = performance.now();
  onProgress?.({ percent: 8, stage: 'Decoding source pixels' });
  await yieldFrame();
  checkAbort();

  const img = await loadImageElement(sourceUrl);
  checkAbort();

  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  const target = calculateTargetDimensions(srcW, srcH, presetId);

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcW;
  srcCanvas.height = srcH;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) {
    throw new Error('Canvas 2D context is unavailable in this browser.');
  }
  srcCtx.drawImage(img, 0, 0, srcW, srcH);
  const srcData = srcCtx.getImageData(0, 0, srcW, srcH);
  srcCanvas.width = 0;
  srcCanvas.height = 0;

  onProgress?.({
    percent: 22,
    stage: `Lanczos-3 resampling to ${target.width} × ${target.height}`,
  });
  await yieldFrame();
  checkAbort();

  const upscaledPixels = await lanczos3ResizeRgbaAsync(
    srcData.data,
    srcW,
    srcH,
    target.width,
    target.height,
    signal,
    (frac) => {
      onProgress?.({
        percent: Math.round(22 + frac * 38),
        stage: `Lanczos-3 resampling to ${target.width} × ${target.height}`,
      });
    }
  );
  checkAbort();

  onProgress?.({
    percent: 64,
    stage: 'Running de-blur iterations & face clarity',
  });
  await yieldFrame();
  checkAbort();

  const enhancedPixels = await enhanceRgbaBufferAsync(
    upscaledPixels,
    target.width,
    target.height,
    options,
    signal
  );
  checkAbort();

  const outCanvas = document.createElement('canvas');
  outCanvas.width = target.width;
  outCanvas.height = target.height;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    outCanvas.width = 0;
    outCanvas.height = 0;
    throw new Error(
      `Your phone browser hit a memory limit at ${target.tierLabel}. Try 4K, 5K, or 6K, or switch export to JPG.`
    );
  }
  const outImageData = new ImageData(
    enhancedPixels as Uint8ClampedArray<ArrayBuffer>,
    target.width,
    target.height
  );
  outCtx.putImageData(outImageData, 0, 0);

  onProgress?.({
    percent: 88,
    stage: `Encoding ${target.tierLabel} export`,
  });
  await yieldFrame();
  checkAbort();

  const q = Math.max(0.5, Math.min(1, quality / 100));
  let blob: Blob;
  try {
    blob = await new Promise<Blob>((resolve, reject) => {
      outCanvas.toBlob(
        (result) => {
          if (!result) {
            reject(
              new Error(
                `Encoding ${target.tierLabel} exceeded device browser memory. Try 5K or 6K, or switch format to JPG.`
              )
            );
            return;
          }
          resolve(result);
        },
        format,
        format === 'image/png' ? undefined : q
      );
    });
  } finally {
    outCanvas.width = 0;
    outCanvas.height = 0;
  }
  checkAbort();

  const blobUrl = URL.createObjectURL(blob);
  onProgress?.({ percent: 100, stage: 'Complete' });

  return {
    blobUrl,
    blob,
    width: target.width,
    height: target.height,
    fileSizeBytes: blob.size,
    format,
    elapsedMs: Math.round(performance.now() - startTime),
  };
}
