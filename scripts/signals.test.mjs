import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { signals } from '../sdk/signals.mjs'

const dir = mkdtempSync(join(tmpdir(), 'hemolysis-signals-'))
after(() => rmSync(dir, {recursive:true,force:true}))
execFileSync('tar',['-xzf','public/latest.tgz','-C',dir])
const { createHemolysis, catalog, signalStudies, requiredInputs } =
  await import(pathToFileURL(join(dir,'package/index.js')))
const engine = await createHemolysis()
const options = (id,period) => ({id, period, output:0})
const {min,max,abs,sign,sqrt} = Math
const sum = a => a.reduce((x,y)=>x+y,0)
const mean = a => sum(a)/a.length
const cross = (a,b) => a*b<0 ? sign(b) : 0
const turn = (a,b) => b && sign(a)!==sign(b) ? sign(b) : 0
const either = (a,b) => Number(a)-Number(b)
const inside = (x,l,h) => x>l && x<h
const beyond = (x,l,h) => either(x>h,x<l)
const extent = r => r.high-r.low
const size = r => abs(r.close-r.open)
const mid = r => (r.high+r.low)/2
const tr = (r,prev) => max(extent(r),abs(r.high-prev.close),abs(r.low-prev.close))
const diffs = a => a.slice(1).map((v,i)=>v-a[i])
const stairs = (a,b,c) => either(a<b&&b<c,a>b&&b>c)

// Separate batch oracle for tests only. Evaluate all rules on a candle from
// slices of raw OHLCV. No SDK indicators or WebAssembly intermediate values.
function reference(bars,i,p) {
  const r=bars[i], q=bars[i-1]??r, t=bars[i-2]??r
  const {open:o,high:h,low:l,close:c,volume:v}=r
  const {high:H,low:L,close:C,volume:V}=q
  const d=c-C, a=C-t.close, span=h-l, body=c-o
  const gap=beyond(o,L,H)
  const overlap=min(h,H)-max(l,L)
  const nested=H<t.high && L>t.low
  const chain=stairs(t.close,C,c)
  const seq=stairs(t.volume,V,v)
  const prior=bars.slice(max(0,i-p),i)
  const closes=prior.map(b=>b.close), volumes=prior.map(b=>b.volume)
  const top=max(...prior.map(b=>b.high)), bottom=min(...prior.map(b=>b.low))
  const high=max(...closes), low=min(...closes)
  const m=mean(closes), vol=mean(volumes), ranges=prior.map(extent)
  const sigma=sqrt(mean(closes.map(x=>(x-m)**2)))
  const weighted=closes.map((x,j)=>x*(j+1))
  const vw=sum(closes.map((x,j)=>x*volumes[j]))/sum(volumes)
  const slope=sum(closes.map((x,j)=>(x-m)*(j-(p-1)/2)))*12/(p*(p*p-1))
  const trueRanges=prior.map((b,j)=>tr(b,bars[i-p+j-1]??b))
  const current=bars.slice(max(0,i-p+1),i+1)
  const steps=diffs([...closes,c])
  const priorSteps=diffs([bars[i-p-1]?.close,...closes])
  const changes=priorSteps.map(abs)
  const net=c-closes[0]
  const momentum=C-bars[i-p-1]?.close
  const earlier=t.close-bars[i-p-2]?.close
  const count=(arr,s)=>arr.filter(x=>sign(x)===s).length
  const flow=sum(steps.map((x,j)=>current[j].volume*sign(x)))
  const pressure=sum(current.map(b=>extent(b) ? b.volume*((b.close-b.low)-(b.high-b.close))/extent(b) : 0))
  const breakSide=beyond(c,bottom,top)
  const rules=[
    // 800
    gap, either(l>H,h<L), either(gap<0&&h>=C,gap>0&&l<=C),
    gap*Number(sign(body)===gap), inside(c,L,H)?-gap:0,
    cross(o-C,c-C), cross(o-mid(q),c-mid(q)),
    o>=min(q.open,C)&&o<=max(q.open,C)?beyond(c,min(q.open,C),max(q.open,C)):0,
    inside(c,L,H)?either(l<L,h>H):0, h>H&&l<L?beyond(c,L,H):0,
    // 810
    either(h>H&&l>L,h<H&&l<L), h>H&&l<L, size(r)>size(q)*2?sign(body):0, size(r)<size(q)/2,
    either(c===h,c===l), either(min(o,c)>mid(r),max(o,c)<mid(r)),
    size(r)>=0.75*span?sign(body):0, either(c>=h-span/4,c<=l+span/4),
    (mid(r)-mid(q))*d<0?sign(d):0, overlap>0&&overlap<min(span,extent(q))/2?sign(mid(r)-mid(q)):0,
    // 820
    either(L<min(l,t.low),H>max(h,t.high)), nested?beyond(c,t.low,t.high):0,
    H>t.high&&L<t.low?beyond(c,L,H):0,
    stairs(t.high,H,h)===stairs(t.low,L,l)?stairs(t.high,H,h):0,
    cross(a,c-t.close), abs(d)>abs(a)?chain:0, abs(d)<abs(a)?chain:0,
    inside(c,t.low,t.high)?-beyond(C,t.low,t.high):0,
    either(min(C,c)>t.high&&l<=t.high,max(C,c)<t.low&&h>=t.low), nested&&l>L&&h<H,
    // 830
    breakSide, inside(c,bottom,top)?either(l<bottom,h>top):0, beyond(o,bottom,top),
    cross(o-(top+bottom)/2,c-(top+bottom)/2),
    !breakSide?either((c-bottom)*5>=4*(top-bottom),(c-bottom)*5<=top-bottom):0,
    h>top&&l<bottom, beyond(o,low,high)===0?beyond(c,low,high):0,
    inside(c,low,high)?-beyond(o,low,high):0, v>vol?breakSide:0, span<extent(q)?breakSide:0,
    // 840
    cross(o-m,c-m), l<=m&&h>=m?either(min(o,c)>m,max(o,c)<m):0, either(l>m,h<m),
    turn(C-m,c-mean(current.map(b=>b.close))),
    turn(mean(closes.slice(-Math.floor(p/2)))-m,
      mean(current.slice(-Math.floor(p/2)).map(b=>b.close))-mean(current.map(b=>b.close))),
    beyond(c,m-2*sigma,m+2*sigma), inside(c,m-2*sigma,m+2*sigma)?-beyond(o,m-2*sigma,m+2*sigma):0,
    ...[sum(weighted)/(p*(p+1)/2),vw,m+slope*(p+1)/2].map(x=>cross(o-x,c-x)),
    // 850
    span>max(...ranges),span<min(...ranges),size(r)>max(...prior.map(size))?sign(body):0,
    span>mean(ranges)*2,span<mean(ranges)/2,tr(r,q)>mean(trueRanges)*2,tr(r,q)<mean(trueRanges)/2,
    stairs(extent(t),extent(q),span),size(r)/span>size(q)/extent(q)?sign(body):0,
    abs(d)>mean(ranges)?sign(d):0,
    // 860
    v>max(...volumes),v<min(...volumes),v>vol*2,v<vol/2,
    turn(V-vol,v-mean(current.map(b=>b.volume))),seq,
    V>max(v,t.volume)&&a*d<0?sign(d):0,
    (span-extent(q))*(v-V)<0?sign(v-V):0,seq===1?chain:0,seq===-1?chain:0,
    // 870
    turn(momentum,net),turn(momentum-earlier,net-momentum),
    either(count(steps,1)>p/2,count(steps,-1)>p/2),either(steps.every(x=>x>0),steps.every(x=>x<0)),
    abs(d)>max(...changes)?sign(d):0,abs(d)>mean(changes)*2?sign(d):0,
    count(priorSteps,-sign(d))>p/2?sign(d):0,sign(flow),flow*net<0?sign(net):0,
    sign(pressure),abs(net)>sum(steps.map(abs))*0.75?sign(net):0,
    (c-m)*(c-vw)<0?sign(c-m):0
  ]
  return rules.map(x=>Number(x)||0)
}

function fixture(n) {
  let seed=3832, last=10000
  function next(limit) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(seed*limit/4294967296)
  }
  return Array.from({length:n},(_,time)=>{
    const open=last+next(65)-32
    const close=last=open+next(41)-20
    const high=max(open,close)+next(20)
    const low=min(open,close)-next(20)
    return {time,open,high,low,close,volume:next(31)}
  })
}

test('100 signal studies have stable IDs, 106 outputs and descriptive rules',()=>{
  assert.equal(signalStudies.length,100)
  assert.equal(new Set(signalStudies.map(s=>s.name)).size,100)
  assert.equal(signalStudies.flatMap(s=>s.outputs).length,106)
  assert.deepEqual(signalStudies.slice(0,18),catalog.slice(693,711))
  assert.deepEqual(signalStudies.slice(18),signals)
  assert.deepEqual(catalog.slice(799),signals)
  assert.ok(Object.isFrozen(signalStudies))
  assert.ok(signals.every(s=>s.description && !requiredInputs(s.id).length))
  assert.throws(()=>engine.calculate([],{id:882}),RangeError)
  assert.throws(()=>engine.calculate([],{id:800,output:1}),RangeError)
  assert.throws(()=>engine.calculate([{time:0,close:1}],{id:800}),/open/)
})

test('all 82 signals match a batch oracle with gaps, ties and changes to the last bar',async()=>{
  const examples=fixture(2200)
  const seen=signals.map(()=>new Set())
  for(const [p,bars] of [[2,examples],[5,examples],[14,examples],[512,examples.slice(0,530)],
    [14,Array.from({length:40},(_,time)=>({time,open:12,high:12,low:12,close:12,volume:0}))]]) {
    const expected=bars.map((_,i)=>reference(bars,i,p))
    const fresh=await createHemolysis()
    for(const [k,s] of signals.entries()){
      const opts=options(s.id,p)
      const actual=engine.calculate(bars,opts)
      const start=Number(s.firstValid[0]==='p'?p+Number(s.firstValid.slice(1)):s.firstValid)
      assert.equal(actual.length,bars.length)
      for(let i=0;i<bars.length;i++){
        const value=i<start?NaN:expected[i][k]
        assert.equal(actual[i],value,s.id+' p='+p+' i='+i+' got '+actual[i]+' expected '+value)
        if(i>=start) seen[k].add(actual[i])
      }
      const n=Math.min(bars.length,start+11)
      assert.deepEqual(fresh.calculate(bars.slice(0,n),opts),actual.slice(0,n))
      const series=engine.series(bars.slice(0,n),opts)
      assert.deepEqual(series,bars.slice(0,n).map(({time},i)=>i<start?{time}:{time,value:actual[i]}))
      const revised=bars.slice(0,n)
      revised[n-1]={...revised[n-1],high:40000,close:40000,volume:90}
      assert.deepEqual(engine.calculate(revised,opts).slice(0,-1),actual.slice(0,n-1))
    }
  }
  for(const [k,s] of signals.entries())
    assert.deepEqual(seen[k],new Set(s.outputs[0]==='Flag'?[0,1]:[-1,0,1]),s.name)
})

test('the 82 rules have distinct histories and fractional flat bars stay neutral',()=>{
  const bars=fixture(3000)
  // Guarantee a full-channel traverse and an uninterrupted run of closes,
  // both of which can be absent in thousands of random candles.
  for(let i=0;i<16;i++){
    const close=bars.at(-1).close+1
    bars.push({time:bars.length,open:close-1,high:close+1,low:close-2,close,volume:10})
  }
  const close=bars.at(-1).close
  bars.push({time:bars.length,open:close,high:close+30,low:close-30,close,volume:20})
  const flat=bars.slice(0,100).map(({time})=>({time,open:0.1,high:0.1,low:0.1,close:0.1,volume:0.1}))
  const histories=new Set()
  for (const {id} of signals) {
    const values=engine.calculate(bars,options(id,14))
    assert.ok(values.slice(20).some(x=>x!==0),String(id))
    histories.add(values.slice(20).join(','))
    assert.ok(engine.calculate(flat,options(id,14)).slice(20).every(x=>x===0),String(id))
  }
  assert.equal(histories.size,82)
})

test('#817 includes decimal quarter closes but excludes even the next float toward the middle',()=>{
  const opts=options(817,14)
  const fixtures=[
    ['2016-02-19',24,24.19,23.95,24.01,141496800,-1],
    ['2010-03-29',117.17,117.53,116.69,117.32,134513500,1]
  ]
  for (const [date,open,high,low,close,volume,expected] of fixtures) {
    const time=Date.parse(date)/1000
    const bar={time,open,high,low,close,volume}
    assert.deepEqual(engine.series([bar],opts),[{time,value:expected}])
    const price=Float64Array.of(close)
    const bits=new BigUint64Array(price.buffer)
    bits[0]-=BigInt(expected)
    assert.equal(engine.calculate([{...bar,close:price[0]}],opts)[0],0)
    bits[0]+=2n*BigInt(expected)
    assert.equal(engine.calculate([{...bar,close:price[0]}],opts)[0],expected)
  }
})

test('#817 tracks exact price ticks across scales and leaves flat candles neutral',()=>{
  const bars=[], expected=[]
  for(const unit of [1,100,10000,1e8,1e12,1e18,1e22]){
    for(const start of [-11753,0,2395,11669,800000000003]){
      for(const range of [0,4,24,84,85]){
        for(let i=0;i<=range;i++){
          const low=start/unit,high=(start+range)/unit,close=(start+i)/unit
          bars.push({time:bars.length,open:low,high,low,close,volume:0})
          expected.push(range===0?0:4*i<=range?-1:4*(range-i)<=range?1:0)
        }
      }
    }
  }
  const actual=engine.calculate(bars,options(817,14))
  for(let i=0;i<bars.length;i++)assert.equal(actual[i],expected[i],JSON.stringify(bars[i]))
})
