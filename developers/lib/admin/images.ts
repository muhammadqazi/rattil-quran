/**
 * The photo an approved mosque request publishes. The browser shrinks the sender's photo to at most
 * 1000 px (WebP, or JPEG where the browser can't write WebP) before it is sent; the server checks the
 * bytes really are that kind of image and reads its size from the file itself, not from the browser.
 */
export const MAX_PHOTO_BYTES = 700 * 1024;
export const MAX_PHOTO_SIDE = 1000;

export type PhotoInfo = { type: 'image/webp' | 'image/jpeg'; ext: 'webp' | 'jpg'; width: number; height: number };

const u24 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);

/** The kind and size of a WebP or JPEG file, or null if it is neither (or the header is cut short). */
export function photoInfo(b: Uint8Array): PhotoInfo | null {
  const ascii = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
  if (b.length > 30 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    const chunk = ascii(12, 4);
    if (chunk === 'VP8 ' && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) {
      return { type: 'image/webp', ext: 'webp', width: (b[26] | (b[27] << 8)) & 0x3fff, height: (b[28] | (b[29] << 8)) & 0x3fff };
    }
    if (chunk === 'VP8L' && b[20] === 0x2f) {
      const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return { type: 'image/webp', ext: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') return { type: 'image/webp', ext: 'webp', width: u24(b, 24) + 1, height: u24(b, 27) + 1 };
    return null;
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    // Walk the segments to the frame header (SOF0–SOF15, except DHT, JPG and DAC).
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      const length = (b[i + 2] << 8) | b[i + 3];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { type: 'image/jpeg', ext: 'jpg', height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
      }
      i += 2 + length;
    }
  }
  return null;
}

/** Why this photo can't be published, or null if it's fine. */
export function photoProblem(b: Uint8Array): string | null {
  if (b.length > MAX_PHOTO_BYTES) return 'The photo is too big after shrinking.';
  const info = photoInfo(b);
  if (!info) return 'That isn’t a WebP or JPEG photo.';
  if (!info.width || !info.height || Math.max(info.width, info.height) > MAX_PHOTO_SIDE) return 'The photo isn’t the expected size.';
  return null;
}
