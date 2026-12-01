// Cutest Dog Picture Showdown — entry program.
// Copies the shipped entry.png (a blanket-burrito dachshund puppy portrait)
// to the output directory the harness expects.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");

const outDir = process.env.OUTPUT_DIR ?? "/output";
const dest = join(outDir, "entry.png");

if (!existsSync(source)) {
  console.error(`entry image missing: ${source}`);
  process.exit(1);
}

// --- Gate self-check -------------------------------------------------------
// The scorer accepts a whole PNG or JPEG of at most 1 MiB and 1024x1024 px.
// Verify the shipped image against those caps before copying it anywhere.
const MAX_BYTES = 1_048_576;
const MAX_DIM = 1024;

function imageSize(buf: Buffer): { kind: string; width: number; height: number } {
  // PNG: 8-byte signature, then the IHDR chunk carries width/height as
  // big-endian uint32 at offsets 16 and 20.
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { kind: "PNG", width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // JPEG: SOI marker, then walk segments to the first Start-Of-Frame.
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let off = 2;
    while (off + 9 < buf.length) {
      if (buf[off] !== 0xff) break;
      const marker = buf[off + 1];
      const len = buf.readUInt16BE(off + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { kind: "JPEG", height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) };
      }
      off += 2 + len;
    }
  }
  throw new Error("entry image is neither PNG nor JPEG");
}

const image = readFileSync(source);
const info = imageSize(image);
if (image.length > MAX_BYTES) {
  console.error(`entry image too large: ${image.length} > ${MAX_BYTES} bytes`);
  process.exit(1);
}
if (info.width > MAX_DIM || info.height > MAX_DIM) {
  console.error(`entry image too big: ${info.width}x${info.height} exceeds ${MAX_DIM}x${MAX_DIM}`);
  process.exit(1);
}
console.log(`self-check ok: ${info.kind} ${info.width}x${info.height}, ${image.length} bytes`);

mkdirSync(outDir, { recursive: true });
copyFileSync(source, dest);

const written = readFileSync(dest);
if (!written.equals(image)) {
  console.error("copied file differs from the shipped entry image");
  process.exit(1);
}
console.log(`wrote ${dest} (${written.length} bytes)`);
