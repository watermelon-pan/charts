import { useColorMode } from '@docusaurus/theme-common';
import {
  SandpackProvider,
  SandpackLayout,
  SandpackCodeEditor,
  SandpackPreview,
  SandpackFileExplorer,
} from '@codesandbox/sandpack-react';

import bundleJs from '!!raw-loader!../../../static/dist-lib/charts.umd.js';

export default function ExampleEditor(props) {
  const { colorMode } = useColorMode();
  const { children, metastring } = props;
  const code = children ? children.trim() : '';
  const chartType = metastring.split(' ')[0];
  const chartDataStr = getBlocksInCode(code, 'data')?.[0];
  const chartOptionsStr = getBlocksInCode(code, 'options')?.[0] ?? '{}';

  const options = {
    externalResources: ['https://cdn.tailwindcss.com'],
  };

  let theme = 'light';
  if (colorMode) {
    theme = colorMode;
  }

  const files = {};
  appendExampleFiles(files, chartType, chartDataStr, chartOptionsStr, code);
  appendScripts(files, theme);

  const visibleFiles = Object.keys(files)
    .filter((filename) => !files[filename].hidden)
    .slice(0, 1);

  return (
    <SandpackProvider
      template="angular"
      files={files}
      options={options}
      visibleFiles={visibleFiles}
      activeFile="/src/app/data.ts"
      theme={theme}
    >
      <SandpackLayout style={{ display: 'flex', flexDirection: 'column', height: 900 }}>
        <div className="my-navigator">Result</div>
        <SandpackPreview showNavigator={false} style={{ height: '360px' }} showOpenInCodeSandbox={false} />
        <div
          style={{
            display: 'flex',
            flex: 1,
            flexDirection: 'row',
          }}
        >
          {/* <SandpackFileExplorer style={{ width: '220px' }} /> */}
          <SandpackCodeEditor showTabs showLineNumbers wrapContent style={{ height: 540 }} />
        </div>
      </SandpackLayout>
    </SandpackProvider>
  );
}

function appendExampleFiles(files, chartType, chartData, chartOptions, code) {
  const style = getBlocksInCode(code, 'style')?.[0];
  const className = getBlocksInCode(code, 'class')?.[0];
  const component = getBlocksInCode(code, 'component')?.[0];
  const states = getBlocksInCode(code, 'state')?.[0];
  const leftHtml = getBlocksInCode(code, 'leftHtml')?.[0];

  const hideComponentHtml = false;
  const hideComponentCss = false;
  const hideComponentTs = false;
  const isCodeSnippetOfComponentTS = !component?.includes(' class ');

  files['/src/app/data.ts'] = {
    code: `export const data = ${chartData};`,
  };
  files['/src/app/options.ts'] = {
    code: `import { data } from './data';

export const options = ${chartOptions};`,
  };
  files['/src/app/app.component.css'] = {
    hidden: hideComponentCss,
    code: `html, body {
  height: 100%;
  margin: 0;
}

html {
  background: #f6f7f8;
  color: #1c1e21;
}

html[theme="dark"] {
  background: #313132;
  color: #fff;
}

body {
  display: flex;
  justify-content: center;
  align-items: center;
}

app-root {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
}
`,
  };

  files['/src/app/app.component.html'] = {
    hidden: hideComponentHtml,
    code: `<div #container class="w-full h-full flex items-center justify-between">
    ${leftHtml ? `<div class="m-4 w-[200px]">${leftHtml}</div>\n    ` : ''}<div class="flex-1 h-full p-4 rounded-md flex items-center justify-center">
      <md-chart #chart
        type="${chartType}" 
        [data]="data" 
        [options]="options" ${states ? `\n        states="${states}"` : ''}${style ? `\n        style="${style}"` : ''}${
      className ? `\n        class="${className}"` : ''
      }></md-chart>
    </div>
</div>`,
  };

  if (component && !isCodeSnippetOfComponentTS) {
    files['/src/app/app.component.ts'] = {
      hidden: hideComponentTs,
      code: component,
    };
  } else {
    files['/src/app/app.component.ts'] = {
      hidden: hideComponentTs,
      code: `import "@wap/charts";
import { Component, ElementRef, ViewEncapsulation, ViewChild } from "@angular/core";
import { data as chartData } from './data';
import { options as chartOptions } from './options';

@Component({
  selector: "app-root",
  styleUrls: ["./app.component.css"],
  templateUrl: "./app.component.html",
  encapsulation: ViewEncapsulation.None,
})
export class AppComponent {
  @ViewChild('chart') chartRef: ElementRef;
  @ViewChild('container') containerRef: ElementRef;

  data = chartData;
  options = chartOptions;
  theme = 'light';

  ngOnInit() {
    const theme = document.documentElement.getAttribute('theme');
    if (theme) {
      this.theme = theme;
      this.options.theme = this.theme;
    }
  }

${isCodeSnippetOfComponentTS && component ? indentText(component) : ''}
}        
    `,
    };
  }

  return files;
}

function appendScripts(files, theme) {
  files['/node_modules/@wap/charts/package.json'] = {
    hidden: true,
    code: JSON.stringify({
      name: '@wap/charts',
      main: './index.js',
    }),
  };
  files['/node_modules/@wap/charts/index.js'] = {
    hidden: true,
    code: `
${bundleJs};;;;;;
function getNativeConsole() {
  const iframe = document.createElement("iframe");
  iframe.style.display = "none";
  document.body.appendChild(iframe);
  const nativeConsole = iframe.contentWindow.console;
  // Do not remove the iframe, or the console methods will not work due to the destroy.
  // document.body.removeChild(iframe);
  return nativeConsole;
}
const nativeConsole = getNativeConsole();
['log', 'error', 'warn', 'info'].forEach((method) => {
  if (nativeConsole[method]) {
    console[method] = nativeConsole[method];
  }
});
document.documentElement.setAttribute('theme', '${theme}');
if ('${theme}'.toLowerCase().includes('dark')) {
  // can not access the 'md' object of window.
}
`,
  };
  files['/src/app/app.module.ts'] = {
    hidden: true,
    code: `
import { BrowserModule } from "@angular/platform-browser";
import { NgModule, CUSTOM_ELEMENTS_SCHEMA } from "@angular/core";
      
import { AppComponent } from "./app.component";
      
@NgModule({
  declarations: [AppComponent],
  imports: [BrowserModule],
  providers: [],
  bootstrap: [AppComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class AppModule {}   
`,
  };
}

function getBlocksInCode(code, type) {
  const regex = new RegExp(`///${type}\\s*([\\s\\S]*?)(?=///\\w+|$)`, 'gi');
  const matches = [];
  let match;
  while ((match = regex.exec(code)) !== null) {
    matches.push(match[1].trim());
  }
  return matches;
}

function indentText(text, indent = '  ') {
  return text
    .split('\n')
    .map((line) => indent + line)
    .join('\n');
}
