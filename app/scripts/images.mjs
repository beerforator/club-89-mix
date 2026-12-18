// Keep stable image URLs (including those stored with existing demo check-ins).
// Vite copies originals to dist first. Only optimize the disposable build output.
import { readFile, writeFile, readdir, unlink } from "node:fs/promises";
import sharp from "sharp";

const dir = new URL("../dist/images/", import.meta.url);
const unused = new Set(["figma/game-art.png", "figma/traveler.webp"]);
let before = 0, after = 0;
for (const file of await readdir(dir, { recursive: true })) {
  const path = new URL(file, dir);
  if (unused.has(file) || file.endsWith(".json")) {
    await unlink(path);
    continue;
  }
  if (!/\.(webp|jpg)$/.test(file) || file.endsWith("/logo.webp")) continue;
  const input = await readFile(path);
  const avatar = file.startsWith("demo-avatars/") || file === "figma/camp.webp";
  // Keep the extra resolution for portraits zoomed by CSS and detail galleries.
  const size = avatar ? (file.endsWith("demo-4.jpg") ? 720 : 360)
    : file === "figma/kamchatka.webp" ? 480 : 860;
  const image = sharp(input).rotate().resize(size, size, { fit: "inside", withoutEnlargement: true });
  const output = await (file.endsWith(".jpg")
    ? image.jpeg({ quality: avatar ? 80 : 76, mozjpeg: true })
    : image.webp({ quality: file.startsWith("onboarding/") ? 82 : 76, effort: 5 })
  ).toBuffer();
  before += input.length;
  after += Math.min(output.length, input.length);
  if (output.length < input.length) await writeFile(path, output);
}
console.log("Photos (kB)", Math.ceil(before / 1000), "→", Math.ceil(after / 1000));
