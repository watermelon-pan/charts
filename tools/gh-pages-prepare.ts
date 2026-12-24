const fs = require('fs');
const sh = require('shelljs');

sh.echo('⚑ gh-pages preparing...');

const fileGettingStarted = './website/docs/tutorials/getting-started.md';
sh.cp('README.md', fileGettingStarted);
let data = fs.readFileSync(fileGettingStarted, 'utf8');
data = data.replace(
  /^.*$/m,
  `---
sidebar_position: 1
---

# Getting Started`,
);
// Replace DEBUG.md links to point to the debug page
data = data.replace(/\(\.\/DEBUG\.md\)/g, '(/debug)');
fs.writeFileSync(fileGettingStarted, data);

// files to copy to website/src/pages
const filesToCopy: Record<string, ((fileContent: string) => string) | null> = {
  'CHANGELOG.md': (fileContent: string) =>
    `# Changelog

` + fileContent.replace(/(#+\s)/gi, '#$1'),

  'DEBUG.md': null,
};

Object.keys(filesToCopy).forEach((file) => {
  const filename = file.split('/').pop();
  const targetFile = `./website/src/pages/${filename}`;

  sh.echo(` -> copying ${file} to ${targetFile}...`);
  sh.cp(file, targetFile);
  const cb = filesToCopy[file];
  if (cb) {
    sh.echo(`   -> processing ${targetFile}...`);
    const fileContent = fs.readFileSync(targetFile, 'utf8');
    const processedContent = cb(fileContent);
    fs.writeFileSync(targetFile, processedContent);
  }
});

sh.echo(`✔ done at ${new Date().toISOString()}`);
