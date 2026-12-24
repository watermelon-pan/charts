import type { Font } from '~types';
import { getFontStyleAbbreviation } from '../../core';
import { deepClone } from '../../helpers';
import { Plugin } from '../.plugins';
import type { CenterLabel, DonutChartOptions } from './types';

/**
 * Plugin for rendering center labels in donut charts.
 * Extends the base Plugin class.
 */
export class CenterLabelsPlugin extends Plugin {
  /**
   * Returns the plugin ID for registration.
   * @returns The plugin ID string.
   */
  id() {
    return 'centerLabels';
  }

  /**
   * Returns the Chart.js plugin object for integration.
   * @returns The plugin object.
   */
  protected getCJPlugin() {
    return {
      afterDatasetDraw: () => {
        this.setCenterLabels();
      },
    };
  }

  /**
   * Draws the center labels on the donut chart canvas.
   */
  private setCenterLabels() {
    const cj = this.chart.api;
    if (!cj) {
      return;
    }

    const metaSets = cj.getSortedVisibleDatasetMetas();
    if (metaSets.length > 1) {
      return;
    }
    const ctx = cj.ctx;
    const chartArea = cj.chartArea;
    const chartOptions = this.chart.options as DonutChartOptions;
    const chartWidth = chartArea.right - chartArea.left;
    const chartHeight = chartArea.bottom - chartArea.top;
    const canvasCenterX = chartWidth / 2 + chartArea.left;
    const canvasCenterY = chartHeight / 2 + chartArea.top;
    const centerLabels = chartOptions.centerLabels ? deepClone<CenterLabel[]>(chartOptions.centerLabels) : [];

    // remove the unit placeholder if no unit specified
    // in order to put total label in the middle
    if (!chartOptions.valueUnit && centerLabels.length > 1 && !centerLabels[1].text) {
      centerLabels.splice(1, 1);
    }

    const meta = cj.getDatasetMeta(0);
    let innerRadius = 0;
    let total = 0;
    if ('total' in meta) {
      total = meta.total as number;
    }
    if ('innerRadius' in meta.data[0]) {
      innerRadius = meta.data[0].innerRadius as number;
    }

    const scaleNum = innerRadius / 80 > 1 ? 1 : innerRadius / 80;
    centerLabels?.forEach((label: CenterLabel, index: number) => {
      if (index > 1) {
        // ignore items after second one
        return;
      }
      const cjFont = this.chart.getCJFont(label.font || {}, {
        size: index === 0 ? 36 : 14,
      });
      if (cjFont.size) {
        cjFont.size = cjFont.size * scaleNum;
      }
      // required as the following offset will use the size.
      label.font = cjFont as Font;

      let topOffset = 0;
      if (centerLabels.length > 1 && centerLabels[0]?.font?.size) {
        topOffset = centerLabels[0]?.font?.size;
      }

      if (index === 0) {
        // The first placeholder, the total will be shown.
        if (!label.text) {
          label.text = this.chart.formatBigNumber(total);
        }
        if (!label.font.color) {
          label.font.color = chartOptions.font?.color
            ? chartOptions.font?.color
            : this.chart.getCurrentTheme()?.textColorPrimary;
        }
      }
      if (index === 1) {
        // The second placeholder, the unit will be shown
        if (!label.text) {
          label.text = chartOptions.valueUnit || '';
        }
        // if the font color does not specified
        if (!label.font?.color) {
          // set the muted color
          label.font.color = chartOptions.font?.color
            ? chartOptions.font?.color
            : this.chart.getCurrentTheme()?.textColorSecondary;
        }
      }

      if (!label.text) {
        return;
      }

      ctx.font = getFontStyleAbbreviation(cjFont);
      ctx.textBaseline = 'middle';
      ctx.textAlign = chartOptions.rtl ? 'right' : 'left';
      ctx.fillStyle = label.font?.color || '';
      const textX = chartOptions.rtl
        ? canvasCenterX + ctx.measureText(label.text).width / 2
        : canvasCenterX - ctx.measureText(label.text).width / 2;
      ctx.fillText(label.text, textX, index === 0 ? canvasCenterY - topOffset / 4 : canvasCenterY + topOffset / 2);
    });
  }
}
