import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import worker from '../worker.mjs'
import releases from '../release-integrity.json' with { type: 'json' }
import sdk from '../sdk/package.json' with { type: 'json' }

const origin = 'https://hemolysis.dev'
const env = { ASSETS: { fetch: req => new Response(req.method==='HEAD'?null:req.url, { headers: { Vary: 'Accept-Encoding' } }) } }
const route = (url, headers, method = 'GET') => worker.fetch(new Request(url, { headers, method }), env)
const npm = { 'user-agent': 'npm/11' }

test('latest is the selected stable archive, including the scoped package manifest', () => {
  const {name, version} = JSON.parse(readFileSync('sdk/package.json'))
  assert.equal(name, '@anarki/hemolysis')
  assert.match(version, /^\d+\.\d+\.\d+$/)
  const archive = 'public/releases/hemolysis-' + version + '.tgz'
  assert.ok(readFileSync(archive).equals(readFileSync('public/latest.tgz')))
  const packed = JSON.parse(execFileSync('tar', ['-xOzf', archive, 'package/package.json']))
  assert.equal(packed.name, name)
  assert.equal(packed.version, version)
})

test('npm reads select the current immutable asset within one Worker invocation',async()=>{
  for (const method of ['GET','HEAD']) {
    for (const headers of [npm, {'pacote-req-type':'tarball'}, {'Pacote-Req-Type':'metadata, tarball'}]) {
      const result = await route(origin + '/?test=1', headers, method)
      const path = '/releases/hemolysis-'+sdk.version+'.tgz'
      assert.equal(result.status,200)
      assert.equal(result.headers.get('content-location'),path)
      assert.equal(result.headers.get('cache-control'),'private, no-cache, must-revalidate')
      assert.match(result.headers.get('vary'), /pacote-integrity/)
      assert.equal(await result.text(),method==='GET'?origin+path:'')
    }
  }
})

test('lockfile integrity selects the original SDK for both moving URLs',async()=>{
  for (const path of ['/','/latest.tgz']) {
    for (const [v,digest] of Object.entries(releases)) {
      const result=await route(origin+path,{...npm,'pacote-integrity':digest})
      assert.equal(await result.text(),origin+'/releases/hemolysis-'+v+'.tgz')
    }
    const unknown=await route(origin+path,{...npm,'pacote-integrity':'unknown'})
    assert.equal(unknown.status,412)
    assert.equal(unknown.headers.get('cache-control'),'no-store')
  }
})

test('docs and homepage copy the same domain install command', () => {
  const docs = readFileSync('public/docs.html', 'utf8')
  const home = readFileSync('public/index.html', 'utf8')
  const prompt = docs.match(/<pre id="prompt" hidden>([\s\S]*?)<\/pre>/)?.[1]
  const command = 'npm install ' + origin
  assert.ok(docs.includes('<pre id="command">' + command + '</pre>'))
  assert.ok(prompt?.split('\n').includes(command))
  assert.ok(home.includes('<p id="agent-prompt">' + prompt + '</p>'))
  const {version} = JSON.parse(readFileSync('sdk/package.json'))
  assert.ok(docs.includes(command + '/releases/hemolysis-' + version + '.tgz'))
  assert.ok(docs.includes(command + '/latest.tgz'))
})

test('browser, preview and direct download requests remain separate', async () => {
  for (const agent of ['Mozilla/5.0', 'Twitterbot/1.0', 'other npm/11']) {
    const page = await route(origin, {'user-agent':agent})
    assert.equal(await page.text(), origin+'/')
    assert.match(page.headers.get('vary'), /Accept-Encoding, User-Agent, pacote-req-type/)
    assert.equal(page.headers.get('cache-control'), 'no-store')
  }
  const archive = await route(origin + '/latest.tgz', npm)
  assert.equal(await archive.text(), origin+'/releases/hemolysis-'+sdk.version+'.tgz')
  assert.equal(archive.headers.get('cache-control'), 'private, no-cache, must-revalidate')
  for (const args of [[origin,npm,'POST'],['https://www.hemolysis.dev/',npm],
    [origin + '/docs',npm], [origin + '/releases/hemolysis-0.1.0.tgz',npm]]) {
    const result = await route(...args)
    assert.equal(await result.text(), new URL(args[0]).href)
    assert.equal(result.headers.get('cache-control'), null)
  }
})
