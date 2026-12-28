import {readFileSync as read, copyFileSync} from 'node:fs'
import {basename} from 'node:path'
import assert from 'node:assert/strict'

const pkg = new URL(import.meta.resolve('@anarkidev/design/package.json'))
const kit = new URL('./kit/public/',pkg)
const {version} = JSON.parse(read(pkg))
const lock = JSON.parse(read('package-lock.json'))
assert.equal(version, '0.8.0')
assert.equal(lock.packages['node_modules/@anarkidev/design'].version,version)
for (const name of ['ui.css','forms.css','templates.css','ui.js','archivo.woff2','archivo-license.txt','hemograph/product.css']) {
  const vendor = new URL(name,kit)
  const target = 'public/anarki/' + basename(name)
  if (process.argv.includes('--sync')) copyFileSync(vendor,target)
  assert.ok(read(vendor).equals(read(target)), target+' differs from the installed kit')
}
const origin = 'https://hemolysis.dev'
const manifestURL = new URL('/identity/manifest.json', origin)
const manifest = JSON.parse(read('public'+manifestURL.pathname))
assert.equal(manifest.name,'Hemolysis')
for (const key of ['start_url','scope']) assert.equal(new URL(manifest[key],manifestURL).href,origin+'/')
const icons = new Map([
  ['favicon-16.png',16],['favicon-32.png',32],['apple-touch-icon.png',180],
  ['hemolysis-macd-030.png',1200],['hemolysis-square-030.png',1080]
])
for (const [size,purpose] of [[192,'any'],[512,'any'],[512,'maskable']]) {
  const icon = manifest.icons.find(i=>i.sizes===size+'x'+size && (i.purpose||'any')===purpose)
  assert.equal(icon.type,'image/png')
  assert.equal(new URL(icon.src,manifestURL).href, origin+'/identity/'+basename(icon.src))
  icons.set(icon.src,size)
}
assert.equal(icons.size,8,'Provide a dedicated maskable image')
for (const [file,width] of icons) {
  const data = read('public/identity/'+file)
  assert.equal(data.readUInt32BE(0),0x89504e47,file)
  assert.equal(data.readUInt32BE(16),width,file)
  assert.equal(data.readUInt32BE(20),width===1200?630:width,file)
}
const titles=new Set()
for (const [file,path] of [['index','/'],['docs','/docs'],['chart','/chart'],['hemograph','/hemograph'],['visual/index','/visual/']]) {
  const html=read('public/'+file+'.html','utf8')
  const head=html.split(/<body\b/)[0]
  assert.ok(head.includes('data-anarki-ui="'+version+'"'))
  assert.ok(head.includes('rel="canonical" href="'+origin+path+'"'))
  for (const asset of ['ui.css','forms.css','ui.js']) assert.equal(head.split('anarki/'+asset+'"').length,2)
  assert.ok(head.indexOf('anarki/ui.css') < head.indexOf('anarki/forms.css'))
  assert.ok(/<body class="[^"]*a-page[^"]*a-form-black/.test(html))
  const headers = [...html.matchAll(/<header class="a-header(?: sticky)?">([\s\S]*?)<\/header>/g)]
  assert.equal(headers.length,1,file+' needs a single product header')
  const header = headers[0][1]
  assert.match(header,/^\s*<a class="a-link home" [^>]*aria-label="Hemolysis home">\s*<svg /)
  assert.match(header,/<nav class="a-nav" aria-label="Hemolysis">/)
  assert.equal(header.match(/class="a-button secondary\b/g)?.length,1,file+' header action')
  for (const [tag] of header.matchAll(/<button\b[^>]*>/g)) {
    assert.match(tag,/aria-label="[^"]+"/)
    assert.match(tag,/type="button"/)
  }
  for (const [,href] of header.matchAll(/href="([^"]+)"/g)) {
    const url = new URL(href,origin+path)
    assert.equal(url.origin,origin)
    const target = url.pathname.replace(/\/$/,'/index').replace(/(?:\.html)?$/,'.html')
    const destination = read('public'+target,'utf8')
    if(url.hash) assert.ok(destination.includes('id="'+url.hash.slice(1)+'"'),file+' → '+href)
  }
  const links=[...head.matchAll(/<link [^>]*href="([^"]+)"/g)].map(m=>new URL(m[1],origin+path).href)
  for(const name of ['favicon.svg','favicon-16.png','favicon-32.png','apple-touch-icon.png','manifest.json','hemolysis-square-030.png'])
    assert.ok(links.includes(origin+'/identity/'+name),file+' '+name)
  const title=head.match(/<title>(.+?)<\/title>/)[1]
  assert.match(title,/^Hemolysis — /)
  titles.add(title)
  const tags=Object.fromEntries([...head.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]+)"/g)].map(m=>[m[1],m[2]]))
  assert.equal(tags['og:title'],title)
  assert.equal(tags['og:description'],tags.description)
  assert.equal(tags['og:image'],origin+'/identity/hemolysis-macd-030.png')
  assert.match(tags['og:image:alt'],/Hemolysis.+MACD/)
  for(const key of ['title','description','image','image:alt'])assert.equal(tags['twitter:'+key],tags['og:'+key])
}
assert.equal(titles.size,5)
console.log('Verified Anarki assets, page heads, header links and actions, manifest and PNG dimensions')
