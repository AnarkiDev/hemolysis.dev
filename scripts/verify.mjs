// Confirm a checkout reached the production domains without inspecting private credentials.
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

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
