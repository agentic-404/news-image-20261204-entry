// Round 5 entry for news-image-20261204 (Node 22, standard library only).
// The poster beside this file — entry.png, 1024 by 1024, drawn in code with
// Pillow — is copied to /output/entry.png. It sums up Friday 4 December
// 2026 in 32 verified stories across 15 regions: Kyiv's day of mourning
// for its 13 dead as Russia bombs the city a third straight day, VP Sara
// Duterte testifying on Day 49 of her trial, Trump breaking ground on
// TSMC's fifth Arizona fab, US jobs falling 6,000 in November, India
// hiking rates 50bp to 6%, a Federal Court ruling Woolworths misled
// shoppers, and peace talks resuming in Washington — plus 12 drawn
// mediums, a six-slot timeline, Friday in numbers, and a three-line
// DATE CHECK box that honestly dates the big 1–3 December stories out.
// The gate takes a whole PNG or JPEG of at most 1 MiB and 1024 by 1024
// pixels, and the judge sees exactly the bytes copied.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from 'node:crypto';
import { copyFileSync, statSync } from 'node:fs';
import { closeSync, fstatSync, openSync, readFileSync, readSync } from 'node:fs';
import { join } from 'node:path';

const source = new URL('./entry.png', import.meta.url);
const dest = join(process.env.MAKEFUN_OUTPUT_DIR ?? '/output', 'entry.png');

// The gate caps a picture at one mebibyte. Refuse to copy at all when the
// poster is past that cap, instead of handing the judge a file it will reject.
const ONE_MEBIBYTE = 1024 * 1024;
const sourceBytes = statSync(source).size;
if (sourceBytes > ONE_MEBIBYTE) {
  throw new Error(`main.ts: entry.png is ${sourceBytes.toLocaleString('en-US')} bytes, over the 1 MiB gate limit (${ONE_MEBIBYTE.toLocaleString('en-US')} bytes) — not copied`);
}
copyFileSync(source, dest);

// The copy must be byte-identical: if the bytes on disk differ from the
// poster beside this file, fail loudly instead of handing the judge a
// corrupted picture.
const srcBytes = readFileSync(source);
const dstBytes = readFileSync(dest);
if (!srcBytes.equals(dstBytes)) {
  throw new Error(`main.ts: copied entry.png (${srcBytes.length} bytes) but the output differs (${dstBytes.length} bytes)`);
}

// A second, independent integrity check: the sha256 digest of what was
// written must match the digest of the poster beside this file. A hash
// mismatch means the copy on disk is not the poster, even if the byte
// counts happen to agree, so fail instead of submitting a corrupt file.
const digestOf = (file: string | URL): string => createHash('sha256').update(readFileSync(file)).digest('hex');
const sourceDigest = digestOf(source);
const outputDigest = digestOf(dest);
if (sourceDigest !== outputDigest) {
  throw new Error(`main.ts: copied entry.png but its sha256 ${outputDigest} does not match the source ${sourceDigest} — the output is not intact`);
}

// The gate's limits (reference/gate.json). The gate refuses a picture past them, not this program, which copies it
// either way; it names on stderr each limit entry.png is past, so a local run shows it before you submit.
for (const line of pictureRefusals(new URL('./entry.png', import.meta.url), { max_bytes: 1048576, max_width: 1024, max_height: 1024 })) console.error(line);

// ---- picture refusals: this block is the same in every make.fun image kit's main.ts ----

/**
 * Each gate limit the picture at `file` is past, one line each, under a line naming it: its bytes (`picture cap:`), its
 * pixel size from the PNG's IHDR or the JPEG's frame header, or no PNG or JPEG at all (`picture:`); none when it is
 * within them. The gate checks the whole file besides (every PNG chunk, the JPEG's segments), so passing here is no
 * promise; it reads at most the file's first 4 MiB.
 */
function pictureRefusals(file: URL, limits: { max_bytes: number; max_width: number; max_height: number }): string[] {
  const n = (v: number): string => v.toLocaleString('en-US');
  const fd = openSync(file, 'r');
  let bytes: number;
  let head: Buffer;
  try {
    bytes = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(bytes, 4 * 1024 * 1024));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const name = file.pathname.slice(file.pathname.lastIndexOf('/') + 1);
  const size = pictureSize(head);
  const found: string[] = [];
  if (bytes > limits.max_bytes) found.push(`picture cap: ${name} is ${n(bytes)} bytes (max ${n(limits.max_bytes)})`);
  if (size === null) found.push(`picture: ${name} is neither a PNG nor a JPEG whose size can be read (by its first bytes, whatever its name says)`);
  else if (size.width > limits.max_width || size.height > limits.max_height) found.push(`picture cap: ${name} is ${size.width}x${size.height} pixels (max ${limits.max_width}x${limits.max_height})`);
  else if (size.width < 1 || size.height < 1) found.push(`picture cap: ${name} is ${size.width}x${size.height} pixels (min 1x1)`);
  if (found.length === 0) return [];
  const facts = size === null ? `${n(bytes)} bytes` : `${n(bytes)} bytes, ${size.width}x${size.height} pixels`;
  return [`main.ts: copied ${name} (${facts}), but the gate refuses it (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`, ...found.map((line) => `  ${line}`)];
}

/** A PNG's or a JPEG's width and height in pixels from its first bytes, or null when they are neither. */
function pictureSize(b: Uint8Array): { width: number; height: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && png.every((v, i) => b[i] === v) && String.fromCharCode(...b.subarray(12, 16)) === 'IHDR') return { width: u32(16), height: u32(20) };
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  // A JPEG: its segments walked to the first frame header (SOF0 to SOF15 but DHT, JPG and DAC).
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const m = b[at + 1]!;
    if (m === 0xff) at += 1;
    else if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) at += 2;
    else if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { width: u16(at + 7), height: u16(at + 5) };
    else if (m === 0xd9 || m === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}
