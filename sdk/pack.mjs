// Run from the research workspace with the verified engine and catalog.
import { readFileSync as read, writeFileSync, mkdirSync, mkdtempSync, copyFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
import { signals } from './signals.mjs'
const { columns } = await import(pathToFileURL(resolve('bench/fixture.mjs')))
const studies = JSON.parse(read('live/studyCatalog.json'))
assert.equal(studies.length, 795)
assert.equal(studies.flatMap(s => s.outputs).length, 1701)
assert.ok(studies.every((s, i) => s.id === i+1 && s.inputs.every(key => columns.includes(key))))
for (const [id, name, outputs] of [
  [796, 'Configurable Line and Channel', ['Center', 'Upper', 'Lower']],
  [797, 'Raw Traded Volume', ['Volume']],
  [798, 'Visible Range Regression Channel', ['Fitted', 'Upper', 'Lower']],
  [799, 'Visible Range Arithmetic Mean', ['Mean']]
]) {
  assert.equal(id, studies.length + 1)
  studies.push({id, name, outputs, inputs: [], verification: outputs.map(() => 'studio')})
}
assert.equal(signals.length,82)
for (const signal of signals) {
  assert.equal(signal.id, studies.length+1)
  studies.push(signal)
}
const wasm = read(process.argv[2] || 'studies.wasm')
assert.ok(WebAssembly.Module.exports(new WebAssembly.Module(wasm)).some(e=>e.name==='hemolysis_studio'),
  'Build with sdk/blood/studio.blood before packaging')
assert.ok(WebAssembly.Module.exports(new WebAssembly.Module(wasm)).some(e=>e.name==='hemolysis_signal'))
assert.ok(WebAssembly.validate(wasm))
const dest = resolve('results/releases')
const staging = mkdtempSync(join(tmpdir(), 'hemolysis-pack-'))
try {
  mkdirSync(dest, {recursive:true})
  for (const name of ['package.json','README.md','index.js','options.js','index.d.ts'])
    copyFileSync(new URL(name,import.meta.url),join(staging,name))
  mkdirSync(join(staging,'licenses'))
  for (const name of ['PANDAS-TA','QUANTALIB','TA-LIB','WICKRA'])
    copyFileSync(name+'-LICENSE',join(staging,'licenses',name+'.txt'))
  writeFileSync(join(staging,'engine.js'), [
    'export const wasm = "' + wasm.toString('base64') + '"',
    'export const studies = ' + JSON.stringify(studies),
    'export const fields = ' + JSON.stringify(columns)
  ].join('\n'))
  const file = execFileSync('npm',['pack','--offline','--silent','--ignore-scripts','--cache',join(staging,'.cache')],{cwd:staging,encoding:'utf8'}).trim()
  const { version } = JSON.parse(read(join(staging,'package.json')))
  const release = 'hemolysis-' + version + '.tgz'
  const packed = read(join(staging,file))
  const published = new URL('../public/releases/' + release, import.meta.url)
  if (existsSync(published) && !read(published).equals(packed))
    throw new Error('Already published ' + release + '. Bump the SDK version before repacking.')
  writeFileSync(join(dest,release),packed)
  writeFileSync('live/additional.json',JSON.stringify(studies.slice(795),null,2)+'\n')
  console.log(release)
} finally {
  rmSync(staging,{recursive:true,force:true})
}
