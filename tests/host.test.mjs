import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { apply } from '../index.js'
import { ImapClient } from '../lib/imap.js'
import { FakeImapServer } from './fake-imap.mjs'

import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const isolated=mkdtempSync(join(tmpdir(),'mail-test-'))
process.env.DSH_HOME=isolated
test.after(()=>rmSync(isolated,{recursive:true,force:true}))
function fakeResponse() {
  let finish
  const finished = new Promise(resolve => { finish = resolve })
  return {
    headersSent: false,
    status: 0,
    headers: {},
    body: '',
    finished,
    writeHead(status, headers) {
      this.status = status
      this.headers = headers
      this.headersSent = true
    },
    end(chunk) {
      if (chunk) this.body = Buffer.from(chunk).toString('utf8')
      finish()
    },
  }
}

async function callRoute(route, method, path, body) {
  const payload = body === undefined ? [] : [Buffer.from(JSON.stringify(body), 'utf8')]
  const request = Readable.from(payload)
  request.url = path
  request.method = method
  request.headers = {
    host: 'localhost',
    ...(body === undefined ? {} : { 'content-type': 'application/json', 'content-length': String(payload[0].length) }),
  }
  request.signal = new AbortController().signal
  const response = fakeResponse()
  await route.handler(request, response)
  await response.finished
  return {
    status: response.status,
    json: JSON.parse(response.body),
    body: response.body,
    headers: response.headers,
  }
}

test('settings API validates, saves credentials without echoing them, tests, and disconnects', async () => {
  let record
  const keys=new Map()
  let capturedRoute
  const ctx = {
    tools: { register() { return () => {} } },
    webServer: { register(route) { capturedRoute = route; return () => {} } },
    credentials: {
      async readRecord(key) { if(/^school-mail\/offline-[a-f0-9]{64}$/.test(key))return keys.get(key);assert.equal(key, 'school-mail/account'); return record },
      async modifyRecord(key, mutate) { if(/^school-mail\/offline-[a-f0-9]{64}$/.test(key))return keys.set(key,await mutate(keys.get(key)));assert.equal(key, 'school-mail/account'); record = await mutate(record); return record },
      async deleteRecord(key) { if(/^school-mail\/offline-[a-f0-9]{64}$/.test(key))return keys.delete(key);assert.equal(key, 'school-mail/account'); record = undefined },
    },
    effect(callback) { return callback() },
    get() { return undefined },
  }
  apply(ctx)
  assert.ok(capturedRoute)

  const logins = []
  const originalConnect = ImapClient.prototype.connect
  const originalList = ImapClient.prototype.listMailboxes
  ImapClient.prototype.connect = async function (user, password) { logins.push({ user, password }) }
  ImapClient.prototype.listMailboxes = async function () { return [] }
  try {
    const initial = await callRoute(capturedRoute, 'GET', '/api/school-mail/state')
    assert.equal(initial.status, 200)
    assert.equal(initial.json.state.configured, false)
    assert.equal(initial.json.state.imapHost, 'imap.tongji.edu.cn')

    const invalidEmail = await callRoute(capturedRoute, 'POST', '/api/school-mail/connect', { email: 'someone@example.com', password: 'x' })
    assert.equal(invalidEmail.status, 400)
    assert.equal(invalidEmail.json.error.code, 'INVALID_EMAIL')

    const missingPassword = await callRoute(capturedRoute, 'POST', '/api/school-mail/connect', { email: 'student@tongji.edu.cn' })
    assert.equal(missingPassword.status, 400)
    assert.equal(missingPassword.json.error.code, 'INVALID_PASSWORD')
    assert.equal(logins.length, 0)

    const connected = await callRoute(capturedRoute, 'POST', '/api/school-mail/connect', {
      email: 'student@tongji.edu.cn',
      password: 'app-specific-password',
    })
    assert.equal(connected.status, 200)
    assert.equal(connected.json.state.configured, true)
    assert.equal(connected.json.state.email, 'student@tongji.edu.cn')
    assert.equal(JSON.stringify(connected.json).includes('app-specific-password'), false)
    assert.equal(record.kind, 'grant')
    assert.equal(record.payload.password, 'app-specific-password')
    assert.deepEqual(logins.at(-1), { user: 'student@tongji.edu.cn', password: 'app-specific-password' })

    const stateAfter = await callRoute(capturedRoute, 'GET', '/api/school-mail/state')
    assert.equal(stateAfter.json.state.configured, true)
    assert.equal(stateAfter.body.includes('app-specific-password'), false)

    const tested = await callRoute(capturedRoute, 'POST', '/api/school-mail/test')
    assert.equal(tested.status, 200)
    assert.equal(tested.json.ok, true)
    assert.equal(logins.length, 2)

    const keepPassword = await callRoute(capturedRoute, 'POST', '/api/school-mail/connect', { email: 'student@tongji.edu.cn' })
    assert.equal(keepPassword.status, 200)
    assert.equal(record.payload.password, 'app-specific-password')
    assert.equal(logins.length, 3)

    const wrongMethod = await callRoute(capturedRoute, 'POST', '/api/school-mail/state', {})
    assert.equal(wrongMethod.status, 405)
    assert.equal(wrongMethod.headers.allow, 'GET')

    const unknown = await callRoute(capturedRoute, 'GET', '/api/school-mail/nope')
    assert.equal(unknown.status, 404)

    const data={email:record.payload.email,updatedAt:record.payload.updatedAt}
    const saved=await callRoute(capturedRoute,'POST','/api/school-mail/offline',{...data,value:[{body:'test'}],revision:null})
    assert.equal(saved.status,200)
    assert.equal(keys.size,1)
    assert.equal((await callRoute(capturedRoute,'POST','/api/school-mail/offline',data)).json.value[0].body,'test')
    const disconnected = await callRoute(capturedRoute, 'POST', '/api/school-mail/disconnect')
    assert.equal(disconnected.status, 200)
    assert.equal(keys.size,0)
    assert.equal(disconnected.json.state.configured, false)
    assert.equal(record, undefined)

    const testWithoutAccount = await callRoute(capturedRoute, 'POST', '/api/school-mail/test')
    assert.equal(testWithoutAccount.status, 409)
    assert.equal(testWithoutAccount.json.error.code, 'MAIL_NOT_CONFIGURED')
  } finally {
    ImapClient.prototype.connect = originalConnect
    ImapClient.prototype.listMailboxes = originalList
  }
})

test('mailbox API serves folders, list, search, and sanitized message reads', async () => {
  const server = await new FakeImapServer().start()
  let record = {
    kind: 'grant',
    payload: { email: 'student@tongji.edu.cn', password: 'secret', updatedAt: new Date().toISOString() },
  }
  let capturedRoute
  const ctx = {
    tools: { register() { return () => {} } },
    webServer: { register(route) { capturedRoute = route; return () => {} } },
    credentials: {
      async readRecord() { return record },
      async modifyRecord() { return record },
      async deleteRecord() { record = undefined },
    },
    effect(callback) { return callback() },
    get() { return undefined },
  }
  apply(ctx)
  const originalConnect = ImapClient.prototype.connect
  ImapClient.prototype.connect = function (user, password) {
    this.host = '127.0.0.1'
    this.port = server.port
    this.secure = false
    return originalConnect.call(this, user, password)
  }
  try {
    server.messages[1].raw = Buffer.from([
      'From: 教务处 <jwc@tongji.edu.cn>',
      'To: student@tongji.edu.cn',
      'Subject: Message with attachment',
      'MIME-Version: 1.0',
      'Content-Type: multipart/mixed; boundary="b"',
      '',
      '--b',
      'Content-Type: text/plain; charset=UTF-8',
      '',
      '请查看附件。',
      '--b',
      'Content-Type: application/pdf',
      'Content-Disposition: attachment; filename="report.pdf"',
      'Content-Transfer-Encoding: base64',
      '',
      'UERGREFUQQ==',
      '--b--',
      '',
    ].join('\r\n'), 'utf8')

    const folders = await callRoute(capturedRoute, 'GET', '/api/school-mail/folders')
    assert.equal(folders.status, 200)
    assert.deepEqual(folders.json.folders.map(folder => folder.name), ['INBOX', '草稿箱', 'Sent'])
    assert.equal(folders.json.folders[1].specialUse, 'drafts')

    const list = await callRoute(capturedRoute, 'POST', '/api/school-mail/list', { folder: 'INBOX', limit: 1 })
    assert.equal(list.status, 200)
    assert.equal(list.json.result.total, 2)
    assert.equal(list.json.result.returned, 1)
    assert.equal(list.json.result.messages[0].uid, 11)
    assert.equal(list.json.result.messages[0].subject, '关于期末课程安排的通知')

    server.searchUids = [11]
    const search = await callRoute(capturedRoute, 'POST', '/api/school-mail/search', {
      folder: 'INBOX', query: '通知', subject: '期末', limit: 5,
    })
    assert.equal(search.status, 200)
    assert.equal(search.json.result.total, 1)
    assert.equal(search.json.result.messages[0].uid, 11)
    assert.deepEqual(server.messages[1].flags, [])

    const read = await callRoute(capturedRoute, 'POST', '/api/school-mail/read', {
      folder: 'INBOX', uid: 11, maxBodyChars: 500,
    })
    assert.equal(read.status, 200)
    assert.equal(read.json.message.uid, 11)
    assert.ok(read.json.message.body.includes('请查看附件'))
    assert.equal(read.json.message.attachments.length, 1)
    assert.deepEqual(read.json.message.attachments[0], {
      index: 1, filename: 'report.pdf', contentType: 'application/pdf', size: 7, disposition: 'attachment',
    })
    assert.equal(Object.prototype.hasOwnProperty.call(read.json.message.attachments[0], 'content'), false)
    assert.equal(read.body.includes('UERGREFUQQ'), false)
    assert.equal(read.json.message.markedRead, true)
    assert.ok(read.json.message.flags.includes('\\Seen'))
    assert.ok(server.messages[1].flags.includes('\\Seen'))

    const storesAfterFirstRead = server.commands.filter(command => /^UID STORE /iu.test(command.text)).length
    assert.equal(storesAfterFirstRead, 1)
    const transfer={folder:'INBOX',uid:11,index:1,revision:read.json.message.revision}
    const attachment=await callRoute(capturedRoute,'POST','/api/school-mail/transfer-attachment',transfer)
    assert.equal(attachment.status,200)
    assert.equal(Buffer.from(attachment.json.base64,'base64').toString(),'PDFDATA')
    assert.equal((await callRoute(capturedRoute,'POST','/api/school-mail/transfer-attachment',{...transfer,revision:'stale'})).status,409)
    const readAgain = await callRoute(capturedRoute, 'POST', '/api/school-mail/read', {
      folder: 'INBOX', uid: 11, maxBodyChars: 500,
    })
    assert.equal(readAgain.status, 200)
    assert.equal(readAgain.json.message.markedRead, false)
    assert.equal(server.commands.filter(command => /^UID STORE /iu.test(command.text)).length, storesAfterFirstRead)

    const invalid = await callRoute(capturedRoute, 'POST', '/api/school-mail/list', { folder: 'INBOX', limit: 999 })
    assert.equal(invalid.status, 400)
    assert.equal(invalid.json.error.code, 'MAIL_INVALID_ARGS')
  } finally {
    ImapClient.prototype.connect = originalConnect
    await server.stop()
  }
})

test('summary and unread APIs merge inbox and junk counts', async () => {
  let record = {
    kind: 'grant',
    payload: { email: 'student@tongji.edu.cn', password: 'secret', updatedAt: new Date().toISOString() },
  }
  let capturedRoute
  const ctx = {
    tools: { register() { return () => {} } },
    webServer: { register(route) { capturedRoute = route; return () => {} } },
    credentials: {
      async readRecord() { return record },
      async modifyRecord() { return record },
      async deleteRecord() { record = undefined },
    },
    effect(callback) { return callback() },
    get() { return undefined },
  }
  apply(ctx)

  let current = 'INBOX'
  const boxes = [
    { name: 'INBOX', raw: 'INBOX', specialUse: 'inbox' },
    { name: 'Junk E-mail', raw: 'Junk E-mail', specialUse: 'junk' },
  ]
  const summaries = {
    INBOX: [
      { uid: 11, from: '教务处 <jwc@tongji.edu.cn>', flags: [], date: 'Tue, 23 Dec 2026 18:00:00 +0800', subject: '最新通知' },
      { uid: 10, from: '教务处 <jwc@tongji.edu.cn>', flags: ['\\Seen'], date: 'Mon, 22 Dec 2026 18:00:00 +0800', subject: '上一封' },
    ],
    'Junk E-mail': [
      { uid: 7, from: 'advertisement@example.com', flags: [], date: 'Sun, 21 Dec 2026 18:00:00 +0800', subject: '广告' },
    ],
  }
  const original = {
    connect: ImapClient.prototype.connect,
    listMailboxes: ImapClient.prototype.listMailboxes,
    openMailbox: ImapClient.prototype.openMailbox,
    uidSearch: ImapClient.prototype.uidSearch,
    fetchHeaders: ImapClient.prototype.fetchHeaders,
  }
  ImapClient.prototype.connect = async function () {}
  ImapClient.prototype.listMailboxes = async function () { return boxes }
  ImapClient.prototype.openMailbox = async function (name) { current = name; return boxes.find(box => box.name === name) }
  ImapClient.prototype.uidSearch = async function (tokens) {
    const list = summaries[current]
    if (tokens.some(token => token.text === 'UNSEEN')) return list.filter(item => !item.flags.includes('\\Seen')).map(item => item.uid)
    return list.map(item => item.uid)
  }
  ImapClient.prototype.fetchHeaders = async function (uids) {
    return uids.map(uid => summaries[current].find(item => item.uid === uid)).filter(Boolean)
  }
  try {
    const summary = await callRoute(capturedRoute, 'GET', '/api/school-mail/summary')
    assert.equal(summary.status, 200)
    assert.equal(summary.json.summary.total, 3)
    assert.equal(summary.json.summary.unread, 2)
    assert.equal(summary.json.summary.inbox.name, 'INBOX')
    assert.equal(summary.json.summary.junk.name, 'Junk E-mail')
    assert.deepEqual(summary.json.summary.messages.map(item => item.uid), [11, 10, 7])
    assert.equal(summary.json.summary.messages[2].folder, 'Junk E-mail')

    const unread = await callRoute(capturedRoute, 'GET', '/api/school-mail/unread')
    assert.equal(unread.status, 200)
    assert.deepEqual({ configured: unread.json.configured, total: unread.json.total, inbox: unread.json.inbox, junk: unread.json.junk }, {
      configured: true, total: 2, inbox: 1, junk: 1,
    })

    record = undefined
    const anonymous = await callRoute(capturedRoute, 'GET', '/api/school-mail/unread')
    assert.equal(anonymous.status, 200)
    assert.equal(anonymous.json.configured, false)
    assert.equal(anonymous.json.total, 0)
  } finally {
    ImapClient.prototype.connect = original.connect
    ImapClient.prototype.listMailboxes = original.listMailboxes
    ImapClient.prototype.openMailbox = original.openMailbox
    ImapClient.prototype.uidSearch = original.uidSearch
    ImapClient.prototype.fetchHeaders = original.fetchHeaders
  }
})
