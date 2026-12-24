/** @type {Partial<import('typedoc').TypeDocOptions>} */
import { OptionDefaults } from 'typedoc';

const config = {
  entryPoints: [
    '../src/index.ts',
    // '../src/charts/index.ts',
    // '../src/components/index.ts',
    // '../src/core/index.ts',
    // '../src/enums/index.ts',
    // '../src/helpers/index.ts',
    // '../src/types/index.ts'
  ],
  defaultCategory: 'Other',
  entryPointStrategy: 'resolve',
  alwaysCreateEntryPointModule: false,
  excludePrivate: true,
  excludeProtected: true,
  excludeReferences: true,
  includeVersion: false,
  theme: 'default',
  hideGenerator: true,
  hidePageTitle: true,
  disableSources: true,
  sort: ['alphabetical-ignoring-documents'],
  out: 'api',
  exclude: ['**/node_modules/**'],
  highlightLanguages: [...OptionDefaults.highlightLanguages, 'diff'],
  blockTags: [...OptionDefaults.blockTags, '@nocollapse', '@final'],
};

export default config;
