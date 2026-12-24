import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, inject } from '../index.js'

function registrations() {
  const routes = []
  const fakeContext = {
    tools: { register() { throw new Error('the model must not receive school mail tools') } },
    webServer: { register(route) { routes.push(route); return () => {} } },
    credentials: {},
    effect(callback) { return callback() },
    get() { return undefined },
  }
  apply(fakeContext)
  return { routes }
}

test('registers no model-facing mail tools and authenticated sidebar and environment routes', () => {
  const { routes } = registrations()
  assert.deepEqual(inject, ['webServer', 'credentials'])
  assert.equal(routes.length, 2)
  assert.equal(routes[0].auth, 'required')
  assert.equal(routes[0].kind, 'exact')
  assert.equal(routes[0].path, '/api/plugin-check/dsh-school-mail')
  assert.equal(routes[1].path, '/api/school-mail')
  assert.equal(routes[1].auth, 'required')
  assert.equal(routes[1].kind, 'prefix')
  assert.equal(typeof routes[1].handler, 'function')
})

test('encrypted offline store survives reload, rejects stale tabs and corrupt bytes',async t=>{
 const fs=await import('node:fs/promises')
 const {storage}=await import('../lib/vault.js')
 const dir=await fs.mkdtemp((await import('node:path')).join((await import('node:os')).tmpdir(),'mail-'))
 t.after(()=>fs.rm(dir,{recursive:true,force:true}))
 const file=dir+'/mail.bin',key=async()=>Buffer.alloc(32,7)
 const first=storage(file,key)
 await first.save([{body:'mailtest'}],null)
 const db=storage(file,key)
 assert.equal((await db.read()).value[0].body,'mailtest')
 assert.equal((await db.save([],null)).conflict,true)
 const bytes=await fs.readFile(file)
 assert.ok(!bytes.includes('mailtest'))
 await fs.writeFile(file,bytes.subarray(0,20))
 await assert.rejects(db.read())
})
