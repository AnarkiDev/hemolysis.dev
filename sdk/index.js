import { wasm, studies, fields } from './engine.js'

import { parameters } from './options.js'
export { studioChoices, studioPreset } from './options.js'

export const catalog = Object.freeze(studies.map(study => {
  for (const list of [study.inputs, study.outputs, study.verification]) Object.freeze(list)
  return Object.freeze(study)
}))

// The original signal category is contiguous but the Studio studies sit
// between it and the new rules. Keep every previously assigned ID intact.
export const signalStudies = Object.freeze(catalog.filter(({id}) =>
  (id >= 694 && id <= 711) || (id >= 800 && id <= 881)))

// A subset of the outputs of these studies can run without the other feeds.
const perOutput = {
  479: [['bidQty', 'askQty']],
  488: [[]],
  495: [['longLiq'], ['shortLiq']]
}

export function requiredInputs(id, output = 0) {
  const study = Number.isInteger(id) && catalog[id - 1]
  if (!study) throw new RangeError('Unknown Hemolysis study ID ' + id)
  if (!Number.isInteger(output) || output < 0 || output >= study.outputs.length)
    throw new RangeError('Unknown output ' + output + ' for study ' + id)
  return [...(perOutput[id]?.[output] ?? study.inputs)]
}

const base = ['open', 'high', 'low', 'close', 'volume', 'time']
const optional = ['period', 'weight', 'anchor']

export async function createHemolysis() {
  const bytes = Uint8Array.from(atob(wasm), c => c.charCodeAt(0))
  const { instance } = await WebAssembly.instantiate(bytes)
  const e = instance.exports
  e.__wasm_call_ctors?.()

  function calculate(bars, options) {
    const { id, output = 0 } = options
    const extra = requiredInputs(id, output)
    if (!Array.isArray(bars)) throw new TypeError('Expected an array of bars')
    const n = bars.length
    const { period, args } = parameters(options, n)
    const single = id >= 796 && id <= 799
    const columns = single ? 1 : fields.length
    if (!n) return new Float64Array()
    const size = (columns + 1) * n * 8
    if (size > 0x7fffffff) throw new RangeError('History too large')
    const ptr = e.blood_alloc(size, 16)
    if (!ptr) throw new Error('Insufficient memory for this history')
    try {
      // The Blood ABI takes one contiguous column per field, in Float64.
      const input = new Float64Array(e.memory.buffer, ptr, n * columns)
      if (single) {
        const key = id === 797 ? 'volume' : 'close'
        for (let i = 0; i < n; i++) {
          const time = bars[i]?.time
          if (!Number.isFinite(time) || time < 0 || time >= 1e11 || (i && time <= bars[i - 1].time))
            throw new RangeError('Use increasing Unix seconds at bar ' + i)
          const value = bars[i][key]
          if (id === 797 && (value == null || Number.isNaN(value))) input[i] = NaN
          else if (Number.isFinite(value)) input[i] = value
          else throw new TypeError('Expected finite ' + key + ' at bar ' + i)
        }
      } else {
        input.fill(0)
        for (const key of [...base, ...extra, ...optional]) {
          const offset = fields.indexOf(key === 'time' ? 'seconds' : key) * n
          for (let i = 0; i < n; i++) {
            let value = bars[i]?.[key]
            if (value === undefined && optional.includes(key))
              value = key === 'period' ? period : key === 'weight' ? 1 : 0
            if (!Number.isFinite(value))
              throw new TypeError('Expected finite ' + key + ' at bar ' + i)
            if (key === 'time' && (value < 0 || value >= 1e11 || (i && value <= input[offset + i - 1])))
              throw new RangeError('Use increasing Unix seconds at bar ' + i)
            input[offset + i] = value
          }
        }
      }
      const result = ptr + input.byteLength
      const ok = id >= 800
        ? e.hemolysis_signal(id, output, period, ptr, input.length, result, n)
        : args
        ? e.hemolysis_studio(id, output, period, ...args, ptr, input.length, result, n)
        : e.hemolysis_output(id, output, period, ptr, input.length, result, n)
      if (!ok)
        throw new Error('Could not calculate study ' + id + ', output ' + output)
      // Memory may grow during a calculation. Return a detached copy for each chart.
      return new Float64Array(e.memory.buffer, result, n).slice()
    } finally {
      e.blood_free(ptr, size)
    }
  }

  function series(bars, options) {
    const values = calculate(bars, options)
    return bars.map(({time}, i) => Number.isFinite(values[i]) ? {time, value: values[i]} : {time})
  }
  return { calculate, series }
}
