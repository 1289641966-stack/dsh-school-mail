import net from 'node:net'
import { encodeHeaderWord } from '../lib/mime.js'
import { encodeModifiedUtf7 } from '../lib/modutf7.js'

const CRLF = Buffer.from('\r\n')

function quote(value) {
  return '"' + String(value).replace(/\\/gu, '\\\\').replace(/"/gu, '\\"') + '"'
}

function expandUidSet(value) {
  const result = []
  for (const part of value.split(',')) {
    if (part.includes(':')) {
      const [start, end] = part.split(':').map(Number)
      for (let uid = start; uid <= end; uid += 1) result.push(uid)
    } else {
      const uid = Number(part)
      if (Number.isInteger(uid)) result.push(uid)
    }
  }
  return result
}

function headerFields(message) {
  const fields = [
    `From: ${message.from}`,
    `To: ${message.to || 'student@tongji.edu.cn'}`,
    `Subject: ${encodeHeaderWord(message.subject || '')}`,
    `Date: ${message.date || 'Tue, 23 Dec 2026 19:00:00 +0800'}`,
  ]
  if (message.cc) fields.push(`Cc: ${message.cc}`)
  fields.push('MIME-Version: 1.0')
  return Buffer.from(fields.join('\r\n') + '\r\n\r\n', 'utf8')
}

function rawMessage({ subject, from, to, date, text }) {
  return Buffer.from([
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${encodeHeaderWord(subject)}`,
    `Date: ${date}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(text, 'utf8').toString('base64').replace(/.{1,76}/gu, '$&\r\n'),
  ].join('\r\n'), 'utf8')
}

/**
 * A tiny plaintext IMAP test double. Only what the plugin's client uses is implemented.
 */
export class FakeImapServer {
  constructor(options = {}) {
    this.loginShouldFail = options.loginShouldFail === true
    this.useXLISTForSpecialUse = options.useXLISTForSpecialUse === true
    this.listEntries = options.listEntries ?? [
      { raw: 'INBOX', flags: ['\\HasNoChildren', '\\Inbox'] },
      { raw: encodeModifiedUtf7('草稿箱'), flags: ['\\HasNoChildren', '\\Drafts'] },
      { raw: 'Sent', flags: ['\\HasNoChildren', '\\Sent'] },
    ]
    this.messages = options.messages ?? [
      {
        uid: 10,
        subject: '第一封测试邮件',
        from: '教务处 <jwc@tongji.edu.cn>',
        date: 'Mon, 22 Dec 2026 09:00:00 +0800',
        internalDate: '22-Dec-2026 09:00:00 +0800',
        flags: ['\\Seen'],
        raw: rawMessage({
          subject: '第一封测试邮件',
          from: '教务处 <jwc@tongji.edu.cn>',
          to: 'student@tongji.edu.cn',
          date: 'Mon, 22 Dec 2026 09:00:00 +0800',
          text: '这是第一封测试邮件。',
        }),
      },
      {
        uid: 11,
        subject: '关于期末课程安排的通知',
        from: '教务处 <jwc@tongji.edu.cn>',
        date: 'Tue, 23 Dec 2026 18:00:00 +0800',
        internalDate: '23-Dec-2026 18:00:00 +0800',
        flags: [],
        raw: rawMessage({
          subject: '关于期末课程安排的通知',
          from: '教务处 <jwc@tongji.edu.cn>',
          to: 'student@tongji.edu.cn',
          date: 'Tue, 23 Dec 2026 18:00:00 +0800',
          text: '这是关于期末课程安排的通知正文。\n请查看附件。',
        }),
      },
    ]
    this.searchUids = options.searchUids ?? [10, 11]
    this.commands = []
    this.appended = []
    this.nextAppendUid = 4321
    this.server = null
    this.port = null
    this.sockets = new Set()
  }

  async start() {
    this.server = net.createServer(socket => this._onConnection(socket))
    await new Promise((resolve, reject) => {
      this.server.once('error', reject)
      this.server.listen(0, '127.0.0.1', () => resolve())
    })
    this.port = this.server.address().port
    return this
  }

  async stop() {
    for (const socket of this.sockets) socket.destroy()
    this.sockets.clear()
    if (!this.server) return
    await new Promise(resolve => this.server.close(() => resolve()))
    this.server = null
  }

  _write(socket, data) {
    if (!socket.destroyed) socket.write(data)
  }

  _onConnection(socket) {
    this.sockets.add(socket)
    let buffer = Buffer.alloc(0)
    socket.on('close', () => this.sockets.delete(socket))
    socket.on('error', () => {})
    socket.on('data', chunk => {
      buffer = Buffer.concat([buffer, chunk])
      for (;;) {
        const parsed = tryReadCommand(buffer)
        if (!parsed) break
        buffer = buffer.subarray(parsed.consumed)
        this._handle(socket, parsed.command)
      }
    })
    this._write(socket, '* OK Fake Coremail ready\r\n')
  }

  _listEntryText(entry, { xlist = false } = {}) {
    let flags = entry.flags
    if (xlist) {
      flags = flags.map(flag => flag.toLowerCase() === '\\inbox' ? '\\Inbox'
        : flag.toLowerCase() === '\\drafts' ? '\\Drafts'
          : flag.toLowerCase() === '\\sent' ? '\\Sent' : '')
    } else if (this.useXLISTForSpecialUse) {
      flags = entry.flags.filter(flag => !['\\inbox', '\\drafts', '\\sent'].includes(flag.toLowerCase()))
    }
    flags = flags.filter(Boolean)
    return `* ${xlist ? 'XLIST' : 'LIST'} (${flags.join(' ')}) "/" ${quote(entry.raw)}`
  }

  _handle(socket, command) {
    this.commands.push(command)
    const { tag, text, literals } = command
    const name = text
    if (/^CAPABILITY/iu.test(name)) {
      this._write(socket, `* CAPABILITY IMAP4rev1 LITERAL+ UIDPLUS SPECIAL-USE\r\n${tag} OK CAPABILITY completed\r\n`)
      return
    }
    if (/^LOGIN/iu.test(name)) {
      if (this.loginShouldFail) {
        this._write(socket, `${tag} NO [AUTHENTICATIONFAILED] Invalid credentials\r\n`)
      } else {
        this._write(socket, `${tag} OK LOGIN completed\r\n`)
      }
      return
    }
    if (/^(LIST|XLIST) /iu.test(name)) {
      const isXlist = /^XLIST /iu.test(name)
      if (isXlist && !this.useXLISTForSpecialUse) {
        this._write(socket, `${tag} BAD Unknown command\r\n`)
        return
      }
      if (!isXlist && this.useXLISTForSpecialUse) {
        const lines = this.listEntries.map(entry => this._listEntryText(entry))
        this._write(socket, lines.join('\r\n') + '\r\n' + `${tag} OK LIST completed\r\n`)
        return
      }
      const lines = this.listEntries.map(entry => this._listEntryText(entry, { xlist: isXlist }))
      this._write(socket, lines.join('\r\n') + '\r\n' + `${tag} OK ${isXlist ? 'XLIST' : 'LIST'} completed\r\n`)
      return
    }
    if (/^EXAMINE /iu.test(name)) {
      this._write(socket, `* ${this.messages.length} EXISTS\r\n* OK [UIDVALIDITY 77] UIDs valid\r\n${tag} OK [READ-ONLY] EXAMINE completed\r\n`)
      return
    }
    if (/^SELECT /iu.test(name)) {
      this._write(socket, `* ${this.messages.length} EXISTS\r\n* OK [UIDVALIDITY 77] UIDs valid\r\n${tag} OK [READ-WRITE] SELECT completed\r\n`)
      return
    }
    if (/^UID STORE /iu.test(name)) {
      const match = /^UID STORE ([^ ]+) ([+-])FLAGS(?:\.SILENT)? \(([^)]*)\)\s*$/iu.exec(name)
      if (!match) {
        this._write(socket, `${tag} BAD Invalid store\r\n`)
        return
      }
      const uids = expandUidSet(match[1])
      const adding = match[2] === '+'
      const flags = match[3].split(/\s+/u).filter(Boolean)
      for (const message of this.messages) {
        if (!uids.includes(message.uid)) continue
        for (const flag of flags) {
          if (adding) {
            if (!message.flags.some(existing => existing.toLowerCase() === flag.toLowerCase())) message.flags.push(flag)
          } else {
            message.flags = message.flags.filter(existing => existing.toLowerCase() !== flag.toLowerCase())
          }
        }
      }
      this._write(socket, `${tag} OK STORE completed\r\n`)
      return
    }
    if (/^UID SEARCH /iu.test(name)) {
      this._write(socket, `* SEARCH ${this.searchUids.join(' ')}\r\n${tag} OK SEARCH completed\r\n`)
      return
    }
    if (/^UID FETCH /iu.test(name)) {
      const match = /^UID FETCH ([^ ]+) \((.*)\)\s*$/iu.exec(name)
      if (!match) {
        this._write(socket, `${tag} BAD Invalid fetch\r\n`)
        return
      }
      const uids = expandUidSet(match[1])
      const what = match[2]
      let response = ''
      for (const uid of uids) {
        const message = this.messages.find(item => item.uid === uid)
        if (!message) continue
        const flags = `(${message.flags.join(' ')})`
        const common = `UID ${message.uid} FLAGS ${flags} INTERNALDATE "${message.internalDate}" RFC822.SIZE ${message.raw.length}`
        if (/BODY\.PEEK\[HEADER\.FIELDS/iu.test(what)) {
          const header = headerFields(message)
          response += `* 1 FETCH (${common} BODY[HEADER.FIELDS (FROM TO CC SUBJECT DATE MESSAGE-ID)] {${header.length}}\r\n`
          response += header.toString('latin1') + ')\r\n'
        } else if (/BODY\.PEEK\[\]/iu.test(what)) {
          response += `* 1 FETCH (${common} BODY[] {${message.raw.length}}\r\n`
          response += message.raw.toString('latin1') + ')\r\n'
        } else {
          response += `* 1 FETCH (${common})\r\n`
        }
      }
      this._write(socket, Buffer.from(response + `${tag} OK FETCH completed\r\n`, 'latin1'))
      return
    }
    if (/^APPEND /iu.test(name)) {
      this.appended.push({ text: name, raw: literals[0] })
      const uid = this.nextAppendUid++
      this._write(socket, `${tag} OK [APPENDUID 77 ${uid}] Append completed\r\n`)
      return
    }
    if (/^LOGOUT/iu.test(name)) {
      this._write(socket, `* BYE Fake closing\r\n${tag} OK LOGOUT completed\r\n`)
      socket.end()
      return
    }
    this._write(socket, `${tag} BAD Unknown command\r\n`)
  }
}

function tryReadCommand(buffer) {
  let offset = 0
  const parts = []
  const literals = []
  for (;;) {
    const newline = buffer.indexOf(CRLF, offset)
    if (newline < 0) return null
    const line = buffer.subarray(offset, newline).toString('utf8')
    const literal = /\{(\d+)\+?\}$/u.exec(line)
    if (literal) {
      parts.push(line.slice(0, literal.index))
      const length = Number(literal[1])
      const start = newline + 2
      if (buffer.length < start + length) return null
      literals.push(buffer.subarray(start, start + length))
      parts.push('\u0000LITERAL\u0000')
      offset = start + length
      continue
    }
    parts.push(line)
    offset = newline + 2
    break
  }
  const first = parts[0]
  const fullText = parts.join(' ')
  const match = /^(\S+) ([\s\S]+)$/u.exec(first)
  if (!match) return { consumed: offset, command: { tag: '?', text: first, fullText, literals } }
  return {
    consumed: offset,
    command: { tag: match[1], text: match[2], fullText, literals },
  }
}
