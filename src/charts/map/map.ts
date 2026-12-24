import { ScriptableContext } from 'chart.js';
import {
  BubbleMapController,
  ChoroplethController,
  ColorScale,
  GeoFeature,
  IBubbleMapDataPoint,
  IChoroplethDataPoint,
  IProjectionScaleOptions,
  ProjectionScale,
  SizeScale,
} from 'chartjs-chart-geo';
import { ChartEventType, ChartType } from '~enums';
import { ChartConfiguration, ChartEvent, CJUnknownChartType, EventContext, LegendItem, TableData } from '~types';
import {
  CJ,
  CJActiveElement,
  CJColor,
  CJDataset,
  CJEvent,
  CJLegendItem,
  CJOptions,
  CJTooltipModel,
  CJType,
} from '~types/cj.types';
import { convertToCJType, getCurrentColorSet } from '../../core/utils';
import { alphaColor, applyLegendMarkerStyle, deepClone, isNullOrUndefined, mergeObjects } from '../../helpers';
import { Chart } from '../.internal';
import { A11yBaseChartPlugin, A11yLegendPlugin, IPlugin, PluginId } from '../.plugins';
import { Tooltip, TooltipContext, TooltipItem } from '../tooltip';
import { BubbleLabelPlugin } from './bubble-label.plugin';
import {
  CircleShapeOptions,
  Feature,
  MapChartData,
  MapChartOptions,
  MapChartStyle,
  RouteDisplayMode,
} from './map.types';
import { RoutePathPlugin } from './route-path.plugin';
import {
  calculateWorldOffset,
  clampScale,
  hasCustomColor,
  hasCustomRadius,
  hasCustomStyle,
  quantizeColor,
  transformByCategory,
} from './utils';

interface RawDataWithPointStyles {
  shape?: 'circle' | 'pie' | 'custom';
  shapeOptions?: CircleShapeOptions;
  label?: string;
}

interface ElementContext {
  $context: {
    raw: IBubbleMapDataPoint & RawDataWithPointStyles;
  };
}

interface BubbleMapElement {
  element: ElementContext;
}

type ChoroplethDataset = CJDataset<'choropleth', IChoroplethDataPoint[]>;
type BubbleMapDataPoint = IBubbleMapDataPoint & RawDataWithPointStyles;
type BubbleDataset = CJDataset<'bubbleMap', BubbleMapDataPoint[]>;
type MapDataset = ChoroplethDataset | BubbleDataset;

CJ.register(ChoroplethController, GeoFeature, ProjectionScale, ColorScale, BubbleMapController, SizeScale);

/**
 * Map chart implementation for choropleth regions, bubble points, custom markers, and routes.
 *
 * Map charts require GeoJSON features through `options.geoData`. They can
 * render regional choropleth values, category-based bubble maps, pie-shaped
 * point markers, custom labels, and route paths. Use this class through
 * `ChartType.Map` or `<md-chart type="map">`.
 */
export class MapChart extends Chart<MapChartData, MapChartOptions> {
  private tooltip?: Tooltip<typeof this>;

  /**
   * Returns the table data for the chart. Not implemented.
   */
  getTableData(): TableData {
    throw new Error('Method not implemented.');
  }

  /**
   * Returns the chart type for this chart.
   */
  getType(): ChartType {
    return ChartType.Map;
  }

  /**
   * Destroys the chart and cleans up event listeners and tooltips.
   */
  destroy(): void {
    this.removeCustomEventListeners();
    this.tooltip?.destroy();
    this.routePath?.cleanup();
    this.bubbleLabel?.cleanup();
    super.destroy();
  }

  private hiddenDatasets: { label?: string; backgroundColor?: CJColor }[] = [];
  private isDragging: boolean = false;
  private lastMousePosition: [number, number] | null = null;
  private currentMousePosition: [number, number] | null = null;
  private selectedLabels: string[] = [];
  private colorMapping: Record<string, string[]> = {};
  private hoveredLabel: string | null = null;

  /**
   * Set of custom legend labels (e.g. pie slice labels) currently hidden via legend click.
   * Used by BubbleLabelPlugin to filter out hidden slices when rendering pie shapes.
   * @internal
   */
  hiddenSliceLabels = new Set<string>();

  private get routePath(): RoutePathPlugin | undefined {
    return this.getPlugin(PluginId.routePath) as RoutePathPlugin;
  }

  private get bubbleLabel(): BubbleLabelPlugin | undefined {
    return this.getPlugin(PluginId.bubbleLabel) as BubbleLabelPlugin;
  }

  static readonly defaults: MapChartOptions = {
    geoData: [],
    style: MapChartStyle.Choropleth,
    projectionType: 'mercator',
    colorQuantize: 5,
    enableLabelFilter: false,
    enableScale: false,
    legend: {
      direction: 'x',
      markerStyle: 'rectRounded',
      align: 'left',
      display: false,
      selectable: false,
    },
  };

  /**
   * Changes the selected labels for the map chart and updates background colors.
   * @param selectedData The labels to select.
   */
  changeSelectedLabels(selectedData?: string[]): void {
    this.selectedLabels = selectedData || [];
    this.updateBackgroundColors();
  }

  /**
   * Adds custom event listeners for map interactions.
   */
  addCustomEventListeners(): void {
    if (!this.api?.canvas) {
      return;
    }
    const canvas = this.api?.canvas;
    canvas?.addEventListener(ChartEventType.Wheel, this.onMouseWheel);
    canvas?.addEventListener(ChartEventType.MouseDown, this.onMouseDown);
    canvas?.addEventListener(ChartEventType.MouseMove, this.onMouseMove);
    canvas?.addEventListener(ChartEventType.MouseUp, this.onMouseUp);
    canvas?.addEventListener(ChartEventType.MouseLeave, this.onMouseUp);
    canvas?.addEventListener(ChartEventType.DoubleClick, this.onMouseWheel);
  }

  /**
   * Removes custom event listeners for map interactions.
   */
  removeCustomEventListeners(): void {
    if (!this.api?.canvas) {
      return;
    }
    const canvas = this.api.canvas;
    canvas.removeEventListener(ChartEventType.MouseDown, this.onMouseDown);
    canvas.removeEventListener(ChartEventType.MouseMove, this.onMouseMove);
    canvas.removeEventListener(ChartEventType.MouseUp, this.onMouseUp);
    canvas.removeEventListener(ChartEventType.MouseLeave, this.onMouseUp);
    canvas.removeEventListener(ChartEventType.Wheel, this.onMouseWheel);
    canvas?.removeEventListener(ChartEventType.DoubleClick, this.onMouseWheel);
  }

  /**
   * Returns the tooltip items for the map chart.
   * @param tooltip The tooltip model.
   */
  protected getTooltipItems(tooltip: CJTooltipModel<CJUnknownChartType>): TooltipItem[] {
    const datasetIndexes = tooltip.dataPoints.map((data) => data.datasetIndex);
    const elementBgColor = tooltip.dataPoints[0].element.options.backgroundColor;
    const dataIndex = tooltip.dataPoints[0].dataIndex;
    const tooltipItems: TooltipItem[] = [];
    const chart = tooltip.chart;
    const chartData = chart.config.data;
    const dataset = chartData.datasets as CJDataset<CJType>[];
    const categories = chartData.labels ?? [];
    let sum = 0;
    dataset.forEach((dataItem: CJDataset<CJType>, index: number) => {
      if (dataItem.label === undefined) {
        return;
      }
      const label = dataItem.label || '';
      const color =
        this.options.style === MapChartStyle.Bubble
          ? (dataItem.backgroundColor as string[])[dataIndex]
          : elementBgColor;
      const value = (dataItem.data?.[dataIndex] as IChoroplethDataPoint | IBubbleMapDataPoint)?.value ?? 0;

      tooltipItems.push({
        category: categories[dataIndex] as string,
        label,
        value,
        backgroundColor: color,
        borderColor: color,
        raw: tooltip.dataPoints[0].raw,
        active: datasetIndexes.includes(index),
        hidden: this.hiddenDatasets.some((hiddenDataset) => hiddenDataset.label === label),
      });
      sum += value || 0;
    });

    if (sum !== 0) {
      tooltipItems.forEach((tooltipItem) => {
        if (!isNullOrUndefined(tooltipItem.value)) {
          tooltipItem.percent = (tooltipItem.value! * 100) / sum;
        }
      });
    }

    return tooltipItems;
  }

  private colorHandle(v: number, colors: string[]): string {
    const _colors = colors.length > 0 ? colors : getCurrentColorSet().colors || [];
    return quantizeColor(v, _colors, this.options.colorQuantize || 5);
  }

  /**
   * Called after the chart is rendered. Adds custom event listeners.
   */
  protected afterRender(): void {
    super.afterRender();
    if (this.options.routeOption?.displayMode === RouteDisplayMode.Always) {
      this.routePath?.setRoutePath(this.data.routes || [], { displayMode: RouteDisplayMode.Always });
      this.api?.update();
    }

    this.addCustomEventListeners();
  }

  /**
   * Returns the chart configuration for rendering.
   */
  protected getConfiguration(): ChartConfiguration {
    if (this.options.geoData && this.options.geoData.length === 0) {
      return {} as ChartConfiguration;
    }

    const geoData = this.options.geoData;
    const itemLabels = geoData?.map((feature: Feature) => feature.properties.name);
    const mapData = transformByCategory(this.data.points || []);

    let dataset: MapDataset[] = [];
    if (this.options.style === MapChartStyle.Choropleth) {
      const choroplethData = mapData.map((dataset) => {
        const data = geoData.map((feature: Feature) => {
          const featureData = dataset.data.find((item) => item.name === feature.properties.name);
          return {
            feature: deepClone(feature),
            value: featureData?.value ?? 0,
          };
        });
        return {
          name: dataset.category,
          data,
        };
      });

      dataset = choroplethData.map((dataset): ChoroplethDataset => {
        return {
          label: dataset.name,
          data: dataset.data,
          outline: geoData,
          showOutline: true,
          outlineBackgroundColor: this.options.backgroundColor?.outline || '#fff',
        };
      });
    } else if (this.options.style === MapChartStyle.Bubble) {
      const bubbleData = mapData.map((dataset) => {
        const data = dataset.data.map((item) => {
          const feature = geoData.find((features: Feature) => features.properties.name === item.name);
          return {
            label: item.name,
            longitude: item.coordinate?.[0] || feature?.properties.center?.[0],
            latitude: item.coordinate?.[1] || feature?.properties.center?.[1],
            value: item.value || 0,
            shape: item.shape,
            shapeOptions: item.shapeOptions,
            _raw: item.customData,
          };
        });
        return {
          name: dataset.category,
          data,
        };
      });

      dataset = bubbleData.map((dataset, index): BubbleDataset => {
        //  Bubble Color
        const bubbleColor = this.options.colorMapping?.[dataset.name]
          ? this.options.colorMapping[dataset.name]
          : (getCurrentColorSet() as { name: string; colors: string[] }).colors[index];
        const getColor = this.options.pointStyles?.color;
        const colorArray = dataset.data.map((data) => {
          if (hasCustomColor(data)) {
            return ((data as RawDataWithPointStyles).shapeOptions as CircleShapeOptions).backgroundColor!;
          } else if (getColor) {
            return getColor(data);
          }
          return bubbleColor;
        });

        this.colorMapping = Object.assign({}, this.colorMapping, {
          [dataset.name as string]: colorArray,
        });

        const datasetConfig: CJDataset<'bubbleMap'> = {
          label: dataset.name,
          showOutline: false,
          backgroundColor: colorArray,
          data: dataset.data,
        };

        // Bubble Size
        if (this.options.pointStyles?.radius || (dataset.data[0] && hasCustomRadius(dataset.data[0]))) {
          datasetConfig.pointRadius = (ctx: ScriptableContext<'bubble'>) => {
            if (hasCustomRadius(ctx.raw)) {
              return ((ctx.raw as RawDataWithPointStyles).shapeOptions as CircleShapeOptions).radius!;
            } else if (typeof this.options.pointStyles?.radius === 'function') {
              return this.options.pointStyles.radius(ctx.raw);
            }
          };
          datasetConfig.hoverRadius = (ctx: ScriptableContext<'bubble'>) => {
            if (hasCustomRadius(ctx.raw)) {
              return ((ctx.raw as RawDataWithPointStyles).shapeOptions as CircleShapeOptions).radius! + 2;
            } else if (typeof this.options.pointStyles?.radius === 'function') {
              return this.options.pointStyles.radius(ctx.raw) + 2;
            }
          };
        }

        // Custom Label: when a point has customStyle configured, hide the original bubble
        // so the BubbleLabelPlugin draws the label instead.
        const hasAnyLabel = dataset.data.some((d) => hasCustomStyle(d));
        if (hasAnyLabel) {
          datasetConfig.pointStyle = (ctx: ScriptableContext<'bubble'>) => {
            if (hasCustomStyle(ctx.raw)) {
              return false;
            }
            return 'circle';
          };
        }

        return datasetConfig;
      });
    }

    let baseDataset: MapDataset[] = [];
    if (this.options.style === MapChartStyle.Choropleth && (this.data?.points ?? [])?.length > 0) {
      baseDataset = dataset;
    } else {
      const mapOutline: ChoroplethDataset = {
        outline: geoData,
        showOutline: true,
        outlineBackgroundColor: this.options.backgroundColor?.outline || '#fff',
        label: '',
        data: geoData.map((feature: Feature) => ({ feature: feature, value: 0 })),
        backgroundColor: () => this.options.backgroundColor?.outline,
        hoverBackgroundColor: this.options.backgroundColor?.hover,
        order: 1,
      };

      baseDataset = [mapOutline, ...dataset];
    }

    const chartConfiguration: ChartConfiguration = {
      type: convertToCJType(this.options.style),
      data: {
        labels: itemLabels,
        datasets: baseDataset as CJDataset<CJType>[],
      },
      options: this.getChartOptions(),
    };

    return chartConfiguration;
  }

  /**
   * Sets up plugins for the map chart.
   */
  protected setupPlugins(): IPlugin[] {
    return [
      new A11yLegendPlugin(this),
      new A11yBaseChartPlugin(this),
      new RoutePathPlugin(this),
      new BubbleLabelPlugin(this),
    ];
  }

  /**
   * Returns the chart options for the map chart.
   */
  private getChartOptions(): CJOptions {
    this.tooltip = this.createTooltip();
    const isBubbleMap = this.options.style === MapChartStyle.Bubble;
    this.options.legend = this.options.legend || {};

    this.options.legend.states = {
      setItemInactiveStyle: (legendItem): void => {
        return this.setItemInactiveStyle(legendItem);
      },
      setItemActiveStyle: (legendItem): void => {
        return this.setItemActiveStyle(legendItem);
      },
    };
    this.enableLegend();

    const options: CJOptions = {
      maintainAspectRatio: false,
      responsive: true,
      plugins: {
        legend: this.legend?.getChartJSConfiguration({
          togglable: !this.options.legend?.selectable,
          overwriteLabels: (labels, chart) => {
            const markerStyle = this.options.legend?.markerStyle;
            let newLegend: CJLegendItem[] = [];
            if (this.options.legend?.customItems) {
              const inactiveColor = this.getCurrentTheme()?.inactiveTextColor;
              newLegend = this.options.legend?.customItems?.map((legend, index) => {
                const isHidden = this.hiddenSliceLabels.has(legend.text as string);
                return {
                  text: legend.text as string,
                  strokeStyle: isHidden ? inactiveColor : legend.color,
                  pointStyle: markerStyle,
                  fillStyle: isHidden ? inactiveColor : legend.color,
                  fontColor: isHidden ? inactiveColor : this.getCurrentTheme()?.textColorPrimary,
                  index,
                };
              }) as CJLegendItem[];
            } else {
              newLegend = labels
                .filter((label) => {
                  // Filter out the map outline dataset (no label, showOutline=true)
                  if (label.text?.length > 0) return true;
                  // For bubble maps, keep unnamed data datasets (they still have real data)
                  if (isBubbleMap && typeof label.datasetIndex === 'number') {
                    const ds = chart.data.datasets[label.datasetIndex] as CJDataset<'bubbleMap'>;
                    return ds && !ds.showOutline;
                  }
                  return false;
                })
                .map((label) => {
                  applyLegendMarkerStyle(label, markerStyle ?? 'rectRounded');
                  return label;
                });
            }

            return newLegend;
          },
          onItemClick: (chart, legendItem, event) => {
            event?.native?.preventDefault();
            if (this.options.legend?.selectable) {
              chart.api?.update();
            } else {
              if (typeof legendItem.datasetIndex !== 'undefined') {
                const meta = chart.api?.getDatasetMeta(legendItem.datasetIndex);
                if (meta) {
                  meta.hidden = !meta.hidden;
                  chart.api?.update();
                }
              } else if (typeof legendItem.index === 'number' && this.options.legend?.customItems) {
                // Toggle custom legend item (e.g. pie slice label)
                const label = legendItem.text;
                if (this.hiddenSliceLabels.has(label)) {
                  this.hiddenSliceLabels.delete(label);
                } else {
                  this.hiddenSliceLabels.add(label);
                }
                chart.api?.update();
              }
            }
          },
        }),
        tooltip: this.tooltip.toCJPlugin(),
      },
      scales: {
        projection: {
          axis: 'x',
          projection: this.options.projectionType as 'mercator',
        },
        ...(isBubbleMap && {
          size: {
            display: this.options.enableScale,
            axis: 'x',
            mode: 'area',
            range: [5, 12],
            legend: {
              align: 'left',
            },
            ticks: {
              color: this.getCurrentTheme()?.textColorPrimary,
            },
          },
        }),
        ...(!isBubbleMap && {
          color: {
            display: this.options.enableScale,
            axis: this.options.legend?.direction,
            interpolate: (v) => this.colorHandle(v, this.options.colors || []),
            quantize: this.options.colorQuantize,
            legend: {
              position: this.options.legend?.position as 'bottom-right',
              align: this.options.legend?.align,
            },
          },
        }),
      },
      onHover: (event: CJEvent, elements: CJActiveElement[], chart: CJ) => {
        // Hover highlight: dim other labels when hovering on a label
        if (isBubbleMap && elements.length > 0) {
          const element = elements[0] as unknown as BubbleMapElement;
          const currentLabel = element.element.$context.raw.label || '';

          if (this.hoveredLabel !== currentLabel) {
            this.hoveredLabel = currentLabel;
            this.updateHoverHighlight();
          }
        } else if (isBubbleMap && elements.length === 0 && this.hoveredLabel !== null) {
          this.hoveredLabel = null;
          this.updateHoverHighlight();
        }

        // Route display on hover
        if (this.options.routeOption?.displayMode === RouteDisplayMode.Hover) {
          if (!elements.length) {
            this.routePath?.setRoutePath([], { displayMode: RouteDisplayMode.None });
            this.api?.update();
            return;
          }

          const element = elements[0] as CJActiveElement;
          const datasetIndex = element.datasetIndex;
          const dataIndex = element.index;
          const dataset = chart.data.datasets[datasetIndex];
          const data = dataset.data[dataIndex] as IBubbleMapDataPoint & RawDataWithPointStyles;

          if (data) {
            const routes =
              this.data.routes
                ?.map((route) => {
                  if (route.from?.label === data.label) {
                    return {
                      from: route.from,
                      to: route.to,
                      style: route.style,
                    };
                  }
                  return undefined;
                })
                .filter((r) => r !== undefined) ?? [];

            this.routePath?.setRoutePath(routes, { displayMode: RouteDisplayMode.Hover });
            this.api?.update();
          }
        }
      },
      onClick: async (event: CJEvent, elements: CJActiveElement[]) => {
        if (elements.length > 0) {
          if (this.options.enableLabelFilter) {
            const element = elements[0] as unknown as BubbleMapElement;
            const _selectedLabel = element.element.$context.raw.label || '';
            if (this.selectedLabels.includes(_selectedLabel)) {
              this.selectedLabels = this.selectedLabels.filter((label) => label !== _selectedLabel);
            } else {
              this.selectedLabels.push(_selectedLabel);
            }

            this.updateBackgroundColors();

            if (typeof this.options.onPointClick === 'function') {
              this.options.onPointClick(this.selectedLabels);
            } else {
              const eventContext: EventContext<string[]> = {
                chart: this,
                data: this.selectedLabels,
                event,
              };
              const evt = new ChartEvent(ChartEventType.MapPointClick, eventContext);
              this.dispatchEvent(evt);
            }
          } else {
            let clickedItem: Feature;
            if (isBubbleMap) {
              const element = elements[0] as unknown as BubbleMapElement;
              clickedItem = element.element.$context.raw as unknown as Feature;
            } else {
              const element = elements[0];
              clickedItem = this.options.geoData[element.index];
            }

            if (typeof this.options.onPointClick === 'function') {
              this.options.onPointClick(clickedItem);
            } else {
              const eventContext: EventContext<Feature> = {
                chart: this,
                data: clickedItem as Feature,
                event,
              };
              const evt = new ChartEvent(ChartEventType.MapPointClick, eventContext);
              this.dispatchEvent(evt);
            }
          }
        }
      },
    };
    return options;
  }

  /**
   * Gets the mouse position relative to canvas center.
   * @param event Mouse event
   * @returns Mouse offset [x, y] from canvas center, or null if canvas is unavailable
   */
  private getMouseOffset(event: MouseEvent): { offsetX: number; offsetY: number; mousePos: [number, number] } | null {
    if (!this.api?.canvas) {
      return null;
    }

    const rect = this.api.canvas.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    return {
      offsetX: mouseX - centerX,
      offsetY: mouseY - centerY,
      mousePos: [mouseX, mouseY],
    };
  }

  /**
   * Gets the projection scale options from the chart API.
   * @returns Projection scale options or null if unavailable
   */
  private getProjection(): IProjectionScaleOptions | null {
    if (!this.api) {
      return null;
    }
    return (this.api.options?.scales?.projection as IProjectionScaleOptions) || null;
  }

  /**
   * Updates the background colors of the map based on selected labels.
   */
  private updateBackgroundColors(): void {
    const colorKeys = Object.keys(this.colorMapping);
    const dimOpacity = this.options.hoverDimOpacity ?? 0.4;
    if (this.selectedLabels.length > 0) {
      this.api?.data.datasets.forEach((dataset, index) => {
        if (colorKeys.includes(dataset.label as string)) {
          const selectedIndex: number[] = [];

          (this.api?.data.datasets[index].data as Array<IBubbleMapDataPoint & RawDataWithPointStyles>).forEach(
            (data, index: number) => {
              if (this.selectedLabels.includes(data.label || '')) {
                selectedIndex.push(index);
              }
            },
          );

          const originColor = this.colorMapping[dataset.label as string];
          const colorArray = originColor.map((color, i) => {
            if (selectedIndex.includes(i)) {
              return color;
            }
            return alphaColor(color, dimOpacity);
          });

          dataset.backgroundColor = colorArray;
        }
      });
    } else {
      this.api?.data.datasets.forEach((dataset) => {
        if (colorKeys.includes(dataset.label as string)) {
          const originColor = this.colorMapping[dataset.label as string];
          dataset.backgroundColor = originColor;
        }
      });
    }

    this.api?.update();
  }

  /**
   * Updates the background colors based on the hovered label.
   * Dims other labels when one is hovered, respecting any active selectedLabels state.
   */
  private updateHoverHighlight(): void {
    const colorKeys = Object.keys(this.colorMapping);
    if (colorKeys.length === 0) {
      return;
    }

    const dimOpacity = this.options.hoverDimOpacity ?? 0.4;

    if (this.hoveredLabel) {
      this.api?.data.datasets.forEach((dataset) => {
        if (!colorKeys.includes(dataset.label as string)) {
          return;
        }

        const originColor = this.colorMapping[dataset.label as string];
        const colorArray = (dataset.data as Array<IBubbleMapDataPoint & RawDataWithPointStyles>).map((data, i) => {
          const isHovered = data.label === this.hoveredLabel;
          const isSelected = this.selectedLabels.length > 0 && this.selectedLabels.includes(data.label || '');

          if (isHovered) {
            return originColor[i];
          }

          // If there are selected labels, non-hovered & non-selected get more transparent
          if (this.selectedLabels.length > 0 && !isSelected) {
            return alphaColor(originColor[i], dimOpacity / 2);
          }

          return alphaColor(originColor[i], dimOpacity);
        });

        dataset.backgroundColor = colorArray;
      });
    } else {
      // No hover: restore based on selectedLabels state
      this.updateBackgroundColors();
      return;
    }

    this.api?.update();
  }

  /**
   * Handles mouse wheel and double click events for zooming the map.
   */
  private onMouseWheel = (event: WheelEvent | MouseEvent): void => {
    if (!this.api?.canvas) {
      return;
    }

    event.preventDefault();

    const canvas = this.api.canvas;
    const rect = canvas.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;

    const deltaY = event.type === ChartEventType.DoubleClick ? 0 : (event as WheelEvent).deltaY;
    const scaleStep = event.type === ChartEventType.DoubleClick ? 0.4 : 0.1;

    const scaleDirection = deltaY > 0 ? -scaleStep : scaleStep;
    const projection: IProjectionScaleOptions = this.api.options?.scales?.projection as IProjectionScaleOptions;
    const currentScale = projection.projectionScale || 1;
    const newScale = clampScale(currentScale + scaleDirection);

    // If scale hasn't changed (already at min/max), no need to update
    if (newScale === currentScale) {
      return;
    }

    // Zoom toward mouse position
    const currentOffset = projection.projectionOffset || [0, 0];

    // Mouse position relative to canvas center
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const mouseOffsetX = mouseX - centerX;
    const mouseOffsetY = mouseY - centerY;

    // Calculate new offset using world coordinate transformation
    const newOffset = calculateWorldOffset(mouseOffsetX, mouseOffsetY, currentOffset, currentScale, newScale);

    projection.projectionOffset = newOffset;
    projection.projectionScale = newScale;
    this.api?.update('none');
  };

  /**
   * Handles mouse down event for starting map drag.
   */
  private onMouseDown = (event: MouseEvent): void => {
    event.preventDefault();
    this.isDragging = true;

    const rect = (event.target as HTMLCanvasElement).getBoundingClientRect();
    this.lastMousePosition = [event.clientX - rect.left, event.clientY - rect.top];
  };

  /**
   * Handles mouse move event for dragging the map and tracking mouse position.
   */
  private onMouseMove = (event: MouseEvent): void => {
    if (!this.api?.canvas) {
      return;
    }

    const rect = (event.target as HTMLCanvasElement).getBoundingClientRect();
    const currentMousePosition: [number, number] = [event.clientX - rect.left, event.clientY - rect.top];

    // Always track current mouse position for zoom operations
    this.currentMousePosition = currentMousePosition;

    if (!this.isDragging || !this.lastMousePosition || !this.api) {
      return;
    }

    const offsetX = currentMousePosition[0] - this.lastMousePosition[0];
    const offsetY = currentMousePosition[1] - this.lastMousePosition[1];

    const projection = this.api.options?.scales?.projection as IProjectionScaleOptions & {
      projectionOffset?: [number, number];
    };

    projection.projectionOffset = [
      (projection.projectionOffset?.[0] || 0) + offsetX,
      (projection.projectionOffset?.[1] || 0) + offsetY,
    ];

    this.lastMousePosition = currentMousePosition;

    this.api?.update('none');
  };

  /**
   * Handles mouse up event for ending map drag.
   */
  private onMouseUp = (): void => {
    this.isDragging = false;
    this.lastMousePosition = null;
  };

  /**
   * Creates a tooltip instance for the map chart.
   */
  private createTooltip(): Tooltip<typeof this> {
    return new Tooltip(
      this,
      mergeObjects(
        {
          useNative: false,
          title: (_title: string, tooltipContext: TooltipContext) => {
            const raw = tooltipContext.items?.[0]?.raw as { label?: string } | undefined;
            return raw?.label ?? '';
          },
        },
        this.options.tooltip || {},
      ),
    );
  }

  /**
   * Sets the inactive style for a legend item on the map.
   * @param legend The legend item to style as inactive.
   */
  private setItemInactiveStyle(legend: LegendItem): void {
    if (!this.api?.data?.datasets) {
      return;
    }
    let dataset = this.api?.data.datasets.find((dataset) => dataset.label === legend.text);
    if (
      !dataset ||
      this.hiddenDatasets.some((hiddenDataset: { label?: string }) => hiddenDataset.label === legend.text)
    ) {
      return;
    }
    dataset = dataset as CJDataset<CJType, number[]>;
    this.hiddenDatasets.push({
      label: dataset.label,
      backgroundColor: dataset && (dataset.backgroundColor as CJColor),
    });
    dataset.borderColor = this.getCurrentTheme().inactiveTextColor;
    dataset.backgroundColor = this.getCurrentTheme().inactiveTextColor;
  }

  /**
   * Sets the active style for a legend item on the map.
   * @param legend The legend item to style as active.
   */
  private setItemActiveStyle(legend: LegendItem): void {
    let dataset = this.api?.data.datasets.find((dataset) => dataset.label === legend.text);
    if (!dataset) {
      return;
    }
    dataset = dataset as CJDataset<CJType, number[]>;
    const hiddenDataset = this.hiddenDatasets.find((dataset) => dataset.label === legend.text);
    if (hiddenDataset) {
      dataset.backgroundColor = hiddenDataset?.backgroundColor;
      this.hiddenDatasets = this.hiddenDatasets.filter((dataset) => dataset.label !== legend.text);
    }
  }

  /**
   * Adjusts the map scale (zoom in/out) centered at the mouse position or map center.
   * @param scaleDelta The amount to adjust the scale by.
   */
  private adjustScale(scaleDelta: number): void {
    if (!this.api) {
      return;
    }

    if (!this.api.options?.scales?.projection) {
      return;
    }

    const projection: IProjectionScaleOptions = this.api.options.scales.projection as IProjectionScaleOptions;

    const currentScale = projection.projectionScale || 1;
    const newScale = clampScale(currentScale + scaleDelta);

    // If scale hasn't changed (already at min/max), no need to update
    if (newScale === currentScale) {
      return;
    }

    // Adjust offset to zoom toward canvas center (0, 0)
    const currentOffset = projection.projectionOffset || [0, 0];

    // Always zoom toward canvas center for button-triggered zoom
    // The center point in screen space is (0, 0) relative to canvas center
    const targetX = 0;
    const targetY = 0;

    // Calculate new offset using world coordinate transformation
    // This ensures the center point stays at the same position after zoom
    projection.projectionOffset = calculateWorldOffset(targetX, targetY, currentOffset, currentScale, newScale);

    projection.projectionScale = newScale;
    this.api.update('none');
  }

  /**
   * Zooms in the map by a specified amount.
   * @param step The zoom step (default: 0.2). Higher values zoom in faster.
   */
  public zoomIn(step: number = 0.2): void {
    this.adjustScale(step);
  }

  /**
   * Zooms out the map by a specified amount.
   * @param step The zoom step (default: 0.2). Higher values zoom out faster.
   */
  public zoomOut(step: number = 0.2): void {
    this.adjustScale(-step);
  }

  /**
   * Resets the map zoom to the default state.
   */
  public resetZoom(): void {
    if (!this.api) {
      return;
    }
    const projection: IProjectionScaleOptions = this.api.options?.scales?.projection as IProjectionScaleOptions;
    // Reset to initial state for all projection types
    projection.projectionOffset = [0, 0];
    projection.projectionScale = 1;
    this.api?.update('none');
  }

  /**
   * Returns the default options for the map chart.
   */
  protected getDefaultOptions(): MapChartOptions {
    return MapChart.defaults as MapChartOptions;
  }
}
