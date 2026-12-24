// Registering a language also registers its highlight.js aliases, which is what covers
// the `jsx` / `ts` / `tsx` / `html` / `js` / `sh` / `yml` fences used across the docs.
const LANGUAGE_LOADERS = {
  bash: () => import('highlight.js/lib/languages/bash'),
  css: () => import('highlight.js/lib/languages/css'),
  ini: () => import('highlight.js/lib/languages/ini'),
  javascript: () => import('highlight.js/lib/languages/javascript'),
  json: () => import('highlight.js/lib/languages/json'),
  typescript: () => import('highlight.js/lib/languages/typescript'),
  xml: () => import('highlight.js/lib/languages/xml'),
  yaml: () => import('highlight.js/lib/languages/yaml'),
};

// highlight.js ships no Vue or Angular grammar. A Vue SFC is an XML document whose
// `<script>` and `<style>` blocks already fall through to the javascript and css
// sub-languages, and Angular examples are TypeScript component classes.
const LANGUAGE_ALIASES = {
  angular: 'typescript',
  vue: 'xml',
};

// `config.highlightJs` only makes <i-chat> emit `hljs-*` spans; the package ships no
// token colors. Message bodies live in shadow roots, so the palette cannot come from a
// page-level stylesheet and has to be adopted into each `<i-chat-message>` root instead.
// The palette targets the dark `--chat-code-bg` that both site themes use.
const SYNTAX_THEME_CSS = `
  .hljs-comment,
  .hljs-quote {
    color: #9399b2;
    font-style: italic;
  }
  .hljs-keyword,
  .hljs-literal,
  .hljs-selector-tag,
  .hljs-type {
    color: #cba6f7;
  }
  .hljs-addition,
  .hljs-regexp,
  .hljs-string {
    color: #a6e3a1;
  }
  .hljs-bullet,
  .hljs-number,
  .hljs-symbol {
    color: #fab387;
  }
  .hljs-name,
  .hljs-section,
  .hljs-title {
    color: #89b4fa;
  }
  .hljs-attr,
  .hljs-attribute,
  .hljs-template-variable,
  .hljs-variable {
    color: #f9e2af;
  }
  .hljs-built_in,
  .hljs-title.class_ {
    color: #89dceb;
  }
  .hljs-meta,
  .hljs-tag {
    color: #94e2d5;
  }
  .hljs-deletion {
    color: #f38ba8;
  }
  .hljs-emphasis {
    font-style: italic;
  }
  .hljs-strong {
    font-weight: 600;
  }
`;

let syntaxStyleSheet;

function getSyntaxStyleSheet() {
  if (typeof CSSStyleSheet === 'undefined' || typeof CSSStyleSheet.prototype.replaceSync !== 'function') {
    return null;
  }

  if (!syntaxStyleSheet) {
    syntaxStyleSheet = new CSSStyleSheet();
    syntaxStyleSheet.replaceSync(SYNTAX_THEME_CSS);
  }

  return syntaxStyleSheet;
}

export async function createSyntaxHighlighter() {
  const { default: hljs } = await import('highlight.js/lib/core');
  const languages = await Promise.all(
    Object.entries(LANGUAGE_LOADERS).map(async ([languageName, loadLanguage]) => [
      languageName,
      (await loadLanguage()).default,
    ]),
  );

  languages.forEach(([languageName, languageDefinition]) => {
    hljs.registerLanguage(languageName, languageDefinition);
  });
  Object.entries(LANGUAGE_ALIASES).forEach(([alias, languageName]) => {
    hljs.registerAliases([alias], { languageName });
  });

  return hljs;
}

export async function adoptSyntaxTheme(chatElement) {
  const styleSheet = getSyntaxStyleSheet();

  if (!styleSheet) {
    return;
  }

  // Message rows render in their own Lit update cycle, so wait for a frame after the
  // shell settles to make sure every `<i-chat-message>` shadow root already exists.
  await chatElement.updateComplete;
  await new Promise((resolve) => window.requestAnimationFrame(resolve));

  const messageList = chatElement.shadowRoot?.querySelector('i-chat-messages');
  const messageElements = messageList?.shadowRoot?.querySelectorAll('i-chat-message') ?? [];

  messageElements.forEach((messageElement) => {
    const messageRoot = messageElement.shadowRoot;

    if (!messageRoot || messageRoot.adoptedStyleSheets.includes(styleSheet)) {
      return;
    }

    messageRoot.adoptedStyleSheets = [...messageRoot.adoptedStyleSheets, styleSheet];
  });
}
