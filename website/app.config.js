module.exports = {
  staticDirectories: ['static'],
  url: 'https://momentum-design.github.io',
  baseUrl: '/',
  logoUrl: '/img/aCharts-none.png',
  footerLogoUrl: 'img/aCharts.png',
  name: 'CHARTS',
  title: 'Charting Library',
  tagline: 'An HTML-based chart library that can be used with any front-end framework and makes charting simple.',
  githubUser: 'watermelon-pan',
  githubRepo: 'charts',
  get menus() {
    return [
      {
        type: 'docSidebar',
        sidebarId: 'tutorials',
        position: 'left',
        label: 'Tutorials',
      },
      {
        type: 'docSidebar',
        sidebarId: 'examples',
        position: 'left',
        label: 'Examples',
      },
      {
        type: 'docSidebar',
        sidebarId: 'api',
        position: 'left',
        label: 'API',
      },
      // { to: '/blog', label: 'Blog', position: 'left' },
      { to: '/changelog', label: 'Changelog', position: 'left' },
      { to: '/showcase', label: 'Showcase', position: 'left' },
      {
        href: `https://github.com/${this.githubUser}/${this.githubRepo}`,
        position: 'right',
        className: 'header-github-link',
        'aria-label': 'GitHub repository',
      },
    ];
  },
  get footerLinks() {
    return [
      {
        items: [
          {
            html: `<img src="${this.baseUrl}${this.footerLogoUrl}" style="height: 120px;" />`,
          },
        ],
      },
      {
        title: 'This Site',
        items: [
          {
            label: 'Tutorials',
            to: '/docs/tutorials',
          },
          {
            label: 'Examples',
            to: '/docs/examples',
          },
          {
            label: 'API',
            to: '/docs/api',
          },
          {
            label: 'GitHub',
            href: `https://github.com/${this.githubUser}/${this.githubRepo}`,
          },
        ],
      },
      {
        title: 'Resources',
        items: [
          {
            label: 'TypeScript',
            href: 'https://www.typescriptlang.org/',
          },
          {
            label: 'Chart.js',
            href: 'https://www.chartjs.org/',
          },
          {
            label: 'Lit.dev',
            href: 'https://lit.dev/',
          },
        ],
      },
      {
        title: 'More',
        items: [
          {
            label: 'MDX',
            href: 'https://mdxjs.com/',
          },
          {
            label: 'React',
            href: 'https://react.dev/',
          },
        ],
      },
    ];
  },
  get externalStylesheets() {
    return [`${this.baseUrl}style.css`, `${this.baseUrl}dist-lib/charts.css`];
  },
  get externalScripts() {
    return [
      `https://cdn.tailwindcss.com`,
      `https://www.googletagmanager.com/gtag/js?id=G-ZCWJTWP3ZS`,
      `https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js`,
      `${this.baseUrl}tw.config.js`,
      `${this.baseUrl}dist-lib/charts.umd.js`,
      `${this.baseUrl}data.js`,
      `${this.baseUrl}ga.js`,
      `${this.baseUrl}script.js`,
    ];
  },
};
