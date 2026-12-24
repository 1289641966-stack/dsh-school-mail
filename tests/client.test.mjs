import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function loadClient() {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let definition
  const window = { __ModuleLoader__: { load(value) { definition = value } } }
  vm.runInNewContext(source, { window, console, URL }, { filename: 'client.js' })
  const React = {
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) { return { type, props: props || {}, children } },
    useReducer() {},
    useEffect() {},
    useState() {},
    useRef() {},
  }
  const client = definition.factory(specifier => {
    if (specifier === 'react') return React
    throw new Error('unexpected require: ' + specifier)
  })
  return { definition, client, source }
}

test('client registers the settings section, main panel, and sidebar entry', () => {
  const { definition, client, source } = loadClient()
  assert.equal(definition.id, '@local/dsh-school-mail')
  assert.deepEqual(Array.from(client.inject), ['slots', 'locale', 'sidebarRightTabs'])

  const registrations = []
  const tabTypes = []
  const dictionaries = {}
  let activeLocale = 'zh-CN'
  const locale = {
    register(_namespace, language, dictionary) {
      dictionaries[language] = dictionary
      return () => {}
    },
    bind() {
      return key => dictionaries[activeLocale.slice(0, 2)]?.[key] ?? key
    },
    getLocale() { return { active: activeLocale } },
    subscribe() { return () => {} },
  }
  const ctx = {
    locale,
    slots: {
      inject(_name, callback) { callback() },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
    effect(callback) { return callback() },
    sidebarRightTabs: {
      register(definition) { tabTypes.push(definition); return () => {} },
    },
  }
  client.apply(ctx)

  const byName = new Map(registrations.map(entry => [entry.options.name, entry]))
  assert.equal(registrations.length, 5)
  assert.equal(byName.get('settings.section').options.id, 'school-mail')
  assert.equal(byName.get('main').options.key, 'school-mail')
  assert.equal(byName.get('sidebar.panellist').options.id, 'school-mail')
  assert.equal(byName.get('sidebar.panellist').options.order, 7)
  assert.equal(byName.get('sidebar.panellist').options.label(), '同济邮箱')
  assert.equal(byName.get('sidebar.panellist.trailing').options.id, 'school-mail')
  assert.equal(tabTypes.length, 1)
  assert.equal(byName.get('sidebar.right.pane.tab').options.key, tabTypes[0].id)
  assert.equal(tabTypes[0].kind, 'school-mail')
  assert.equal(tabTypes[0].guide.length, 1)
  assert.equal(tabTypes[0].guide[0].title(), '同济邮箱')
  assert.equal(tabTypes[0].guide[0].icon.name, 'PanelIcon')
  for (const entry of registrations) assert.equal(typeof entry.component, 'function')

  activeLocale = 'en-US'
  assert.equal(byName.get('sidebar.panellist').options.label(), 'Tongji mail')
  assert.equal(byName.get('settings.section').options.label(), 'Tongji University mail')
  assert.equal(tabTypes[0].guide[0].title(), 'Tongji mail')

  const staticKeys = new Set()
  for (const match of source.matchAll(/\bt\('([^']+)'\)/g)) staticKeys.add(match[1])
  for (const language of ['zh', 'en']) {
    for (const key of staticKeys) {
      assert.equal(typeof dictionaries[language][key], 'string', `${language} missing translation ${key}`)
    }
  }
})

test('linkifyBody turns only http(s) URLs into safe new-window links and keeps punctuation outside', () => {
  const { client } = loadClient()
  const nodes = client.__test.linkifyBody(
    '访问 https://example.com/a?x=1&y=2。 (https://example.org/path_(x)). www.example.com/path',
    key => key,
  )
  const links = nodes.filter(node => node.type === 'a')
  assert.deepEqual(Array.from(links.map(link => link.props.href)), [
    'https://example.com/a?x=1&y=2',
    'https://example.org/path_(x)',
    'https://www.example.com/path',
  ])
  assert.deepEqual(Array.from(links.map(link => link.children.join(''))), [
    'https://example.com/a?x=1&y=2',
    'https://example.org/path_(x)',
    'www.example.com/path',
  ])
  for (const link of links) {
    assert.equal(link.props.target, '_blank')
    assert.equal(link.props.rel, 'noopener noreferrer')
    assert.equal(link.props.className, 'tjmail-body-link')
    assert.equal(link.props.title, 'openLinkInBrowser')
  }
})

test('auto-read response updates list and summary without a manual mark button', () => {
  const { client, source } = loadClient()
  const { applyAutoReadToMessages, applyAutoReadToSummary } = client.__test
  const seenFlags = ['\\Flagged', '\\Seen']
  const messages = [
    { uid: 11, flags: [], subject: 'new' },
    { uid: 10, flags: ['\\Seen'], subject: 'old' },
  ]

  const updated = applyAutoReadToMessages(messages, 'INBOX', 11, seenFlags, false)
  assert.deepEqual(Array.from(updated[0].flags), seenFlags)
  assert.equal(updated[1], messages[1])
  assert.deepEqual(messages[0].flags, [])
  assert.equal(applyAutoReadToMessages(messages, 'INBOX', 11, seenFlags, true).length, 1)

  const summary = {
    inbox: { name: 'INBOX', total: 2, unread: 1, truncated: false },
    junk: { name: 'Junk E-mail', total: 1, unread: 1, truncated: false },
    total: 3,
    unread: 2,
    messages: [
      { uid: 11, folder: 'INBOX', flags: [] },
      { uid: 7, folder: 'Junk E-mail', flags: [] },
    ],
  }
  const updatedSummary = applyAutoReadToSummary(summary, 'INBOX', 11, seenFlags)
  assert.equal(updatedSummary.inbox.unread, 0)
  assert.equal(updatedSummary.junk.unread, 1)
  assert.equal(updatedSummary.unread, 1)
  assert.deepEqual(Array.from(updatedSummary.messages[0].flags), seenFlags)
  assert.equal(summary.inbox.unread, 1)

  assert.equal(source.includes("requestApi('/mark-read'"), false)
  assert.equal(source.includes('markCurrentRead'), false)
  assert.match(source, /opened\.markedRead/)
  assert.match(source, /t\('autoReadHint'\)/)
})
