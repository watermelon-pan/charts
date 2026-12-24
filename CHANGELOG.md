# v1.3.3

*Released on 2026-09-07*

## ✨ Features

- **tooltip**: tooltip add before and after body content (#197)

## 🐛 Bug Fixes

- **legend**: preserve marker styles and hidden colors (#191)

# v1.3.2

*Released on 2026-05-22*

## 🐛 Bug Fixes

- **xy**: register annotation plugin during module load (#189)
- **chart**: scope theme font/color to per-instance config (#187)
- **helpers**: handle negative values and improve formatting logic (#186)

# v1.3.1

*Released on 2026-03-31*

## ✨ Features

- **tooltip**: add custom positioners and smart overflow flipping (#184)
- **map**: map chart point add hover icon feature (#183)
- **progress**: support start and end angle options for radial charts (#180)
- **chart**: add version attribute to canvas element (#178)
- **map**: map chart support custom bubble label (#177)

## 🐛 Bug Fixes

- **tooltip**: fix tooltip leave show issue (#185)
- **charts**: support progress thickness and alpha-aware fading (#179)

## ♻️  Refactoring

- **sparkline**: remove unused value axis and simplify tooltip width (#181)

# v1.3.0

*Released on 2026-03-06*

## ✨ Features

- **a11y**: add support for custom aria labels (#175)
- **progress**: add radial ring labels (#174)
- **progress**: add radial progress chart support (#173)
- **map**: routes to support point-to-point paths  (#166)
- **chart**: chart supports configuration to disable tooltip (#160)

## 🐛 Bug Fixes

- **map**: remove map some type (#170)
- **chart**: restore prototype chain broken by Firefox CCW in MFE (#169)
- **progress**: fix progress bar font (#164)
- **theme**: update tooltip colors for improved visibility (#163)
- **tooltip**: check all items for tooltip disabled state (#162)
- **chart**: fix progress bar tooltip and value issue (#161)

## ⚡ Performance Improvements

- **chart**: optimize conversion between attributes and properties (#165)

## ♻️  Refactoring

- **progress**: simplify data view and improve tooltip logic (#167)

# v1.2.0

*Released on 2026-01-12*

## ✨ Features

- support force udpate and debug info (#155)
- **progress**: add progress chart (#149)

## 🐛 Bug Fixes

- **docs**: set a fixed hight for the example (#159)
- **dark**: default font color is hard to read on dark mode(#158)
- **a11y**: remove width and height of reader element (#157)
- **xy**: provided value is outside the range (#156)
- cannot apply the dark colorset when changing to dark (#152)
- colorset cannot be changed when switching theme (#151)
- **progress**: build error caused by comments (#150)
- **legend**: incorrect legend style in states mode (#147)
- **xy**: add control for whether the legend can be toggled (#148)

# v1.1.1

## What's Changed

- fix(bar): color in the tooltip does not match column color by @yiwe2

# v1.1.0

## What's Changed

- feat(xy): support border radius for xy chart by @yiwe2
- docs: update pie and donut docs by @zading
- docs: update document structure by @bingzha
- refactor(xy): refactor xy chart and its subclass code by @yiwe2
- docs(example): mini stacked bar by @zupan
- feat(xy): add axis line settings for xy chart by @jianlia
- docs(example): donut chart by @mingzsun
- docs(example): rename title by @mingzsun
- docs: refine API documentation by @bingzha
- docs(example): remove styles to live code for mini stacked bar example by @zupan
- docs: start and build with changelog file by @bingzha
- feat(streaming): code refactor to make streaming chart stand alone by @jianlia
- feat(xy): supports threshold settings and custom range colors by @yiwe2
- feat(xy): support custom element styles by @yiwe2
- chore: update PR template by @bingzha
- docs(website): styles change by @bingzha
- feat(xy): support threshold label alignment and beginAtZero by @yiwe2
- feat(xy): add user-friendly spacing options (categoryCompactness, barCompactness) by @zupan
- feat(tooltip): allow tooltip colors customization by @yiwe2
- fix(core): duplicate registration of component when live reload by @bingzha
- feat(streaming): use interval and callback instead of pushing data by @jianlia
- docs(website): example can be written in Angular by @bingzha
- feat(tooltip): improve tooltip interaction behavior by @yiwe2
- docs(website): default to fill parent for example by @bingzha
- fix(xy): fix border color display issue by @yiwe2
- fix(streaming): fix streaming line hover activeEle issue by @jianlia
- refactor(xy): replace getFont with getCJFont by @yiwe2
- fix(chart): font setting affects global styles by @yiwe2
- chore: release 1.1.0 by @jianlia

# v1.0.15

## What's Changed

- fix(xy): fix color mapping show by @zading
- feat(barchart): support change series background color when stacked mode by @zupan
- fix(chart): fix legend selected item reset issue by @zading
- fix(bar): fix bar chart cancel selected issue by @zupan
- fix(bar): delete unwanted registrations segment plugins by @zupan
- fix(tooltip): fix tooltip integration issues by @zading
- refactor(xy): refactor xy chart related plugins and functions by @yiwe2
- fix(donut): fix donut chart segment click issue by @zading
- chore: release 1.0.4 by @zading
- fix(bar): merge label and segment plugin into one plugin by @zupan
- fix(tooltip): fix destroy tooltip issue by @zading
- chore: release 1.0.5 by @zading
- feat(core): chart supports animation configuration by @yiwe2
- refactor(core): chart JS type uses CJChartType by @yiwe2
- refactor(xy): rename a few plugin files by @yiwe2
- fix(tooltip): label tooltip add append to body function by @zading
- fix(theme): switching theme is invalid by @yiwe2
- fix(bar): fix some segment click issue by @zupan
- chore: release 1.0.6 by @zading
- feat(tooltip): tooltip supports border color configuration by @yiwe2
- fix(legend): fix legend click callback by @zading
- fix(bar): add protect segment click logic by @zupan
- Revert "fix(legend): fix legend click callback" by @zading
- fix(tooltip): hide the arrow when tooltip is centered by @yiwe2
- feat(legend): add hover status for chart legend by @jianlia
- feat(perf): performance tracking by @bingzha
- feat(xy):xy chart support highlight background and a11y refactor by @jianlia
- chore: release 1.0.9 by @jianlia
- refactor(bar): scrollbar plugin for bar chart by @yiwe2
- refactor: optimize the dispatch event by @bingzha
- fix(donut): fix donut chart center label resize issue by @zading
- fix(a11y): resolve a11y compatibility issues on Windows OS by @jianlia
- chore: release 1.0.10 by @jianlia
- fix(xy): category selection should only work for bar chart by @zupan
- chore: fix circular dependency issue for luxon and PR template by @bingzha
- refactor(theme): high contrast theme for Windows by @jianlia
- chore: release 1.0.11 by @jianlia
- chore: circular dependencies check by @bingzha
- chore: script to deploy example site and images by @bingzha
- fix(core): fix removeEventListener issue of chart lib by @jianlia
- chore: release 1.0.12 by @jianlia
- feat(legend): legend support custom label format by @jianlia
- core: upgrade the chart lib version to 1.0.13 by @jianlia
- feat(xy): add crosshair plugin for xy chart by @yiwe2
- feat(xy): show the highlight background when data pushed by @jianlia
- feat: support js and native api to create chart by @bingzha
- core: upgrade chart lib version to 1.0.14 by @jianlia
- feat(sparkline): add sparkline chart by @yiwe2
- fix(sparkline): remove invalid parameters by @yiwe2
- feat(tooltip): support tooltip customization by @yiwe2
- chore: release 1.0.15 by @yiwe2

# v1.0.0

## What's Changed

- fix(tooltip): default title of tooltip is missing by @yiwe2
- feat(map): add map chart base feature by @zading
- feat(chart): xy chart support streaming by push data by @jianlia
- feat(map): support bubble map and some special feature by @zading
- feat(barchart): add bar chart label width limit by @zupan
- fix(map): fix ticks color by @zading
- feat(xy): xy chart support set category or time axis step size by @jianlia
- fix(a11y): fix bar chart scrollbar roll in a11y by @zupan
- feat(streaming): add more streaming chart type demo for doc by @jianlia
- fix(barchart): fix bar chart label undefined bug by @zupan
- feat(a11y): code refactor for kb navigation by @jianlia
- fix(xy): fix streaming xy chart null value supplement by @jianlia
- fix(map): refactor map data structure and zoom-in-out feature by @zading
- fix(a11y): fix kb navigation issues by @jianlia
- fix(a11y): fix a11y legend order issue by @jianlia
- feat(a11y): legend kb navigation support arrowUp and arrowDown key by @jianlia
- feat(chart): chart lib support RTL by @zading
- feat(a11y): generate elements for legend to focus and screen reader by @bingzha
- feat(tooltip): allow hiding the icons for tooltip by @zading
- fix(a11y): fix chart and legend support keyboard select event by @zupan
- fix(a11y): fix pie chart reset background color bug by @zupan
- feat(legend): option to apply different icon style for legend and line point by @jianlia
- docs: example for 'enableDifferentIcons' on line chart by @jianlia
- feat(a11y): new plugin support legend select event by @zupan
- feat(a11y): a11yCore plugin add legend container direction event by @zupan
- fix(a11y): fix some screen reader role issues by @zupan
- fix(a11y): fix legend select screen reader label by @zupan
- feat(a11y): bar chart label support a11y by @jianlia
- fix(a11y): fix bar chart scroll threshold when KB event roll by @zupan
- wip(a11y): refactor plugin system and support screen reader by @bingzha
- fix(tooltip): add legend tooltip append to body setting by @zading
- fix(a11y): fix bar chart scroll threshold when chart resize by @zupan
- refactor: plugin supports string id and refine some plugins by @bingzha
- feat(a11y): refactor bar chart a11y code as stand alone plugin by @jianlia
- fix(a11y): fix tooltip and legend high contrast issue by @zupan
- fix(a11y): fix undefined issue of screen reader by @jianlia
- fix(a11y): fix screen reader canvas focus issue by @jianlia
- fix(a11y): remove chart focus border color and line width by @zupan
- feat(chart): import chart.js code refactor by @jianlia
- fix(tooltip): fix tooltip show title issue by @zading
- feat(core): remove some TODO annotation by @jianlia
- feat(core): use CJChartType instead of ChartType by @jianlia
- fix(tooltip): fix tooltip unit issue by @zading
- refactor: alias path instead of relative paths about types module and ut by @bingzha
- fix(tooltip): fix tooltip show title issue by @zading
- fix(pie): fix pie chart click series issue by @zading
- fix(a11y): fix bar chart label focus ele can't sync with labels issue by @jianlia
