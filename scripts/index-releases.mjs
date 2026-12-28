// Append only. Existing npm lockfiles must continue to resolve to the same bytes.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const index = new URL('../release-integrity.json',import.meta.url)
const dir = new URL('../public/releases/',import.meta.url)
const previous = JSON.parse(readFileSync(index))
const current = {}
for (const name of readdirSync(dir).sort()) {
  const match = /^hemolysis-(\d+\.\d+\.\d+)\.tgz$/.exec(name)
  assert.ok(match, 'Unexpected archive '+name)
  current[match[1]] = 'sha512-'+createHash('sha512').update(readFileSync(new URL(name,dir))).digest('base64')
}
for (const [version, digest] of Object.entries(previous))
  assert.equal(current[version], digest, 'Missing or modified Hemolysis '+version)
if (process.argv.includes('--write')) writeFileSync(index,JSON.stringify(current,null,2)+'\n')
else assert.deepEqual(current,previous,'New archives need npm run index:releases')
