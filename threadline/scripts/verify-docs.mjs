#!/usr/bin/env node

/**
 * Verify Threadline documentation integrity.
 * 
 * Checks:
 * 1. CURRENT.md exists
 * 2. index.json exists and is valid JSON
 * 3. All canonical paths in index.json point to existing files
 * 
 * Usage: npm run verify:docs
 */

import { existsSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '..');

const CURRENT_MD = join(ROOT, 'docs/versions/CURRENT.md');
const INDEX_JSON = join(ROOT, 'docs/versions/index.json');

let errors = [];

console.log('🔍 Verifying Threadline documentation...\n');

// Check CURRENT.md exists
if (!existsSync(CURRENT_MD)) {
  errors.push('❌ CURRENT.md is missing: docs/versions/CURRENT.md');
} else {
  console.log('✅ CURRENT.md exists');
}

// Check index.json exists and is valid
if (!existsSync(INDEX_JSON)) {
  errors.push('❌ index.json is missing: docs/versions/index.json');
} else {
  console.log('✅ index.json exists');
  
  let index;
  try {
    const content = readFileSync(INDEX_JSON, 'utf-8');
    index = JSON.parse(content);
    console.log('✅ index.json is valid JSON');
  } catch (e) {
    errors.push(`❌ index.json is not valid JSON: ${e.message}`);
  }

  if (index) {
    // Print active versions
    console.log('\n📋 Active Versions:');
    console.log(`   Spec:           ${index.activeSpecVersion || 'NOT SET'}`);
    console.log(`   Build Contract: ${index.activeBuildContractVersion || 'NOT SET'}`);
    console.log(`   Implementation: ${index.activeImplementationVersion || 'NOT SET'}`);
    console.log(`   Updated At:     ${index.updatedAt || 'NOT SET'}`);

    // Check all canonical paths
    if (index.canonicalPaths) {
      console.log('\n📁 Canonical Paths:');
      for (const [key, relativePath] of Object.entries(index.canonicalPaths)) {
        const fullPath = join(ROOT, relativePath);
        if (existsSync(fullPath)) {
          console.log(`   ✅ ${key}: ${relativePath}`);
        } else {
          errors.push(`❌ ${key} points to missing file: ${relativePath}`);
          console.log(`   ❌ ${key}: ${relativePath} (MISSING)`);
        }
      }
    } else {
      errors.push('❌ index.json missing canonicalPaths field');
    }
  }
}

// Final result
console.log('');
if (errors.length > 0) {
  console.log('❌ Verification FAILED:\n');
  errors.forEach(e => console.log(`   ${e}`));
  process.exit(1);
} else {
  console.log('✅ All documentation checks passed!\n');
  process.exit(0);
}
