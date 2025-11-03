#!/usr/bin/env node

/**
 * Verify Test Setup Script
 * 
 * This script verifies that the test environment is properly configured
 * and all required dependencies are installed.
 */

import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

console.log('🔍 Verifying Test Setup...\n');

let errors = 0;
let warnings = 0;

// Check directories
console.log('📁 Checking directories...');
const requiredDirs = [
  'backend/tests',
  'src/tests',
  'scripts',
];

requiredDirs.forEach(dir => {
  const path = join(rootDir, dir);
  if (existsSync(path)) {
    console.log(`  ✅ ${dir}`);
  } else {
    console.log(`  ❌ ${dir} - Missing!`);
    errors++;
  }
});

// Check test files
console.log('\n📝 Checking test files...');
const requiredFiles = [
  'backend/tests/fixtures.js',
  'backend/tests/helpers.js',
  'backend/tests/miniChallenge.test.js',
  'backend/tests/secondChance.test.js',
  'backend/tests/subscription.test.js',
  'backend/tests/exitIntent.test.js',
  'backend/tests/emailSequence.test.js',
  'src/tests/setup.ts',
  'src/tests/fixtures.ts',
  'src/tests/integration.test.ts',
  'scripts/seed-local.js',
  'scripts/seed-local.sh',
  'vitest.config.ts',
  'backend/.mocharc.json',
];

requiredFiles.forEach(file => {
  const path = join(rootDir, file);
  if (existsSync(path)) {
    console.log(`  ✅ ${file}`);
  } else {
    console.log(`  ❌ ${file} - Missing!`);
    errors++;
  }
});

// Check environment variables
console.log('\n🔐 Checking environment configuration...');
const envFile = join(rootDir, '.env');
if (existsSync(envFile)) {
  console.log('  ✅ .env file exists');
} else {
  console.log('  ⚠️  .env file not found - copy from .env.example');
  warnings++;
}

// Check node_modules
console.log('\n📦 Checking dependencies...');
const rootNodeModules = join(rootDir, 'node_modules');
const backendNodeModules = join(rootDir, 'backend/node_modules');

if (existsSync(rootNodeModules)) {
  console.log('  ✅ Root dependencies installed');
} else {
  console.log('  ❌ Root dependencies not installed - run: npm install');
  errors++;
}

if (existsSync(backendNodeModules)) {
  console.log('  ✅ Backend dependencies installed');
} else {
  console.log('  ❌ Backend dependencies not installed - run: cd backend && npm install');
  errors++;
}

// Check specific test dependencies
console.log('\n🧪 Checking test dependencies...');
const testDeps = {
  root: ['vitest', '@vitest/ui', 'happy-dom'],
  backend: ['mocha', 'chai', 'supertest', 'sinon'],
};

try {
  const rootPackageJson = await import(join(rootDir, 'package.json'), {
    assert: { type: 'json' }
  });
  
  testDeps.root.forEach(dep => {
    if (rootPackageJson.default.devDependencies[dep]) {
      console.log(`  ✅ ${dep} (frontend)`);
    } else {
      console.log(`  ❌ ${dep} - Missing from package.json`);
      errors++;
    }
  });
} catch (error) {
  console.log('  ⚠️  Could not verify root dependencies');
  warnings++;
}

try {
  const backendPackageJson = await import(join(rootDir, 'backend/package.json'), {
    assert: { type: 'json' }
  });
  
  testDeps.backend.forEach(dep => {
    if (backendPackageJson.default.devDependencies[dep]) {
      console.log(`  ✅ ${dep} (backend)`);
    } else {
      console.log(`  ❌ ${dep} - Missing from backend/package.json`);
      errors++;
    }
  });
} catch (error) {
  console.log('  ⚠️  Could not verify backend dependencies');
  warnings++;
}

// Summary
console.log('\n' + '='.repeat(50));
if (errors === 0 && warnings === 0) {
  console.log('✅ Test setup is complete and ready!');
  console.log('\nNext steps:');
  console.log('  1. Configure .env with your Supabase credentials');
  console.log('  2. Run: npm run seed');
  console.log('  3. Run: npm run test:e2e');
} else {
  if (errors > 0) {
    console.log(`❌ Found ${errors} error(s)`);
  }
  if (warnings > 0) {
    console.log(`⚠️  Found ${warnings} warning(s)`);
  }
  console.log('\nPlease fix the issues above and run this script again.');
  process.exit(1);
}
