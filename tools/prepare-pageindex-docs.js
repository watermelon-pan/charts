#!/usr/bin/env node

'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const prettier = require('prettier');

const OUTPUT_DIRECTORY = path.resolve('generated-corpus');
const ROOT_CORPUS_FILES = ['README.md', 'DEBUG.md', 'CHANGELOG.md'];
const SOURCE_COLLECTIONS = [
  {
    sourceDirectory: path.resolve('website/docs'),
    outputDirectory: OUTPUT_DIRECTORY,
  },
  {
    sourceDirectory: path.resolve('docs/derived-knowledge'),
    outputDirectory: path.join(OUTPUT_DIRECTORY, 'derived'),
  },
  {
    sourceDirectory: path.resolve('docs'),
    outputDirectory: path.join(OUTPUT_DIRECTORY, 'contributor'),
    recursive: false,
  },
  {
    sourceFiles: ROOT_CORPUS_FILES.map((corpusFile) => path.resolve(corpusFile)),
    outputDirectory: OUTPUT_DIRECTORY,
  },
];
const GENERATED_MARKER = '<!-- AUTO-GENERATED FOR PAGEINDEX. DO NOT EDIT. -->';
const MAX_HEADING_DEPTH = 6;

function parseArguments(argumentsList) {
  const unknownArguments = argumentsList.filter((argument) => argument !== '--check');
  if (unknownArguments.length > 0) {
    throw new Error(`Unknown argument: ${unknownArguments[0]}`);
  }

  return { shouldCheck: argumentsList.includes('--check') };
}

async function findMarkdownFiles(directoryPath, extension) {
  let directoryEntries;
  try {
    directoryEntries = await fs.readdir(directoryPath, { withFileTypes: true });
  } catch (error) {
    if (error instanceof Error && error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }

  const matchingFiles = [];
  const sortedEntries = directoryEntries.sort((firstEntry, secondEntry) =>
    firstEntry.name.localeCompare(secondEntry.name),
  );
  for (const directoryEntry of sortedEntries) {
    const entryPath = path.join(directoryPath, directoryEntry.name);
    if (directoryEntry.isDirectory()) {
      matchingFiles.push(...(await findMarkdownFiles(entryPath, extension)));
    } else if (directoryEntry.isFile() && entryPath.toLowerCase().endsWith(extension)) {
      matchingFiles.push(entryPath);
    }
  }
  return matchingFiles;
}

async function findTopLevelMarkdownFiles(directoryPath) {
  let directoryEntries;
  try {
    directoryEntries = await fs.readdir(directoryPath, { withFileTypes: true });
  } catch (error) {
    if (error instanceof Error && error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }

  const matchingFiles = [];
  const sortedEntries = directoryEntries.sort((firstEntry, secondEntry) =>
    firstEntry.name.localeCompare(secondEntry.name),
  );
  for (const directoryEntry of sortedEntries) {
    if (!directoryEntry.isFile()) {
      continue;
    }
    const entryPath = path.join(directoryPath, directoryEntry.name);
    const lowerCaseEntryPath = entryPath.toLowerCase();
    if (lowerCaseEntryPath.endsWith('.md') || lowerCaseEntryPath.endsWith('.mdx')) {
      matchingFiles.push(entryPath);
    }
  }
  return matchingFiles;
}

function describeSourceCollection(sourceCollection) {
  if (sourceCollection.sourceFiles) {
    return sourceCollection.sourceFiles
      .map((sourceFile) => path.relative(process.cwd(), sourceFile))
      .join(', ');
  }
  return path.relative(process.cwd(), sourceCollection.sourceDirectory);
}

function resolveOutputFile(sourceCollection, sourceFile) {
  if (sourceCollection.sourceFiles) {
    return path.join(sourceCollection.outputDirectory, path.basename(sourceFile));
  }
  const documentationRelativePath = path.relative(sourceCollection.sourceDirectory, sourceFile);
  const outputRelativePath = documentationRelativePath.replace(/\.mdx?$/i, '.md');
  return path.join(sourceCollection.outputDirectory, outputRelativePath);
}

async function listCollectionSourceFiles(sourceCollection) {
  if (sourceCollection.sourceFiles) {
    const existingSourceFiles = [];
    for (const sourceFile of sourceCollection.sourceFiles) {
      try {
        await fs.access(sourceFile);
        existingSourceFiles.push(sourceFile);
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
          throw new Error(`Required corpus source file not found: ${path.relative(process.cwd(), sourceFile)}`);
        }
        throw error;
      }
    }
    return existingSourceFiles.sort((firstFile, secondFile) => firstFile.localeCompare(secondFile));
  }

  const sourceFiles =
    sourceCollection.recursive === false
      ? await findTopLevelMarkdownFiles(sourceCollection.sourceDirectory)
      : [
          ...(await findMarkdownFiles(sourceCollection.sourceDirectory, '.md')),
          ...(await findMarkdownFiles(sourceCollection.sourceDirectory, '.mdx')),
        ];
  return sourceFiles.sort((firstFile, secondFile) => firstFile.localeCompare(secondFile));
}

function stripFrontmatter(markdownLines) {
  if (markdownLines[0]?.replace(/^\uFEFF/, '').trim() !== '---') {
    return markdownLines;
  }

  const closingDelimiterIndex = markdownLines.findIndex(
    (markdownLine, lineIndex) => lineIndex > 0 && markdownLine.trim() === '---',
  );
  if (closingDelimiterIndex < 0) {
    throw new Error('Opening frontmatter delimiter does not have a closing delimiter.');
  }
  return markdownLines.slice(closingDelimiterIndex + 1);
}

function calculateDelimiterBalance(javascriptLine) {
  let balance = 0;
  let activeQuote = null;
  let isEscaped = false;

  for (const currentCharacter of javascriptLine) {
    if (isEscaped) {
      isEscaped = false;
    } else if (currentCharacter === '\\') {
      isEscaped = true;
    } else if (activeQuote) {
      if (currentCharacter === activeQuote) {
        activeQuote = null;
      }
    } else if (currentCharacter === "'" || currentCharacter === '"' || currentCharacter === '`') {
      activeQuote = currentCharacter;
    } else if ('{[('.includes(currentCharacter)) {
      balance += 1;
    } else if ('}])'.includes(currentCharacter)) {
      balance -= 1;
    }
  }
  return balance;
}

function protectInlineCode(markdownLine) {
  const inlineCodeSpans = [];
  const protectedLine = markdownLine.replace(/(`+)([\s\S]*?)\1/g, (inlineCode) => {
    inlineCodeSpans.push(inlineCode);
    return `\u0000PAGEINDEX_CODE_${inlineCodeSpans.length - 1}\u0000`;
  });
  return { protectedLine, inlineCodeSpans };
}

function restoreInlineCode(markdownLine, inlineCodeSpans) {
  return markdownLine.replace(/\u0000PAGEINDEX_CODE_(\d+)\u0000/g, (placeholder, spanIndex) => {
    const inlineCode = inlineCodeSpans[Number(spanIndex)];
    if (!inlineCode) {
      throw new Error(`Unable to restore inline code placeholder: ${placeholder}`);
    }
    return inlineCode;
  });
}

function readQuotedAttribute(attributes, attributeName) {
  const attributePattern = new RegExp(`${attributeName}\\s*=\\s*(['"])(.*?)\\1`, 'i');
  return attributes.match(attributePattern)?.[2] ?? '';
}

function transformInlineMdx(markdownLine) {
  const { protectedLine, inlineCodeSpans } = protectInlineCode(markdownLine);
  let transformedLine = protectedLine;

  transformedLine = transformedLine.replace(/\{\/\*.*?\*\/\}/g, '');
  transformedLine = transformedLine.replace(/<kbd\b[^>]*>(.*?)<\/kbd>/gi, '`$1`');
  transformedLine = transformedLine.replace(/<code\b[^>]*>(.*?)<\/code>/gi, '`$1`');
  transformedLine = transformedLine.replace(/<br\s*\/?>/gi, ' / ');
  transformedLine = transformedLine.replace(/<img\b([^>]*)\/?>/gi, (imageTag, attributes) => {
    const imageSource = readQuotedAttribute(attributes, 'src');
    const alternativeText = readQuotedAttribute(attributes, 'alt');
    return imageSource ? `![${alternativeText}](${imageSource})` : alternativeText;
  });
  transformedLine = transformedLine.replace(
    /<([a-z][a-z0-9]*(?:-[a-z0-9]+)+)\b[^>]*>\s*<\/\1>/gi,
    (componentMarkup, componentName) => `Embedded component: \`${componentName}\`.`,
  );
  transformedLine = transformedLine.replace(
    /<([A-Za-z][A-Za-z0-9.-]*)\b[^>]*\/>/g,
    (componentMarkup, componentName) => `Embedded component: \`${componentName}\`.`,
  );
  transformedLine = transformedLine.replace(/<\/?[A-Za-z][A-Za-z0-9.-]*(?:\s[^<>]*?)?>/g, '');
  return restoreInlineCode(transformedLine, inlineCodeSpans).replace(/[ \t]+$/g, '');
}

function parseFence(markdownLine) {
  const fenceMatch = markdownLine.match(/^\s*(`{3,}|~{3,})/);
  return fenceMatch ? { character: fenceMatch[1][0], length: fenceMatch[1].length } : null;
}

function isClosingFence(candidateFence, activeFence) {
  return candidateFence.character === activeFence.character && candidateFence.length >= activeFence.length;
}

function collapseBlankLines(markdownLines) {
  const normalizedLines = [];
  for (const markdownLine of markdownLines) {
    if (markdownLine.trim() !== '' || normalizedLines.at(-1)?.trim() !== '') {
      normalizedLines.push(markdownLine);
    }
  }
  while (normalizedLines[0]?.trim() === '') {
    normalizedLines.shift();
  }
  while (normalizedLines.at(-1)?.trim() === '') {
    normalizedLines.pop();
  }
  return normalizedLines;
}

function validatePageIndexMarkdown(markdownContent, sourceRelativePath) {
  let activeFence = null;
  let headingCount = 0;

  for (const markdownLine of markdownContent.split('\n')) {
    const candidateFence = parseFence(markdownLine);
    if (activeFence) {
      if (candidateFence && isClosingFence(candidateFence, activeFence)) {
        activeFence = null;
      }
      continue;
    }
    if (candidateFence) {
      activeFence = candidateFence;
      continue;
    }

    headingCount += /^#{1,6}\s+.+$/.test(markdownLine.trim()) ? 1 : 0;
    if (/^\s*(?:import|export)\b/.test(markdownLine)) {
      throw new Error(`${sourceRelativePath}: generated Markdown contains top-level ESM.`);
    }
    if (/^\s*\*\*(.+?)\*\*\s*$/.test(markdownLine)) {
      throw new Error(`${sourceRelativePath}: PageIndex would misclassify a bold line as a heading.`);
    }
  }

  if (activeFence) {
    throw new Error(`${sourceRelativePath}: generated Markdown contains an unclosed code fence.`);
  }
  if (headingCount === 0) {
    throw new Error(`${sourceRelativePath}: generated Markdown does not contain a heading.`);
  }
}

function convertMdx(mdxContent, sourceRelativePath) {
  const sourceLines = stripFrontmatter(mdxContent.replace(/\r\n?/g, '\n').split('\n'));
  const convertedLines = [];
  let activeFence = null;
  let currentHeadingDepth = 0;
  let esmBalance = 0;
  let isSkippingEsm = false;

  for (const sourceLine of sourceLines) {
    const candidateFence = parseFence(sourceLine);
    if (activeFence) {
      convertedLines.push(sourceLine);
      if (candidateFence && isClosingFence(candidateFence, activeFence)) {
        activeFence = null;
      }
      continue;
    }
    if (candidateFence) {
      if (candidateFence.character !== '`') {
        throw new Error(`${sourceRelativePath}: PageIndex does not safely support tilde code fences.`);
      }
      activeFence = candidateFence;
      convertedLines.push(sourceLine);
      continue;
    }

    if (isSkippingEsm) {
      esmBalance += calculateDelimiterBalance(sourceLine);
      isSkippingEsm = esmBalance > 0;
      continue;
    }
    if (/^\s*(?:import|export)\b/.test(sourceLine)) {
      esmBalance = calculateDelimiterBalance(sourceLine);
      isSkippingEsm = esmBalance > 0;
      continue;
    }

    const headingMatch = sourceLine.match(/^\s*(#{1,6})\s+(.+?)\s*$/);
    if (headingMatch) {
      currentHeadingDepth = headingMatch[1].length;
      convertedLines.push(sourceLine.trimEnd());
      continue;
    }
    const boldHeadingMatch = sourceLine.match(/^\s*\*\*(.+?)\*\*\s*$/);
    if (boldHeadingMatch) {
      const nestedDepth = Math.min(Math.max(currentHeadingDepth + 1, 1), MAX_HEADING_DEPTH);
      convertedLines.push(`${'#'.repeat(nestedDepth)} ${boldHeadingMatch[1]}`);
      continue;
    }
    convertedLines.push(transformInlineMdx(sourceLine));
  }

  if (activeFence) {
    throw new Error(`${sourceRelativePath}: source MDX contains an unclosed code fence.`);
  }

  const sourcePath = sourceRelativePath.split(path.sep).join('/');
  const convertedContent = [
    GENERATED_MARKER,
    `<!-- Source: ${sourcePath} -->`,
    '',
    ...collapseBlankLines(convertedLines),
    '',
  ].join('\n');
  validatePageIndexMarkdown(convertedContent, sourceRelativePath);
  return convertedContent;
}

function convertMarkdown(markdownContent, sourceRelativePath) {
  const sourceLines = stripFrontmatter(markdownContent.replace(/\r\n?/g, '\n').split('\n'));
  const convertedLines = [];
  let activeFence = null;
  let currentHeadingDepth = 0;

  for (const sourceLine of sourceLines) {
    const candidateFence = parseFence(sourceLine);
    if (activeFence) {
      convertedLines.push(sourceLine);
      if (candidateFence && isClosingFence(candidateFence, activeFence)) {
        activeFence = null;
      }
      continue;
    }
    if (candidateFence) {
      activeFence = candidateFence;
      convertedLines.push(sourceLine);
      continue;
    }

    const headingMatch = sourceLine.match(/^\s*(#{1,6})\s+(.+?)\s*$/);
    if (headingMatch) {
      currentHeadingDepth = headingMatch[1].length;
      convertedLines.push(sourceLine.trimEnd());
      continue;
    }
    const boldHeadingMatch = sourceLine.match(/^\s*\*\*(.+?)\*\*\s*$/);
    if (boldHeadingMatch) {
      const nestedDepth = Math.min(Math.max(currentHeadingDepth + 1, 1), MAX_HEADING_DEPTH);
      convertedLines.push(`${'#'.repeat(nestedDepth)} ${boldHeadingMatch[1]}`);
      continue;
    }
    convertedLines.push(sourceLine);
  }

  if (activeFence) {
    throw new Error(`${sourceRelativePath}: source Markdown contains an unclosed code fence.`);
  }
  if (currentHeadingDepth === 0) {
    const fallbackHeading = path.basename(sourceRelativePath, path.extname(sourceRelativePath));
    convertedLines.unshift(`# ${fallbackHeading}`, '');
  }

  const sourcePath = sourceRelativePath.split(path.sep).join('/');
  const convertedContent = [
    GENERATED_MARKER,
    `<!-- Source: ${sourcePath} -->`,
    '',
    ...collapseBlankLines(convertedLines),
    '',
  ].join('\n');
  validatePageIndexMarkdown(convertedContent, sourceRelativePath);
  return convertedContent;
}

async function createExpectedDocuments() {
  const expectedDocuments = new Map();
  for (const sourceCollection of SOURCE_COLLECTIONS) {
    const sourceFiles = await listCollectionSourceFiles(sourceCollection);
    if (sourceFiles.length === 0) {
      const sourceLabel = describeSourceCollection(sourceCollection);
      throw new Error(`No Markdown or MDX files found for corpus sources: ${sourceLabel}.`);
    }

    for (const sourceFile of sourceFiles) {
      const sourceRelativePath = path.relative(process.cwd(), sourceFile);
      const outputFile = resolveOutputFile(sourceCollection, sourceFile);
      if (expectedDocuments.has(outputFile)) {
        throw new Error(`Multiple sources resolve to the same output: ${path.relative(process.cwd(), outputFile)}`);
      }
      const sourceContent = await fs.readFile(sourceFile, 'utf8');
      const convertedContent = sourceFile.toLowerCase().endsWith('.mdx')
        ? convertMdx(sourceContent, sourceRelativePath)
        : convertMarkdown(sourceContent, sourceRelativePath);
      const prettierConfig = (await prettier.resolveConfig(outputFile)) ?? {};
      const formattedContent = await prettier.format(convertedContent, { ...prettierConfig, filepath: outputFile });
      validatePageIndexMarkdown(formattedContent, sourceRelativePath);
      expectedDocuments.set(outputFile, formattedContent);
    }
  }
  return expectedDocuments;
}

async function readGeneratedDocuments() {
  const generatedDocuments = new Map();
  for (const outputFile of await findMarkdownFiles(OUTPUT_DIRECTORY, '.md')) {
    const markdownContent = await fs.readFile(outputFile, 'utf8');
    if (markdownContent.startsWith(GENERATED_MARKER)) {
      generatedDocuments.set(outputFile, markdownContent);
    }
  }
  return generatedDocuments;
}

function compareDocuments(expectedDocuments, generatedDocuments) {
  const missingFiles = [];
  const changedFiles = [];
  const staleFiles = [];

  for (const [outputFile, expectedContent] of expectedDocuments) {
    const generatedContent = generatedDocuments.get(outputFile);
    if (generatedContent === undefined) {
      missingFiles.push(outputFile);
    } else if (generatedContent !== expectedContent) {
      changedFiles.push(outputFile);
    }
  }
  for (const outputFile of generatedDocuments.keys()) {
    if (!expectedDocuments.has(outputFile)) {
      staleFiles.push(outputFile);
    }
  }
  return { missingFiles, changedFiles, staleFiles };
}

async function writeDocuments(expectedDocuments, documentChanges) {
  for (const staleFile of documentChanges.staleFiles) {
    await fs.unlink(staleFile);
  }
  for (const outputFile of [...documentChanges.missingFiles, ...documentChanges.changedFiles]) {
    const existingContent = await readFileIfExists(outputFile);
    if (existingContent !== null && !existingContent.startsWith(GENERATED_MARKER)) {
      throw new Error(`Refusing to overwrite non-generated file: ${path.relative(process.cwd(), outputFile)}`);
    }
    await fs.mkdir(path.dirname(outputFile), { recursive: true });
    await fs.writeFile(outputFile, expectedDocuments.get(outputFile), 'utf8');
  }
}

async function readFileIfExists(filePath) {
  try {
    return await fs.readFile(filePath, 'utf8');
  } catch (error) {
    if (error instanceof Error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

async function directoryExists(directoryPath) {
  try {
    const directoryStats = await fs.stat(directoryPath);
    return directoryStats.isDirectory();
  } catch (error) {
    if (error instanceof Error && error.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

async function run() {
  const options = parseArguments(process.argv.slice(2));
  const expectedDocuments = await createExpectedDocuments();
  const isOutputMaterialized = await directoryExists(OUTPUT_DIRECTORY);
  if (options.shouldCheck && !isOutputMaterialized) {
    process.stdout.write(
      [
        'PageIndex source Markdown is valid; the ignored delivery directory is not materialized.',
        `  Sources: ${SOURCE_COLLECTIONS.map((sourceCollection) => describeSourceCollection(sourceCollection)).join(', ')}`,
        `  Output: ${path.relative(process.cwd(), OUTPUT_DIRECTORY)}`,
        `  Documents: ${expectedDocuments.size}`,
        '',
      ].join('\n'),
    );
    return;
  }

  const generatedDocuments = await readGeneratedDocuments();
  const documentChanges = compareDocuments(expectedDocuments, generatedDocuments);
  const outOfDateFiles = [
    ...documentChanges.missingFiles,
    ...documentChanges.changedFiles,
    ...documentChanges.staleFiles,
  ];

  if (options.shouldCheck && outOfDateFiles.length > 0) {
    const fileList = outOfDateFiles
      .map((filePath) => `  - ${path.relative(process.cwd(), filePath).split(path.sep).join('/')}`)
      .join('\n');
    throw new Error(`PageIndex documents are out of date:\n${fileList}`);
  }
  if (!options.shouldCheck) {
    await writeDocuments(expectedDocuments, documentChanges);
  }

  const unchangedCount =
    expectedDocuments.size - documentChanges.missingFiles.length - documentChanges.changedFiles.length;
  process.stdout.write(
    [
      options.shouldCheck ? 'PageIndex Markdown is up to date.' : 'PageIndex Markdown generated successfully.',
      `  Sources: ${SOURCE_COLLECTIONS.map((sourceCollection) => describeSourceCollection(sourceCollection)).join(', ')}`,
      `  Output: ${path.relative(process.cwd(), OUTPUT_DIRECTORY)}`,
      `  Documents: ${expectedDocuments.size}`,
      `  Created: ${documentChanges.missingFiles.length}`,
      `  Updated: ${documentChanges.changedFiles.length}`,
      `  Removed: ${documentChanges.staleFiles.length}`,
      `  Unchanged: ${unchangedCount}`,
      '',
    ].join('\n'),
  );
}

run().catch((error) => {
  process.stderr.write(`Failed to prepare PageIndex documents: ${error instanceof Error ? error.message : error}\n`);
  process.exitCode = 1;
});
