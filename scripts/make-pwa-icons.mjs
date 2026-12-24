// Builds PWA PNG icons from the Cloudee logo SVG (white square background, padded for maskable).
import { createRequire } from "node:module";
const sharp = createRequire(new URL("../web/package.json", import.meta.url))("sharp");
import { readFileSync, mkdirSync } from "node:fs";
const svg = readFileSync(new URL("../web/src/app/icon.svg", import.meta.url));
const out = new URL("../web/public/icons/", import.meta.url);
mkdirSync(out, { recursive: true });
for (const [size, pad, name] of [[192, 0.12, "icon-192.png"], [512, 0.12, "icon-512.png"], [512, 0.22, "maskable-512.png"], [180, 0.12, "apple-touch-icon.png"]]) {
  const inner = Math.round(size * (1 - 2 * pad));
  const logo = await sharp(svg, { density: 600 }).resize(inner, inner).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } })
    .composite([{ input: logo, gravity: "center" }]).png().toFile(new URL(name, out).pathname.replace(/^\/(\w:)/, "$1"));
}
console.log("icons done");
