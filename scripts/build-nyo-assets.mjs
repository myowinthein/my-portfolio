import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { deflateSync, inflateSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Offline asset build only. Deployment uses the committed outputs and needs
// neither ffmpeg nor cwebp. No source artwork or calibration is rewritten.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(root, 'assets/nyo-source');
const outputRoot = path.join(root, 'public/assets/nyo');
const manifestPath = path.join(root, 'utils/nyo-art-data.json');
const check = process.argv.includes('--check');
const padding = 2;
const sources = JSON.parse(await readFile(path.join(sourceRoot, 'frames.json'), 'utf8'));
const previous = JSON.parse(await readFile(manifestPath, 'utf8'));
const temporary = await mkdtemp(path.join(tmpdir(), 'nyo-assets-'));
const outputs = new Map();
const manifest = {};

function run(command, args, input) {
  const result = spawnSync(command, args, { input, maxBuffer: 64 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${command}: ${result.error?.message ?? result.stderr.toString()}`);
  return result.stdout;
}
function decode(filename) {
  return run('ffmpeg', ['-v', 'error', '-i', filename, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-']);
}
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const payload = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4), crc = Buffer.alloc(4);
  length.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(payload));
  return Buffer.concat([length, payload, crc]);
}
function profile(bytes) {
  if (bytes.subarray(1, 4).toString() === 'PNG') {
    for (let offset = 8; offset < bytes.length;) {
      const length = bytes.readUInt32BE(offset), type = bytes.toString('ascii', offset + 4, offset + 8);
      const data = bytes.subarray(offset + 8, offset + 8 + length);
      if (type === 'iCCP') return inflateSync(data.subarray(data.indexOf(0) + 2));
      offset += length + 12;
    }
  } else if (bytes.toString('ascii', 0, 4) === 'RIFF') {
    for (let offset = 12; offset + 8 <= bytes.length;) {
      const length = bytes.readUInt32LE(offset + 4);
      if (bytes.toString('ascii', offset, offset + 4) === 'ICCP') return bytes.subarray(offset + 8, offset + 8 + length);
      offset += 8 + length + (length % 2);
    }
  }
  return null;
}
function png(width, height, rgba, icc) {
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = 6;
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) rgba.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    ...(icc ? [chunk('iCCP', Buffer.concat([Buffer.from('ICC\0\0'), deflateSync(icc)]))] : []),
    chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
function pack(frames) {
  const rectangles = frames.flatMap((row, r) => row.map((frame, f) => ({ r, f, width: frame.rect[2] + padding * 2, height: frame.rect[3] + padding * 2 })))
    .sort((a, b) => b.height - a.height || b.width - a.width || a.r - b.r || a.f - b.f);
  let best;
  for (let width = Math.max(...rectangles.map(r => r.width)); width <= 2048; width += 16) {
    const shelves = [], positions = [];
    let usedWidth = 0, height = 0;
    for (const rectangle of rectangles) {
      let shelf = shelves.filter(s => s.height >= rectangle.height && s.x + rectangle.width <= width)
        .sort((a, b) => (width - a.x - rectangle.width) - (width - b.x - rectangle.width))[0];
      if (!shelf) { shelf = { x: 0, y: height, height: rectangle.height }; shelves.push(shelf); height += rectangle.height; }
      positions.push({ ...rectangle, x: shelf.x, y: shelf.y });
      shelf.x += rectangle.width; usedWidth = Math.max(usedWidth, shelf.x);
    }
    if (height <= 2048 && (!best || usedWidth * height < best.width * best.height)) best = { width: usedWidth, height, positions };
  }
  if (!best) throw new Error('Atlas does not fit the 2048px asset budget');
  return best;
}

try {
  for (const [name, source] of Object.entries(sources)) {
    const input = path.join(sourceRoot, path.basename(source.url));
    const original = await readFile(input), pixels = decode(input);
    if (pixels.length !== source.width * source.height * 4) throw new Error(`${name}: unexpected source dimensions`);
    const packed = pack(source.frames);
    const rgba = Buffer.alloc(packed.width * packed.height * 4);
    const frames = structuredClone(source.frames);
    for (const position of packed.positions) {
      const frame = source.frames[position.r][position.f], [left, top, width, height] = frame.rect;
      for (let y = -padding; y < height + padding; y++) for (let x = -padding; x < width + padding; x++) {
        const from = ((top + Math.max(0, Math.min(height - 1, y))) * source.width + left + Math.max(0, Math.min(width - 1, x))) * 4;
        const to = ((position.y + y + padding) * packed.width + position.x + x + padding) * 4;
        pixels.copy(rgba, to, from, from + 4);
      }
      frames[position.r][position.f] = { ...frame, sourceRect: frame.rect, rect: [position.x + padding, position.y + padding, width, height] };
    }
    const pngPath = path.join(temporary, `${name}.png`), webpPath = path.join(temporary, `${name}.webp`);
    await writeFile(pngPath, png(packed.width, packed.height, rgba, profile(original)));
    run('cwebp', ['-quiet', '-lossless', '-exact', '-m', '6', '-metadata', 'icc', pngPath, '-o', webpPath]);
    let bytes = await readFile(webpPath), width = packed.width, height = packed.height, runtimeFrames = frames;
    const decoded = decode(webpPath);
    if (!decoded.equals(rgba)) throw new Error(`${name}: lossless RGBA verification failed`);
    // Existing lossy WebP is already compact: don't inflate its download by
    // transcoding decoded texture noise to lossless. Retain those bytes/grid.
    if (source.url.endsWith('.webp') && bytes.length > original.length) {
      bytes = original; width = source.width; height = source.height; runtimeFrames = source.frames;
    }
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    const filename = `${name}.${hash}.webp`;
    outputs.set(filename, bytes);
    manifest[name] = { ...source, url: `/assets/nyo/${filename}`, width, height, frames: runtimeFrames };
    console.log(`${name}: ${original.length} → ${bytes.length} bytes; RGBA ${(source.width * source.height * 4 / 1048576).toFixed(2)} → ${(width * height * 4 / 1048576).toFixed(2)} MiB`);
  }
  const data = JSON.stringify(manifest) + '\n';
  if (check) {
    if (await readFile(manifestPath, 'utf8') !== data) throw new Error('Nyo manifest is stale');
    for (const [filename, bytes] of outputs) if (!(await readFile(path.join(outputRoot, filename))).equals(bytes)) throw new Error(`${filename}: stale runtime image`);
    console.log('Nyo assets, metadata and lossless pixels verified.');
  } else {
    await mkdir(outputRoot, { recursive: true });
    for (const [filename, bytes] of outputs) await writeFile(path.join(outputRoot, filename), bytes);
    await writeFile(manifestPath, data);
    for (const old of Object.values(previous)) {
      const filename = path.basename(old.url);
      const match = filename.match(/^(core|extra|actions|special)\.([a-f0-9]{12})\.webp$/);
      if (match && !outputs.has(filename)) {
        const oldPath = path.join(outputRoot, filename);
        const bytes = await readFile(oldPath).catch(error => { if (error.code !== 'ENOENT') throw error; });
        // Only retire an unmodified generated output, never local edits.
        if (bytes && createHash('sha256').update(bytes).digest('hex').startsWith(match[2])) await rm(oldPath);
      }
    }
  }
} finally {
  await rm(temporary, { recursive: true, force: true });
}
