import { test } from 'node:test'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { packageWorker } from '../package-worker.mjs'
import releases from '../release-integrity.json' with { type: 'json' }
import { withConsumer } from './npm-consumer.mjs'

const before = '0.3.0', after = '0.3.1'
const origin = 'https://hemolysis.dev'
const assets = {
  async fetch(request) {
    const path = new URL(request.url).pathname
    assert.match(path,/^\/releases\/hemolysis-0\.3\.[01]\.tgz$/)
    const headers = {ETag:'"'+path+'"','Content-Type':'application/octet-stream'}
    if(request.headers.get('if-none-match')===headers.ETag) return new Response(null,{status:304,headers})
    return new Response(await readFile('public'+path),{headers})
  }
}

test('real npm stays consistent across a deploy, a cold ci, an upgrade and a rollback',async t=>{
  let active=before
  let switchAfter=0
  const requests=[]
  const server=createServer(async(req,res)=>{
    try {
      const prior=active
      if(switchAfter && --switchAfter===0) active=after
      const request=new Request(new URL(req.url,origin),{headers:req.headers})
      const reply=await packageWorker(prior).fetch(request,{ASSETS:assets})
      requests.push({prior,integrity:req.headers['pacote-integrity'],path:reply.headers.get('content-location')})
      res.writeHead(reply.status,Object.fromEntries(reply.headers))
      res.end(Buffer.from(await reply.arrayBuffer()))
    } catch (e) {
      res.writeHead(500).end()
      throw e
    }
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port
  await withConsumer(async install=>{
    await install(url,before)
    active=after
    await install(null,before,'cold')
    assert.ok(requests.some(r=>r.prior===after && r.integrity===releases[before] &&
      r.path==='/releases/hemolysis-'+before+'.tgz'))
    await install(url,after)
    active=before
    await install(null,after,'rollback')
    await install(url,before)
  })
  // Change version between the package-name lookup and dependency resolution.
  active=before
  switchAfter=1
  await withConsumer(async install=>install(url,after))
  // Original failure: two requests saw the old release. A separate extraction
  // request would then receive the new release and disagree with the lock.
  active=before
  switchAfter=2
  await withConsumer(async install=>{
    await install(url,before)
    assert.equal(active,after)
    await install(null,before,'new-cache')
  })
})
