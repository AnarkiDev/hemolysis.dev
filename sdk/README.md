# Hemolysis

[Installation and chart integration](https://hemolysis.dev/docs) · [Study guide](https://hemolysis.dev/visual/)

Run `npm install https://hemolysis.dev` in the JS or TS app. This ES module includes the Blood WebAssembly engine, types, 881 studies and 1,791 outputs. No runtime network requests or install scripts.

Run the domain command again to upgrade, then review and commit the updated lockfile. For reproducible CI installs, pin the archive with `npm install https://hemolysis.dev/releases/hemolysis-0.3.1.tgz`. If a proxy strips npm headers, use `npm install https://hemolysis.dev/latest.tgz`.

```js
import { createHemolysis, catalog, requiredInputs } from '@anarki/hemolysis'

const engine = await createHemolysis()
export function drawSMA(line, bars) {
  line.setData(engine.series(bars, { id: 26, period: 20 }))
}
```

Initialize once per app or worker. Call the shared function for each chart with its own line and complete ascending history on load and on changes. Use the chart's timestamp type, gap format and lifecycle. The package computes data. The host app creates series, handles subscriptions and renders charts.

Bars have numeric time (Unix seconds), open, high, low, close and volume. Add numeric fields from `requiredInputs(id, output)` at each timestamp. Inspect `catalog` for names and output order. Optional period, weight and anchor fields default to the selected period, 1 and 0. The standard period is 2–512 (default 14), output is zero-based (default 0).

`engine.calculate(bars, options)` returns a Float64Array. `engine.series(bars, options)` returns {time, value} or {time} for gaps. Keep gaps, including warm-up. Study 689 can revise past values. Check [study exceptions](https://hemolysis.dev/study-review.csv) before relying on library equivalence. Third-party notices are in licenses/.

## Close in Outer Quarter in 0.3.1

Study 817 includes closes at exactly 25% (−1) and 75% (+1) of a non-flat range. For comparisons near a quarter boundary, the engine checks for a common decimal unit that preserves all three prices exactly on conversion back to binary64. It compares whole ticks when available and otherwise uses the original price differences. Flat bars return zero.

## Signals and comparison functions in 0.3.0

Import `signalStudies` to enumerate 100 studies with 106 outputs. IDs 694–711 retain their original semantics and input requirements. IDs 800–881 are 82 new OHLCV rules implemented in Blood. Each produces one output. Read `description` and `firstValid` on each new catalog entry for the exact rule and zero-based warm-up boundary. Here p is the requested period, default 14. Fixed-length rules ignore p.

```js
import { createHemolysis, signalStudies } from '@anarki/hemolysis'

const engine = await createHemolysis()
const swing = signalStudies.find(study => study.id === 820)
const flags = engine.series(bars, { id: swing.id })
```

A Flag is 1 when true and 0 otherwise. A Direction is +1 or −1 as defined in the rule, or 0 when neither side or both sides apply. Signs can describe volume or volatility as well as price. Strict crosses exclude equality unless the definition says otherwise. Missing history returns NaN in calculate and a timestamp without a value in series. A prior window excludes the current bar. Confirmations appear on the confirming bar. Changes to an unfinished candle can change its own signal. These are condition detectors, with no claims about trading performance.

## Recursive least squares in 0.2.1

Study 141 uses square-root least squares to prevent prediction drift at high price levels. It uses the 16 previous closes regardless of the period setting, a forgetting factor of 0.99 and an initial ridge penalty of 0.01. Bars 0–15 return the close. Bar 16 predicts zero. Every prediction uses only earlier training observations, so supply the same starting candle to reproduce a result.

## Studio compatibility in 0.2.0

All existing IDs and output indices are unchanged. The four additions require no auxiliary feeds. The SDK runs the calculations in Blood compiled to Wasm. JavaScript validates settings, passes columns and maps results to timestamps.

| ID | Input alongside time | Outputs in index order | Initial values |
| --- | --- | --- | --- |
| 796 | close | Center, Upper, Lower | Partial windows or first-value seeds for the center. Edges start at index period − 1. |
| 797 | volume | Volume | Zero is valid. Omitted, null and NaN volume stay gaps. |
| 798 | close | Fitted, Upper, Lower | One least-squares line with intercept across the visible bars and bands two residual standard errors away. |
| 799 | close | Mean | The arithmetic mean repeated across the selected bars. |

### Configurable lines and channels

```js
import { createHemolysis, studioChoices, studioPreset } from '@anarki/hemolysis'
const engine = await createHemolysis()
const options = studioPreset('Kalman filter · Median input · Range bands', {
  period: 20, smoothing: 5, width: 2
})
const [center, upper, lower] = [0, 1, 2].map(output =>
  engine.series(bars, { ...options, output })
)
```

Use `studioChoices.inputFilters`, `studioChoices.centers` and `studioChoices.spreads` for the exact labels. For a saved name pass the center followed by optional ` · {filter} input` and ` · {spread} bands` suffixes. Omit Price and Line respectively. An unsuffixed saved name restores a line. Request only output 0 for Line. Explicit requests for its unused edges yield gaps.

For direct configuration use `{ id: 796, inputFilter: 'Price', smoothing: 5, center: 'Simple average', period: 20, spread: 'Deviation', width: 2 }`. These are the defaults. Smoothing accepts integers 2–100, period 2–500 and width 0.1–10. All 11 filters, 18 centers and 12 spread choices combine into 2,376 presets. Both edges use the filtered input's spread, including symmetric Downside and Upside bands. Deviation divides by period − 1.

### Visible ranges

Pass the complete history with `{ id: 798, visibleRange: { start: 100, end: 147 } }` for bars 100 through 146. The range uses zero-based indices with an exclusive end. The default is the entire array, including windows longer than 512. Recompute 798 and 799 on pan or zoom. Values outside the range are gaps. A single point has zero regression spread. The regression uses the square root of the residual sum of squares divided by max(1, count − 2). Other studies ignore the viewport. Recalculate on data changes, including revisions to the last bar.

### Existing studies

- SMA 26, EMA 9, WMA 37, DEMA 6 and Bollinger Bands 346 now accept integer periods through 1,000. Their default period remains 14.
- Bollinger Bands 346 accepts `deviation: 'sample'` for the period − 1 divisor. The default remains `'population'`. Output order is upper, middle, lower, standard deviation. All four start at index period − 1.
- Savitzky–Golay 142 accepts `warmup: 'full'` to hide the first period − 1 values. The default is `'native'`.
