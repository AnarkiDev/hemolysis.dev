# Hemolysis performance on Hemograph

Apple M5 Pro · Chromium 149.0.7827.55 · period 14 where applicable · synthetic hourly bars

Blood Wasm `2698e4afe19addddcfa791730386abc8011c158bd9d38b0938e5520b0d525b22`

## Comparison with TA-Lib

Both engines receive identical preloaded 4,096-bar inputs. Each timed call returns every mapped output of a function. Five warmups precede 11 batches of 16 calls. Timings exclude chart work. Both Blood builds are checked against TA-Lib bar by bar. Only Wasm runs in the browser.

| Engine | Faster than TA-Lib | Sum of function medians | Median TA-Lib time / engine time |
|---|---:|---:|---:|
| TA-Lib native | — | 3.061 ms | 1.00× |
| Blood Wasm | 22 / 259 | 4.774 ms | 0.54× |
| Blood native | 38 / 259 | 4.709 ms | 0.66× |

A ratio above 1 favors Blood. The native control helps separate runtime costs from algorithm costs. Independent engine runs cannot isolate compiler, memory and call overhead individually. [All paired calls](paired.csv)

The same 259 whole-function comparisons took 5.338 ms summed in the [previous release](paired-before.json) and 4.774 ms now, a previous-to-current ratio of 1.12×. TA-Lib still leads overall. Multi-line calls outside 29 shared groups still compute each line separately. The following functions contribute the most excess time.

| Function | Mapped lines | Wasm | TA-Lib | Excess |
|---|---:|---:|---:|---:|
| SKEW | 1 | 80.35 µs | 8.08 µs | 72.27 µs |
| ROGERSSATCHELL | 1 | 87.16 µs | 34.95 µs | 52.20 µs |
| HT_SINE | 2 | 271.37 µs | 221.60 µs | 49.77 µs |
| TAN | 1 | 39.63 µs | 3.22 µs | 36.41 µs |
| CTI | 1 | 40.14 µs | 7.66 µs | 32.49 µs |
| FRAMA | 1 | 58.05 µs | 26.65 µs | 31.40 µs |
| COS | 1 | 34.64 µs | 3.28 µs | 31.36 µs |
| SIN | 1 | 34.36 µs | 3.05 µs | 31.31 µs |
| KURTOSIS | 1 | 38.81 µs | 10.58 µs | 28.23 µs |
| PLUS_DI | 1 | 35.50 µs | 7.85 µs | 27.65 µs |

Of the [241 previous losses](losses.csv), 11 beat TA-Lib in this run and 133 ran faster than the previous Blood build. The builds alternated within each function on identical fixtures. Reversals near a tie may be measurement noise.

Of those 11 wins, 5 also beat a previous build that lost to TA-Lib when retimed in this run. Across all 241 cases the new build was faster than the previous one in at least 10 of 11 alternating batches for 32 functions. Both Wasm and native Blood still trailed TA-Lib in 213 cases. The native control helps prioritize algorithm work, although it cannot establish a single cause.

| Largest reductions among prior losses | Prior Wasm | New Wasm | Native TA-Lib |
|---|---:|---:|---:|
| CRSI | 102.72 µs | 27.51 µs | 53.92 µs |
| HT_SINE | 312.65 µs | 271.37 µs | 221.60 µs |
| CORREL | 49.86 µs | 13.61 µs | 9.92 µs |
| HT_DCPHASE | 227.99 µs | 192.15 µs | 196.41 µs |
| TSI | 43.82 µs | 8.14 µs | 3.98 µs |
| ACCBANDS | 39.56 µs | 7.90 µs | 9.92 µs |
| STOCH | 39.46 µs | 8.09 µs | 11.60 µs |
| KDJ | 44.34 µs | 14.10 µs | 13.33 µs |
| TRIX | 34.43 µs | 7.69 µs | 3.72 µs |
| MAENV | 31.29 µs | 5.36 µs | 3.52 µs |

| Largest increases across paired calls | Prior Wasm | New Wasm | Native TA-Lib |
|---|---:|---:|---:|
| SKEW | 33.67 µs | 80.35 µs | 8.08 µs |
| FRAMA | 53.30 µs | 58.05 µs | 26.65 µs |
| ROGERSSATCHELL | 82.69 µs | 87.16 µs | 34.95 µs |
| MIDPOINT | 8.26 µs | 12.70 µs | 3.46 µs |
| BETA | 26.36 µs | 29.77 µs | 11.18 µs |

SKEW keeps the reference fused multiply-add and shifted third moment. This is the largest Wasm regression. The native version of the same Blood function runs substantially faster than Wasm.

## CPU profiles and coverage

The [profile table](profile.csv) covers every losing function and every winner. We sampled each Wasm workload for at least 20 ms in a separate Node inspector run with a requested 100 µs sampling interval. The stripped module exposes function indices, which are specific to each build. Sample shares describe where execution was observed. They do not measure an individual compiler optimization. See [compiler experiments](bench/compiler-study.md).

All 1,701 outputs have native Blood, Wasm and Hemograph timings. Native Blood was tested against Wasm over 6,967,296 bars. The separate native control uses five warmups and 11 batches of four calls per output. It tests the same source on two runtimes. Only the 259 functions present in the pinned TA-Lib API have a TA-Lib comparison. For inverse sine and cosine, OHLC is divided by 1,024 on both sides.

### Compiler comparison

Each candidate binary was tested against the release build with identical Blood sources and 259 paired function tests per candidate. The three compiler reports use independent runs. Larger O3 / candidate ratios favor the candidate.

| Optimization | Faster calls | O3 / candidate summed time | Exact bar checks |
|---|---:|---:|---:|
| [O2](compiler-2.json) | 103 / 259 | 0.971× | 1,286,144 |
| [Os](compiler-s.json) | 65 / 259 | 0.814× | 1,286,144 |
| [Oz](compiler-z.json) | 66 / 259 | 0.784× | 1,286,144 |

The release retains O3. The [loss table](losses.csv) shows all three compiler comparisons for each of the 241 prior losses.

## Previous and current Wasm

The releases alternate within each output for 11 batches. Each cell below sums individual median times for one invocation of each output. This weights expensive outputs more heavily. The count shows how often the new median is lower. Small differences can be noise. [All outputs](benchmarks.csv)

| Category | Outputs | 512 bars, old → new | 4,096 bars, old → new | 4,096 speedup | Faster at 4,096 |
|---|---:|---:|---:|---:|---:|
| All studies | 1701 | 16.608 → 16.512 ms | 152.611 → 151.451 ms | 1.01× | 858 |
| Moving averages and trend lines | 89 | 0.665 → 0.699 ms | 4.839 → 4.829 ms | 1.00× | 46 |
| Weighted averages and forecasts | 45 | 0.299 → 0.290 ms | 2.260 → 2.124 ms | 1.06× | 33 |
| Cycles and digital filters | 93 | 2.563 → 2.512 ms | 20.794 → 20.391 ms | 1.02× | 51 |
| Smoothing and signal processing | 32 | 0.318 → 0.317 ms | 7.165 → 7.169 ms | 1.00× | 15 |
| Momentum and relative strength | 48 | 0.301 → 0.305 ms | 2.061 → 1.963 ms | 1.05× | 23 |
| Price oscillators | 70 | 0.319 → 0.288 ms | 2.609 → 2.434 ms | 1.07× | 39 |
| Stochastic and range oscillators | 26 | 0.129 → 0.123 ms | 1.072 → 1.023 ms | 1.05× | 14 |
| Trend and directional movement | 48 | 0.648 → 0.642 ms | 6.376 → 6.370 ms | 1.00× | 28 |
| Trailing stops and reversals | 32 | 0.075 → 0.074 ms | 0.787 → 0.790 ms | 1.00× | 11 |
| DeMark studies | 28 | 0.056 → 0.055 ms | 0.453 → 0.463 ms | 0.98× | 11 |
| Volatility and range | 43 | 1.323 → 1.310 ms | 12.596 → 12.613 ms | 1.00× | 16 |
| Bands and channels | 120 | 2.892 → 2.867 ms | 25.391 → 25.375 ms | 1.00× | 60 |
| Volume and money flow | 83 | 0.244 → 0.247 ms | 2.112 → 2.110 ms | 1.00× | 46 |
| Pivot levels and Fibonacci studies | 112 | 0.261 → 0.262 ms | 2.187 → 2.196 ms | 1.00× | 54 |
| Market breadth | 14 | 0.014 → 0.014 ms | 0.107 → 0.107 ms | 1.00× | 8 |
| Sessions and market profiles | 171 | 1.830 → 1.808 ms | 21.600 → 21.323 ms | 1.01× | 96 |
| Order flow and liquidity | 22 | 0.128 → 0.129 ms | 1.030 → 1.025 ms | 1.01× | 13 |
| Derivatives and open interest | 20 | 0.017 → 0.017 ms | 0.171 → 0.169 ms | 1.01× | 11 |
| Price and candle measurements | 20 | 0.036 → 0.035 ms | 0.392 → 0.389 ms | 1.01× | 9 |
| Chart types and bar construction | 88 | 0.114 → 0.116 ms | 0.952 → 0.972 ms | 0.98× | 18 |
| Chart and harmonic patterns | 16 | 0.010 → 0.010 ms | 0.078 → 0.078 ms | 1.00× | 11 |
| Candlestick patterns | 189 | 0.651 → 0.654 ms | 5.426 → 5.430 ms | 1.00× | 92 |
| Portfolio risk and performance | 33 | 0.503 → 0.528 ms | 4.922 → 4.944 ms | 1.00× | 9 |
| Statistical relationships and pairs | 40 | 1.054 → 1.050 ms | 8.795 → 8.762 ms | 1.00× | 17 |
| Descriptive statistics and regression | 38 | 1.093 → 1.086 ms | 10.032 → 9.936 ms | 1.01× | 27 |
| Signals and comparison functions | 24 | 0.048 → 0.051 ms | 0.386 → 0.389 ms | 0.99× | 10 |
| Selectors and combined outputs | 72 | 0.095 → 0.093 ms | 0.770 → 0.754 ms | 1.02× | 51 |
| Numerical transforms and rolling functions | 26 | 0.364 → 0.362 ms | 2.569 → 2.571 ms | 1.00× | 13 |
| Distribution functions | 10 | 0.075 → 0.076 ms | 0.586 → 0.584 ms | 1.00× | 4 |
| Arithmetic and elementary functions | 24 | 0.037 → 0.037 ms | 0.298 → 0.299 ms | 1.00× | 12 |
| Forecast errors and loss functions | 25 | 0.445 → 0.457 ms | 3.796 → 3.868 ms | 0.98× | 10 |

Rolling windows avoid repeated scans. Specialized loops remove inner dispatch and invariant work. Both releases use optimization level 3. This build shares more multi-line calculations and reuses rolling statistical moments. These changes have different effects by study.

## Shared output calculations

All 1,440,555 values including gaps matched separate calls exactly across eight fixtures. These measurements compare two ways to invoke the current engine for 4,096 bars.

| Study | Lines | Separate | Shared | Speedup |
|---|---:|---:|---:|---:|
| 21 MESA Adaptive Moving Average (MAMA) | 2 | 260.03 µs | 131.89 µs | 1.97× |
| 106 Hilbert Phasor Components | 2 | 264.84 µs | 133.85 µs | 1.98× |
| 107 Hilbert Sine Wave | 2 | 478.85 µs | 263.85 µs | 1.81× |
| 196 Fisher Transform | 2 | 72.01 µs | 36.39 µs | 1.98× |
| 198 Fixed 12/26 MACD | 3 | 22.69 µs | 8.23 µs | 2.76× |
| 204 Moving Average Convergence Divergence (MACD) | 3 | 22.56 µs | 8.23 µs | 2.74× |
| 218 Volatility-Normalized MACD (MACD-V) | 3 | 24.20 µs | 8.22 µs | 2.94× |
| 220 WaveTrend Oscillator | 2 | 17.67 µs | 9.18 µs | 1.93× |
| 224 Fast Stochastic Oscillator | 2 | 12.84 µs | 7.57 µs | 1.70× |
| 227 KDJ Oscillator | 3 | 39.45 µs | 14.63 µs | 2.70× |
| 231 Slow Stochastic Oscillator | 2 | 13.46 µs | 8.11 µs | 1.66× |
| 234 Stochastic Momentum Index (SMI) | 2 | 29.06 µs | 14.66 µs | 1.98× |
| 235 Stochastic RSI | 2 | 35.45 µs | 18.23 µs | 1.94× |
| 253 Ichimoku Cloud | 4 | 29.74 µs | 20.03 µs | 1.49× |
| 287 SuperTrend | 2 | 17.59 µs | 9.05 µs | 1.94× |
| 342 Acceleration Bands | 3 | 18.37 µs | 7.87 µs | 2.33× |
| 346 Bollinger Bands | 3 | 16.71 µs | 8.61 µs | 1.94× |
| 353 Donchian Channel (Price Channel) | 3 | 11.08 µs | 8.45 µs | 1.31× |
| 361 Keltner Channel | 3 | 23.05 µs | 7.84 µs | 2.94× |
| 364 Moving Average Envelope | 3 | 11.80 µs | 5.38 µs | 2.20× |
| 385 Klinger Volume Oscillator | 2 | 35.03 µs | 17.54 µs | 2.00× |
| 416 Central Pivot Range | 3 | 14.83 µs | 6.22 µs | 2.38× |
| 436 Williams Fractals | 2 | 18.16 µs | 8.95 µs | 2.03× |
| 438 Zig Zag | 3 | 22.72 µs | 9.02 µs | 2.52× |
| 465 Time Price Opportunity Profile | 34 | 6824.11 µs | 872.70 µs | 7.82× |
| 469 Volume Profile | 34 | 6962.19 µs | 841.50 µs | 8.27× |
| 522 Heikin-Ashi | 4 | 19.47 µs | 5.83 µs | 3.34× |
| 715 Rolling Extreme Indices | 2 | 28.06 µs | 7.96 µs | 3.52× |
| 716 Rolling Minimum and Maximum | 2 | 27.59 µs | 6.97 µs | 3.96× |

## Hemograph redraws

Every output is selected individually. For visible outputs each row summarizes 11 redraws per output from selection to the next animation frame callback. The measurements include input checks and canvas commands. They exclude screen presentation. Chromium runs without the frame limit. These are separate runs and system load varies.

| Run | Visible | Median | p95 | Sum of medians |
|---|---:|---:|---:|---:|
| Previous | 1701 | 1.30 ms | 2.90 ms | 2.42 s |
| Recompute | 1701 | 3.50 ms | 6.60 ms | 6.45 s |
| Unchanged inputs | 1701 | 2.90 ms | 5.80 ms | 5.32 s |

Shorter canvas paths retain every vertex and gap. The panel reuses buffers and checks inputs before reusing a result. Both runs include inverse sine and cosine with bounded inputs. No TA-Lib chart renderer was timed.

### Alternating chart comparison

Two visible Hemograph frames ran side by side in one Chromium session. The frames used identical production chart code, viewport dimensions and data. Only the study Wasm differed. Each selection alternated order across 11 paired redraws with forced calculations. Both builds displayed the same labels and values. The shared selection includes all lines of each study, including any extra companions calculated separately. [Every paired sample](chart-ab.json)

| Selection | Count | Prior median | Current median | Prior p95 | Current p95 | Prior / current summed time |
|---|---:|---:|---:|---:|---:|---:|
| Individual outputs | 1701 | 1.20 ms | 0.80 ms | 3.50 ms | 2.30 ms | 1.542× |
| All lines of shared studies | 29 | 1.00 ms | 0.70 ms | 11.70 ms | 7.80 ms | 1.283× |

The two-frame run controls for time-varying load better than separate sessions. It also has different browser rendering overhead. Small differences are inconclusive.

## Numerical limits

Both mapped runs passed 26,235,424 comparisons in total under existing tolerances. Regression against the previous release passed 17,886,015 comparisons. [Rolling statistics](rolling-check.json) passed another 1,633,632 checks against TA-Lib, including long flat and large-offset series.

Raw review still flags 146 studies. [Contract checks](contract-review.csv) verify 101 probes under explicit library conventions. These include 45 comparisons with 44 separately callable [alternate outputs](bench/sourceVariants.md). Their [Wasm timings](variant-times.json) cover 512 and 4,096 bars and are separate from the chart catalog. Agreement with an alternate output does not imply the default matches it.

Of the [113 prior findings](review-changes.csv), 98 studies remain open in [study review](study-review.csv). [Raw alias review](alias-review.csv) retains differences. Further concerns include derived-only outputs, infinity at zero losses, historical revisions, an unstable optional variant and the source CDF approximation in study 644.
