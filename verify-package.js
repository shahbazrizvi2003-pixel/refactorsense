/**
 * Packaging Regression Check
 * Verifies that all required runtime assets exist in generated VSIX
 * Run after npm run package to validate build
 */

const fs = require('fs');
const { execSync } = require('child_process');

console.log('='.repeat(70));
console.log('PACKAGE VERIFICATION: Checking required runtime assets');
console.log('='.repeat(70));

let vsixFile;
try {
  const files = fs.readdirSync('.').filter(f => f.match(/refactorsense-\d+\.\d+\.\d+\.vsix$/));
  if (files.length === 0) {
    console.error('❌ ERROR: Could not find VSIX file');
    process.exit(1);
  }
  vsixFile = files.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
} catch (e) {
  console.error('❌ ERROR: Could not find VSIX file');
  process.exit(1);
}

console.log(`\nVSIX File: ${vsixFile}`);
const stats = fs.statSync(vsixFile);
const sizeKB = (stats.size / 1024).toFixed(2);
const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
console.log(`Size: ${sizeKB} KB (${sizeMB} MB)`);

let hasRequiredAssets = false;
try {
  const listCmd = process.platform === 'win32'
    ? `Add-Type -AssemblyName System.IO.Compression.FileSystem; $zip = [System.IO.Compression.ZipFile]::OpenRead('${vsixFile}'); $zip.Entries | Where-Object {$_.FullName -match 'wasm|dist/extension\\.js$'} | Select-Object FullName, Length | Format-Table -AutoSize`
    : `unzip -l ${vsixFile} | grep -E 'wasm|dist/extension.js'`;

  const output = execSync(`powershell -Command "${listCmd}"`, {
    encoding: 'utf-8',
    stdio: ['pipe', 'pipe', 'ignore']
  });

  console.log('\nRuntime assets in VSIX:');
  console.log(output);

  hasRequiredAssets =
    output.includes('web-tree-sitter.wasm') &&
    output.includes('tree-sitter-java.wasm') &&
    output.includes('tree-sitter-python.wasm') &&
    output.includes('dist/extension.js');
} catch (e) {
  console.log(`⚠️  Could not inspect VSIX contents: ${e.message}`);
}

console.log('\n' + '='.repeat(70));
if (hasRequiredAssets && stats.size >= 0.5 * 1024 * 1024 && stats.size <= 10 * 1024 * 1024) {
  console.log('✅ PACKAGE VERIFICATION PASSED');
  console.log('   - All 3 WASM runtime assets and dist/extension.js present');
  console.log(`   - VSIX size reasonable (${sizeMB} MB)`);
  console.log('='.repeat(70));
  process.exit(0);
} else {
  console.log('❌ PACKAGE VERIFICATION FAILED');
  console.log(`   - Missing required runtime assets or size out of range (${sizeMB} MB)`);
  console.log('='.repeat(70));
  process.exit(1);
}
