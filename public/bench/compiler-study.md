# Blood compiler experiments

The input for this investigation was the pre-swarm Blood 0.0.24 Wasm release `a06a5029d3cac76fc70325854b19dc28adb0d7c55d062f8b5db1d7616cbde8e2` on Apple M5 Pro. These results describe that release only. The comparison used the 257 TA-Lib pairs available at the time, covering 312 output channels. Each sweep alternated candidate and baseline order within each function for 11 batches of 16 calls on 4,096 preloaded bars. Each reported speedup divides the sum of baseline function medians by the sum of candidate medians. These are compiler comparisons within Blood.

| Candidate against release -O3 | Speedups on three sweeps | Functions faster out of 257 |
|---|---|---|
| Wasm thin LTO | Identical file SHA-256 | — |
| Wasm full LTO | 0.936×, 0.936×, 0.938× | 105, 99, 111 |
| Wasm full LTO plus LLVM inlining experiment | 1.015×, 1.020×, 1.021× | 126, 128, 137 |
| Native PGO | 1.021×, 1.022×, 1.019× | 124, 115, 117 |

The Wasm experiments passed exact equality for 1,277,952 values per sweep, including gaps and the sign of zero. Native PGO passed byte equality on the same calls. The PGO training set was the measured workload. This favorable case still regressed a majority of functions and left 313 functions unprofiled. The native control does not ship in Hemograph.

The standard build already enabled SIMD128. Disassembly via `xcrun llvm-objdump -d` found 943 f64x2 instructions including 157 multiplies and 129 additions. Full LTO cut the module from 1,159,254 to 1,096,669 bytes but increased calculation time. Raising the linker inlining threshold to 850 produced a 1,451,488-byte module. The inlining repeats all had SHA-256 `65b89c14c30650716f2ac06c1e309b57f66d197357ace0ef760f736a5393814b`. This was a single distinct binary across the repeats. No relaxed floating-point flags were used.

Keep the standard optimization level. The small aggregate wins do not justify the size increase or a profile tied to one workload. The repeatable comparison below uses the current pair list and can include more functions than the historical experiment. Use the same sources and toolchain for both builds, with the linker environment from build.sh, after generating the paired inputs.

```sh
blood build studies.output --release --opt 3 --lto full --target wasm32-unknown-unknown --emit cdylib -o .refs/full.wasm
node bench/compiler-check.mjs studies.wasm .refs/full.wasm
```

The per-function results are written to `.refs/compiler-check.json`. Set COMPILE_REPORT to a distinct file for each run.

## Current build

The [O2](../compiler-2.json), [Os](../compiler-s.json) and [Oz](../compiler-z.json) comparisons cover all 259 functions, including bounded inverse trigonometric inputs. Each produced 1,286,144 identical values under Object.is. See the [release measurements](../performance.md#compiler-comparison) for individual win counts and total time ratios. The release retains O3, which gave the lowest sum of function medians. The installed compiler is unchanged. Run `sh bench/compiler-size.sh` after building the release and preparing the paired fixture to reproduce the experiment.
