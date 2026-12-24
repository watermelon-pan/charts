import BrowserOnly from '@docusaurus/BrowserOnly';
import React, { useEffect } from 'react';
import clsx from 'clsx';
import styles from './styles.module.css';

import BrowserWindow from '@site/src/components/BrowserWindow';

const js = `<script src="https://unpkg.com/@momentum-design/charts/dist/charts.umd.js"></script>\n`;

export default function HomepageDemo() {
  const winRef = React.createRef();
  const bwRef = React.createRef();
  const codeRef = React.createRef();
  const [theme, setTheme] = React.useState(null);
  const [copied, setCopied] = React.useState(false);
  const [rootPath, setRootPath] = React.useState('');
  const copy = () => {
    const copyText = codeRef.current.innerText.replace(/\\x3/g, '<');
    console.log('Copy: ', copyText);
    navigator.clipboard.writeText(copyText);
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  let code;
  let timeoutId;
  const setCode = () => {
    code =
      code ??
      (
        js +
        bwRef.current
          .cloneNode(true)
          .innerHTML.replace(/<!--.*?<\/canvas>/g, '')
          .replace(/ data/g, '\n  data')
          .replace(/ options/g, '\n  options')
          .replace(/></g, '>\n<')
          .replace(/,/g, ',\n  ')
          .replace(/"{/g, "'{\n  ")
          .replace(/}"/g, "\n  }'\n")
      )
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    codeRef.current.dataset.highlighted = '';
    codeRef.current.innerHTML = code;
    window.hljs.highlightElement(codeRef.current);
  };
  useEffect(() => {
    setCode();
    setTheme(window.getCurrentTheme());
    setRootPath(window.location.href);
    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [theme, rootPath]);

  return (
    <section className={styles.section}>
      <div className={clsx('container', styles.container)}>
        <div className={styles.demo}>
          <h2 className={styles.h2}>
            Start your charts
            <button
              onClick={copy}
              title="Copy to clipboard"
              className={clsx(
                styles.btncp,
                'flex items-center border-0 justify-center w-8 h-8 rounded focus:outline-none',
              )}
            >
              {copied ? (
                <svg viewBox="0 0 24 24"><path fill="currentColor" d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z"></path></svg>
              ) : (
                <svg viewBox="0 0 24 24"><path fill="currentColor" d="M19,21H8V7H19M19,5H8A2,2 0 0,0 6,7V21A2,2 0 0,0 8,23H19A2,2 0 0,0 21,21V7A2,2 0 0,0 19,5M16,1H4A2,2 0 0,0 2,3V17H4V3H16V1Z"></path></svg>
              )}
            </button>
          </h2>
          <pre className={styles.pre}>
            <code className={clsx('language-html', styles.code)} ref={codeRef}></code>
          </pre>
        </div>

        <div ref={winRef} className={styles.win}>
          <BrowserWindow className={styles.bw} url={rootPath}>
            <div key={theme} ref={bwRef} style={{width: '722px', height: '620px'}}>
              <BrowserOnly>
                {() => (
                  <>
                    <div className="grid grid-cols-2">
                      <md-chart
                        type="pie"
                        data='{
                          "Brunei Darussalam": 739,
                          "Jordan": 763,
                          "Burkina Faso": 604,
                          "Cook Islands": 509,
                          "Monaco": 205,
                          "Switzerland": 108
                        }'
                      ></md-chart>
                      <md-chart type="donut" data-url={rootPath + 'data.json#pie'}></md-chart>
                    </div>
                    <md-chart
                      type="column"
                      style={{ height: '300px' }}
                      data-url={rootPath + 'data.json#column'}
                      options='{"categoryAxis":{"dataKey":"year"},"seriesOptions":{"borderRadius":40}}'
                    ></md-chart>
                  </>
                )}
              </BrowserOnly>
            </div>
          </BrowserWindow>
        </div>
      </div>
    </section>
  );
}
