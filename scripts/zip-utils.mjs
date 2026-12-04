// Minimal ZIP reader for the canonical XLSX. Uses the central directory so it
// supports data descriptors, and works on Windows without an unzip executable.
import fs from 'node:fs';
import { inflateRawSync } from 'node:zlib';

export function unzipText(filename, entry) {
  const data = fs.readFileSync(filename);
  let end = data.length - 22;
  while (end >= Math.max(0, data.length - 65557) && data.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error(`Invalid ZIP: ${filename}`);
  const count = data.readUInt16LE(end + 10);
  let pos = data.readUInt32LE(end + 16);
  for (let index = 0; index < count; index++) {
    if (data.readUInt32LE(pos) !== 0x02014b50) throw new Error('Invalid ZIP central directory');
    const method = data.readUInt16LE(pos + 10);
    const size = data.readUInt32LE(pos + 20);
    const nameLength = data.readUInt16LE(pos + 28);
    const extraLength = data.readUInt16LE(pos + 30);
    const commentLength = data.readUInt16LE(pos + 32);
    const offset = data.readUInt32LE(pos + 42);
    const name = data.subarray(pos + 46, pos + 46 + nameLength).toString('utf8');
    if (name === entry) {
      const start = offset + 30 + data.readUInt16LE(offset + 26) + data.readUInt16LE(offset + 28);
      const compressed = data.subarray(start, start + size);
      if (method === 0) return compressed.toString('utf8');
      if (method === 8) return inflateRawSync(compressed).toString('utf8');
      throw new Error(`Unsupported ZIP compression: ${method}`);
    }
    pos += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error(`Missing ZIP entry ${entry} in ${filename}`);
}
