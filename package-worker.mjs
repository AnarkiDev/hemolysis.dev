import releases from './release-integrity.json' with { type: 'json' }

const versions = new Map(Object.entries(releases).map(([v,digest])=>[digest,v]))
const vary = 'User-Agent, pacote-req-type, pacote-integrity'

export function packageWorker(current) {
  if (!Object.hasOwn(releases,current)) throw new Error('SDK release is missing from the archive index')
  return {
    async fetch(request, env) {
      const url = new URL(request.url)
      const root = url.hostname === 'hemolysis.dev' && url.pathname === '/'
      const read = request.method === 'GET' || request.method === 'HEAD'
      if (!read || (!root && url.pathname !== '/latest.tgz')) return env.ASSETS.fetch(request)

      const npm = request.headers.get('user-agent')?.startsWith('npm/')
      const tarball = request.headers.get('pacote-req-type')?.split(',').some(value => value.trim() === 'tarball')
      const archive = !root || npm || tarball
      let path
      if (archive) {
        // Cold-cache npm ci sends the lockfile digest. Never substitute a
        // different archive or construct an asset path from an arbitrary header.
        const digest = request.headers.get('pacote-integrity')
        const version = digest === null ? current : versions.get(digest)
        if (!version) return new Response(null,{status:412,headers:{'Cache-Control':'no-store',Vary:vary}})
        path = '/releases/hemolysis-' + version + '.tgz'
        request = new Request(new URL(path,url),request)
      }

      // Resolve and serve from one deployment. npm needs a storable response
      // to record integrity and reuse the exact bytes it inspected. Revalidate
      // the moving URL on each lookup without caching it on a shared edge.
      const asset = await env.ASSETS.fetch(request)
      const response = new Response(asset.body,asset)
      response.headers.append('Vary',vary)
      if (archive && (asset.ok || asset.status === 304)) {
        response.headers.set('Cache-Control','private, no-cache, must-revalidate')
        response.headers.set('Content-Location',path)
        response.headers.set('Content-Type','application/octet-stream')
      } else {
        response.headers.set('Cache-Control','no-store')
      }
      return response
    }
  }
}
