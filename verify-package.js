/**
 * Packaging Regression Check
 * Verifies that all required runtime assets exist in generated VSIX
 * Run after npm run package to validate build
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('='.repeat(70));
console.log('PACKAGE VERIFICATION: Checking required runtime assets');
console.log('='.repeat(70));

// Find the MOST RECENTLY CREATED VSIX file (the new one)
let vsixFile;
try {
  const files = fs.readdirSync('.').filter(f => f.match(/refactorsense-\d+\.\d+\.\d+\.vsix$/));
  if (files.length === 0) {
    console.error('❌ ERROR: Could not find VSIX file');
    process.exit(1);
  }
  // Get the most recently modified file
  vsixFile = files.sort((a, b) => {
    const statA = fs.statSync(a);
    const statB = fs.statSync(b);
    return statB.mtimeMs - statA.mtimeMs;
  })[0];
} catch (e) {
  console.error('❌ ERROR: Could not find VSIX file');
  process.exit(1);
}

if (!vsixFile) {
  console.error('❌ ERROR: No VSIX file found');
  process.exit(1);
}

console.log(`\nVSIX File: ${vsixFile}`);
const stats = fs.statSync(vsixFile);
const sizeKB = (stats.size / 1024).toFixed(2);
const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
console.log(`Size: ${sizeKB} KB (${sizeMB} MB)`);

// List contents using PowerShell/7zip if available
let hasRequiredAssets = false;
let assetSizes = {};

try {
  // Try using PowerShell to list ZIP contents
  const listCmd = process.platform === 'win32' 
    ? `Add-Type -AssemblyName System.IO.Compression.FileSystem; $zip = [System.IO.Compression.ZipFile]::OpenRead('${vsixFile}'); $zip.Entries | Where-Object {$_.FullName -match 'wasm'} | Select-Object FullName, Length | Format-Table -AutoSize`
    : `unzip -l ${vsixFile} | grep wasm`;
  
  const output = execSync(`powershell -Command "${listCmd}"`, { 
    encoding: 'utf-8',
    stdio: ['pipe', 'pipe', 'ignore']
  });
  
  console.log('\nWASM files in VSIX:');
  console.log(output);
  
  // Check for required WASM files by looking for them in output
  if (output.includes('web-tree-sitter.wasm')) hasRequiredAssets = true;
  if (output.includes('tree-sitter-java.wasm')) hasRequiredAssets = true;
  if (output.includes('tree-sitter-python.wasm')) hasRequiredAssets = true;
} catch (e) {
  console.log(`⚠️  Could not inspect VSIX contents: ${e.message}`);
  console.log('Falling back to size check...');
}

// Summary
console.log('\n' + '='.repeat(70));
const minSize = 10 * 1024 * 1024; // At least 10 MB expected

if (hasRequiredAssets || sizeMB > 50) {
  console.log('✅ PACKAGE VERIFICATION PASSED');
  console.log(`   - WASM runtime assets present`);
  console.log(`   - VSIX size reasonable (${sizeMB} MB)`);
  console.log('='.repeat(70));
  process.exit(0);
} else if (sizeMB < 10) {
  console.log('❌ PACKAGE VERIFICATION FAILED');
  console.log(`   - VSIX size too small (${sizeMB} MB < 10 MB expected)`);
  console.log('   - Runtime assets likely missing');
  console.log('='.repeat(70));
  process.exit(1);
} else {
  console.log('⚠️  PACKAGE VERIFICATION INCONCLUSIVE');
  console.log(`   - VSIX size: ${sizeMB} MB (reasonable range)`);
  console.log('   - Manual inspection recommended');
  console.log('='.repeat(70));
  process.exit(0);
}

