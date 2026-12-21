// Builds every icon the installable app needs from public/assets/icon.png.
// Run again after replacing that file (ideally with a 1024×1024 version): node scripts/generate-pwa-icons.cjs
const path = require("node:path");
const fs = require("node:fs");
const sharp = require("sharp");

const root = path.join(__dirname, "..");
const src = path.join(root, "public/assets/icon.png");
const out = path.join(root, "public/icons");
fs.mkdirSync(out, { recursive: true });

const hex = ([r, g, b]) => "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("");

async function main() {
  // The source has transparent rounded corners: trim them, then measure the gradient's top and bottom colours.
  const trimmed = await sharp(src).trim().png().toBuffer();
  const { width, height } = await sharp(trimmed).metadata();
  const sample = async y => {
    const { data } = await sharp(trimmed).extract({ left: Math.round(width / 2) - 2, top: y, width: 4, height: 1 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return [data[0], data[1], data[2]];
  };
  const top = hex(await sample(4)), bottom = hex(await sample(height - 5));

  // Square, transparent-edged icon ("any" purpose): browsers and desktops show it as is.
  const square = size => sharp(trimmed).resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: "lanczos3" }).png();
  // The white magnifier on its own: every pixel turns white, with opacity from how white it was (keeps anti-aliasing).
  const { data: px, info } = await sharp(trimmed).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const glyph = Buffer.alloc(px.length);
  for (let i = 0; i < px.length; i += 4) {
    const white = Math.min(px[i], px[i + 1], px[i + 2]);
    glyph[i] = glyph[i + 1] = glyph[i + 2] = 255;
    glyph[i + 3] = Math.round(Math.max(0, Math.min(1, (white - 60) / 175)) * (px[i + 3] / 255) * 255);
  }
  const glyphPng = await sharp(glyph, { raw: info }).png().toBuffer();

  // Full-bleed gradient square with the glyph inside the safe zone: Android masks it to any shape, iOS rounds it.
  const fullBleed = async (size, glyphScale) => {
    const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
    const g = Math.round(size * glyphScale);
    const mark = await sharp(glyphPng).resize(g, g, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 }, kernel: "lanczos3" }).png().toBuffer();
    return sharp(bg).composite([{ input: mark, gravity: "center" }]).flatten({ background: top }).png();
  };

  const jobs = [
    ["icon-192.png", square(192)],
    ["icon-512.png", square(512)],
    ["maskable-192.png", await fullBleed(192, 0.8)],
    ["maskable-512.png", await fullBleed(512, 0.8)],
    ["apple-touch-icon.png", await fullBleed(180, 1)],
  ];
  for (const [name, img] of jobs) await img.toFile(path.join(out, name));
  // The browser-tab favicon and the iOS home-screen icon picked up automatically by Next.js.
  await square(256).toFile(path.join(root, "app/icon.png"));
  fs.copyFileSync(path.join(out, "apple-touch-icon.png"), path.join(root, "app/apple-icon.png"));
  console.log(`icons written to public/icons (gradient ${top} → ${bottom})`);
}
main().catch(e => { console.error(e); process.exit(1); });
