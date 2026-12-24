/**
 * Supported chart types.
 */
export enum ChartType {
  /** Area chart */
  Area = 'area',
  /** Bar chart */
  Bar = 'bar',
  /** Column chart */
  Column = 'column',
  /** Donut chart */
  Donut = 'donut',
  /** Gauge chart */
  Gauge = 'gauge',
  /** Line chart */
  Line = 'line',
  /** Map chart */
  Map = 'map',
  /** Pie chart */
  Pie = 'pie',
  /** Range chart */
  Range = 'range',
  /** Sparkline chart */
  Sparkline = 'sparkline',
  /** Streaming chart */
  Streaming = 'streaming',
  /** Word cloud chart */
  WordCloud = 'wordCloud',
  /** Progress chart */
  Progress = 'progress',
}

/**
 * Variant types for progress charts.
 */
export enum ProgressVariant {
  /** Linear (horizontal bar) progress */
  Linear = 'linear',
  /** Radial (concentric doughnut rings) progress */
  Radial = 'radial',
}

/**
 * Animation types for chart transitions.
 */
export enum AnimationType {
  /** Animate by category */
  Category = 'category',
  /** Animate by value */
  Value = 'value',
  /** No animation */
  None = 'none',
}

/**
 * Chart.js chart types.
 */
export enum CJChartType {
  /** Bar chart */
  Bar = 'bar',
  /** Line chart */
  Line = 'line',
  /** Pie chart */
  Pie = 'pie',
  /** Donut chart (doughnut in Chart.js) */
  Donut = 'doughnut',
}

/**
 * Color generation modes.
 */
export enum ColorMode {
  /** Repeat colors */
  Repeat = 'repeat',
  /** Random colors */
  Random = 'random',
  /** Lighten base color */
  Lighten = 'lighten',
  /** Darken base color */
  Darken = 'darken',
}

/**
 * Chart element positions.
 */
export enum Position {
  /** Left position */
  Left = 'left',
  /** Top position */
  Top = 'top',
  /** Right position */
  Right = 'right',
  /** Bottom position */
  Bottom = 'bottom',
  /** Top left position */
  TopLeft = 'top-left',
  /** Top right position */
  TopRight = 'top-right',
  /** Bottom left position */
  BottomLeft = 'bottom-left',
  /** Bottom right position */
  BottomRight = 'bottom-right',
  /** Center position */
  Center = 'center',
}

/**
 * Chart event types for event handling and dispatching.
 */
export enum ChartEventType {
  /** Tooltip click event */
  TooltipClick = 'tooltipClick',
  /** Legend item click event */
  LegendItemClick = 'legendItemClick',
  /** Legend item select event */
  LegendItemSelect = 'legendItemSelect',
  /** Points active event */
  PointsActive = 'pointsActive',
  /** Legend item unselect event */
  LegendItemUnselect = 'legendItemUnselect',
  /** Category label click event */
  CategoryLabelClick = 'categoryLabelClick',
  /** Segment item click event */
  SegmentItemClick = 'segmentItemClick',
  /** Segment click event */
  SegmentClickEvent = 'SegmentClickEvent',
  /** Theme change event */
  ThemeChange = 'themeChange',
  /** Word click event */
  WordClick = 'wordClick',
  /** Mouse wheel event */
  Wheel = 'wheel',
  /** Mouse down event */
  MouseDown = 'mousedown',
  /** Mouse move event */
  MouseMove = 'mousemove',
  /** Mouse up event */
  MouseUp = 'mouseup',
  /** Mouse leave event */
  MouseLeave = 'mouseleave',
  /** Map point click event */
  MapPointClick = 'mapPointClick',
  /** Double click event */
  DoubleClick = 'dblclick',
  /** Render event */
  Render = 'render',
  /** Ready event */
  Ready = 'ready',
  /** Performance track event */
  PerformanceTrack = 'performanceTrack',
}

/**
 * Common DOM and chart events.
 */
export enum CommonEvent {
  /** Keydown event */
  Keydown = 'keydown',
  /** Mouse move event */
  Mousemove = 'mousemove',
  /** Mouse enter event */
  Mouseenter = 'mouseenter',
  /** Mouse out event */
  Mouseout = 'mouseout',
  /** Click event */
  Click = 'click',
  /** Focus event */
  Focus = 'focus',
  /** Blur event */
  Blur = 'blur',
}

/**
 * Keyboard key codes for navigation and interaction.
 */
export enum KeyboardCode {
  /** Down arrow key */
  ArrowDown = 'ArrowDown',
  /** Left arrow key */
  ArrowLeft = 'ArrowLeft',
  /** Right arrow key */
  ArrowRight = 'ArrowRight',
  /** Up arrow key */
  ArrowUp = 'ArrowUp',
  /** Enter key */
  Enter = 'Enter',
  /** Space key */
  Space = 'Space',
}

/**
 * High contrast color names for accessibility.
 */
export enum HighContrastColor {
  /** Canvas background color */
  Canvas = 'Canvas',
  /** Canvas text color */
  CanvasText = 'CanvasText',
}

/**
 * Font property keys for style configuration.
 */
export enum FontKeys {
  /** Font size */
  Size = 'size',
  /** Font family */
  Family = 'family',
  /** Font style */
  Style = 'style',
  /** Font weight */
  Weight = 'weight',
  /** Font color */
  Color = 'color',
  /** Line height */
  LineHeight = 'lineHeight',
}

/**
 * Supported series types for chart datasets.
 */
export enum SeriesType {
  /** Area series */
  Area = 'area',
  /** Bar series */
  Bar = 'bar',
  /** Column series */
  Column = 'column',
  /** Dashed line series */
  Dashed = 'dashed',
  /** Dashed area series */
  DashedArea = 'dashedArea',
  /** Gradient area series */
  Gradient = 'gradient',
  /** Line series */
  Line = 'line',
}
