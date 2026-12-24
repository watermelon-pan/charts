const madge = require('madge');

madge('./src', {
  fileExtensions: ['ts'],
  includeNpm: false,
  detectiveOptions: {
    ts: {
      skipTypeImports: true,
    },
  },
})
  .then((res) => {
    const circular = res.circular();
    if (circular.length) {
      console.error(`❌ ${circular.length} circular dependencies found:`);
      console.error(circular.map(items => items.join(' > ')));
      process.exit(1);
    } else {
      console.log('✅ No circular dependencies.');
    }
  })
  .catch((err) => {
    console.error('Madge error:', err);
    process.exit(1);
  });
