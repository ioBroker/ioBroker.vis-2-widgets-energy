# Older changes
## 3.0.1 (2026-10-16)
* (@GermanBluefox) **BREAKING:** built with React 19 and MUI 9 - requires vis-2 2.20.1 or newer (React 19)
* (@GermanBluefox) New widgets: self-sufficiency, battery storage, energy costs and dynamic electricity price
* (@GermanBluefox) Tooltips for all configuration fields, a palette description for every widget and new documentation (docs/en, docs/de) with fresh screenshots
* (@GermanBluefox) Distribution widget: animation done by the browser (much less CPU load); new options for line width, animation and raw values; fixed font size, Wh/kWh unit and house ring segments
* (@GermanBluefox) Consumption widget: new chart types (line, area), legend, toolbox and decimals; fixed number of bars per month, missing last bar and bucket edges
* (@GermanBluefox) Comparison widget: new options for sorting, decimals, vertical bars and value labels; fixed mixed-up units
* (@GermanBluefox) Interval selector: configurable periods, "Now" button and date format
* (@GermanBluefox) Layout fixes for large widgets; all charts follow the size of their container
* (@GermanBluefox) Build: replaced adapter-react-v5 with gui-components, tasks.ts in TypeScript, federation manifest is shipped
* (hombach) Fixed missing translation of "default radius size" (#527) and addressed repository checker findings (#526)

## 2.0.1 (2026-08-13)
* (hombach) **BREAKING:** the comparison widget no longer auto-converts W→Wh / kW→kWh nor divides Wh values by 1000. It now shows the real datapoint unit and raw value; use the "factor" field for scaling (#243)
* (hombach) Comparison widget: option to disable chart animations or set their duration (#416)
* (hombach) Distribution widget: optional second value per node shown in the circle (e.g. a battery state of charge / SoC in %) (#416, #74)
* (hombach) Consumption widget: added a per-device factor and a y-axis unit label (#451)
* (hombach) Consumption widget: added a "stacked" option to preselect stacked vs grouped bars (#451)
* (hombach) Migrated the widget sources from JavaScript/JSX to TypeScript
* (hombach) Migrated the widget build from Create React App (react-scripts/craco) to Vite with module federation
* (hombach) Fixed broken `check` and `lint` scripts (added tsconfig files, repaired ESLint flat config for JSX sources)
* (hombach) Fixed duplicated "inner radius" field in the consumption comparison widget config (#393)
* (hombach) Fixed unit of the feed-back (return) value not following the power line unit in the distribution widget (#212)
* (hombach) Fixed wrong/missing Sunday data in the consumption widget (week view now starts correctly on Monday) (#270, #290)
* (hombach) The comparison widget x-axis now uses the configured/detected device unit instead of always showing "kWh" (#243)
* (hombach) Addressed repository checker findings: dependabot cooldown + @types/node major-ignore, removed self-referencing licenseInformation link, ignore .commitinfo (#512)
* (hombach) Added a check-and-lint job to the CI workflow (#512)
* (hombach) Updated echarts to v6 (#6)
* (hombach) Updated TypeScript dev dependency to v6 (v7 still blocked by typescript-eslint)
* (hombach) Updated @iobroker/adapter-react-v5 to v8 and added the @emotion/react + @emotion/styled dependencies required by MUI (#17)
* (hombach) Removed the unused legacy ESLint stack (airbnb config, deprecated eqeqeq-fix, only-warn) and the dead .eslintrc.js from src-widgets
* (hombach) Fixed copyright year (#461)
* (hombach) Removed deprecated common.noConfig from io-package.json (#499)
* (hombach) Fixed build failure by removing deprecated node-sass dependency
* (hombach) testing for node.js 24 (#383)
* (hombach) updated GitHub actions
* (hombach) updated dependencies
* (hombach) fixed repo checker warnings
* (@GermanBluefox) Refactored the code

## 1.0.2 (2024-08-06)
* (bluefox) updated packages

## 1.0.0 (2024-07-07)
* (bluefox) Removed withStyles package

## 0.3.11 (2024-02-16)
* (bluefox) show value with green color if we feed back into power line

## 0.3.9 (2023-11-10)
* (bluefox) update packages

## 0.3.8 (2023-09-20)
* (bluefox) Added support of counters for consumption

## 0.3.5 (2023-09-18)
* (bluefox) Corrected the default history

## 0.3.2 (2023-09-16)
* (bluefox) Error corrected in Consumption-Widget

## 0.3.1 (2023-09-09)
* (bluefox) Updated packages

## 0.3.0 (2023-08-16)
* (bluefox) Added pie chart for comparison

## 0.2.3 (2023-07-28)
* (bluefox) Corrected layout of date selector

## 0.2.1 (2023-06-28)
* (bluefox) Added settings for units, rounding, invert direction, multiplier

## 0.1.12 (2023-04-03)
* (bluefox) Corrected the consumption widget

## 0.1.11 (2023-03-31)
* (bluefox) translation was corrected

## 0.1.10 (2023-03-09)
* (bluefox) update packages

## 0.1.8 (2023-02-27)
* (bluefox) packages were updated

## 0.1.3 (2022-11-13)
* (bluefox) Initial commit
