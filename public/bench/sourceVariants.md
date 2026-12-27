# Alternate reference outputs

Use `hemolysis_source(code, component, period, x, y)` with the same 40 column-major inputs, slice lengths and return convention as `hemolysis_output`. These components reproduce the pinned library options used by the alias runners on finite OHLCV bars. They are separate from the 1,701 standard chart outputs. The comparison period is 14. The API accepts periods 2 through 512.

| Study | Source | Components starting at 0 |
| --- | --- | --- |
| 242, 243 | Pandas TA Classic | DMP, DMN for ADX and ADXR |
| 243 | Wickra | Component 2 gives ADXR from a full Wilder seed and a period of ADX history |
| 248, 256, 257, 259, 260 | Wickra | DX, minus DI, minus DM, plus DI and plus DM respectively. All start with a full period of changes. |
| 253 | Pandas TA Classic | Tenkan 9, Kijun 26, projected A, projected B (52), Chikou. Both projections shift forward 26 bars. Chikou shifts close back 26 bars and **uses future data**. Use component 4 for historical display only. |
| 287 | Pandas TA Classic | SuperTrend long and short stops, multiplier 3 |
| 310 | Wickra | Mean range of up to period completed UTC days |
| 311, 323 | Wickra | ATR and NATR seeded with the first bar's high minus low |
| 332 | Wickra, QuanTAlib | True range including the first bar's high minus low |
| 346 | Pandas TA Classic | Bollinger percentage bandwidth and fractional position, two deviations |
| 361 | Pandas TA Classic | Lower and upper EMA Keltner bands with two times EMA of true range |
| 416 | Pandas TA Classic | Prior bar classic CPR TC, BC, R1, R2, S1, S2, signed width, width percent, width class, position |
| 432 | Wickra | Pivot reversal using period bars on each side |
| 463 | Wickra | Single prints, ten profile bins |
| 467 | Wickra | Nearest untouched POC, period bars per session and ten bins |
| 470 | Wickra | Profile shape, ten bins |
| 531 | Wickra | Break direction after period lines |
| 559 | Pandas TA Classic | Doji score against previous period mean range, factor 10 and scale 100 |
| 634 | Wickra | Rolling maximum drawdown of **simple returns** as supplied by the generic runner. Only positive peaks count. This is not equity drawdown. |
| 662 | Wickra | Beta of paired log returns using the benchmark as independent variable |
| 679 | Wickra | Percentile rank in the inclusive trailing window, with half weight for ties |

Run `python3 bench/review.py "$holdout"` after building both reference fixtures with the same Wasm. Review `results/contract-review.csv` alongside the original `results/alias-review.csv`. The alternate API has its own channel numbers. Agreement with a named alternate component does not imply that the standard chart component agrees with that alias.
