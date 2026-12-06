export type MediaRecord = { original: Blob; preview: Blob; type: string };
const pending = new Map<string, MediaRecord>();
const saved = new Map<string, string>();
const views = new Map<
  string,
  { photo: string; photoPreview: string; photoType: string }
>();
export function validatePhotoFile(file: Blob) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("Выберите JPG, PNG или WebP");
  if (!file.size || file.size > 20 * 1024 * 1024)
    throw Error("Размер фотографии должен быть от 1 байта до 20 МБ");
}
export async function preparePhoto(file: File): Promise<string> {
  validatePhotoFile(file);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw Error("Не удалось открыть фотографию. Выберите другой файл");
  }
  try {
    const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw Error("Не удалось подготовить фотографию");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const preview = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) =>
          b ? resolve(b) : reject(Error("Не удалось подготовить превью")),
        "image/webp",
        0.8,
      ),
    );
    const url = URL.createObjectURL(file);
    pending.set(url, { original: file, preview, type: file.type });
    return url;
  } finally {
    bitmap.close();
  }
}
export function releasePending(url: string) {
  if (pending.delete(url)) URL.revokeObjectURL(url);
}
export function mediaForPhoto(photo: string): MediaRecord | undefined {
  const staged = pending.get(photo);
  if (staged) return staged;
  if (!photo.startsWith("data:image/")) return;
  const match = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/s.exec(photo);
  if (!match) throw Error("Повреждена сохранённая фотография");
  const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
  const original = new Blob([bytes], { type: match[1] });
  return { original, preview: original, type: match[1] };
}
export const savedMediaId = (url: string) => saved.get(url);
export function markMediaSaved(url: string, id: string) {
  saved.set(url, id);
  pending.delete(url);
}
export function mediaView(id: string, record: MediaRecord) {
  let view = views.get(id);
  if (!view) {
    view = {
      photo: URL.createObjectURL(record.original),
      photoPreview: URL.createObjectURL(record.preview),
      photoType: record.type,
    };
    views.set(id, view);
    saved.set(view.photo, id);
  }
  return view;
}
