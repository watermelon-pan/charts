#!/usr/bin/env node
/**
 * Generate CHANGELOG.md from git commits
 * Based on Conventional Commits specification
 * 
 * Smart Version Comparison:
 *   - For prerelease versions (1.1.0-next.0): compares with base version (1.1.0)
 *   - For stable releases (1.1.1): compares with previous stable version (1.1.0)
 *     and removes all prerelease entries from changelog
 * 
 * Usage:
 *   npm run changelog  # Auto-detect previous tag based on version type
 */

const { execSync } = require('child_process');
const fs = require('fs');

/**
 * Remove prerelease version entries from changelog
 * @param {string} changelog - The existing changelog content
 * @returns {string} - Changelog with prerelease entries removed
 */
function removePrereleaseEntries(changelog) {
  const lines = changelog.split('\n');
  const result = [];
  let inPrereleaseSection = false;
  let versionHeaderRegex = /^# v?\d+\.\d+\.\d+/;
  let prereleaseVersionRegex = /^# v?\d+\.\d+\.\d+-(next|alpha|beta|rc)/;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Check if this is a version header
    if (versionHeaderRegex.test(line)) {
      // Check if it's a prerelease version
      if (prereleaseVersionRegex.test(line)) {
        inPrereleaseSection = true;
        continue; // Skip this line
      } else {
        inPrereleaseSection = false;
        result.push(line);
      }
    } else if (inPrereleaseSection) {
      // Skip all lines in prerelease section until we hit the next version
      continue;
    } else {
      result.push(line);
    }
  }
  
  return result.join('\n');
}

/**
 * Remove existing entry for current version from changelog
 * @param {string} changelog - The existing changelog content
 * @param {string} version - The version to remove (e.g., "1.1.0" or "1.1.0-next.0")
 * @returns {string} - Changelog with the version entry removed
 */
function removeVersionEntry(changelog, version) {
  const lines = changelog.split('\n');
  const result = [];
  let inTargetVersionSection = false;
  const versionHeaderRegex = new RegExp(`^# v?${version.replace(/\./g, '\\.')}\\s*$`);
  const anyVersionHeaderRegex = /^# v?\d+\.\d+\.\d+/;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Check if this is the target version header
    if (versionHeaderRegex.test(line)) {
      inTargetVersionSection = true;
      continue; // Skip this line
    } else if (inTargetVersionSection) {
      // Check if we hit another version
      if (anyVersionHeaderRegex.test(line)) {
        inTargetVersionSection = false;
        result.push(line);
      }
      // Skip all lines in target version section
      continue;
    } else {
      result.push(line);
    }
  }
  
  return result.join('\n');
}

// Get current version from package.json
const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
const currentVersion = pkg.version;

// Check if current version is a prerelease (next, alpha, beta, rc)
const isPrerelease = /-(next|alpha|beta|rc)/.test(currentVersion);

// Auto-detect previous version tag based on version type
let previousTag = '';

try {
  // Get all tags sorted by version (descending)
  const allTags = execSync('git tag --sort=-version:refname', { encoding: 'utf8' })
    .split('\n')
    .map(t => t.trim())
    .filter(t => t);
  
  // Filter tags that match version pattern (vX.Y.Z or X.Y.Z)
  const versionTags = allTags.filter(tag => {
    return /^v?\d+\.\d+\.\d+/.test(tag);
  });
  
  if (versionTags.length > 0) {
    const currentTag = `v${currentVersion}`;
    
    if (isPrerelease) {
      // For prerelease versions (e.g., 1.1.0-next.0)
      // Find the base version (e.g., 1.1.0 or v1.1.0)
      const baseVersion = currentVersion.split('-')[0];
      const baseTag = `v${baseVersion}`;
      
      // Try to find exact base version tag
      previousTag = versionTags.find(tag => tag === baseTag || tag === baseVersion) || '';
      
      if (previousTag) {
        console.log(`ℹ️  Prerelease detected: comparing ${currentVersion} with base version ${previousTag}`);
      } else {
        // If base version doesn't exist, use the latest stable version
        const stableVersions = versionTags.filter(tag => !/-(next|alpha|beta|rc)/.test(tag));
        if (stableVersions.length > 0) {
          previousTag = stableVersions[0];
          console.log(`ℹ️  Base version not found, using latest stable: ${previousTag}`);
        }
      }
    } else {
      // For stable releases (e.g., 1.1.1)
      // Skip all prerelease versions and find the previous stable version
      const stableVersions = versionTags.filter(tag => {
        return !/-(next|alpha|beta|rc)/.test(tag);
      });
      
      // If current version already has a tag, use the second stable one
      if (stableVersions[0] === currentTag && stableVersions.length > 1) {
        previousTag = stableVersions[1];
        console.log(`ℹ️  Current stable tag exists, using previous stable: ${previousTag}`);
      } else if (stableVersions.length > 0) {
        previousTag = stableVersions[0];
        console.log(`ℹ️  Using latest stable version: ${previousTag}`);
      }
    }
  }
} catch (e) {
  // No previous tag, get all commits
  previousTag = '';
}

console.log(`📦 Current version: ${currentVersion}${isPrerelease ? ' (prerelease)' : ' (stable)'}`);
console.log(`🏷️  Previous tag: ${previousTag || 'none (first release)'}`);
if (previousTag) {
  console.log(`📊 Will compare: ${previousTag}..HEAD`);
}
console.log('');

// Get commits since last tag
// Use special separators:
// - Field separator: |||SEPARATOR||| (between fields in one commit)
// - Commit separator: %x00 (null byte, between commits)
const separator = '|||SEPARATOR|||';
const gitLogCmd = previousTag 
  ? `git log ${previousTag}..HEAD --pretty=format:"%H${separator}%s${separator}%b${separator}%an${separator}%ae${separator}%ad%x00" --date=short`
  : `git log --pretty=format:"%H${separator}%s${separator}%b${separator}%an${separator}%ae${separator}%ad%x00" --date=short`;

let commits = [];
try {
  const output = execSync(gitLogCmd, { encoding: 'utf8' });
  // Split by null byte to separate commits (not by newline)
  commits = output.split('\x00').filter(line => line.trim());
  console.log(`📝 Found ${commits.length} commit(s) since last release`);
} catch (e) {
  console.error('❌ Failed to get git commits');
  console.error('Error:', e.message);
  process.exit(1);
}

if (commits.length === 0) {
  console.log('ℹ️  No new commits since last release');
  process.exit(0);
}

// Parse commits according to Conventional Commits
const categories = {
  breaking: { title: '🚨 BREAKING CHANGES', commits: [] },
  feat: { title: '✨ Features', commits: [] },
  fix: { title: '🐛 Bug Fixes', commits: [] },
  perf: { title: '⚡ Performance Improvements', commits: [] },
  refactor: { title: '♻️  Refactoring', commits: [] },
  style: { title: '💄 Styles', commits: [] },
  test: { title: '✅ Tests', commits: [] },
  build: { title: '👷 Build System', commits: [] },
  ci: { title: '🔧 CI/CD', commits: [] }
};

// Types to ignore (won't appear in changelog)
const ignoredTypes = ['docs', 'chore', 'other', 'ci'];

// Parse each commit
let ignoredCount = 0;
commits.forEach(line => {
  const parts = line.split(separator);
  const [hash, subject, body, author, email, date] = parts;
  
  // Skip if subject is empty or undefined
  if (!subject || !subject.trim()) {
    return;
  }
  
  // Parse commit type
  const match = subject.match(/^(\w+)(\([^)]*\))?(!)?:\s*(.+)$/);
  
  // Check for breaking changes
  // 1. Check if there's a ! before the colon (feat! or feat(scope)!)
  // 2. Check if body contains BREAKING CHANGE
  const hasExclamation = match && match[3] === '!';
  const hasBreakingInBody = body && body.includes('BREAKING CHANGE');
  const hasBreakingChange = hasExclamation || hasBreakingInBody;
  
  if (match) {
    const [, type, scope, , message] = match; // Skip the 3rd group (!)
    
    // Skip ignored types (docs, chore, other)
    if (ignoredTypes.includes(type)) {
      ignoredCount++;
      return;
    }
    
    const commitInfo = {
      hash: hash ? hash.substring(0, 7) : 'unknown',
      type: type || 'other',
      scope: scope ? scope.slice(1, -1) : '',
      message: message || subject,
      author: author || 'Unknown',
      email: email || '',
      date: date || '',
      hasBreakingChange
    };
    
    if (hasBreakingChange) {
      categories.breaking.commits.push(commitInfo);
    } else if (categories[type]) {
      categories[type].commits.push(commitInfo);
    }
    // Note: We no longer add to 'other' category as it's been removed
  } else {
    // Non-conventional commits are ignored
    ignoredCount++;
  }
});

// Generate changelog content
let changelogContent = `# v${currentVersion}\n\n`;
changelogContent += `*Released on ${new Date().toISOString().split('T')[0]}*\n\n`;

// Add categories
let hasChanges = false;
Object.keys(categories).forEach(key => {
  const category = categories[key];
  if (category.commits.length > 0) {
    hasChanges = true;
    changelogContent += `## ${category.title}\n\n`;
    
    category.commits.forEach(commit => {
      const scopeText = commit.scope ? `**${commit.scope}**: ` : '';
      const breakingMark = commit.hasBreakingChange ? ' ⚠️ BREAKING' : '';
      
      // Convert PR numbers to links: (#123) -> [#123](url)
      let message = commit.message;
      const repoUrl = 'https://github.com/watermelon-pan/charts';
      message = message.replace(/\(#(\d+)\)/g, `([#$1](${repoUrl}/pull/$1))`);
      
      changelogContent += `- ${scopeText}${message}${breakingMark}\n`;
    });
    
    changelogContent += '\n';
  }
});

if (!hasChanges) {
  console.log('ℹ️  No new commits since last release');
  process.exit(0);
}

// Compare link
if (previousTag) {
  const repoUrl = 'https://github.com/watermelon-pan/charts';
  changelogContent += `**Full Changelog**: [${previousTag}...v${currentVersion}](${repoUrl}/compare/${previousTag}...v${currentVersion})\n\n`;
}

// Read existing changelog
let existingChangelog = '';
if (fs.existsSync('./CHANGELOG.md')) {
  existingChangelog = fs.readFileSync('./CHANGELOG.md', 'utf8');
  
  // Remove old header format if it exists
  if (existingChangelog.startsWith('# Changelog') || existingChangelog.startsWith('# CHANGELOG')) {
    const lines = existingChangelog.split('\n');
    let startIndex = 0;
    // Skip the header lines and any following empty lines or ---
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('#') && /^# v?\d+\.\d+\.\d+/.test(lines[i])) {
        // Found the first version header
        startIndex = i;
        break;
      }
    }
    existingChangelog = lines.slice(startIndex).join('\n');
  }
  
  // Check if current version already exists in changelog
  const versionHeaderRegex = new RegExp(`^# v?${currentVersion.replace(/\./g, '\\.')}\\s*$`, 'm');
  if (versionHeaderRegex.test(existingChangelog)) {
    console.log(`ℹ️  Found existing entry for v${currentVersion}, replacing it`);
    existingChangelog = removeVersionEntry(existingChangelog, currentVersion);
  }
  
  // For stable releases, remove prerelease version entries
  if (!isPrerelease) {
    console.log('ℹ️  Stable release detected: removing prerelease entries from changelog');
    existingChangelog = removePrereleaseEntries(existingChangelog);
  }
}

// Prepend new changelog
const newChangelog = `${changelogContent}${existingChangelog}`;

// Write changelog
fs.writeFileSync('./CHANGELOG.md', newChangelog);

console.log('✅ CHANGELOG.md has been updated!');
console.log('');
console.log('📝 Summary:');
Object.keys(categories).forEach(key => {
  const category = categories[key];
  if (category.commits.length > 0) {
    console.log(`   ${category.title}: ${category.commits.length} commit(s)`);
  }
});
if (ignoredCount > 0) {
  console.log(`   🚫 Filtered out: ${ignoredCount} commit(s) (docs, chore, non-conventional)`);
}
console.log('');
console.log('💡 Next steps:');
console.log('   1. Review CHANGELOG.md');
console.log('   2. git add CHANGELOG.md');
console.log('   3. git commit -m "docs: update changelog for v' + currentVersion + '"');
