import { execFile } from 'node:child_process'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import assert from 'node:assert/strict'
import releases from '../release-integrity.json' with { type: 'json' }

// Run the real CLI with a fresh project and no user credentials or install scripts.
export async function withConsumer(run) {
  const cwd = await mkdtemp(join(tmpdir(),'hemolysis-npm-'))
  const json = async file => JSON.parse(await readFile(join(cwd,file),'utf8'))
  try {
    await writeFile(join(cwd,'package.json'),'{"name":"hemolysis-consumer","private":true}')
    await writeFile(join(cwd,'empty.npmrc'),'')
    await run(async (url,version,cache='cache') => {
      const args = url ? ['install',url] : ['ci']
      await promisify(execFile)('npm', [...args,'--ignore-scripts','--no-fund','--no-audit','--fetch-retries=0'], {
        cwd, timeout:60000,
        env:{PATH:process.env.PATH,HOME:cwd,npm_config_update_notifier:'false',
          npm_config_cache:join(cwd,cache),npm_config_userconfig:join(cwd,'empty.npmrc')}
      })
      const dir = 'node_modules/@anarki/hemolysis'
      const lock = (await json('package-lock.json')).packages[dir]
      const installed = await json(dir+'/package.json')
      assert.equal(installed.name,'@anarki/hemolysis')
      assert.equal(installed.version,version,'extracted version')
      assert.equal(lock.version,version,'lockfile version')
      assert.equal(lock.integrity,releases[version],'lockfile integrity')
      const archive = 'public/releases/hemolysis-'+version+'.tgz'
      const {stdout} = await promisify(execFile)('tar',['-xOzf',archive,'package/engine.js'],
        {encoding:'buffer',maxBuffer:8000000})
      assert.ok(stdout.equals(await readFile(join(cwd,dir,'engine.js'))),'engine differs from the release')
    })
  } finally {
    await rm(cwd,{recursive:true,force:true})
  }
}
