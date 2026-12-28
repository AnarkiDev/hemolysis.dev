import { test, after } from 'node:test'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

function unpack(archive) {
  const dir = mkdtempSync(join(tmpdir(), 'hemolysis-test-'))
  after(() => rmSync(dir, {recursive:true, force:true}))
  execFileSync('tar', ['-xzf', archive, '-C', dir])
  return dir
}
const load = dir => import(pathToFileURL(join(dir,'package/index.js')))
const dir = unpack('public/latest.tgz')
const { createHemolysis, catalog, studioChoices, studioPreset } = await load(dir)
const h = await createHemolysis()
const sample = Array.from({length:2100}, (_, time) => {
  const close = 0.5 + 0.1*Math.sin(time/13) + (time%17)/100
  return {time, open:close-0.01, high:close+0.02, low:close-0.03, close, volume:100+time}
})
const points = (...prices) => prices.map((close,time) => ({time,close}))
const values = (rows,options) => Array.from(h.calculate(rows,options))

test('the installed SDK matches its tracked implementation and preserves 0.1.0', async () => {
  for (const name of ['index.js','options.js','index.d.ts','README.md','package.json'])
    assert.deepEqual(readFileSync(join(dir,'package',name)),readFileSync('sdk/'+name))
  const previous = await load(unpack('public/releases/hemolysis-0.1.0.tgz'))
  const old = await previous.createHemolysis()
  assert.deepEqual(catalog.slice(0,795),previous.catalog)
  assert.equal(catalog.length,799)
  assert.equal(catalog.flatMap(s=>s.outputs).length,1709)
  const rows = sample.slice(0,512).map(({time,...rest})=>({
    ...rest, time:1700000000+time*3600, benchmark:0.6+time/5000, period:14, weight:1, anchor:0,
    advances:12, declines:8, upVol:100, downVol:80, highs:5, lows:4, bullish:10, universe:20,
    above:8, upticks:8, downticks:10, bid:rest.close-0.01, ask:rest.close+0.01, bidQty:15,
    askQty:11, buy:70, funding:0.001, oi:800, spot:rest.close, mark:rest.close,
    futures:rest.close+0.005, reserves:900, longLiq:11, shortLiq:10, longs:12, shorts:10,
    sell:45, bucket:400, bidDepth2:44, askDepth2:47
  }))
  let checked=0
  for (const {id,outputs} of previous.catalog) {
    for (const output of outputs.keys()) {
      const options = {id,output}
      assert.deepEqual(h.calculate(rows,options),old.calculate(rows,options),id+'/'+output)
      checked++
    }
  }
  assert.equal(checked,1701)
})

test('all saved recipe names resolve with stable output order', () => {
  const names = new Set()
  for (const input of studioChoices.inputFilters)
    for (const center of studioChoices.centers)
      for (const spread of studioChoices.spreads) {
        const name = center + (input==='Price'?'':' · '+input+' input') + (spread==='Line'?'':' · '+spread+' bands')
        names.add(name)
        const options = studioPreset(name)
        assert.deepEqual(options,{id:796,inputFilter:input,center,spread,period:20,smoothing:5,width:2})
        const [middle,upper,lower]=[0,1,2].map(output=>h.calculate(sample.slice(0,25),{...options,output}))
        assert.ok(middle.every(Number.isFinite))
        for (let i=0;i<25;i++) {
          if (i<19 || spread==='Line') assert.ok(Number.isNaN(upper[i]) && Number.isNaN(lower[i]))
          else assert.ok(upper[i]>=middle[i] && lower[i]<=middle[i] && Math.abs(upper[i]+lower[i]-2*middle[i])<1e-12)
        }
      }
  assert.equal(names.size,2376)
  assert.throws(()=>studioPreset('Unknown line'),RangeError)
  assert.throws(()=>studioPreset('Rolling median · Price input'),RangeError)
})

test('filtered input determines spread independently of the center', () => {
  const rows=points(1,3,5,7)
  const p=studioPreset('Weighted average · Median input · Range bands',{period:3,smoothing:2,width:1.5})
  const center=values(rows,p)
  assert.deepEqual(center,[1,8/5,17/6,28/6])
  assert.deepEqual(values(rows,{...p,output:1}),[NaN,NaN,17/6+2.25,28/6+3])
  assert.deepEqual(values(rows,{...p,output:2}),[NaN,NaN,17/6-2.25,28/6-3])
  const max=studioPreset('Rolling median · Upper quartile input · Median absolute deviation bands',
    {period:500,smoothing:100,width:10})
  assert.equal(h.calculate(sample,{...max,output:2}).findIndex(Number.isFinite),499)
  for (const invalid of [{period:501},{period:1},{smoothing:101},{smoothing:1},{width:0},{width:11},{width:NaN},
    {center:'Invalid'},{spread:'Invalid'},{inputFilter:'Invalid'},{output:3}])
    assert.throws(()=>h.calculate(rows,{...p,...invalid}),RangeError)
})

test('raw volume keeps zeros and gaps', () => {
  const rows=[{time:0,volume:0},{time:1},{time:2,volume:null},{time:3,volume:NaN},{time:4,volume:1.25}]
  assert.deepEqual(values(rows,{id:797}),[0,NaN,NaN,NaN,1.25])
  assert.deepEqual(h.series(rows,{id:797}),[{time:0,value:0},{time:1},{time:2},{time:3},{time:4,value:1.25}])
})

test('only visible overlays reset when panning, with no window length cap', () => {
  const rows=points(1000,1,4,1,-1000)
  const visibleRange={start:1,end:4}
  for (const [output,level] of [2,2+2*Math.sqrt(6),2-2*Math.sqrt(6)].entries()) {
    assert.deepEqual(values(rows,{id:798,output,visibleRange}),[NaN,level,level,level,NaN])
  }
  assert.deepEqual(values(rows,{id:799,visibleRange}),[NaN,2,2,2,NaN])
  for (const id of [798,799]) {
    assert.deepEqual(values(rows,{id,visibleRange:{start:0,end:0}}),rows.map(()=>NaN))
    assert.deepEqual(values(points(10),{id}),[10])
    assert.throws(()=>h.calculate(rows,{id,visibleRange:{start:4,end:3}}),RangeError)
    assert.equal(h.calculate(sample,{id}).filter(Number.isFinite).length,2100)
  }
  assert.deepEqual(values(rows,{id:796,visibleRange}),values(rows,{id:796}))
})

test('opt-in sample bands, full-window Savitzky–Golay, and 1000-bar lookbacks', () => {
  const rows = [1,2,3].map((close,i)=>({...sample[i],close}))
  for (const [output,v] of [4,2,0,1].entries())
    assert.deepEqual(values(rows,{id:346,deviation:'sample',period:3,output}),[NaN,NaN,v])
  for (const period of [5,7,9,11,15]) {
    const native=h.calculate(sample,{id:142,period})
    const full=h.calculate(sample,{id:142,period,warmup:'full'})
    assert.ok(full.slice(0,period-1).every(Number.isNaN))
    assert.deepEqual(full.slice(period-1),native.slice(period-1))
  }
  for(const id of [6,9,26,37,346]) {
    for (const output of catalog[id-1].outputs.keys())
      assert.ok(Number.isFinite(h.calculate(sample,{id,output,period:1000}).at(-1)))
    assert.throws(()=>h.calculate(sample,{id,period:1001}),RangeError)
  }
  assert.throws(()=>h.calculate(sample,{id:173,period:513}),RangeError)
})
