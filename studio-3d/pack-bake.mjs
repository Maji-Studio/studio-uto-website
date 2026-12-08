// Packs a bake (studio-3d/bake.py) for the website: PNG lightmaps to WebP,
// plus the model and bake.json, into public/studio-3d/baked/.
//   node studio-3d/pack-bake.mjs <bake-out-dir> [size]
// With a size, larger maps are scaled down to it. Baking at 4096 and packing
// at 2048 averages four baked texels into one, which is cleaner than a 2048
// bake, and keeps the page's download and texture memory where they were.
import { copyFile, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const from = process.argv[2];
const size = Number(process.argv[3]) || undefined;
const to = "public/studio-3d/baked";
await mkdir(to, { recursive: true });
for (const file of await readdir(from)) {
  if (file.endsWith(".png")) {
    let image = sharp(path.join(from, file));
    if (size)
      image = image.resize(size, size, {
        kernel: "lanczos3",
        withoutEnlargement: true,
      });
    await image
      .webp({ quality: 90 })
      .toFile(path.join(to, file.replace(".png", ".webp")));
  } else if (file.endsWith(".glb") || file.endsWith(".json")) {
    await copyFile(path.join(from, file), path.join(to, file));
  }
}
console.log((await readdir(to)).join("\n"));
