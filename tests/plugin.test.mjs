import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, inject } from '../index.js'

function registrations() {
  const tools = []
  const routes = []
  const fakeContext = {
    tools: { register(definition) { tools.push(definition); return () => {} } },
    webServer: { register(route) { routes.push(route); return () => {} } },
    credentials: {},
    effect(callback) { return callback() },
    get() { return undefined },
  }
  apply(fakeContext)
  return { tools, routes }
}

test('registers seven unambiguous tools and one authenticated settings route', () => {
  const { tools, routes } = registrations()
  assert.deepEqual(inject, ['tools', 'webServer', 'credentials'])
  assert.deepEqual(tools.map(tool => tool.name).sort(), [
    'school_mail_download_attachment',
    'school_mail_folders',
    'school_mail_list',
    'school_mail_mark_read',
    'school_mail_read',
    'school_mail_save_draft',
    'school_mail_search',
  ])
  assert.equal(routes.length, 1)
  assert.equal(routes[0].path, '/api/school-mail')
  assert.equal(routes[0].auth, 'required')
  assert.equal(routes[0].kind, 'prefix')
  for (const tool of tools) {
    assert.equal(tool.parameters.type, 'object')
    assert.equal(tool.parameters.additionalProperties, false)
    assert.ok(Array.isArray(tool.parameters.required))
    for (const name of tool.parameters.required) assert.ok(tool.parameters.properties[name], `${tool.name}: ${name}`)
    for (const property of Object.values(tool.parameters.properties)) {
      assert.equal(property.required, undefined, 'requiredness belongs in the root required array')
      assert.ok(['string', 'integer', 'boolean'].includes(property.type))
    }
    assert.equal(tool.output.schema.type, 'string')
    assert.equal(typeof tool.execute, 'function')
  }
})
