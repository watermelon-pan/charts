import { html, LitElement, TemplateResult } from 'lit';
import { COMPONENT_PREFIX, settings, Theme } from '../../core';
import { safeCustomElement } from '../../helpers';

const tag = `${COMPONENT_PREFIX}-themes`;
/**
 * Themes is a web component for displaying available chart themes and their properties.
 * Renders a table of theme keys and their color/property swatches, highlighting the current theme.
 *
 * @ignore
 */
@safeCustomElement(tag)
export class Themes extends LitElement {
  render(): TemplateResult {
    return html`<table>
      <thead>
        <tr>
          <th>Key</th>
          <th class="w-48">Swatch</th>
          <th style="text-align: left;">Property</th>
        </tr>
      </thead>
      ${Array.from(settings.themes.keys()).map((themeKey) =>
        this.renderContent(themeKey, settings.themes.get(themeKey)),
      )}
    </table>`;
  }

  protected createRenderRoot(): HTMLElement {
    return this;
  }

  private renderContent(key: string, theme?: Theme): TemplateResult {
    const themeEntries = theme ? Object.entries(theme) : [];

    return html`<tbody>
      ${themeEntries.map(
        ([propertyName, propertyValue], idx) =>
          html`<tr>
            ${idx === 0
              ? html`<th rowspan="${themeEntries.length}">${key === settings.theme ? '👉' : ''} ${key}</th>`
              : ``}
            <td class="${key}-bg text-center">
              <div
                class="inline-block border-dotted border-2 border-gray-100 rounded w-32 h-8"
                style="background-color: ${propertyValue}"
              ></div>
            </td>
            <td>${propertyName}</td>
          </tr>`,
      )}
    </tbody>`;
  }
}
