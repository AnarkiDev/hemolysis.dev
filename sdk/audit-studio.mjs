// Optional offline compatibility check. Takes the Studio frontend directory,
// capture.mjs's market.json, and the installed SDK directory. Ships no data.
import { readFileSync as read } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const [frontend, capture, sdk] = process.argv.slice(2)
const { build } = createRequire(resolve(frontend, 'package.json'))('esbuild')
const legacy = await build({
  entryPoints: [resolve(frontend, 'src/lib/chartAnalysis/studies.ts')],
  loader: { '.wasm': 'dataurl' }, bundle: true, write: false, format: 'esm'
})
const ref = await import('data:text/javascript;base64,' + Buffer.from(legacy.outputFiles[0].contents).toString('base64'))
const savgol = await build({
  entryPoints: [resolve(frontend, 'src/lib/math/savgolCore.ts')],
  bundle: true, write: false, format: 'esm'
})
const {getSavitzkyGolayCoefficients} = await import('data:text/javascript;base64,' + Buffer.from(savgol.outputFiles[0].contents).toString('base64'))
const { createHemolysis, studioPreset } = await import(pathToFileURL(resolve(sdk, 'index.js')))
const engine = await createHemolysis()
const bars = JSON.parse(read(capture)).main.map(b => ({ ...b, time: Date.parse(b.date) / 1000 }))
const revised = bars.slice()
const last = bars.at(-1)
revised[revised.length-1] = { ...last, close: last.close * 1.01, volume: last.volume + 7 }
assert.equal(ref.studies.length, 2376)
let comparisons = 0, maxRelative = 0, cases = 0
function check(actual, expected, label) {
  assert.equal(actual.length, expected.length)
  for (let i=0; i<actual.length; i++) {
    const a=actual[i], b=expected[i]
    if (Number.isNaN(b) && Number.isNaN(a)) continue
    const err = Math.abs(a-b) / (1 + Math.abs(b))
    if (!(err <= 1e-8)) throw Error(label + ' at ' + i + ' received ' + a + ', expected ' + b)
    maxRelative = Math.max(err, maxRelative)
  }
  comparisons += actual.length
}
for (const data of [bars,revised]) {
  const close = data.map(b=>b.close)
  const visibleRange = { start: data.length-60, end: data.length-13 }
  for (const period of [7,20,50]) {
    const t = performance.now()
    for (const { id } of ref.studies) {
      const settings = { period, smoothing: 5, width: 2 }
      const recipe = studioPreset(id, settings)
      const lines = ref.studyLines(close, { id, ...settings })
      assert.equal(lines.length, recipe.spread === 'Line' ? 1 : 3)
      for (const [output, line] of lines.entries()) {
        const actual = engine.calculate(data, { ...recipe, output, visibleRange })
        check(actual, line.data, id + ' / ' + period + ' / ' + output)
      }
      cases++
    }
    console.log(data === bars ? 'original' : 'revised', period, '2376 presets passed in', Math.round(performance.now()-t), 'ms including reference')
  }
  for (const range of [{start:0,end:data.length},visibleRange]) {
    const {start,end} = range
    const input = close.slice(start,end)
    const {line,residual} = ref.regressionOverlay(input)
    const expected = [line,line.map(v=>v+2*residual),line.map(v=>v-2*residual),ref.classicLine(input,'mean',0)]
    for (const [i,values] of expected.entries()) {
      const all = new Float64Array(close.length).fill(NaN)
      all.set(values,start)
      check(engine.calculate(data,{id:i===3?799:798, output:i%3,visibleRange:range}),all,'visible '+i)
    }
  }
  check(engine.calculate(data,{id:797}),data.map(b=>b.volume),'volume')
  for (const period of [5,7,9,11,15]) {
    const expected = ref.classicLine(close,'savgol',period,getSavitzkyGolayCoefficients(period))
    check(engine.calculate(data,{id:142,period,warmup:'full'}),expected,'Savitzky–Golay '+period)
  }
  for (const period of [2,20,512,513,1000]) {
    const {middle,spread} = ref.bollinger(close,period)
    for (const output of [0,1,2,3]) {
      const expected = middle.map((v,i)=>i+1<period ? NaN : output===3 ? spread[i] : v+(1-output)*2*spread[i])
      check(engine.calculate(data,{id:346,period,output,deviation:'sample'}),expected,'sample bands '+output)
    }
    for (const [kind,id] of [['sma',26],['ema',9],['wma',37],['dema',6]]) {
      check(engine.calculate(data,{id,period}),ref.classicLine(close,kind,period),kind+' '+period)
    }
  }
}
console.log({bars:bars.length,cases,comparisons,maxRelative})
