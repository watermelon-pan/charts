const BundleAnalyzerPlugin = require('webpack-bundle-analyzer').BundleAnalyzerPlugin;
// @ts-check
// Note: type annotations allow type checking and IDEs autocompletion
const lightCodeTheme = require('prism-react-renderer').themes.github;
const darkCodeTheme = require('prism-react-renderer').themes.dracula;

const getConfig = (app) => ({
  title: app.title,
  tagline: app.tagline,
  favicon: 'img/favicon.ico',
  staticDirectories: app.staticDirectories,
  customFields: { knowledgeQueryApiUrl: process.env.KNOWLEDGE_QUERY_API_URL || '' },

  // Set the production url of your site here
  url: app.url,
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl: app.baseUrl,

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: app.githubUser, // Usually your GitHub org/user name.
  projectName: app.githubRepo, // Usually your repo name.

  onBrokenLinks: 'log',
  onBrokenMarkdownLinks: 'warn',

  // Even if you don't use internalization, you can use this field to set useful
  // metadata like html lang. For example, if your site is Chinese, you may want
  // to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  markdown: {
    mermaid: true,
  },

  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: {
          sidebarPath: require.resolve('./sidebars.js'),
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          // editUrl:
          //   `https://github.com/${app.githubUser}/${app.githubRepo}/tree/main/website/`,
        },
        blog: {
          showReadingTime: true,
          onUntruncatedBlogPosts: 'ignore',
          showLastUpdateTime: false,
          showLastUpdateAuthor: false,
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          editUrl: `https://github.com/${app.githubUser}/${app.githubRepo}/tree/main/website/`,
        },
        theme: {
          customCss: require.resolve('./src/css/custom.scss'),
        },
      }),
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      // Replace with your project's social card
      image: 'img/docusaurus-social-card.jpg',

      // This would become <meta name="keywords" content="cooking, blog"/> in the generated HTML
      metadata: [{ name: 'keywords', content: 'bendy, bing, blog' }],

      navbar: {
        title: app.name,
        logo: {
          alt: app.title,
          src: app.logoUrl,
        },
        items: app.menus,
      },
      footer: {
        style: 'dark',
        links: app.footerLinks,
        copyright: app.copyright,
      },
      prism: {
        theme: lightCodeTheme,
        darkTheme: darkCodeTheme,
        magicComments: [
          // Remember to extend the default highlight class name as well!
          {
            className: 'theme-code-block-highlighted-line',
            line: 'highlight-next-line',
            block: { start: 'highlight-start', end: 'highlight-end' },
          },
          {
            className: 'code-block-error-line',
            line: 'This will error',
          },
        ],
      },
      imageZoom: {
        // CSS selector to apply the plugin to, defaults to '.markdown img'
        selector: '.markdown img',
      },
      liveCodeBlock: {
        /**
         * The position of the live playground, above or under the editor
         * Possible values: "top" | "bottom"
         */
        playgroundPosition: 'top',
      },
    }),

  themes: ['@docusaurus/theme-live-codeblock', '@docusaurus/theme-mermaid'],

  plugins: [
    'docusaurus-plugin-zooming',
    'docusaurus-plugin-sass',
    [
      '@easyops-cn/docusaurus-search-local',
      {
        hashed: true,
        indexPages: true,
      },
    ],
    [
      'docusaurus-plugin-typedoc',
      {
        id: 'api',
        indexFormat: 'table',
        parametersFormat: 'table',
        enumMembersFormat: 'table',
        groupOrder: ['Classes', 'Interfaces', 'Enums'],
        useCodeBlocks: true,
        sidebar: { pretty: true },
        // you can add typedoc options here instead of the config file
        options: './typedoc.config.mjs',
        // watch: process.env.TYPEDOC_WATCH,  // sometimes that caused the loop compilation
        // https://typedoc-plugin-markdown.org/docs/options/file-options#--mergereadme
        readme: 'none', // exclude README.md
      },
    ],
    (context, options) => {
      return {
        name: 'my-dev-server',
        configureWebpack(config, isServer, utils) {
          // default config can be found at https://github.com/facebook/docusaurus/blob/main/packages/docusaurus/src/commands/start/webpack.ts#L65
          const wbConfig = {
            devServer: {
              hot: false,
              liveReload: true,
            },
          };

          if (!isServer) {
            // wbConfig.plugins = [
            //   new BundleAnalyzerPlugin({
            //     analyzerMode: 'server', // 'static' will generate report.html file, otherwise 'server'
            //     openAnalyzer: true,
            //   }),
            // ];
          }

          return wbConfig;
        },
      };
    },
  ],

  stylesheets: app.externalStylesheets,

  scripts: app.externalScripts,

  clientModules: ['./static/app.js'],
});

module.exports = {
  getConfig,
};
