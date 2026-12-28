export interface Bar {
  /** Unix seconds, strictly increasing. */
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
  period?: number
  weight?: number
  anchor?: number
}
export interface Study {
  readonly id: number
  readonly name: string
  readonly outputs: readonly string[]
  readonly inputs: readonly string[]
  /** Study IDs 800–881. First valid zero-based index as a function of period p. */
  readonly firstValid?: string
  readonly description?: string
  readonly verification: readonly string[]
}
export const studioChoices: {
  readonly inputFilters: readonly ('Price' | 'Median' | 'Kalman' | 'Hull' | 'Adaptive' | 'Exponential' | 'Weighted' | 'Double exponential' | 'Midrange' | 'Upper quartile' | 'Lower quartile')[]
  readonly centers: readonly ('Kalman filter' | 'Hull moving average' | 'Kaufman adaptive average' | 'Triple EMA' | 'Zero-lag EMA' | 'Wilder average' | 'Triangular average' | 'Gaussian average' | 'Arnaud Legoux average' | 'Sine-weighted average' | 'Rolling median' | 'Midrange' | 'Trimmed mean' | 'Regression endpoint' | 'Simple average' | 'Exponential average' | 'Weighted average' | 'Double EMA')[]
  readonly spreads: readonly ('Line' | 'Deviation' | 'Mean absolute deviation' | 'Median absolute deviation' | 'Interquartile' | 'Interdecile' | 'Range' | 'Average move' | 'RMS move' | 'Largest move' | 'Downside' | 'Upside')[]
}
export interface StudioSettings {
  /** Integer from 2 to 500. Defaults to 20 for study 796. */
  period?: number
  /** Integer from 2 to 100. Defaults to 5. */
  smoothing?: number
  /** Multiplier from 0.1 to 10. Defaults to 2. */
  width?: number
}
export interface Options extends StudioSettings {
  id: number
  /** Zero-based output index. Defaults to 0. */
  output?: number
  /** Default 14 for existing studies. Maximum 512, or 1000 for 6, 9, 26, 37 and 346. Study 796 defaults to 20, maximum 500. */
  period?: number
  /** Study 796. Defaults to Price, Simple average and Deviation. */
  inputFilter?: typeof studioChoices.inputFilters[number]
  center?: typeof studioChoices.centers[number]
  spread?: typeof studioChoices.spreads[number]
  /** Study 346. Defaults to population. */
  deviation?: 'sample' | 'population'
  /** Study 142. Use full to leave the first period - 1 values missing. */
  warmup?: 'native' | 'full'
  /** Studies 798 and 799. Zero-based start inclusive, end exclusive. Defaults to all bars. */
  visibleRange?: { start: number, end: number }
}
export type StudioRecipe = Required<Pick<Options, 'period' | 'smoothing' | 'width' | 'inputFilter' | 'center' | 'spread'>> & { id: 796 }
export function studioPreset(name: string, settings?: StudioSettings): StudioRecipe
type PricePoint = { time: number, close: number }
type VolumePoint = { time: number, volume?: number | null }
type Series = Array<{ time: number, value?: number }>
export interface Hemolysis {
  calculate<T extends PricePoint>(bars: readonly T[], options: Options & { id: 796 | 798 | 799 }): Float64Array
  calculate<T extends VolumePoint>(bars: readonly T[], options: Options & { id: 797 }): Float64Array
  calculate<T extends Bar>(bars: readonly T[], options: Options): Float64Array
  series<T extends PricePoint>(bars: readonly T[], options: Options & { id: 796 | 798 | 799 }): Series
  series<T extends VolumePoint>(bars: readonly T[], options: Options & { id: 797 }): Series
  series<T extends Bar>(bars: readonly T[], options: Options): Series
}
export const catalog: readonly Study[]
/** Signal and comparison studies, preserving their catalog IDs. */
export const signalStudies: readonly Study[]
/** Additional numeric fields required on each bar beyond the base Bar fields. */
export function requiredInputs(id: number, output?: number): string[]
export function createHemolysis(): Promise<Hemolysis>
