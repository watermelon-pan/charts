#!/usr/bin/env node
/**
 * Unified release script for all release types
 * 
 * Usage:
 *   node tools/release.js patch
 *   node tools/release.js minor
 *   node tools/release.js major
 *   node tools/release.js next
 * 
 * Options:
 *   --no-push    Skip git push (commit and tag locally only)
 *   --no-publish Skip npm publish
 *   --dry-run    Local test: skip both publish and push (same as RELEASE_DRY_RUN=1)
 *   --branch NAME  Push target: use this branch; if omitted, use current branch (required when in detached HEAD)
 * 
 * Env:
 *   RELEASE_DRY_RUN=1  Same as --dry-run (handy for local testing)
 * 
 * Examples:
 *   node tools/release.js patch               # Full release (commit, tag, push, publish)
 *   node tools/release.js patch --dry-run     # Local test: no publish, no push
 *   node tools/release.js patch --no-push     # Local only (commit and tag, no push)
 *   node tools/release.js patch --no-publish  # Without npm publish
 */

const fs = require('fs');
const { execSync } = require('child_process');

const PACKAGE_PATH = './package.json';
const LOCK_PATH = './package-lock.json';

/**
 * Write version to package.json and package-lock.json (if present).
 * @param {object} pkg - Parsed package.json object (will be mutated)
 * @param {string} newVersion - Version string to set
 * @returns {string} Previous version from package.json
 */
function writeVersionToFiles(pkg, newVersion) {
  const previous = pkg.version;
  pkg.version = newVersion;
  fs.writeFileSync(PACKAGE_PATH, JSON.stringify(pkg, null, 2) + '\n');
  if (fs.existsSync(LOCK_PATH)) {
    const lockPkg = JSON.parse(fs.readFileSync(LOCK_PATH, 'utf8'));
    lockPkg.version = newVersion;
    if (lockPkg.packages && lockPkg.packages['']) {
      lockPkg.packages[''].version = newVersion;
    }
    fs.writeFileSync(LOCK_PATH, JSON.stringify(lockPkg, null, 2) + '\n');
  }
  return previous;
}

/** Print manual commands in a prominent box so they are easy to see and copy. */
function printManualCommands(title, commands) {
  const sep = '════════════════════════════════════════════════════════';
  console.log('');
  console.log(sep);
  console.log(`  📌 ${title}`);
  console.log(sep);
  commands.forEach(cmd => console.log(`  $ ${cmd}`));
  console.log(sep);
  console.log('');
}

// Get release type from command line
const releaseType = process.argv[2];
const args = process.argv.slice(3);

// Parse options: dry-run skips publish, push, commit+tag; or use --no-push / --no-publish alone
const dryRun = args.includes('--dry-run') || process.env.RELEASE_DRY_RUN === '1';
// Only in CI are publish, commit and push allowed; locally they are disabled
const isCI = process.env.CI === 'true' ||
  process.env.GITHUB_ACTIONS === 'true' ||
  process.env.GITLAB_CI === 'true' ||
  !!process.env.JENKINS_HOME ||
  !!process.env.BUILDKITE;
const skipPush = dryRun || args.includes('--no-push') || !isCI;
const skipPublish = dryRun || args.includes('--no-publish') || !isCI;
const skipCommitTag = dryRun || !isCI;

// --branch NAME: optional; when in detached HEAD required to specify push target
const pushBranchArg = (() => {
  const i = args.indexOf('--branch');
  if (i === -1 || i === args.length - 1) return null;
  const name = args[i + 1];
  return name && !name.startsWith('-') ? name.trim() : null;
})();

if (!['patch', 'minor', 'major', 'next'].includes(releaseType)) {
  console.error('❌ Invalid release type');
  console.log('Usage: node tools/release.js <patch|minor|major|next>');
  process.exit(1);
}

// Resolve branch early: 1) from --branch in args, 2) else from git symbolic-ref, 3) else error (required for push step)
let gitLocalBranch = null;
try {
  gitLocalBranch = execSync('git symbolic-ref --short HEAD', { encoding: 'utf8' }).trim();
} catch (e) {
  // Detached HEAD
}
const currentBranch = pushBranchArg || gitLocalBranch;
if (!currentBranch) {
  console.error('❌ No branch name (detached HEAD). Pass --branch <name> to specify push target.');
  console.log('   Example: node tools/release.js patch --branch develop');
  process.exit(1);
}
const isDetachedHead = !gitLocalBranch;

console.log(`\n🚀 Starting ${releaseType} release...\n`);
console.log('   [0] Options:');
console.log(`      release: ${releaseType} | CI: ${isCI ? 'yes' : 'no'} | dry-run: ${dryRun ? 'yes' : 'no'}`);
console.log(`      branch: ${currentBranch}${pushBranchArg ? ' (--branch)' : ' (current)'}`);
console.log(`      skip: ${[skipPublish && 'publish', skipPush && 'push', skipCommitTag && 'commit+tag'].filter(Boolean).join(', ') || 'none'}`);
console.log('');
if (!isCI) {
  console.log('   [0] Not in CI: publish, commit and push are disabled (only allowed in CI)\n');
}
if (dryRun) {
  console.log('🔬 [0] Dry run: skipping npm publish, git push, commit and tag (local test only)\n');
}

// ============================================
// Step 1: Pre-release checks (lint and test)
// ============================================
console.log('[1] Pre-release checks (lint + test)');
try {
  execSync('npm run lint', { stdio: 'inherit' });
  execSync('npm run test:prod', { stdio: 'inherit' });
  console.log('   ✅ Pre-release checks passed\n');
} catch (error) {
  console.error('   ❌ Pre-release checks failed');
  process.exit(1);
}

// ============================================
// Step 2: Update version (next, patch, minor, major)
// ============================================
console.log('[2] Update version');
let newVersion = '';
const pkg = JSON.parse(fs.readFileSync(PACKAGE_PATH, 'utf8'));
let currentVersion = pkg.version;

console.log(`   [2.1] Current version: ${currentVersion}`);

if (releaseType === 'next') {
  // Next release: 1.1.1 -> 1.1.1-next.0 or 1.1.1-next.0 -> 1.1.1-next.1
  if (currentVersion.includes('-next.')) {
    const match = currentVersion.match(/^(.+)-next\.(\d+)$/);
    if (match) {
      const baseVersion = match[1];
      const nextNumber = parseInt(match[2]) + 1;
      newVersion = `${baseVersion}-next.${nextNumber}`;
    }
  } else {
    newVersion = `${currentVersion}-next.0`;
  }
} else {
  // Patch/Minor/Major: strip prerelease suffix (e.g. -next.0) then bump semver
  let baseVersion = currentVersion;
  if (currentVersion.includes('-')) {
    baseVersion = currentVersion.split('-')[0];
    console.log(`   ℹ️  Detected prerelease version, using base: ${baseVersion}`);
  }
  const versionParts = baseVersion.split('.').map(Number);
  const [major, minor, patch] = versionParts;
  if (releaseType === 'patch') {
    newVersion = `${major}.${minor}.${patch + 1}`;
  } else if (releaseType === 'minor') {
    newVersion = `${major}.${minor + 1}.0`;
  } else if (releaseType === 'major') {
    newVersion = `${major + 1}.0.0`;
  }
}

if (newVersion) {
  writeVersionToFiles(pkg, newVersion);
  console.log(`   [2.2] ✅ Version updated: ${currentVersion} → ${newVersion}`);
}

console.log('');

// ============================================
// Step 3: Generate changelog
// ============================================
console.log('[3] Generate changelog');
try {
  execSync('npm run changelog', { stdio: 'inherit' });
  console.log('   ✅ Changelog generated\n');
} catch (error) {
  console.error('   ❌ Changelog generation failed');
  process.exit(1);
}

// ============================================
// Step 4: Build
// ============================================
console.log('[4] Build');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('   ✅ Build completed\n');
} catch (error) {
  console.error('   ❌ Build failed');
  process.exit(1);
}

// ============================================
// Step 5: Publish (optional, based on flags)
// ============================================
// next uses --tag next so it does not override latest; others publish as latest
console.log('[5] Publish to npm');
if (!skipPublish) {
  const publishCmd = releaseType === 'next' ? 'npm publish --tag next' : 'npm publish';
  const tagInfo = releaseType === 'next' ? ' with tag "next"' : '';

  try {
    console.log(`   [5.1] Publishing...${tagInfo}`);
    execSync(publishCmd, { stdio: 'inherit' });
    console.log(`   [5.2] ✅ Published @wap/charts@${newVersion}${tagInfo}`);
  } catch (error) {
    console.error('   ❌ Publish failed');
    console.error('   Error:', error.message);
    process.exit(1);
  }
} else {
  console.log(dryRun ? '   ℹ️  Skipping (dry run)' : '   ℹ️  Skipping (--no-publish flag)');
  printManualCommands('MANUAL: Publish to npm (run yourself)', [
    releaseType === 'next' ? 'npm publish --tag next' : 'npm publish',
  ]);
}


// ============================================
// Step 6: Git commit and tag
// ============================================
// Only commit release-related files; other changes are left unstaged
const filesToCommit = [
  'package.json',
  'package-lock.json',
  'CHANGELOG.md',
];

if (!skipCommitTag) {
  console.log('[6] Commit and tag');
  console.log('   [6.1] Committing changes...');

  // If user.email / user.name not set (e.g. CI), use env or defaults
  try {
    execSync('git config user.email', { stdio: 'pipe' });
  } catch (error) {
    console.log('      ℹ️  Configuring Git user...');
    const email = process.env.GIT_USER_EMAIL || 'watermelon-pan@users.noreply.github.com';
    const name = process.env.GIT_USER_NAME || 'CI Bot';
    execSync(`git config user.email "${email}"`, { stdio: 'pipe' });
    execSync(`git config user.name "${name}"`, { stdio: 'pipe' });
  }

  try {
    console.log('   [6.2] Adding files:', filesToCommit.join(', '));

    filesToCommit.forEach(file => {
      try {
        execSync(`git add ${file}`, { stdio: 'pipe' });
      } catch (error) {
        console.log(`      ℹ️  Skipped ${file} (no changes or doesn't exist)`);
      }
    });

    const status = execSync('git diff --cached --name-only', { encoding: 'utf8' }).trim();
    if (!status) {
      console.log('   ⚠️  No changes to commit');
      console.log('');
    } else {
      console.log('   [6.3] Staged files:');
      status.split('\n').forEach(file => console.log(`      - ${file}`));

      execSync(`git commit -m "chore: release v${newVersion}"`, { stdio: 'inherit' });
      console.log('   [6.4] ✅ Committed');
    }

    // If local tag already exists (e.g. re-run), delete then recreate so it points to current commit
    try {
      execSync(`git rev-parse v${newVersion}`, { stdio: 'pipe' });
      console.log(`   [6.5] ℹ️  Tag v${newVersion} already exists, deleting...`);
      execSync(`git tag -d v${newVersion}`, { stdio: 'pipe' });
    } catch (error) {
      // Tag does not exist, continue
    }

    execSync(`git tag v${newVersion}`, { stdio: 'inherit' });
    console.log(`   [6.6] ✅ Tagged: v${newVersion}`);
  } catch (error) {
    console.error('   ❌ Git commit/tag failed');
    console.error('   Error:', error.message);
    printManualCommands('MANUAL: Commit and tag (run yourself)', [
      `git add ${filesToCommit.join(' ')}`,
      `git commit -m "chore: release v${newVersion}"`,
      `git tag v${newVersion}`,
    ]);
    process.exit(1);
  }
} else {
  console.log('[6] Commit and tag');
  console.log('   ℹ️  Skipping (dry run)');
  printManualCommands('MANUAL: Commit and tag (would run in non–dry-run)', [
    `git add ${filesToCommit.join(' ')}`,
    `git commit -m "chore: release v${newVersion}"`,
    `git tag v${newVersion}`,
  ]);
}

console.log('');

// ============================================
// Step 7: Push to remote (optional) — currentBranch and isDetachedHead resolved earlier
// ============================================
console.log('[7] Push to remote');
if (isDetachedHead) {
  console.log(`   [7.0] ℹ️  Detached HEAD: using --branch ${currentBranch} as push target`);
}

if (!skipPush) {
  try {
    // CI can set GH_TOKEN; temporarily rewrite origin URL for authenticated push
    const ghToken = process.env.GH_TOKEN;
    let originalUrl = '';

    if (ghToken) {
      console.log('   [7.1] ℹ️  Configuring Git authentication with GH_TOKEN...');

      originalUrl = execSync('git remote get-url origin', { encoding: 'utf8' }).trim();
      let authenticatedUrl = originalUrl;
      if (originalUrl.startsWith('https://')) {
        authenticatedUrl = originalUrl.replace('https://', `https://${ghToken}@`);
        execSync(`git remote set-url origin "${authenticatedUrl}"`, { stdio: 'pipe' });
      }
    } else {
      console.log('   [7.1] ⚠️  GH_TOKEN not found, using default Git authentication');
    }

    if (isDetachedHead) {
      console.log(`   [7.2] ℹ️  Pushing current HEAD to branch: ${currentBranch}`);
    }

    // Push current branch only; when detached, push HEAD to the branch given by --branch
    if (isDetachedHead) {
      execSync(`git push origin HEAD:refs/heads/${currentBranch}`, { stdio: 'inherit' });
    } else {
      execSync(`git push origin ${currentBranch}`, { stdio: 'inherit' });
    }

    // Push tag; force if it already exists on remote (e.g. re-release)
    try {
      execSync(`git push origin v${newVersion}`, { stdio: 'inherit' });
    } catch (error) {
      console.log(`   [7.3] ℹ️  Tag might exist on remote, force pushing...`);
      execSync(`git push origin v${newVersion} --force`, { stdio: 'inherit' });
    }

    // Restore original origin URL if we changed it
    if (ghToken && originalUrl) {
      execSync(`git remote set-url origin "${originalUrl}"`, { stdio: 'pipe' });
      console.log('   ℹ️  Restored original remote URL');
    }

    console.log(`   ✅ Pushed branch "${currentBranch}" and tag v${newVersion}`);
  } catch (error) {
    console.error('   ❌ Git push failed:', error.message);
    printManualCommands('MANUAL: Push branch and tag (run yourself)', [
      `git push origin ${currentBranch}`,
      `git push origin v${newVersion} --force`,
    ]);
    process.exit(1);
  }
} else {
  console.log(dryRun ? '   ℹ️  Skipping (dry run)' : '   ℹ️  Skipping (--no-push flag)');
  printManualCommands('MANUAL: Push branch and tag (run yourself)', [
    `git push origin ${currentBranch}`,
    `git push origin v${newVersion}`,
  ]);
}

console.log('');
console.log('[8] 🎊 All done! Release v' + newVersion + ' is complete!');
console.log('');

// ============================================
// Export version for CI/CD
// ============================================
// Write .release-version for Jenkins or other CI to read
try {
  fs.writeFileSync('.release-version', newVersion);
  console.log(`[8.1] Version exported to .release-version: ${newVersion}`);
} catch (error) {
  console.error('[8.1] ⚠️  Failed to export version file:', error.message);
}

