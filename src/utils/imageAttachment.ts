import type { AttachedImage } from '../types/braindump';

const MAX_DIMENSION = 1400;
const SUPPORTED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode the selected image.'));
    img.src = src;
  });
}

export async function prepareImageAttachment(file: File): Promise<AttachedImage> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, or WebP).');
  }

  const dataUrl = await readFileAsDataUrl(file);
  const rawBase64 = dataUrl.split(',')[1] || '';
  const fallbackMime = SUPPORTED_IMAGE_TYPES.has(file.type)
    ? file.type
    : 'image/jpeg';

  // Compress large camera photos via offscreen canvas for fast Gemini uploads
  try {
    const img = await loadImageElement(dataUrl);
    const largestSide = Math.max(img.naturalWidth, img.naturalHeight);
    const shouldCompress =
      largestSide > MAX_DIMENSION ||
      !SUPPORTED_IMAGE_TYPES.has(file.type) ||
      rawBase64.length > 1_600_000;

    if (shouldCompress && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const scale = largestSide > MAX_DIMENSION ? MAX_DIMENSION / largestSide : 1;
      const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.85);
        const compressedBase64 = compressedUrl.split(',')[1] || '';
        if (compressedBase64) {
          return {
            name: file.name || 'photo.jpg',
            mimeType: 'image/jpeg',
            base64Data: compressedBase64,
            previewUrl: compressedUrl,
          };
        }
      }
    }
  } catch {
    // Fall back to original data URL when canvas compression is unavailable
  }

  return {
    name: file.name || 'image',
    mimeType: fallbackMime,
    base64Data: rawBase64,
    previewUrl: dataUrl,
  };
}
