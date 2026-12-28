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
  readonly verification: readonly string[]
}
export interface Options {
  id: number
  /** Zero-based output index. Defaults to 0. */
  output?: number
  /** Integer from 2 to 512. Defaults to 14. */
  period?: number
}
export interface Hemolysis {
  calculate<T extends Bar>(bars: readonly T[], options: Options): Float64Array
  series<T extends Bar>(bars: readonly T[], options: Options): Array<{ time: number, value?: number }>
}
export const catalog: readonly Study[]
/** Additional numeric fields required on each bar beyond the base Bar fields. */
export function requiredInputs(id: number, output?: number): string[]
export function createHemolysis(): Promise<Hemolysis>
