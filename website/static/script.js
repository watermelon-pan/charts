var themeColorSetMapping = {
  light: 'default',
  dark: 'dark',
};
var currentTheme = 'light';

function getCurrentTheme() {
  return localStorage.getItem('theme') ?? 'light'; // light or dark
}

function checkTheme() {
  const theme = getCurrentTheme() ?? 'light';
  if (currentTheme !== theme) {
    currentTheme = theme;
    // eslint-disable-next-line no-undef
    md.settings.set({ theme: theme, colorSet: themeColorSetMapping[theme] });
    md.changeTheme(theme, themeColorSetMapping[theme]);
  }
}

function checkDebugA11y() {
  if (localStorage.getItem('DEBUG_a11y') === 'true') {
    console.log('DEBUG_a11y enabled');
    const style = `
      .md-a11y-focus-container, [data-type='legend'], [data-type='label'] {
        border: 1px dotted #aaa;
      }
    `;
    const styleElement = document.createElement('style');
    styleElement.textContent = style;
    document.head.appendChild(styleElement);
  }
}
