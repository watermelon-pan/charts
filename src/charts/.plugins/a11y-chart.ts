import { setActiveElements } from 'src/helpers';
import { CommonEvent, KeyboardCode } from '~enums';
import type { CJ, CJDataset, CJEvent } from '~types/cj.types';
import { PluginId } from './common';
import { Plugin } from './plugin';
import type { CJPluginWithoutId } from './types';

/**
 * Abstract base class for A11y chart keyboard navigation plugins.
 * Provides shared keyboard navigation logic (arrow keys, dataset/label movement).
 * Chart-specific behavior (Enter/Space handling, active element events) is delegated to subclasses.
 */
export abstract class A11yChartPlugin extends Plugin {
  protected isScrollable = false;
  protected maxLabels = 0;
  protected scrollThreshold = 0;
  private readonly a11yNavigationKeys: string[] = [
    KeyboardCode.ArrowDown,
    KeyboardCode.ArrowLeft,
    KeyboardCode.ArrowUp,
    KeyboardCode.ArrowRight,
    KeyboardCode.Enter,
    KeyboardCode.Space,
  ];
  private readonly preventDefaultKeyboardCodes: string[] = [
    KeyboardCode.ArrowLeft,
    KeyboardCode.ArrowRight,
    KeyboardCode.ArrowUp,
    KeyboardCode.ArrowDown,
    KeyboardCode.Space,
  ];

  id(): PluginId {
    return PluginId.a11yChart;
  }

  /**
   * Gets the plugin of chart.js
   * @returns the plugin of chart.js
   */
  public getCJPlugin(): CJPluginWithoutId {
    this.initChartSpecific();

    return {
      start: (cj: CJ): void => {
        cj.canvas.addEventListener(CommonEvent.Blur, this.onBlur);
        this.setup();
      },
      beforeInit: (cj: CJ): void => {
        const requiredEvents: Array<keyof HTMLElementEventMap> = [
          CommonEvent.Keydown,
          CommonEvent.Mousemove,
          CommonEvent.Mouseenter,
          CommonEvent.Mouseout,
          CommonEvent.Click,
        ];

        if (cj.config.options?.events) {
          cj.config.options.events = [...new Set([...cj.config.options.events, ...requiredEvents])];
        } else {
          cj.config.options!.events = [...requiredEvents];
        }
      },
      beforeEvent: (cj: CJ, args: { event: CJEvent }): void => {
        const { event } = args;
        const keyboardEvent = event.native as KeyboardEvent | null;
        const keyboardCode = keyboardEvent?.code;
        if (
          event.type === CommonEvent.Keydown &&
          this.isA11yKeyboardCode(keyboardCode) &&
          !this.isKeyboardCodeDisabled(keyboardCode)
        ) {
          this.onKeyDown(event, cj);
        }
      },
      afterRender: (cj: CJ): void => {
        if (this.isScrollable && this.scrollThreshold === 0) {
          this.setScrollThreshold(cj.chartArea.height);
        }
      },
      resize: (cj: CJ): void => {
        setTimeout(() => {
          if (this.isScrollable && cj.chartArea) {
            this.setScrollThreshold(cj.chartArea.height);
          }
        });
      },
      beforeDestroy: (cj: CJ): void => {
        cj.canvas?.removeEventListener(CommonEvent.Blur, this.onBlur);
      },
    };
  }

  /**
   * Updates the active point in the chart and handles tooltip display.
   * Delegates to subclass hooks for chart-specific behavior.
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   */
  protected updateActiveElements(datasetIndex: number, dataIndex: number): void {
    const cj = this.chart.api!;
    if (this.chart.options.tooltip?.combineItems) {
      setActiveElements(this.chart.api, dataIndex);
    } else {
      setActiveElements(this.chart.api, dataIndex, datasetIndex);
    }

    const handled = this.onActiveElementUpdated(cj, datasetIndex, dataIndex);
    if (handled) {
      return;
    }

    const title = cj.tooltip?.title?.[0];
    const lines: string[] = [];
    cj.tooltip?.body?.forEach((body) => {
      lines.push(body.lines[0]);
    });
    const readerText = `${title}, ${lines.join(', ')}`;
    this.chart.read(readerText);
  }

  /**
   * Clears the set active point and resets the variable when Blur
   */
  private onBlur = (): void => {
    const cj = this.chart.api!;
    let index = -1;
    if (cj.getActiveElements().length > 0) {
      index = cj.getActiveElements()[0].index;
    }

    cj.setActiveElements([]);
    this.onChartBlur();

    if (index !== -1) {
      if (cj.tooltip) {
        cj.tooltip.setActiveElements([], { x: 0, y: 0 });
      }
    }
    cj.update();
  };

  /**
   * Controls key down events
   * @param event keyboard event object
   * @param cj current chart instance
   */
  private onKeyDown(event: CJEvent, cj: CJ): void {
    const keyboardEvent = event.native as KeyboardEvent | null;
    const code = keyboardEvent?.code;
    if (!this.isA11yKeyboardCode(code) || this.isKeyboardCodeDisabled(code)) {
      return;
    }

    let index = -1;
    let datasetIndex = -1;
    if (cj.getActiveElements().length > 0) {
      index = cj.getActiveElements()[0].index;
      datasetIndex = cj.getActiveElements()[0].datasetIndex;
    }

    const datasets = cj.config.data?.datasets ?? [];
    const datasetLength = datasets.length;
    if (datasetLength === 0) {
      return;
    }

    // When no element is active, focus on the first data point of the first visible dataset
    if (datasetIndex < 0) {
      const firstVisibleDatasetIndex = this.findNextVisibleDatasetIndex(cj, datasetLength - 1);
      this.updateActiveElements(firstVisibleDatasetIndex, 0);
      return;
    }

    if (code === KeyboardCode.ArrowRight) {
      this.handleArrowRightKey(cj, datasetIndex, index, datasetLength);
    } else if (code === KeyboardCode.ArrowLeft) {
      this.handleArrowLeftKey(cj, datasetIndex, index, datasetLength);
    } else if (code === KeyboardCode.ArrowUp) {
      this.handleArrowUpKey(cj, datasetIndex, index, datasetLength);
    } else if (code === KeyboardCode.ArrowDown) {
      this.handleArrowDownKey(cj, datasetIndex, index, datasetLength);
    } else if (code === KeyboardCode.Enter || code === KeyboardCode.Space) {
      if (index !== -1 && cj?.config) {
        this.handleEnterOrSpaceKey(cj, datasetIndex, index, event);
      }
    }
  }

  /**
   * Keyboard right key event processing
   * @param cj current chart instance
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   * @param datasetLength current chart dataset length
   */
  private handleArrowRightKey(cj: CJ, datasetIndex: number, dataIndex: number, datasetLength: number): void {
    if (cj?.options?.indexAxis === 'y') {
      this.moveFocusToNextDataset(cj, datasetIndex, dataIndex);
      return;
    }
    const currentDataset = cj.config.data.datasets[datasetIndex];
    this.moveFocusToNextLabel(cj, datasetIndex, dataIndex, currentDataset, datasetLength);
  }

  /**
   * Keyboard left key event processing
   * @param chart current chart instance
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   * @param datasetLength current chart dataset length
   */
  private handleArrowLeftKey(chart: CJ, datasetIndex: number, dataIndex: number, datasetLength: number): void {
    if (chart?.options?.indexAxis === 'y') {
      this.moveFocusToLastDataset(chart, datasetIndex, dataIndex);
      return;
    }
    const currentDataset = chart.config.data.datasets[datasetIndex];
    this.moveFocusToLastLabel(chart, datasetIndex, dataIndex, currentDataset, datasetLength);
  }

  /**
   * Keyboard up key event processing
   * @param chart current chart instance
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   * @param datasetLength current chart dataset length
   */
  private handleArrowUpKey(chart: CJ, datasetIndex: number, dataIndex: number, datasetLength: number): void {
    if (chart?.options?.indexAxis === 'y') {
      const currentDataset = chart.config.data.datasets[datasetIndex];
      this.moveFocusToLastLabel(chart, datasetIndex, dataIndex, currentDataset, datasetLength);
      return;
    }
    if (chart?.options?.indexAxis === 'x') {
      this.moveFocusToNextDataset(chart, datasetIndex, dataIndex);
      return;
    }
    this.moveFocusToLastDataset(chart, datasetIndex, dataIndex);
  }

  /**
   * Keyboard down key event processing
   * @param chart current chart instance
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   * @param datasetLength current chart dataset length
   */
  private handleArrowDownKey(chart: CJ, datasetIndex: number, dataIndex: number, datasetLength: number): void {
    if (chart?.options?.indexAxis === 'y') {
      const currentDataset = chart.config.data.datasets[datasetIndex];
      this.moveFocusToNextLabel(chart, datasetIndex, dataIndex, currentDataset, datasetLength);
      return;
    }
    if (chart?.options?.indexAxis === 'x') {
      this.moveFocusToLastDataset(chart, datasetIndex, dataIndex);
      return;
    }
    this.moveFocusToNextDataset(chart, datasetIndex, dataIndex);
  }

  // --- Abstract methods for subclass implementation ---

  /**
   * Handles Enter or Space key press events for chart selection.
   * Each chart type implements its own selection behavior.
   * @param chart current chart instance
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   * @param event keyboard event object
   */
  protected abstract handleEnterOrSpaceKey(chart: CJ, datasetIndex: number, dataIndex: number, event: CJEvent): void;

  // --- Virtual hooks for subclass customization ---

  /**
   * Called during getCJPlugin to initialize chart-specific state (e.g., scrollable setup).
   * Override in subclasses for chart-specific initialization.
   */
  protected initChartSpecific(): void {
    // no-op by default
  }

  /**
   * Called after active elements are set in updateActiveElements.
   * Override in subclasses for chart-specific behavior (e.g., category events).
   * @param _cj current chart instance
   * @param _datasetIndex dataset number in the chart
   * @param _dataIndex chart series number
   * @returns true if the subclass handled screen reader announcement (skips default tooltip reading)
   */
  protected onActiveElementUpdated(_cj: CJ, _datasetIndex: number, _dataIndex: number): boolean {
    return false;
  }

  /**
   * Called during blur to perform chart-specific cleanup.
   * Override in subclasses for additional cleanup (e.g., resetting keyboard active state).
   */
  protected onChartBlur(): void {
    // no-op by default
  }

  /**
   * Sets up plugin
   */
  private setup(): void {
    const canvas = this.chart.api?.canvas;
    canvas?.addEventListener(CommonEvent.Keydown, (event: KeyboardEvent) => {
      const { code } = event;

      if (this.isPreventDefaultKeyboardCode(code) && !this.isKeyboardCodeDisabled(code)) {
        event.preventDefault();
      }
    });
  }

  private isPreventDefaultKeyboardCode(code: string | undefined): code is KeyboardCode {
    if (!code) {
      return false;
    }
    return this.preventDefaultKeyboardCodes.includes(code as KeyboardCode);
  }

  private isA11yKeyboardCode(code: string | undefined): code is KeyboardCode {
    if (!code) {
      return false;
    }
    return this.a11yNavigationKeys.includes(code as KeyboardCode);
  }

  private isKeyboardCodeDisabled(code: string): boolean {
    return !!this.chart.options.excludedKeyboardCodes?.includes(code);
  }

  /**
   * Keyboard right key event processing
   * @param cj current chart instance
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   * @param currentDataset current chart dataset
   * @param datasetLength current chart dataset length
   */
  private moveFocusToNextLabel(
    cj: CJ,
    datasetIndex: number,
    dataIndex: number,
    currentDataset: CJDataset,
    datasetLength: number,
  ): void {
    const nextVisibleDatasetIndex = this.findNextVisibleDatasetIndex(cj, datasetIndex);
    const nextVisibleDataset = cj.config.data.datasets[nextVisibleDatasetIndex];

    if (!cj.isDatasetVisible(datasetIndex)) {
      this.updateActiveElements(nextVisibleDatasetIndex, 0);
      return;
    }
    if (dataIndex === currentDataset.data.length - 1) {
      if (this.isScrollable) {
        cj.pan({ x: 0, y: nextVisibleDataset.data.length * this.scrollThreshold });
      }
      this.updateActiveElements(0, 0);
      return;
    }
    if (dataIndex === currentDataset.data.length - 1 && !cj.isDatasetVisible(datasetIndex + 1)) {
      this.updateActiveElements(nextVisibleDatasetIndex, 0);
      return;
    }
    if (dataIndex < currentDataset.data.length - 1) {
      const currentIndex = dataIndex + 1;
      if (this.isScrollable) {
        if (currentIndex + 1 > this.maxLabels / 2) {
          cj.pan({ x: 0, y: -this.scrollThreshold });
        } else if (dataIndex === -1) {
          cj.pan({ x: 0, y: nextVisibleDataset.data.length * this.scrollThreshold });
        }
      }
      this.updateActiveElements(datasetIndex, currentIndex);
      return;
    }
    if (datasetLength > 1 && datasetIndex < datasetLength - 1) {
      this.updateActiveElements(datasetIndex + 1, 0);
      return;
    }
    this.updateActiveElements(datasetIndex, 0);
  }

  /**
   * Keyboard left key event processing
   * @param cj current chart instance
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   * @param currentDataset current chart dataset
   * @param datasetLength current chart dataset length
   */
  private moveFocusToLastLabel(
    cj: CJ,
    datasetIndex: number,
    dataIndex: number,
    currentDataset: CJDataset,
    datasetLength: number,
  ): void {
    const prevVisibleDatasetIndex = this.findPrevVisibleDatasetIndex(cj, datasetIndex);
    const prevVisibleDataset = cj.config.data.datasets[prevVisibleDatasetIndex];

    if (!cj.isDatasetVisible(datasetIndex)) {
      this.updateActiveElements(prevVisibleDatasetIndex, prevVisibleDataset.data.length - 1);
      return;
    }
    if (dataIndex === 0) {
      if (this.isScrollable) {
        cj.pan({ x: 0, y: -(prevVisibleDataset.data.length * this.scrollThreshold) });
      }
      this.updateActiveElements(datasetLength - 1, currentDataset.data.length - 1);
      return;
    }
    if (dataIndex === 0 && !cj.isDatasetVisible(datasetIndex - 1)) {
      this.updateActiveElements(prevVisibleDatasetIndex, prevVisibleDataset.data.length - 1);
      return;
    }
    if (dataIndex > 0) {
      const currentIndex = dataIndex - 1;
      if (this.isScrollable && currentDataset.data.length - currentIndex > this.maxLabels / 2) {
        cj.pan({ x: 0, y: this.scrollThreshold });
      }
      this.updateActiveElements(datasetIndex, currentIndex);
      return;
    }
    if (datasetLength > 1 && datasetIndex > 0) {
      this.updateActiveElements(datasetIndex - 1, prevVisibleDataset.data.length - 1);
      return;
    }

    if (this.isScrollable) {
      cj.pan({ x: 0, y: -(prevVisibleDataset.data.length * this.scrollThreshold) });
    }
    this.updateActiveElements(datasetIndex, currentDataset.data.length - 1);
  }

  /**
   * Keyboard up event processing
   * @param cj current chart instance
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   */
  private moveFocusToLastDataset(cj: CJ, datasetIndex: number, dataIndex: number): void {
    const newDatasetIndex = this.findPrevVisibleDatasetIndex(cj, datasetIndex);

    this.updateActiveElements(newDatasetIndex, dataIndex);
  }

  /**
   * Keyboard down event processing
   * @param cj current chart instance
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   */
  private moveFocusToNextDataset(cj: CJ, datasetIndex: number, dataIndex: number): void {
    const nextVisibleDatasetIndex = this.findNextVisibleDatasetIndex(cj, datasetIndex);

    this.updateActiveElements(nextVisibleDatasetIndex, dataIndex);
  }

  /**
   * Recursively gets the index of the last visible dataset
   * @param cj current chart instance
   * @param datasetIndex dataset number in the chart
   * @returns prev visible datasetIndex
   */
  private findPrevVisibleDatasetIndex(cj: CJ, datasetIndex: number): number {
    if (datasetIndex === 0) {
      datasetIndex = cj.config.data.datasets.length - 1;
    } else {
      datasetIndex -= 1;
    }

    if (cj.isDatasetVisible(datasetIndex)) {
      return datasetIndex;
    }

    return this.findPrevVisibleDatasetIndex(cj, datasetIndex);
  }

  /**
   * Recursively gets the Index of the next visible dataset
   * @param cj current chart instance
   * @param datasetIndex dataset number in the chart
   * @returns next visible datasetIndex
   */
  private findNextVisibleDatasetIndex(cj: CJ, datasetIndex: number): number {
    if (datasetIndex === cj.config.data.datasets.length - 1) {
      datasetIndex = 0;
    } else {
      datasetIndex += 1;
    }

    if (cj.isDatasetVisible(datasetIndex)) {
      return datasetIndex;
    }

    return this.findNextVisibleDatasetIndex(cj, datasetIndex);
  }

  /**
   * Sets the scroll threshold based on chart height and max labels
   * @param height chart area height
   */
  private setScrollThreshold(height: number): void {
    this.scrollThreshold = Math.round(height / this.maxLabels);
  }
}
