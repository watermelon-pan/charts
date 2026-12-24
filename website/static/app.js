import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';

if (ExecutionEnvironment.canUseDOM) {
  checkTheme();
  checkDebugA11y();
  // EVENT_THEME_CHANGE
  window.addEventListener('themeChanged', (event) => {
    checkTheme();
  });
}
