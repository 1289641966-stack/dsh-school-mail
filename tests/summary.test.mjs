import test from 'node:test'
import assert from 'node:assert/strict'
import { countUnreadInboxAndJunk, summarizeInboxAndJunk } from '../lib/mail.js'

function header(uid, from, flags, date, subject) {
  return { uid, from, flags, date, subject, internalDate: undefined, size: 100, to: 'student@tongji.edu.cn' }
}

class SummaryClient {
  constructor(withJunk = true) {
    this.boxes = [
      { name: 'INBOX', raw: 'INBOX', specialUse: 'inbox' },
      { name: 'Drafts', raw: 'Drafts', specialUse: 'drafts' },
    ]
    if (withJunk) this.boxes.push({ name: 'Junk E-mail', raw: 'Junk E-mail', specialUse: 'junk' })
    this.byFolder = {
      INBOX: [
        header(10, '教务处 <jwc@tongji.edu.cn>', ['\\Seen'], 'Mon, 22 Dec 2026 09:00:00 +0800', '第一封'),
        header(11, '教务处 <jwc@tongji.edu.cn>', [], 'Tue, 23 Dec 2026 18:00:00 +0800', '第二封'),
        header(12, 'Nature <noreply@nature.com>', [], 'Tue, 23 Dec 2026 17:00:00 +0800', '第三封'),
      ],
      'Junk E-mail': [
        header(5, '教务处 <jwc@tongji.edu.cn>', [], 'Sun, 21 Dec 2026 09:00:00 +0800', '垃圾邮件一'),
        header(6, 'spam@example.com', ['\\Seen'], 'Sat, 20 Dec 2026 09:00:00 +0800', '垃圾邮件二'),
      ],
    }
    this.current = undefined
  }

  searchWord(value) { return { text: value } }
  async listMailboxes() { return this.boxes }
  async openMailbox(name) { this.current = name; return this.boxes.find(box => box.name === name) }
  async uidSearch(tokens) {
    const word = tokens.map(token => token.text || '').join(' ').replace(/^CHARSET UTF-8 /u, '')
    const list = this.byFolder[this.current]
    if (word === 'ALL') return list.map(item => item.uid).sort((a, b) => a - b)
    if (word === 'UNSEEN') return list.filter(item => !item.flags.includes('\\Seen')).map(item => item.uid).sort((a, b) => a - b)
    throw new Error('unexpected search: ' + word)
  }
  async fetchHeaders(uids) {
    const list = this.byFolder[this.current]
    return uids.map(uid => list.find(item => item.uid === uid)).filter(Boolean)
  }
}

test('summarizeInboxAndJunk merges inbox and junk and counts unread messages', async () => {
  const client = new SummaryClient()
  const summary = await summarizeInboxAndJunk(client)
  assert.equal(summary.inbox.name, 'INBOX')
  assert.equal(summary.inbox.total, 3)
  assert.equal(summary.inbox.unread, 2)
  assert.equal(summary.junk.name, 'Junk E-mail')
  assert.equal(summary.junk.total, 2)
  assert.equal(summary.junk.unread, 1)
  assert.equal(summary.total, 5)
  assert.equal(summary.unread, 3)
  assert.deepEqual(summary.messages.map(item => item.uid), [11, 12, 10, 5, 6])
  assert.equal(summary.messages.find(item => item.uid === 5).folder, 'Junk E-mail')
  assert.equal(summary.messages.find(item => item.uid === 11).folder, 'INBOX')
  assert.equal(summary.messages.find(item => item.uid === 12).subject, '第三封')

  const unread = await countUnreadInboxAndJunk(client)
  assert.deepEqual(unread, { inbox: 2, junk: 1, total: 3 })
})

test('summary handles a mailbox without a junk folder', async () => {
  const summary = await summarizeInboxAndJunk(new SummaryClient(false))
  assert.equal(summary.junk.name, null)
  assert.equal(summary.junk.total, 0)
  assert.equal(summary.junk.unread, 0)
  assert.equal(summary.total, 3)
  assert.equal(summary.unread, 2)
  assert.equal(summary.messages.length, 3)
})

test('older unseen messages are included beyond recent window',async()=>{
 const c=new SummaryClient(false)
 c.recentHeaders=async()=>c.byFolder.INBOX.slice(-1)
 const summary=await summarizeInboxAndJunk(c)
 assert.deepEqual(summary.messages.map(x=>x.uid).sort(),[11,12])
})
