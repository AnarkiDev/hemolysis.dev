# Hemolysis

[Installation and chart integration](https://hemolysis.dev/docs) · [Study guide](https://hemolysis.dev/visual/)

Run `npm install https://hemolysis.dev` in the JS or TS app. This ES module includes the Blood WebAssembly engine, types, 795 studies and 1,701 outputs. No runtime network requests or install scripts.

Run the domain command again to upgrade, then review and commit the updated lockfile. For reproducible CI installs, pin the archive with `npm install https://hemolysis.dev/releases/hemolysis-0.1.0.tgz`. If a proxy strips npm headers, use `npm install https://hemolysis.dev/latest.tgz`.

```js
import { createHemolysis, catalog, requiredInputs } from '@anarki/hemolysis'

const engine = await createHemolysis()
export function drawSMA(line, bars) {
  line.setData(engine.series(bars, { id: 26, period: 20 }))
}
```

Initialize once per app or worker. Call the shared function for each chart with its own line and complete ascending history on load and on changes. Use the chart's timestamp type, gap format and lifecycle. The package computes data. The host app creates series, handles subscriptions and renders charts.

Bars have numeric time (Unix seconds), open, high, low, close and volume. Add numeric fields from `requiredInputs(id, output)` at each timestamp. Inspect `catalog` for names and output order. Optional period, weight and anchor fields default to the selected period, 1 and 0. Period is 2–512 (default 14), output is zero-based (default 0).

`engine.calculate(bars, options)` returns a Float64Array. `engine.series(bars, options)` returns {time, value} or {time} for gaps. Keep gaps, including warm-up. Study 689 can revise past values. Check [study exceptions](https://hemolysis.dev/study-review.csv) before relying on library equivalence. Third-party notices are in licenses/.
