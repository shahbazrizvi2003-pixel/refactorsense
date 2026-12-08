const esbuild = require('esbuild');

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
  },
}).catch(() => process.exit(1));
