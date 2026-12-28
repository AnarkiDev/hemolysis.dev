// Confirm a checkout reached the production domains without inspecting private credentials.
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, extname } from 'node:path'
import assert from 'node:assert/strict'
import releases from '../release-integrity.json' with { type: 'json' }
import { withConsumer } from './npm-consumer.mjs'

const root = fileURLToPath(new URL('../public/', import.meta.url))
const entries = await readdir(root, {recursive:true, withFileTypes:true})
const targets = entries.filter(entry => entry.isFile()).map(entry => {
  const path = join(entry.parentPath, entry.name)
  const relative = path.slice(root.length).replaceAll('\\', '/')
  const url = new URL(relative === 'index.html' ? '/' : relative, 'https://hemolysis.dev/')
  return {path, url}
})
targets.push({path:join(root, 'index.html'), url:new URL('https://www.hemolysis.dev/')})
const total = targets.length
const identityTypes = {'.png':'image/png', '.svg':'image/svg+xml', '.json':'application/json'}
let failures = 0

async function checkFiles() {
  while (targets.length) {
    const {path, url} = targets.pop()
    try {
      const expected = await readFile(path)
      if (path.endsWith('.html')) {
        if (expected.length > 65536) throw new Error('Move large inline assets out of the preview HTML')
        const head = expected.subarray(0,4096).toString()
        for (const tag of ['property="og:image"', 'name="twitter:image"', 'name="twitter:card" content="summary_large_image"']) {
          if (!head.includes(tag)) throw new Error('Missing link preview tag ' + tag)
        }
      }
      const response = await fetch(url, {signal:AbortSignal.timeout(25000)})
      if (!response.ok) throw new Error('HTTP ' + response.status)
      if (url.pathname.startsWith('/identity/')) {
        const type = response.headers.get('content-type')?.split(';')[0].trim()
        assert.equal(type, identityTypes[extname(path)], 'Unexpected identity asset type ' + type)
      }
      if (!Buffer.from(await response.arrayBuffer()).equals(expected)) throw new Error('response differs from checkout')
    } catch (error) {
      console.error(url.href, error.message)
      failures++
    }
  }
}

await Promise.all(Array.from({length:5}, checkFiles))
console.log(total - failures, 'of', total, 'production responses match this release')
if (failures) process.exitCode = 1

// Verify the actual response bytes for both npm detection paths. Requests
// for a locked archive must still work when the default release advances.
const origin = 'https://hemolysis.dev'
const {version} = JSON.parse(await readFile(join(root,'../sdk/package.json')))
async function checkArchive(path, headers, method='GET', selected=version) {
  const response = await fetch(origin+path, {
    method, headers, redirect:'error', signal:AbortSignal.timeout(25000)
  })
  const archive='/releases/hemolysis-'+selected+'.tgz'
  assert.equal(response.status,200)
  assert.equal(response.headers.get('content-location'),archive)
  assert.equal(response.headers.get('content-type'),'application/octet-stream')
  assert.equal(response.headers.get('cache-control'),'private, no-cache, must-revalidate')
  if (method==='GET') {
    const expected=await readFile(join(root,archive))
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(expected),path+' differs from '+archive)
  }
}
for (const method of ['GET','HEAD']) {
  for (const headers of [{'user-agent':'npm/11'}, {'pacote-req-type':'tarball'}])
    await checkArchive('/?check=install',headers,method)
}
await checkArchive('/latest.tgz',{})
const historical=Object.keys(releases).find(v=>v!==version)
await checkArchive('/',{'pacote-req-type':'tarball','pacote-integrity':releases[historical]},'GET',historical)
for (const agent of ['Mozilla/5.0', 'Twitterbot/1.0']) {
  const response = await fetch(origin, {
    headers:{'user-agent':agent}, redirect:'error', signal:AbortSignal.timeout(15000)
  })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /^text\/html/)
  assert.match(await response.text(), /property="og:image"/)
}
await withConsumer(async install=>{
  await install(origin,version)
  await install(null,version,'empty-cache')
})
console.log('Browser, link preview, npm install and cold-cache npm ci for SDK '+version+' passed')
