/**
 * Fails packaging when the VSIX does not contain the bundle that is currently
 * in dist/. Guards against shipping a stale build (the 2.1.4 defect: the VSIX
 * was packaged before the cursor-independence fix reached dist/).
 * Pure Node: reads the VSIX central directory itself, so it works on Windows.
 */
const fs = require('fs');
const zlib = require('zlib');
const crypto = require('crypto');

function readEntry(zip, wanted) {
  const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('not a zip');
  const count = zip.readUInt16LE(eocd + 10);
  let p = zip.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    const method = zip.readUInt16LE(p + 10);
    const csize = zip.readUInt32LE(p + 20);
    const nlen = zip.readUInt16LE(p + 28), elen = zip.readUInt16LE(p + 30), clen = zip.readUInt16LE(p + 32);
    const lho = zip.readUInt32LE(p + 42);
    const name = zip.slice(p + 46, p + 46 + nlen).toString('utf8').replace(/\\/g, '/');
    if (name === wanted) {
      const dataStart = lho + 30 + zip.readUInt16LE(lho + 26) + zip.readUInt16LE(lho + 28);
      const raw = zip.slice(dataStart, dataStart + csize);
      return method === 0 ? raw : zlib.inflateRawSync(raw);
    }
    p += 46 + nlen + elen + clen;
  }
  throw new Error(`entry not found in VSIX: ${wanted}`);
}

const version = require('../package.json').version;
const vsixName = `refactorsense-${version}.vsix`;
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const fail = m => { console.error('❌ VSIX FRESHNESS CHECK FAILED:', m); process.exit(1); };

if (!fs.existsSync(vsixName)) fail(`${vsixName} not found (version in package.json is ${version})`);
const inVsix = readEntry(fs.readFileSync(vsixName), 'extension/dist/extension.js');
const inDist = fs.readFileSync('dist/extension.js');
if (sha(inVsix) !== sha(inDist)) fail('VSIX dist/extension.js differs from dist/extension.js - rebuild and repackage.');
const text = inVsix.toString('utf8');
const stamp = /"(\d+\.\d+\.\d+\+\d{14}\.[^"]+)"/.exec(text);
if (!stamp) fail('no build stamp found in the bundle.');
if (/\bselection\.active\b/.test(text.replace(/function getActiveCursor[\s\S]*?\n}/, ''))) fail('bundle reads editor.selection outside the diagnostic cursor reader.');
console.log(`✅ VSIX is fresh. Build stamp: ${stamp[1]}  sha256: ${sha(inVsix).slice(0, 16)}`);
console.log(`   Compare this stamp with the "Activated build" line in the RefactorSense output channel.`);
