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

test('the installed SDK matches its tracked implementation and preserves prior outputs on the regression fixture', async () => {
  for (const name of ['index.js','options.js','index.d.ts','README.md','package.json'])
    assert.deepEqual(readFileSync(join(dir,'package',name)),readFileSync('sdk/'+name))
  assert.equal(catalog.length,881)
  assert.equal(catalog.flatMap(s=>s.outputs).length,1791)
  const rows = sample.slice(0,512).map(({time,...rest})=>({
    ...rest, time:1700000000+time*3600, benchmark:0.6+time/5000, period:14, weight:1, anchor:0,
    advances:12, declines:8, upVol:100, downVol:80, highs:5, lows:4, bullish:10, universe:20,
    above:8, upticks:8, downticks:10, bid:rest.close-0.01, ask:rest.close+0.01, bidQty:15,
    askQty:11, buy:70, funding:0.001, oi:800, spot:rest.close, mark:rest.close,
    futures:rest.close+0.005, reserves:900, longLiq:11, shortLiq:10, longs:12, shorts:10,
    sell:45, bucket:400, bidDepth2:44, askDepth2:47
  }))
  for (const [version, studies, count] of [['0.1.0',795,1701], ['0.2.0',799,1709], ['0.2.1',799,1709], ['0.3.0',881,1791]]) {
    const previous = await load(unpack('public/releases/hemolysis-'+version+'.tgz'))
    const old = await previous.createHemolysis()
    assert.deepEqual(catalog.slice(0,studies),previous.catalog)
    let checked = 0
    for (const {id,outputs} of previous.catalog) {
      for (const output of outputs.keys()) {
        const options = {id,output}
        const actual = h.calculate(rows,options)
        const expected = old.calculate(rows,options)
        if ((version === '0.1.0' || version === '0.2.0') && id === 141 && output === 0) {
          // The old recursion is accurate on this low-price fixture.
          assert.equal(actual.length, expected.length)
          assert.ok(actual.every((v,i) => Math.abs(v-expected[i]) < 1e-10))
        } else {
          assert.deepEqual(actual,expected,version+' '+id+'/'+output)
        }
        checked++
      }
    }
    assert.equal(checked,count)
  }
})

test('RLS retains its discounted 16-lag fit across price scales and chart updates', async () => {
  // Synthetic series. Checkpoints from 60-digit decimal RLS, independently
  // checked by SVD of the weighted lag matrix augmented with the decaying prior.
  const indices = [17,32,33,34,100,256,495,511]
  const cases = [
    [100, [100285.04943048499,104051.38562683476,101767.25243122937,102133.87843278385,
      101698.19180660986,102216.5048532983,101646.06660288243,102105.45109085577]],
    [100000000, [0.09459160770913091,0.10141624151853383,0.10152169693258893,0.10152436747130883,
      0.10172420765377851,0.10217860558657293,0.10181886780304418,0.10179521761631935]]
  ]
  const options = {id:141, output:0, period:14}
  for (const [scale,expected] of cases) {
    const rows = Array.from({length:512}, (_,i) => {
      const close = (10000000+(i*7919+i*i*33521)%310001)/scale
      return {time:i, open:close, high:close, low:close, close, volume:1}
    })
    const fresh = await createHemolysis()
    const result = fresh.calculate(rows,options)
    assert.equal(result.length, rows.length)
    assert.ok(result.every(Number.isFinite))
    assert.deepEqual([...result.slice(0,16)],rows.slice(0,16).map(r=>r.close))
    assert.equal(result[16],0)
    indices.forEach((i,k) => assert.ok(Math.abs(result[i]-expected[k]) <= 1e-8*(1+Math.abs(expected[k])),
      'RLS scale '+scale+' at bar '+i+' got '+result[i]+' expected '+expected[k]))
    for (const period of [2,14,16,50,512])
      assert.deepEqual(h.calculate(rows,{...options, period}),result)
    for (const n of [1,15,16,17,34,511])
      assert.deepEqual(h.calculate(rows.slice(0,n),options),result.slice(0,n))
    const revised = rows.slice(0,34)
    revised[33] = {...revised[33],close:0,low:0}
    assert.deepEqual(h.series(revised,options),revised.map(({time},i)=>({time,value:result[i]})))
  }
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
