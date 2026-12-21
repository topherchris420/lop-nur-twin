import * as THREE from "three";

/**
 * The average linear colour of a texture, for the light tracer's albedo.
 *
 * Every map here is a canvas or a data texture made at load, so its pixels are
 * readable. Drawing a canvas into a small one does the averaging; what is left
 * is few enough to sum here, in linear light, because the mean of encoded
 * values is darker than the mean of the light they stand for.
 */

const SIDE = 16;
const cache = new WeakMap<THREE.Texture, THREE.Color | null>();
const _pixel = new THREE.Color();

function average(
  data: ArrayLike<number>,
  channels: number,
  scale: number,
  srgb: boolean,
): THREE.Color | null {
  const pixels = Math.floor(data.length / channels);
  if (pixels === 0) return null;
  // A large map is sampled, not summed: a few thousand texels settle a mean.
  const step = Math.max(1, Math.floor(pixels / 4096));
  const sum = new THREE.Color(0, 0, 0);
  let n = 0;
  for (let i = 0; i < pixels; i += step) {
    const at = i * channels;
    const r = (data[at] ?? 0) * scale;
    const g = channels > 1 ? (data[at + 1] ?? 0) * scale : r;
    const b = channels > 2 ? (data[at + 2] ?? 0) * scale : r;
    if (srgb) _pixel.setRGB(r, g, b, THREE.SRGBColorSpace);
    else _pixel.setRGB(r, g, b);
    sum.add(_pixel);
    n += 1;
  }
  return sum.multiplyScalar(1 / n);
}

export function averageTextureColor(texture: THREE.Texture): THREE.Color | null {
  const known = cache.get(texture);
  if (known !== undefined) return known;
  let result: THREE.Color | null = null;
  const srgb = texture.colorSpace === THREE.SRGBColorSpace;
  const image = texture.image as
    { data?: ArrayLike<number>; width?: number; height?: number } | null | undefined;
  if (image?.data && image.width && image.height) {
    const channels = Math.round(image.data.length / (image.width * image.height));
    const scale = image.data instanceof Uint8Array ? 1 / 255 : 1;
    if (channels >= 1 && channels <= 4 && !(image.data instanceof Uint16Array)) {
      result = average(image.data, channels, scale, srgb);
    }
  } else if (image && typeof document !== "undefined") {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = SIDE;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (context) {
        context.imageSmoothingQuality = "high";
        context.drawImage(image as CanvasImageSource, 0, 0, SIDE, SIDE);
        result = average(context.getImageData(0, 0, SIDE, SIDE).data, 4, 1 / 255, srgb);
      }
    } catch {
      // An image that cannot be read contributes its material's colour alone.
      result = null;
    }
  }
  cache.set(texture, result);
  return result;
}
