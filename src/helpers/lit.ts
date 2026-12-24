import { CSSResult, unsafeCSS } from 'lit';
import { parseObjectOrString } from './utils';

interface LightDomComponentClass {
  tag: string;
  disableShadowRoot: boolean;
}

/**
 * Transforms a CSS selector for use with shadow or light DOM, depending on the component's settings.
 * If shadow root is disabled, replaces :host with the component tag for light DOM styling.
 * @param e The LitElement class with tag and disableShadowRoot properties.
 * @param selector The CSS selector string.
 * @returns A CSSResult for use in Lit styles.
 */
export function wrapSelector(e: LightDomComponentClass, selector: string): CSSResult {
  if (e.disableShadowRoot) {
    if (!selector.includes(':host')) {
      selector = `:host ${selector}`;
    }
    selector = selector.replace(/\:host/g, e.tag);
  }
  return unsafeCSS(selector);
}

/**
 * A custom property converter for Lit elements that accepts both objects and JSON strings.
 * This provides flexibility in how properties can be set across different frameworks.
 *
 * - fromAttribute: Automatically parses JSON strings from HTML attributes to objects
 * - toAttribute: Returns null to prevent reflecting large objects back to HTML (performance optimization)
 *
 * This is particularly useful for:
 * - Web components used across multiple frameworks (React, Angular, Vue)
 * - Properties that can be set via HTML attributes or JavaScript properties
 * - Avoiding large serialized objects in the DOM
 *
 * @example
 * ```typescript
 * @property({
 *   type: Object,
 *   converter: objectConverter,
 *   hasChanged: hasPropertyChanged,
 * })
 * data?: ChartData;
 * ```
 *
 * @example
 * ```html
 * <!-- HTML attribute (JSON string) -->
 * <my-element data='{"key": "value"}'></my-element>
 *
 * <!-- JavaScript property (object) -->
 * <script>
 *   document.querySelector('my-element').data = {key: 'value'};
 * </script>
 * ```
 *
 * @example
 * ```jsx
 * // React/JSX - Both work
 * <MyElement data={{key: 'value'}} />
 * <MyElement data={JSON.stringify({key: 'value'})} />
 * ```
 */
export const objectConverter = {
  fromAttribute: (value: string | null): unknown => {
    return parseObjectOrString(value);
  },
  /**
   * Intentionally returns null so the property is never reflected back to the HTML attribute.
   * If we serialized the value (e.g. JSON.stringify(value)), large objects would create huge
   * attribute strings and hurt performance. The parameter is unused by design.
   */
  toAttribute: (_value: unknown): null => {
    return null;
  },
};

/**
 * A decorator function to safely define a custom element with the given tag name.
 * Registers the element only if it has not been defined yet.
 * @param tagName The name of the custom element to define.
 * @returns A class decorator for LitElement subclasses.
 */
export function safeCustomElement(tagName: string) {
  return function <T extends CustomElementConstructor>(constructor: T): T {
    if (!customElements.get(tagName)) {
      customElements.define(tagName, constructor);
    }
    return constructor;
  };
}
