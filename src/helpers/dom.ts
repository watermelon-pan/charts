import { isNullOrUndefined } from './utils';

/**
 * Wrapper class for manipulating DOM elements with a fluent API.
 */
export class DomElement {
  private htmlElement: HTMLElement;
  private parentDom?: DomElement;

  /**
   * Returns the native HTMLElement instance.
   */
  get nativeElement() {
    return this.htmlElement;
  }

  /**
   * Creates a new DomElement instance from a tag name or existing HTMLElement.
   * @param tagOrElement The tag name or HTMLElement to wrap.
   */
  constructor(tagOrElement: string | HTMLElement) {
    if (tagOrElement instanceof HTMLElement) {
      this.htmlElement = tagOrElement;
    } else {
      this.htmlElement = document.createElement(tagOrElement);
    }
  }

  /**
   * Creates and appends a new child element.
   * @param childTag The tag name for the child element.
   * @returns The new child DomElement.
   */
  newChild(childTag: string): DomElement {
    const child = new DomElement(childTag);
    this.htmlElement.appendChild(child.htmlElement);
    this.parentDom = this;
    return child;
  }

  /**
   * Appends an existing DomElement as a child.
   * @param domElement The DomElement to add.
   * @returns This DomElement for chaining.
   */
  addChild(domElement: DomElement): DomElement {
    domElement.appendTo(this.nativeElement);
    return this;
  }

  /**
   * Removes all child elements.
   * @returns This DomElement for chaining.
   */
  clearChildren(): DomElement {
    this.htmlElement.innerHTML = '';
    return this;
  }

  /**
   * Sets an attribute on the element.
   * @param name Attribute name.
   * @param value Attribute value.
   * @returns This DomElement for chaining.
   */
  setAttribute(name: string, value?: string | number | null): DomElement {
    if (!isNullOrUndefined(value)) {
      this.htmlElement.setAttribute(name, value!.toString());
    }
    return this;
  }

  /**
   * Sets multiple attributes on the element.
   * @param attributes Object of attribute key-value pairs.
   * @returns This DomElement for chaining.
   */
  setAttributes(attributes: { [key: string]: string | number | null }): DomElement {
    Object.keys(attributes).forEach((key) => {
      this.setAttribute(key, attributes[key]);
    });
    return this;
  }

  /**
   * Sets a CSS style property on the element.
   * @param name CSS property name.
   * @param value CSS property value.
   * @returns This DomElement for chaining.
   */
  setStyle(name: string, value?: string | number | null): DomElement {
    if (!isNullOrUndefined(value)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (<any>this.htmlElement.style)[name] = value;
    }
    return this;
  }

  /**
   * Adds one or more CSS classes to the element.
   * @param tokens CSS class names.
   * @returns This DomElement for chaining.
   */
  addClass(...tokens: string[]): DomElement {
    this.htmlElement.classList.add(...tokens);
    return this;
  }

  /**
   * Removes one or more CSS classes from the element.
   * @param tokens CSS class names.
   * @returns This DomElement for chaining.
   */
  removeClass(...tokens: string[]): DomElement {
    this.htmlElement.classList.remove(...tokens);
    return this;
  }

  /**
   * Sets the text content of the element.
   * @param text The text to set.
   * @returns This DomElement for chaining.
   */
  setText(text: string): DomElement {
    this.htmlElement.textContent = text;
    return this;
  }

  /**
   * Sets the HTML content of the element.
   * @param html The HTML string to set.
   * @returns This DomElement for chaining.
   */
  setHtml(html: string): DomElement {
    this.htmlElement.innerHTML = html;
    return this;
  }

  /**
   * Returns the parent DomElement, if any.
   */
  parent(): DomElement | undefined {
    return this.parentDom;
  }

  /**
   * Appends this element to a parent HTMLElement.
   * @param element The parent HTMLElement.
   * @returns This DomElement for chaining.
   */
  appendTo(element: HTMLElement): DomElement {
    element.appendChild(this.htmlElement);
    return this;
  }

  /**
   * Prepends this element to a parent HTMLElement.
   * @param element The parent HTMLElement.
   * @returns This DomElement for chaining.
   */
  prependTo(element: HTMLElement): DomElement {
    element.prepend(this.htmlElement);
    return this;
  }

  /**
   * Appends this element to the document body.
   * @returns This DomElement for chaining.
   */
  appendToBody(): DomElement {
    this.appendTo(document.body);
    return this;
  }

  /**
   * Returns child elements as DomElement instances.
   * @param selector Optional selector to filter children.
   * @returns Array of DomElement children.
   */
  children(selector?: string): DomElement[] {
    const children = selector ? this.htmlElement.querySelectorAll(selector) : this.htmlElement.children;
    return Array.from(children).map((child) => new DomElement(child as HTMLElement));
  }

  /**
   * Removes this element from its parent in the DOM.
   */
  remove(): void {
    if (this.htmlElement.parentNode) {
      this.htmlElement.parentNode.removeChild(this.htmlElement);
    }
  }
}

/**
 * Finds a DOM element by selector and wraps it in a DomElement instance.
 * @param selector The CSS selector.
 * @param parentElement Optional parent element to search within.
 * @returns A DomElement instance or null if not found.
 */
export function findDomElement(selector: string, parentElement?: HTMLElement): DomElement | null {
  const element = parentElement ? parentElement.querySelector(selector) : document.querySelector(selector);
  return element ? new DomElement(element as HTMLElement) : null;
}
