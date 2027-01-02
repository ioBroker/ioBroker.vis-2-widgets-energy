# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repository is

An ioBroker adapter of type `visualization-widgets` (`onlyWWW: true`, `mode: none`) — it ships **no runtime Node.js code**. Everything it delivers is a set of React widgets that the `vis-2` adapter loads at runtime via **Vite module federation** (`@module-federation/vite`).

Thirteen widgets:

- `Distribution` — animated SVG energy flow diagram
- `Consumption` — echarts chart over history data
- `ConsumptionComparison` — bars, pie or list over live values or over a period
- `IntervalSelector` — day/week/month/year period picker that other widgets subscribe to
- `SelfSufficiency` — two hand-drawn SVG ring gauges (autarky / self-consumption quota)
- `Battery` — hand-drawn SVG battery symbol with SoC, power and remaining time
- `EnergyCosts` — kWh × price ± base fee and feed-in revenue, value-based or read from history
- `DynamicPrice` — echarts bar chart of hourly exchange prices, parses the JSON arrays of tibberlink/awattar/epex-spot
- `EnergyFlow` — SVG drawing of solar, grid, battery and house with the consumers behind it
- `EnergySankey` — SVG bands from the sources to the house and on to the consumers
- `EnergyTable` — amount and costs per source with a total
- `ValueTile` — one value with a second line and a bar
- `PowerChart` — echarts line chart of the power of several devices

Shared, non-widget modules in `src-widgets/src/`: `Utils.ts` (pure helpers: period maths, number/arc formatting), `History.ts` (bucketed history reads), `Bars.ts` (round ends of the bars), `Totals.ts` (the energy of a period, shared between the widgets), `Flows.ts` (which way the energy took), `flowLayout.ts` and `sankeyLayout.ts` (pure geometry), `Format.ts` (values with units, measuring text), `Look.ts` (colors for dark and light pages), `Icons.ts` (default symbols, tinting), `TimeWidget.ts` (the interval-selector handshake), `SizeWatcher.ts` (ResizeObserver wrapper for the chart widgets).

## Commands

All commands run from the repo root unless stated otherwise.

```bash
npm run npm       # install both package trees (src-widgets needs `npm i -f`)
npm run build     # full build: clean -> npm install in src-widgets -> vite build -> copy to widgets/
npm run check     # type check (cd src-widgets && tsc)
npm run lint      # eslint src-widgets/src and tasks.ts
npm test          # mocha; boots js-controller + web + vis-2 and a headless browser (~3 min)
```

`tasks.ts` is **TypeScript executed with `tsx`** (same convention as `ioBroker.admin`'s `tasks.mts`), so the build script is type checked by the root `tsconfig.json` and linted like the rest of the repo. `npm run build` also supports single stages, each with its own npm script: `npm run widget-0-clean`, `widget-1-npm`, `widget-2-compile`, `widget-3-copy` (or `npx tsx tasks.ts --widget-2-compile`). Use `--widget-2-compile` + `--widget-3-copy` for a fast rebuild after source edits.

Widget dev server (from `src-widgets/`): `npm start` — Vite on **port 4173**. `npm run i18n` scans the sources for used translation keys and reports missing/unused entries in `src/i18n/*.json`.

`npm test` requires `widgets/` to exist, so run `npm run build` first. `npm run test:unit` (`test/history.test.js`, `test/bars.test.js` and `test/energy.test.js`, no build and no ioBroker needed) checks the borders of the bars, the history read, the round ends of the bars, the ways of the energy and the layouts; it loads the TypeScript sources with `tsx`. The widgets themselves have a single test file with a single case (`test/widgets.test.js`) that adds every widget from the palette and screenshots it into `tmp/screenshots/`; narrow it with `npx mocha ./test/widgets.test.js --grep "Check all widgets"`.

**The test refuses to run when an ioBroker instance is already running on the machine** ("Cannot initiate the first run of test, because one instance of application is running on this PC") — and it still exits 0, so a green exit code is not proof that the test ran. Check the output for the actual mocha summary.

Do not add `vite-plugin-top-level-await` again: together with `@module-federation/vite` 1.26.3 the build succeeds, but vis-2
cannot load the set (`Cannot read properties of undefined (reading 'forwardRef')`), because the chunks no longer wait for the
shared modules. Without the plugin no chunk contains a top-level await, so it is not needed for `build.target` either.
The widget test did not notice, as it passed with an empty palette; it now demands every widget of `components` in
`io-package.json`. After raising `@module-federation/vite`, run that test and look for `could not be loaded` in its output.

The test installs the **published** vis-2 from npm. That is a react 19 one now (2.20.5 when 3.0.2 was released), so the test really loads this widget set. It uses `@iobroker/vis-2-widgets-testing` 2.x, where the third argument of `palette.addWidget(page, name, timeout)` is a timeout in ms: the boolean `true` left over from 1.x became a ~1 ms timeout and failed every run with "Waiting failed: truems exceeded", which kept 3.0.0 and 3.0.1 off npm.

## Architecture

### Runtime loading model

`src-widgets/vite.config.ts` declares the federation remote: name `vis2energyWidgets`, filename `customWidgets.js`, one `exposes` entry per widget plus `./translations`. The bundle is registered in `io-package.json` under `common.visWidgets.vis2energyWidgets`.

**Three lists must stay in sync when adding or renaming a widget**: `exposes` in `vite.config.ts`, `common.visWidgets.vis2energyWidgets.components` in `io-package.json`, and the module file itself.

`common.visWidgets.vis2energyWidgets.bundlerType` **must be `"module"`** for the Vite build. The official template (`ioBroker.vis-2-widgets-react-template`) states the inverse rule for a CRA build: with craco/react-scripts the attribute must *not* be set. Getting this wrong means vis-2 loads the bundle with the wrong loader.

The shared-module list is **not hand-written**: `vite.config.ts` calls `moduleFederationShared(pack)` from `@iobroker/types-vis-2/modulefederation.vis.config`, which returns react, react-dom, `react/jsx-runtime`, `react/jsx-dev-runtime`, `@emotion/react`, `@mui/material`, `@mui/system`, `@mui/private-theming` and `moment` as singletons with `requiredVersion: '*'`, filtered down to what this package.json actually depends on. Never replace it with a literal list again — the old hand-written one shared `react` but **not** `react/jsx-runtime`, which is exactly what `visWidgetSetCompatibility.ts` in vis-2 checks the federation manifest for before it loads a widget set. A set without it is skipped outright on a react 19 vis-2.

The set is built with **react 19 and MUI 9**, and `@iobroker/gui-components` replaces `@iobroker/adapter-react-v5` (the latter is a react 18 / MUI 6 package and is no longer shared by vis-2). react, react-dom, MUI, emotion and gui-components live in `devDependencies` because the host provides them at runtime; only what is really bundled (`echarts`, `echarts-for-react`) is a dependency. `window.visRxWidget` is likewise provided by vis-2; `Generic.tsx` types it via `@iobroker/types-vis-2` and every widget extends `Generic`. Never import a vis-2 base class directly.

`io-package.json` declares `common.dependencies: [{ "vis-2": ">=2.20.0" }]` (raised from `>=2.12.8` with 3.0.1). The set really needs a vis-2 on react 19 (2.20.1+, the first one that shares `react/jsx-runtime`), because a react 19 bundle handed the react 18 of an older host produces elements the host does not accept (`react.element` vs `react.transitional.element`); the README and `docs/*/README.md` name 2.20.1. As long as no vis-2 2.20.x is in the **stable** repository, the repository checker reports `E4033` for this dependency, which can block stable updates of this adapter. That is expected and not something to fix in this repository.

### Build output

`tasks.ts` compiles `src-widgets/` and copies the whole Vite output to `widgets/vis-2-widgets-energy/` (gitignored, but listed in `package.json` `files` — a publish artifact, generated at release time by the release script's `before_commit` hook). `index.html`, `mf-stats.json` and `customWidgets.ssr.js` are excluded. **`mf-manifest.json` is deliberately shipped**: that is the file vis-2 reads to decide whether the widget set may be loaded at all.

`copyAllFiles()` carries a workaround for a zrender (echarts renderer) minification bug that used `isFunction` before defining it. It detects the broken pattern **by file content, not by chunk name** — Vite/Rollup chunk names are not stable, and the original name-based check (`installSVGRenderer`) matched no file at all after the Vite migration. The call pattern alone is *not* proof of the bug: with echarts 6 the minifier emits `isFunction` as a hoisted `function V(e) { … }`, so the call is fine. `isDefinedTooLate()` therefore requires that the identifier is not a function declaration and is only assigned *after* the call. Without that check the workaround overwrote a symbol used ~84 times across the echarts bundle on a false positive.

The dev-only web-adapter stub (`public/_socket/info.js`) is removed with `rmSync` after the copy rather than with a `!` pattern: `collectFiles()` strips a different base folder off an exclusion that points into a subfolder, so the name never matches the included one and the exclusion silently does nothing.

Note the `copyFiles` `process` callback contract from `@iobroker/build-tools`: returning `undefined` copies the file through **unchanged**, `null`/`false` skips it (but the destination folder is created anyway), a string replaces the content.

### Widget contract

Each widget class implements:

- `static getWidgetInfo(): RxWidgetInfo` — returns `id` (`tplEnergy2*`), `visSet: 'vis-2-widgets-energy'`, `visWidgetLabel`, `visHelp`, `visDefaultStyle`, `visPrev` (path `widgets/vis-2-widgets-energy/img/prev_*.png`, sourced from `src-widgets/public/img/`), and `visAttrs`. Only `Distribution` carries `visSetLabel` — the set label belongs to exactly one widget.
- `visHelp` is the one- or two-sentence description the palette shows in the tooltip **under the preview image**. It is an i18n key like `visWidgetLabel` (the prefix is added by vis-2), and the tooltip is 260 px wide — keep it under roughly 180 characters. Every widget of this set has one; a new widget without it simply shows nothing there.
- `getWidgetInfo()` (instance) — must return the static one; vis-2 calls both.
- `renderWidgetBody(props)` — must call `super.renderWidgetBody(props)` first, and normally returns `this.wrapContent(content)` so the card/`noCard` handling comes from the base class.
- Optional `onRxDataChanged()`, `onStateUpdated(id, state)`. `componentDidMount`/`componentWillUnmount`/`componentDidUpdate` must call `super`.

`visAttrs` is a declarative schema rendered by the vis-2 attribute editor. Notable field mechanics used here:

- `hidden` accepts either a JS-expression string (`'data.type !== "pie"'`) or a function `data => bool`.
- A group with `indexFrom: 1, indexTo: 'devicesCount'` repeats its fields per index, producing `oid1`, `name1`, `color1`, … Read them as `this.state.rxData[`oid${i}`]`.
- `onChange: async (field, data, changeData, socket) => …` on `id`/`hid` fields auto-fills name and color from the selected object's `common`. The `common` of `getObject()` is a union in the current types — cast to `ioBroker.StateCommon` before reading `unit`.
- An `id` field that is unset arrives as the literal string `'nothing_selected'` — always check for it, not just falsiness. `Utils.cleanOid()` does that.
- Every field carries a `tooltip` key. When adding a field, add its tooltip to all 11 i18n files as well.
- A `static` member of a widget must not collide with one of `VisRxWidget` (`findField` does — hence `DynamicPrice.detectField`).

Data access inside a widget: resolved attributes live in `this.state.rxData`; subscribed state values in `this.state.values['<oid>.val']` (`Generic.getPropertyValue` wraps this). Everything else — `socket`, `theme`, `themeType`, `views`, `systemConfig`, `setValue`, `adapterName`, `instance`, `projectName` — comes from `this.props.context`.

### Cross-widget time synchronization

`Consumption`, `PowerChart` and everything based on `PeriodWidget` need the period selected in `IntervalSelector`. Two channels exist:

1. **Global vis-2 context** — `this.props.context.timeStart` / `timeInterval` with `setTimeStart` / `setTimeInterval`. Used when the selector has no OIDs bound.
2. **Direct DOM handshake** — `IntervalSelector` renders a `div.time-selector` and attaches `_addEventHandler` / `_removeEventHandler` to that DOM node in `propertiesUpdate()`. A consumer configured with the `timeWidget` attribute looks the node up by widget id and subscribes. Callbacks receive `('update', {start, interval})` or `('unmount')`.

Because widget mount order is not guaranteed, the retry-until-found and the re-subscribe-after-`'unmount'` live in **`TimeWidget.ts`** (`TimeSelectorSubscriber`). A consumer creates one, calls `connect(widgetId)` from `componentDidMount`/`componentDidUpdate` and `destroy()` from `componentWillUnmount`. Do not re-implement that loop per widget — that is how `Consumption` used to do it and it is easy to get silently wrong.

History reads live in **`History.ts`**: `getHistory()` wraps `socket.getHistory()` with a manual timeout because a missing history instance never rejects, and `readSeries()` turns the borders of a period into exactly one value per bucket. `Utils.getFromToTime(timeStart, interval)` derives the from/to bounds — note `getDay() || 7` so weeks start on Monday and Sunday stays in its own week — and `Utils.getIntervalBorders()` the calendar borders of the bars (`new Date(y, m + 1, 0)` for the length of a month; the missing `+ 1` used to give every February 31 bars). Never derive the borders from an equal division of the period: up to 3.0.3 that put the second bar of a year on January 31st. Where the bars are not equally long (the months of a year, a period with a switch of the daylight saving time) the borders go along as the `getHistory` option `intervalBorders`, which `history` 5.2.0, `sql` 4.3.0 and `influxdb` 5.2.3 understand; everywhere else `count` is enough and the request stays as it was. They are not sent for `integral` with the interpolation `none`, because with borders the adapters always interpolate. The `difference` attribute (for monotonically increasing counters) fetches one extra bucket before the range and diffs consecutive samples; the right edge of the **last** bucket is inclusive, otherwise the running hour/day is dropped.

### The base classes of the newer widgets

- **`PeriodWidget`** extends `Generic` for everything that can show either the values of its data points or what its counters added up in a period (attribute `source`, the same names as in `EnergyCosts`). A widget implements `getCounters()`, asks `readEnergy(oid, factor)` for every number and puts `getSourceField()` and `getPeriodGroup()` into its `visAttrs`. Changing the period, the live update, outdated answers (`isOutdated()`) and the interval selector are done there. `SelfSufficiency`, `ConsumptionComparison`, `EnergyTable` and `ValueTile` use it directly. `Consumption` and `EnergyCosts` are older and still carry their own copy.
- **`BalanceWidget`** extends `PeriodWidget` with solar, grid, battery, house and consumers for `EnergyFlow` and `EnergySankey`.

Totals go through `Totals.readPeriodTotal()`: a page asks for the same counters several times, so an answer is shared for 30 seconds and at most three requests are under way at once, because a request that waits in the history adapter would run into the deadline of `getHistory()`. A day is read in **one** bucket on purpose: with hourly ones a counter that is logged on change has no value in the hour before midnight and the first increment of the day is lost.

`Flows.splitFlows()` is the only place that decides which way the energy took. SVG texts are measured with a canvas in the font of the page (`getTextWidth()`), an estimate per character was off by 10 % with the font of the modern themes. Backgrounds of tiles are transparent, as the widget does not know what it lies on; that is also why the numbers on the lines of `EnergyFlow` stand in a gap (`cutWay()`) and not on a label with a background.

The corner radius of `Consumption` (`barRadius`) goes through **`Bars.ts`**, because echarts only rounds single pieces: `getBarShapes()` picks the outermost piece of every stacked bar and leaves out an outermost piece thinner than 1.5 pixels. The legend and the toolbox change which piece that is without a render of the widget, so `Consumption.chartEvents` computes the shapes again from `chart.getOption()`. With the radius 0 the option of the chart is the same as without the attribute.

Names of weekdays and months come from `toLocaleDateString()` with `this.props.context.lang` (`Utils.formatIntervalLabel()`), not from `moment`: the instance this widget set got was still at English, whatever language vis-2 had.

### TypeScript and linting

Sources are TypeScript (`.tsx`/`.ts`). `src-widgets/tsconfig.json` is `strict: true` and is what `npm run check` and `src-widgets`' own `build` (`tsc && vite build`) use. The root `tsconfig.json` is `strict: false` and exists for the ESLint project service on the root-level `.mjs` config files.

The migration from JSX is deliberately not strict *in practice*: state interfaces carry `[key: string]: any`, widgets are typed `Generic<Record<string, any>, …>`, and `eslint.config.mjs` switches off every `@typescript-eslint/no-unsafe-*` plus `no-explicit-any` for `src-widgets/src/**`. Treat it as a syntactic migration to be tightened incrementally, not as type-safe code.

`prettier/prettier` is **off** for the widget sources, so formatting there is not enforced even though the rest of the repo follows the ioBroker prettier config.

### i18n

Keys in `src-widgets/src/i18n/*.json` are stored **unprefixed**; the prefix `vis_2_widgets_energy_` is added by `Generic.getI18nPrefix()` and declared in `src/translations.ts`. Labels/tooltips in `visAttrs` are plain keys and are translated by vis-2 (opt out per field with `noTranslation: true`). Eleven languages are maintained (en, de, ru, pt, nl, fr, it, es, pl, uk, zh-cn) — add a key to all of them.

`npm run i18n` (the `searchI18n` script of `@iobroker/vis-2-widgets-react-dev`) only scans `.jsx` and reports nothing for these TypeScript sources. To find missing keys, collect `label:`/`tooltip:`/`Generic.t('…')` out of `src/*.tsx` and diff against `en.json` — and remember that keys used dynamically (`Generic.t(period)`, ternaries) will show up as false "unused".

### Documentation

`docs/en/` and `docs/de/` hold one page per widget plus an index, linked from the README. When a `visAttrs` field is added, renamed or removed, the matching table in **both** languages has to follow.

The screenshots in `img/` are taken from a **running vis-2**, not drawn by hand. They come from a vis-2 project
called `energyDocs` with one view per widget (each view exactly as large as the widget it holds, so a cropped
screenshot of the runtime page is the screenshot of the widget) and demo data points under
`0_userdata.0.energyDocs.*`. Two things about that workflow are easy to trip over:

- `iobroker upload <adapter>` does **not** re-sync the widget files. vis-2 only copies them into its file
  storage when the generated `index.html` changes, which happens on a version bump — during development each
  file has to be written with `iobroker file write <local> vis-2/widgets/<adapter>/<path>`. Afterwards the
  browser still has the old `customWidgets.js` in its HTTP cache; `fetch(url, { cache: 'reload' })` on it,
  then reload.
- The views are drawn at roughly twice the default widget size so the capture has a usable resolution. That
  is also what surfaced three layout bugs that never showed at the default size, so it is worth re-checking
  the screenshots after changing anything that computes a font size from the widget size.

## Releasing

Use `npm run release-patch|release-minor|release-major` (`@alcalzone/release-script` with the iobroker plugin). It keeps `package.json`, `io-package.json` (`common.version` plus a new `common.news` entry in all 11 languages) and the README changelog in sync, and runs `npm run build` before committing. The `### **WORK IN PROGRESS**` section of the README changelog is what becomes the news entry — put user-facing notes there.

Do not hand-edit version numbers or add changelog/news entries manually — note that `src-widgets/package.json` carries its own version field that mirrors the root one.

The `2.0.0` release (shipped 2026-08) was a breaking one: the comparison widget no longer auto-converts W→Wh / kW→kWh nor divides Wh by 1000, so dashboards using Wh datapoints show values 1000× larger until the per-device `factor` is set. That is why the whole Vite/TypeScript modernization landed as a major.

`Distribution` still carries that auto-conversion (a `Wh` datapoint is divided by 1000), on purpose — it is opt-out per widget via the `rawValues` attribute instead of a second breaking change. The unit label now follows the division, so a divided value is shown as `kWh` and no longer as `Wh`.

`3.0.0` was breaking again: with react 19 / MUI 9 the set cannot be loaded by a vis-2 that still runs on react 18. 3.0.0 and 3.0.1 were tagged but never reached npm, because `adapter-tests` failed and `deploy` depends on it; the first 3.x on npm is 3.0.2 (2026-10-26). Current published version is `3.0.3`.

Two things that went wrong while releasing:

- A failed tag build cannot be repaired by re-running it, because the tag still points at the broken commit. Fix `main` and release the next patch instead.
- The release script's `commit:package` step ("updating lockfile...") re-extracted the root `node_modules/esbuild` (0.11.23, pulled in by `@iobroker/testing` via `@alcalzone/esbuild-register`) without its `esbuild.exe`. The *next* release then failed in `before_commit` with `spawn ...\node_modules\esbuild\esbuild.exe ENOENT`; the script rolls back (no commit, no tag). `npm rebuild esbuild` restores the binary.

Dependency bumps arrive as Dependabot PRs against both `package.json` and `src-widgets/package.json` and are auto-merged; `npm run update-packages` does the same locally for both trees.
