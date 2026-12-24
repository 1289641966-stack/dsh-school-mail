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

test('registers no model-facing mail tools and only the authenticated sidebar route', () => {
  const { routes } = registrations()
  assert.deepEqual(inject, ['webServer', 'credentials'])
  assert.equal(routes.length, 1)
  assert.equal(routes[0].path, '/api/school-mail')
  assert.equal(routes[0].auth, 'required')
  assert.equal(routes[0].kind, 'prefix')
  assert.equal(typeof routes[0].handler, 'function')
})
