import test from 'node:test'
import assert from 'node:assert/strict'
import { FakeImapServer } from './fake-imap.mjs'
import { ImapClient } from '../lib/imap.js'
import { listMessages, markMessageRead, peekMessage, readMessage, saveDraft, searchMessages } from '../lib/mail.js'
import { describeMessage, describeMessageList } from '../lib/format.js'
import { parseMessage } from '../lib/mime.js'

function makeClient(server, password = 'secret') {
  return new ImapClient({
    host: '127.0.0.1',
    port: server.port,
    secure: false,
    timeoutMs: 4000,
  })
}

test('connects, reads special-use folders, searches, and fetches headers', async () => {
  const server = await new FakeImapServer().start()
  const client = makeClient(server, '密 码')
  try {
    await client.connect('student@tongji.edu.cn', '密 码')
    assert.equal(client.hasCapability('LITERAL+'), true)
    assert.equal(client.hasCapability('UIDPLUS'), true)
    const login = server.commands.find(command => /^LOGIN/iu.test(command.text))
    assert.ok(login)
    assert.equal(login.literals[0]?.toString('utf8'), '密 码')

    const boxes = await client.listMailboxes()
    assert.deepEqual(boxes.map(box => box.name), ['INBOX', '草稿箱', 'Sent'])
    assert.equal(boxes.find(box => box.name === '草稿箱').specialUse, 'drafts')
    assert.equal(boxes.find(box => box.name === 'INBOX').specialUse, 'inbox')

    const inbox = await client.openMailbox('INBOX')
    assert.equal(inbox.exists, 2)
    assert.deepEqual(await client.uidSearch([client.searchWord('UNSEEN')]), [10, 11])
    const asciiSearch = server.commands.filter(command => /^UID SEARCH/iu.test(command.text)).at(-1)
    assert.doesNotMatch(asciiSearch.fullText, /CHARSET/u)
    const headers = await client.fetchHeaders([11, 10])
    assert.equal(headers.length, 2)
    assert.equal(headers[0].uid, 11)
    assert.equal(headers[0].subject, '关于期末课程安排的通知')
    assert.equal(headers[0].from, '教务处 <jwc@tongji.edu.cn>')
    assert.deepEqual(headers[0].flags, [])
    assert.equal(headers[1].uid, 10)
    assert.deepEqual(headers[1].flags, ['\\Seen'])
  } finally {
    client.close()
    await server.stop()
  }
})

test('high-level list, search, and read operations produce readable text', async () => {
  const server = await new FakeImapServer().start()
  const client = makeClient(server)
  try {
    await client.connect('student@tongji.edu.cn', 'secret')

    const listed = await listMessages(client, { limit: 1 })
    assert.equal(listed.folderName, 'INBOX')
    assert.equal(listed.total, 2)
    assert.equal(listed.returned, 1)
    assert.equal(listed.hasMore, true)
    assert.equal(listed.messages[0].uid, 11)
    const listText = describeMessageList(listed)
    assert.match(listText, /UID 11/u)
    assert.match(listText, /关于期末课程安排的通知/u)
    assert.match(listText, /beforeUid=11/u)

    const older = await listMessages(client, { limit: 5, beforeUid: 11 })
    assert.equal(older.total, 1)
    assert.equal(older.messages[0].uid, 10)
    assert.equal(older.hasMore, false)

    server.searchUids = [11]
    const searched = await searchMessages(client, { query: '通知', subject: '期末', limit: 5 })
    assert.equal(searched.total, 1)
    assert.equal(searched.messages[0].uid, 11)
    const searchCommand = server.commands.filter(command => /^UID SEARCH/iu.test(command.text)).at(-1)
    assert.match(searchCommand.text, /CHARSET UTF-8/u)
    assert.match(searchCommand.fullText, /SUBJECT /u)
    assert.match(searchCommand.fullText, /TEXT /u)
    assert.ok(searchCommand.literals.some(literal => literal.toString('utf8') === '通知'))
    assert.deepEqual(server.messages[1].flags, [])

    const message = await readMessage(client, { uid: 11, maxBodyChars: 500 })
    assert.equal(message.uid, 11)
    assert.equal(message.subject, '关于期末课程安排的通知')
    assert.equal(message.from, '教务处 <jwc@tongji.edu.cn>')
    assert.ok(message.body.includes('期末课程安排'))
    assert.equal(message.truncated, false)
    assert.equal(message.attachments.length, 0)
    assert.equal(message.markedRead, true)
    assert.ok(message.flags.includes('\\Seen'))
    assert.ok(server.messages[1].flags.includes('\\Seen'))
    const readText = describeMessage(message)
    assert.match(readText, /状态：已读/u)
    assert.match(readText, /正文：/u)
  } finally {
    client.close()
    await server.stop()
  }
})

test('successful read auto-marks one message once and preserves other flags', async () => {
  const server = await new FakeImapServer().start()
  const client = makeClient(server)
  try {
    await client.connect('student@tongji.edu.cn', 'secret')
    server.messages[1].flags = ['\\Flagged']

    const preview = await peekMessage(client, { uid: 11, maxBodyChars: 500 })
    assert.equal(preview.markedRead, false)
    assert.deepEqual(preview.flags, ['\\Flagged'])
    assert.deepEqual(server.messages[1].flags, ['\\Flagged'])
    assert.equal(server.commands.some(command => /^UID STORE /iu.test(command.text)), false)

    const first = await readMessage(client, { uid: 11, maxBodyChars: 500 })
    assert.equal(first.markedRead, true)
    assert.ok(first.flags.includes('\\Seen'))
    assert.ok(first.flags.includes('\\Flagged'))
    assert.ok(server.messages[1].flags.includes('\\Seen'))
    assert.ok(server.messages[1].flags.includes('\\Flagged'))
    const select = server.commands.find(command => /^SELECT /iu.test(command.text))
    assert.ok(select)
    assert.equal(server.commands.filter(command => /^UID STORE /iu.test(command.text)).length, 1)

    const second = await readMessage(client, { uid: 11, maxBodyChars: 500 })
    assert.equal(second.markedRead, false)
    assert.ok(second.flags.includes('\\Seen'))
    assert.equal(server.commands.filter(command => /^UID STORE /iu.test(command.text)).length, 1)
  } finally {
    client.close()
    await server.stop()
  }
})

test('a failed read does not add the seen flag', async () => {
  const server = await new FakeImapServer().start()
  const client = makeClient(server)
  try {
    await client.connect('student@tongji.edu.cn', 'secret')
    await assert.rejects(
      readMessage(client, { uid: 999 }),
      error => error.code === 'MAIL_MESSAGE_NOT_FOUND',
    )
    assert.equal(server.commands.some(command => /^UID STORE /iu.test(command.text)), false)
  } finally {
    client.close()
    await server.stop()
  }
})

test('saves a UTF-8 plain-text draft to the Drafts folder without sending', async () => {
  const server = await new FakeImapServer().start()
  const client = makeClient(server)
  try {
    await client.connect('student@tongji.edu.cn', 'secret')
    const result = await saveDraft(client, {
      fromEmail: 'student@tongji.edu.cn',
      to: 'teacher@tongji.edu.cn',
      cc: 'friend@tongji.edu.cn',
      subject: '请教一个问题',
      body: '老师您好：\n这是草稿正文。',
    })
    assert.equal(result.folderName, '草稿箱')
    assert.equal(result.uid, 4321)
    assert.equal(server.appended.length, 1)
    assert.match(server.appended[0].text, /APPEND "&g0l6P3ux-" \(\\Draft\) INTERNALDATE/u)
    const parsed = parseMessage(server.appended[0].raw)
    assert.equal(parsed.subject, '请教一个问题')
    assert.equal(parsed.to, 'teacher@tongji.edu.cn')
    assert.equal(parsed.cc, 'friend@tongji.edu.cn')
    assert.equal(parsed.text, '老师您好：\n这是草稿正文。')
    assert.equal(parsed.attachments.length, 0)
  } finally {
    client.close()
    await server.stop()
  }
})

test('marks one message as read with UID STORE and preserves its other flags', async () => {
  const server = await new FakeImapServer().start()
  const client = makeClient(server)
  try {
    await client.connect('student@tongji.edu.cn', 'secret')
    server.messages[1].flags = ['\\Flagged']
    const result = await markMessageRead(client, { folder: 'INBOX', uid: 11 })
    assert.equal(result.folderName, 'INBOX')
    assert.equal(result.uid, 11)
    assert.equal(result.changed, true)
    assert.ok(result.flags.includes('\\Seen'))
    assert.ok(result.flags.includes('\\Flagged'))
    assert.ok(server.messages[1].flags.includes('\\Seen'))
    assert.ok(server.messages[1].flags.includes('\\Flagged'))
    assert.ok(server.commands.some(command => /^SELECT /iu.test(command.text)))
    const store = server.commands.filter(command => /^UID STORE /iu.test(command.text))
    assert.equal(store.length, 1)
    assert.match(store[0].text, /^UID STORE 11 \+FLAGS\.SILENT \(\\Seen\)$/iu)

    const again = await markMessageRead(client, { folder: 'INBOX', uid: 11 })
    assert.equal(again.changed, false)
    assert.equal(server.commands.filter(command => /^UID STORE /iu.test(command.text)).length, 1)
  } finally {
    client.close()
    await server.stop()
  }
})

test('marking a missing UID does not issue a STORE command', async () => {
  const server = await new FakeImapServer().start()
  const client = makeClient(server)
  try {
    await client.connect('student@tongji.edu.cn', 'secret')
    await assert.rejects(
      markMessageRead(client, { folder: 'INBOX', uid: 999 }),
      error => error.code === 'MAIL_MESSAGE_NOT_FOUND',
    )
    assert.equal(server.commands.some(command => /^UID STORE /iu.test(command.text)), false)
  } finally {
    client.close()
    await server.stop()
  }
})

test('falls back to XLIST when LIST has no special-use flags', async () => {
  const server = await new FakeImapServer({ useXLISTForSpecialUse: true }).start()
  const client = makeClient(server)
  try {
    await client.connect('student@tongji.edu.cn', 'secret')
    const boxes = await client.listMailboxes()
    assert.equal(boxes.find(box => box.name === '草稿箱')?.specialUse, 'drafts')
    assert.equal(boxes.find(box => box.name === 'Sent')?.specialUse, 'sent')
    assert.ok(server.commands.some(command => /^XLIST /iu.test(command.text)))
  } finally {
    client.close()
    await server.stop()
  }
})

test('reports authentication failure with the client-password hint', async () => {
  const server = await new FakeImapServer({ loginShouldFail: true }).start()
  const client = makeClient(server)
  let failure
  try {
    await client.connect('student@tongji.edu.cn', 'wrong')
  } catch (error) {
    failure = error
  } finally {
    client.close()
    await server.stop()
  }
  assert.equal(failure?.code, 'IMAP_AUTH_FAILED')
  assert.match(failure.message, /客户端专用密码/u)
})

test('recent window fetches only new headers, refreshes flags, checks UIDVALIDITY and falls back', async () => {
  const client = makeClient({ port: 1 })
  client._mailbox = { raw: 'INBOX', exists: 10000, uidValidity: 42 }
  const requests = []
  let seen = false
  client._command = async ([command]) => {
    const end = client._mailbox.exists
    assert.equal(command.text, `FETCH ${end - 1}:${end} (UID FLAGS)`)
    return { status: 'OK', records: [end - 1, end].map(i => ({
      text: `* ${i} FETCH (UID ${i + 42} FLAGS (${seen ? '\\Seen' : ''}))`,
    })) }
  }
  client.fetchHeaders = async ids => { requests.push(ids); return ids.map(uid => ({ uid, subject: String(uid) })) }
  assert.equal((await client.recentHeaders(2)).length, 2)
  seen = true
  assert.deepEqual((await client.recentHeaders(2))[0].flags, ['\\Seen'])
  client._mailbox.exists++
  await client.recentHeaders(2)
  client._mailbox.uidValidity++
  await client.recentHeaders(2)
  assert.deepEqual(requests, [[10041, 10042], [10043], [10042, 10043]])
  client._command = async () => ({ status: 'BAD' })
  assert.equal(await client.recentHeaders(2), null)
})

test('incremental pages revalidate flags and load only missing headers',async()=>{
 const client=Object.create(ImapClient.prototype)
 client._mailbox={uidValidity:1,raw:'INBOX'}
 const requests=[]
 client.fetchHeaders=async ids=>{requests.push(ids);return ids.map(uid=>({uid,flags:[]}))}
 client._command=async()=>({status:'OK',records:[{text:'* 2 FETCH (UID 3 FLAGS (\\Seen))'}]})
 await client.incrementalHeaders([3])
 const page=await client.incrementalHeaders([3,4])
 assert.deepEqual(requests,[[3],[4]])
 assert.deepEqual(page[0].flags,['\\Seen'])
 client._mailbox.uidValidity=2
 await client.incrementalHeaders([3])
 assert.equal(requests.length,3)
})
