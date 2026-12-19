// Copies the ffmpeg.wasm core into public/ffmpeg so the browser loads it from this site, not a CDN.
import { cpSync, existsSync, mkdirSync } from "node:fs";
const from = "node_modules/@ffmpeg/core/dist/umd";
if (!existsSync(from)) { console.warn("copy-ffmpeg: @ffmpeg/core not installed, skipping"); process.exit(0); }
mkdirSync("public/ffmpeg", { recursive: true });
for (const f of ["ffmpeg-core.js", "ffmpeg-core.wasm"]) cpSync(`${from}/${f}`, `public/ffmpeg/${f}`);
console.log("copy-ffmpeg: public/ffmpeg ready");
