const MAX_DIMENSION = 256;
const MAX_DATA_URL_LENGTH = 35_000;

export async function downscaleThumbnailToWebp(
  sourceDataUrl: string | null,
): Promise<string | null> {
  if (!sourceDataUrl) return null;
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return sourceDataUrl.length <= MAX_DATA_URL_LENGTH ? sourceDataUrl : null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height, 1));
      const width = Math.max(1, Math.round(img.width * ratio));
      const height = Math.max(1, Math.round(img.height * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(sourceDataUrl.length <= MAX_DATA_URL_LENGTH ? sourceDataUrl : null);
        return;
      }

      ctx.fillStyle = '#111114';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const quality of [0.82, 0.7, 0.55, 0.4]) {
        const webpUrl = canvas.toDataURL('image/webp', quality);
        if (
          webpUrl.startsWith('data:image/webp;base64,') &&
          webpUrl.length <= MAX_DATA_URL_LENGTH
        ) {
          resolve(webpUrl);
          return;
        }
      }

      const fallback = canvas.toDataURL('image/jpeg', 0.55);
      resolve(fallback.length <= MAX_DATA_URL_LENGTH ? fallback : null);
    };
    img.onerror = () => resolve(null);
    img.src = sourceDataUrl;
  });
}
