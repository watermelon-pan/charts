import type { CJ } from '~types/cj.types';
import { COMPONENT_PREFIX } from '../../core';
import { DomElement, findDomElement } from '../../helpers';
import { PluginId } from './common';
import { Plugin } from './plugin';
import { CJPluginWithoutId } from './types';

const focusContainerClassName = `${COMPONENT_PREFIX}-a11y-focus-container`;
const readerContainerClassName = `${COMPONENT_PREFIX}-a11y-reader-container`;

let readerContainerDom: DomElement;

/**
 * Core accessibility plugin that creates the focus container and the
 * screen-reader alert container. Other a11y plugins (legend, segment)
 * attach their own DOM inside the focus container.
 */
export class A11yCorePlugin extends Plugin {
  public focusContainerDom?: DomElement;

  private canvasElement?: HTMLCanvasElement;

  /**
   * Get the plugin ID for registration.
   * @returns The plugin ID
   */
  id(): PluginId {
    return PluginId.a11yCore;
  }

  /**
   * Get the Chart.js plugin object for integration.
   * @returns The plugin object
   */
  getCJPlugin(): CJPluginWithoutId {
    return {
      afterRender: (cj: CJ) => {
        this.canvasElement = cj.canvas;
        this.init();
      },
    };
  }

  /**
   * Read text for accessibility (screen reader).
   * @param text Text to read
   */
  read(text: string): void {
    a11yRead(text);
  }

  /**
   * Initialize accessibility containers.
   */
  private init(): void {
    this.initFocusContainer();
    this.initReaderContainer();
  }

  private initReaderContainer(): DomElement {
    if (readerContainerDom) return readerContainerDom;
    readerContainerDom = forceGetDomElementByClassName(readerContainerClassName);
    readerContainerDom.setAttributes({
      role: 'alert',
      class: readerContainerClassName,
      style: 'position: absolute; left: -10000px; overflow: hidden; white-space: nowrap;',
    });
    return readerContainerDom;
  }

  private initFocusContainer(): DomElement {
    this.focusContainerDom = forceGetDomElementByClassName(
      focusContainerClassName,
      this.canvasElement?.parentElement || undefined,
    );
    this.focusContainerDom.setAttributes({
      role: 'graphics-document',
      class: focusContainerClassName,
      style: `position: absolute; pointer-events: none; top: 0px; left: 0px; overflow: hidden; width: ${
        this.canvasElement?.getBoundingClientRect().width
      }px; height: ${this.canvasElement?.getBoundingClientRect().height}px;`,
    });
    return this.focusContainerDom;
  }
}

/**
 * Utility function to set text for screen reader container.
 * @param text Text to read
 */
export function a11yRead(text: string): void {
  if (readerContainerDom) {
    readerContainerDom.setText(text);
  }
}

/**
 * Utility to get or create a DOM element by class name.
 * @param className The class name to search for
 * @param parentElement Optional parent element
 * @returns The found or created DomElement
 */
function forceGetDomElementByClassName(className: string, parentElement?: HTMLElement): DomElement {
  let dom = findDomElement('.' + className, parentElement);
  if (!dom) {
    dom = new DomElement('div').addClass(className);
    if (parentElement) {
      dom.appendTo(parentElement);
    } else {
      dom.appendToBody();
    }
  }
  return dom;
}
