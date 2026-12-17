export const photoLimit = 15 * 1024 * 1024;
const types = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic", "image/heif"];
export const proposalAccept = [...types, ".jpg", ".jpeg", ".heic", ".heif"].join(",");

export function isMapLink(value: string) {
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol)) return false;
    const domain = url.hostname.replace(/^www\./, "");
    if (/^maps\.yandex\.(ru|com|by|kz|uz|com\.tr)$/.test(domain)) return true;
    return /^(yandex\.(ru|com|by|kz|uz|com\.tr)|ya\.ru)$/.test(domain) && /^\/maps(\/|$)/.test(url.pathname);
  } catch {
    return false;
  }
}

async function compress(bitmap: ImageBitmap) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Не удалось обработать фото");
  // Bound the canvas even for very large phone images. Always encode from the source.
  let scale = Math.min(1, 4800 / Math.max(bitmap.width, bitmap.height));
  for (;;) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const jpg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (jpg && jpg.size <= photoLimit) return jpg;
    if (Math.max(canvas.width, canvas.height) <= 640) throw Error("Не удалось сжать фотографию");
    scale *= 0.75;
  }
}

export async function proposalPhoto(file: File): Promise<string> {
  const heic = /^image\/hei[cf]$/.test(file.type) || /\.hei[cf]$/i.test(file.name);
  const supported = file.type ? types.includes(file.type) : /\.(jpe?g|png|webp|avif)$/i.test(file.name);
  if (!heic && !supported) throw Error("Выберите JPEG, PNG, HEIC, HEIF, WebP или AVIF");
  let bitmap: ImageBitmap;
  try {
    if (heic) {
      const { heicTo } = await import("heic-to");
      bitmap = await heicTo({ blob: file, type: "bitmap" });
    } else {
      bitmap = await createImageBitmap(file);
    }
  } catch {
    throw Error("Не удалось открыть фотографию, выберите другой файл");
  }
  try {
    const image = heic || file.size > photoLimit || !file.type ? await compress(bitmap) : file;
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(Error("Не удалось прочитать фотографию"));
      reader.readAsDataURL(image);
    });
  } finally {
    bitmap.close();
  }
}
