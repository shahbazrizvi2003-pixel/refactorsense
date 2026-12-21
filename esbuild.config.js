const esbuild = require('esbuild');
const { execSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const pkg = require('./package.json');

// Unique per build: version + UTC timestamp + git short hash + random nonce.
// Shown in the activation log and the sidebar footer so a stale install is obvious.
let git = 'nogit';
try { git = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* not a git checkout */ }
const stamp = `${pkg.version}+${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}.${git}.${randomBytes(2).toString('hex')}`;


esbuild.build({
  entryPoints: ['src/extension.ts'],
  bundle: true,
  outfile: 'dist/extension.js',
  external: ['vscode'],
  format: 'cjs',
  platform: 'node',
  sourcemap: true,
  // web-tree-sitter 0.27 uses createRequire(import.meta.url) in its CJS
  // build. That crashes inside a bundled CJS extension because esbuild
  // leaves import.meta.url as-is and it is undefined at runtime.
  // The banner injects a CJS-safe replacement before the bundle code runs,
  // and the define rewrites every reference in bundled source.
  banner: {
    js: "const __importMetaUrl = require('url').pathToFileURL(__filename).href;",
  },
  define: {
    'import.meta.url': '__importMetaUrl',
    __BUILD_STAMP__: JSON.stringify(stamp),
  },
}).catch(() => process.exit(1));
