import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHtfDownloadFilename,
  calculateTargetDimensions,
  clampByte,
  enhanceRgbaBuffer,
  estimateExportSizeLabel,
  formatBytes,
  lanczos3Kernel,
  lanczos3ResizeRgba,
} from './imageMath';
import { detectImageMimeFromBytes } from './upscaleCanvas';

test('calculateTargetDimensions computes exact 3K Studio dimensions for 16:9 landscape', () => {
  const result = calculateTargetDimensions(1280, 720, '3k');
  assert.equal(result.width, 3072);
  assert.equal(result.height, 1728);
  assert.equal(result.tierLabel, '3K Studio');
  assert.equal(result.scaleFactor, 2.4);
});

test('calculateTargetDimensions computes exact 4K UHD dimensions for 16:9 landscape', () => {
  const result = calculateTargetDimensions(1280, 720, '4k-uhd');
  assert.equal(result.width, 3840);
  assert.equal(result.height, 2160);
  assert.equal(result.tierLabel, '4K UHD');
  assert.equal(result.scaleFactor, 3);
});

test('calculateTargetDimensions preserves portrait orientation for 4K Cinema', () => {
  const result = calculateTargetDimensions(900, 1200, '4k-cinema');
  assert.equal(result.height, 4096);
  assert.equal(result.width, 3072);
  assert.equal(result.tierLabel, '4K Cinema');
});

test('calculateTargetDimensions computes exact 5K, 6K, 7K, and 8K dimensions', () => {
  const k5 = calculateTargetDimensions(1920, 1080, '5k');
  assert.equal(k5.width, 5120);
  assert.equal(k5.height, 2880);
  assert.equal(k5.tierLabel, '5K Studio');

  const k6 = calculateTargetDimensions(1920, 1080, '6k');
  assert.equal(k6.width, 6144);
  assert.equal(k6.height, 3456);
  assert.equal(k6.tierLabel, '6K Studio');

  const k7 = calculateTargetDimensions(1920, 1080, '7k');
  assert.equal(k7.width, 7168);
  assert.equal(k7.height, 4032);
  assert.equal(k7.tierLabel, '7K Ultra');

  const uhd = calculateTargetDimensions(1920, 1080, '8k-uhd');
  assert.equal(uhd.width, 7680);
  assert.equal(uhd.height, 4320);
  assert.equal(uhd.tierLabel, '8K UHD');

  const cinema = calculateTargetDimensions(1920, 1080, '8k-cinema');
  assert.equal(cinema.width, 8192);
  assert.equal(cinema.height, 4608);
  assert.equal(cinema.tierLabel, '8K Cinema');
});

test('buildHtfDownloadFilename starts with htf- and ends with .png, .jpg, or .webp', () => {
  assert.equal(buildHtfDownloadFilename('hs1000028.jpg', 'image/png'), 'htf-hs1000028.png');
  assert.equal(buildHtfDownloadFilename('hs1000028.png', 'image/jpeg'), 'htf-hs1000028.jpg');
  assert.equal(buildHtfDownloadFilename('hs1000028.webp', 'image/webp'), 'htf-hs1000028.webp');
  assert.equal(buildHtfDownloadFilename('htf-photo.png', 'image/jpeg'), 'htf-photo.jpg');
  assert.equal(buildHtfDownloadFilename('HTF_photo.jpg', 'image/webp'), 'htf-photo.webp');
  assert.equal(buildHtfDownloadFilename('hs1000028png.htf', 'image/jpeg'), 'htf-hs1000028.jpg');
  assert.equal(buildHtfDownloadFilename('hs1000028png.htf', 'image/png'), 'htf-hs1000028.png');
  assert.equal(buildHtfDownloadFilename('   .png', 'image/png'), 'htf-image.png');
});

test('detectImageMimeFromBytes identifies PNG, JPEG, and WebP signatures inside .htf blobs', () => {
  assert.equal(detectImageMimeFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d])), 'image/png');
  assert.equal(detectImageMimeFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(
    detectImageMimeFromBytes(
      new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])
    ),
    'image/webp'
  );
  assert.equal(detectImageMimeFromBytes(new Uint8Array([0x00, 0x01, 0x02, 0x03])), null);
});

test('lanczos3Kernel evaluates center at 1 and zero outside support', () => {
  assert.equal(lanczos3Kernel(0), 1);
  assert.equal(lanczos3Kernel(3), 0);
  assert.equal(lanczos3Kernel(-3.5), 0);
  assert.ok(lanczos3Kernel(0.5) > 0.5);
});

test('lanczos3ResizeRgba upscales RGBA buffer cleanly while preserving flat colors and alpha', () => {
  const srcW = 4;
  const srcH = 4;
  const src = new Uint8ClampedArray(srcW * srcH * 4);
  for (let i = 0; i < src.length; i += 4) {
    src[i] = 100;
    src[i + 1] = 150;
    src[i + 2] = 200;
    src[i + 3] = 240;
  }

  const dst = lanczos3ResizeRgba(src, srcW, srcH, 10, 10);
  assert.equal(dst.length, 10 * 10 * 4);
  for (let i = 0; i < dst.length; i += 4) {
    assert.ok(Math.abs(dst[i] - 100) <= 1);
    assert.ok(Math.abs(dst[i + 1] - 150) <= 1);
    assert.ok(Math.abs(dst[i + 2] - 200) <= 1);
    assert.equal(dst[i + 3], 240);
  }
});

test('enhanceRgbaBuffer iterative deblur and sharpening tighten soft edge transitions', () => {
  const width = 8;
  const height = 8;
  const input = new Uint8ClampedArray(width * height * 4);

  // Soft 2-pixel ramp edge: 60 -> 100 -> 140 -> 180
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const val = x <= 2 ? 60 : x === 3 ? 100 : x === 4 ? 140 : 180;
      input[idx] = val;
      input[idx + 1] = val;
      input[idx + 2] = val;
      input[idx + 3] = 210;
    }
  }

  const output = enhanceRgbaBuffer(input, width, height, {
    deblur: 90,
    sharpness: 75,
    denoise: 0,
    clarity: 30,
    vibrance: 0,
    blurFixStrength: 'max',
  });

  assert.equal(output.length, input.length);
  for (let i = 3; i < output.length; i += 4) {
    assert.equal(output[i], 210);
  }

  const originalStep = input[(3 * width + 4) * 4] - input[(3 * width + 3) * 4]; // 40
  const restoredStep = output[(3 * width + 4) * 4] - output[(3 * width + 3) * 4];
  assert.ok(
    restoredStep > originalStep + 20,
    `Expected deblur to tighten transition (>60), got ${restoredStep}`
  );
});

test('enhanceRgbaBuffer denoise smooths isolated high-frequency noise', () => {
  const width = 5;
  const height = 5;
  const input = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < input.length; i += 4) {
    input[i] = 120;
    input[i + 1] = 120;
    input[i + 2] = 120;
    input[i + 3] = 255;
  }
  const center = (2 * width + 2) * 4;
  input[center] = 140;
  input[center + 1] = 140;
  input[center + 2] = 140;

  const output = enhanceRgbaBuffer(input, width, height, {
    deblur: 0,
    sharpness: 0,
    denoise: 80,
    clarity: 0,
    vibrance: 0,
    blurFixStrength: 'gentle',
  });

  assert.ok(output[center] < 140, `Expected noisy center pixel to smooth below 140, got ${output[center]}`);
  assert.ok(output[center] >= 120);
});

test('clampByte and formatBytes handle boundary inputs cleanly', () => {
  assert.equal(clampByte(-12), 0);
  assert.equal(clampByte(299.8), 255);
  assert.equal(clampByte(127.6), 128);
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2 KB');
  assert.equal(formatBytes(2.5 * 1024 * 1024), '2.50 MB');
  assert.ok(estimateExportSizeLabel(3840, 2160, 'image/png', 92).startsWith('~'));
});
