// Compresses the vault's images in place before the deploy builds the site (never committed): JPEG and WebP at
// quality 80, PNG to an optimised palette, same names, formats and pixel sizes. A result is kept only when it is at
// least 5% smaller. Results are cached by the original's hash, so a deploy only compresses new or changed images.
// usage: node compress-images.mjs <vault> <cache folder>   (needs sharp: npm install sharp)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const sharp = createRequire(path.join(process.cwd(), "package.json"))("sharp");
sharp.cache(false);
const SETTINGS = "v1 jpeg80-mozjpeg png-palette85 webp80"; // change to recompress everything
const [vault, cache] = process.argv.slice(2);
fs.mkdirSync(cache, { recursive: true });

const files = execFileSync("git", ["-C", vault, "ls-files", "-z"], { maxBuffer: 1 << 26 })
  .toString("utf8")
  .split("\0")
  .filter((f) => /\.(jpe?g|png|webp)$/i.test(f) && !f.startsWith("private/"));

async function compress(input, ext) {
  const img = sharp(input, { limitInputPixels: false }).rotate();
  if (ext === ".png") return img.png({ palette: true, quality: 85, effort: 8, compressionLevel: 9 }).toBuffer();
  if (ext === ".webp") return img.webp({ quality: 80, effort: 5 }).toBuffer();
  return img.jpeg({ quality: 80, mozjpeg: true }).toBuffer();
}

const used = new Set();
let before = 0, after = 0, hits = 0, done = 0, failed = 0;
async function one(rel) {
  const file = path.join(vault, rel);
  const input = fs.readFileSync(file);
  const hash = crypto.createHash("sha256").update(SETTINGS).update(input).digest("hex");
  const cached = path.join(cache, hash);
  used.add(hash);
  before += input.length;
  let output;
  if (fs.existsSync(cached)) {
    hits++;
    output = fs.readFileSync(cached); // empty: compressing didn't pay off
  } else {
    try {
      output = await compress(input, path.extname(rel).toLowerCase());
      if (output.length > input.length * 0.95) output = Buffer.alloc(0);
    } catch (err) {
      failed++;
      console.log(`::warning file=${rel}::Not compressed: ${err.message}`);
      output = Buffer.alloc(0);
    }
    fs.writeFileSync(cached, output);
  }
  if (output.length) fs.writeFileSync(file, output);
  after += output.length || input.length;
  done++;
}

let next = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (next < files.length) await one(files[next++]);
  }),
);
// drop results for images that are gone or changed, so the cache doesn't grow
for (const name of fs.readdirSync(cache)) if (!used.has(name)) fs.rmSync(path.join(cache, name));
const mb = (n) => (n / 1e6).toFixed(1) + " MB";
console.log(`${done} images, ${hits} from the cache${failed ? `, ${failed} failed` : ""}: ${mb(before)} -> ${mb(after)}`);
