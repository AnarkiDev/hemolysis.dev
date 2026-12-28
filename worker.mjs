const vary = 'User-Agent, pacote-req-type'

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const root = url.hostname === 'hemolysis.dev' && url.pathname === '/'
    const read = request.method === 'GET' || request.method === 'HEAD'
    if (root && read) {
      const npm = request.headers.get('user-agent')?.startsWith('npm/')
      const tarball = request.headers.get('pacote-req-type')?.split(',').some(value => value.trim() === 'tarball')
      if (npm || tarball) {
        return new Response(null, {
          status: 302,
          headers: {
            Location: 'https://hemolysis.dev/latest.tgz',
            'Cache-Control': 'no-store',
            Vary: vary
          }
        })
      }
    }

    const asset = await env.ASSETS.fetch(request)
    if (!read || (!root && url.pathname !== '/latest.tgz')) return asset
    // Neither the negotiated page nor the moving archive should outlive a deployment.
    const response = new Response(asset.body, asset)
    response.headers.set('Cache-Control', 'no-store')
    if (root) response.headers.append('Vary', vary)
    return response
  }
}
