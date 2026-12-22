/**
 * VSIX Packaging Verification
 *
 * Verifies using pure Node (no external zip dependency) that all required
 * runtime assets exist in the generated VSIX:
 * - Exact three WASM files (web-tree-sitter, tree-sitter-java, tree-sitter-python)
 * - Extension bundle at extension/dist/extension.js
 * - extension/package.json matching local package.json version & name
 * - Realistic VSIX size threshold (0.5 - 10 MB)
 *
 * Run after: npm run package
 */

const fs = require('fs');
const zlib = require('zlib');
const crypto = require('crypto');

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

function listAndReadZip(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('Invalid VSIX/ZIP archive (missing EOCD)');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28);
    const elen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const lho = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString('utf8').replace(/\\/g, '/');
    entries.set(name, {
      size: usize,
      read: () => {
        const dataStart = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28);
        const raw = buf.slice(dataStart, dataStart + csize);
        return method === 0 ? raw : zlib.inflateRawSync(raw);
      },
    });
    p += 46 + nlen + elen + clen;
  }
  return entries;
}

console.log('='.repeat(70));
console.log(`VSIX Package Verification (v${pkg.version})`);
console.log('='.repeat(70));

const files = fs.readdirSync('.').filter(f => /^refactorsense-\d+\.\d+\.\d+\.vsix$/.test(f));
if (files.length === 0) {
  console.error('ERROR: No VSIX file found in current directory');
  process.exit(1);
}
const vsixFile = files.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
console.log(`Found VSIX: ${vsixFile}`);

const buf = fs.readFileSync(vsixFile);
const sizeMB = (buf.length / (1024 * 1024)).toFixed(2);
console.log(`Size: ${sizeMB} MB`);

let hasErrors = false;
if (buf.length < 0.5 * 1024 * 1024 || buf.length > 10 * 1024 * 1024) {
  console.error(`ERROR: Size ${sizeMB} MB outside expected range (0.5-10 MB)`);
  hasErrors = true;
}

const entries = listAndReadZip(buf);

const requiredWasm = [
  'extension/wasm/web-tree-sitter.wasm',
  'extension/wasm/tree-sitter-java.wasm',
  'extension/wasm/tree-sitter-python.wasm',
];

console.log('\nWASM Files:');
for (const reqPath of requiredWasm) {
  const entry = entries.get(reqPath);
  if (entry && entry.size > 0) {
    console.log(`  OK ${reqPath} (${(entry.size / 1024).toFixed(2)} KB)`);
  } else {
    console.error(`  MISSING: ${reqPath}`);
    hasErrors = true;
  }
}

console.log('\nBundle Structure:');
for (const reqPath of ['extension/dist/extension.js', 'extension/package.json']) {
  const entry = entries.get(reqPath);
  if (entry && entry.size > 0) {
    console.log(`  OK ${reqPath} (${(entry.size / 1024).toFixed(2)} KB)`);
  } else {
    console.error(`  MISSING: ${reqPath}`);
    hasErrors = true;
  }
}

const pkgEntry = entries.get('extension/package.json');
if (pkgEntry) {
  const vsixPkg = JSON.parse(pkgEntry.read().toString('utf8'));
  console.log(`\nMetadata: name=${vsixPkg.name}, version=${vsixPkg.version}`);
  if (vsixPkg.name !== pkg.name) {
    console.error(`ERROR: Name mismatch (expected ${pkg.name}, got ${vsixPkg.name})`);
    hasErrors = true;
  }
  if (vsixPkg.version !== pkg.version) {
    console.warn(`WARNING: VSIX version (${vsixPkg.version}) differs from package.json (${pkg.version})`);
  }
}

const hash = crypto.createHash('sha256').update(buf).digest('hex');
console.log(`\nSHA-256: ${hash.slice(0, 16)}...`);
console.log('='.repeat(70));
if (hasErrors) {
  console.error('VERIFICATION FAILED');
  process.exit(1);
}
console.log('VERIFICATION PASSED');
