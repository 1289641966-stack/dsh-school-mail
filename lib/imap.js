import net from 'node:net'
import tls from 'node:tls'
import { MailError } from './errors.js'
import { decodeModifiedUtf7, formatImapDateTime } from './modutf7.js'
import { decodeHeaderValue, parseHeaders } from './mime.js'

const CRLF = Buffer.from('\r\n')
const SPECIAL_USE_FLAGS = new Map([
  ['\\inbox', 'inbox'],
  ['\\drafts', 'drafts'],
  ['\\sent', 'sent'],
  ['\\trash', 'trash'],
  ['\\junk', 'junk'],
  ['\\archive', 'archive'],
  ['\\flagged', 'flagged'],
  ['\\all', 'all'],
  ['\\important', 'important'],
])

function quoteImap(value) {
  return '"' + String(value).replace(/\\/gu, '\\\\').replace(/"/gu, '\\"') + '"'
}

function isPrintableAscii(value) {
  return /^[\x20-\x7e]*$/u.test(value)
}

function textToken(text) {
  return { text }
}

function literalToken(value) {
  return { literal: Buffer.isBuffer(value) ? value : Buffer.from(String(value), 'utf8') }
}

/** Prefer a quoted string when it is safe; use a LITERAL+ token for anything else. */
function stringToken(value) {
  const text = String(value)
  if (isPrintableAscii(text)) return textToken(quoteImap(text))
  return literalToken(text)
}

function parseFlags(text) {
  const match = /FLAGS \(([^)]*)\)/iu.exec(text)
  if (!match) return []
  return match[1].split(/\s+/u).filter(Boolean)
}

function parseInternalDate(text) {
  const match = /INTERNALDATE "([^"]+)"/iu.exec(text)
  return match?.[1]
}

function parseUid(text) {
  const match = /\bUID (\d+)\b/u.exec(text)
  return match ? Number(match[1]) : undefined
}

function toUidSet(uids) {
  const sorted = [...new Set(uids.map(Number).filter(Number.isFinite).sort((a, b) => a - b))]
  const groups = []
  for (const uid of sorted) {
    const last = groups[groups.length - 1]
    if (last && uid === last.end + 1) last.end = uid
    else groups.push({ start: uid, end: uid })
  }
  return groups.map(group => group.start === group.end ? String(group.start) : `${group.start}:${group.end}`).join(',')
}

function headerValue(headers, name) {
  return decodeHeaderValue(headers.get(name)?.[0] ?? '')
}

function parseListRecord(record) {
  const match = /^\* (?:LIST|XLIST) \(([^)]*)\) (NIL|"(?:[^"\\]|\\.)*") (.+)$/iu.exec(record.text)
  if (!match) return undefined
  const flags = match[1].split(/\s+/u).filter(Boolean)
  let raw = match[3].trim()
  const literal = /^\u0000L(\d+)\u0000$/u.exec(raw)
  if (literal) raw = record.literals[Number(literal[1])]?.toString('utf8') ?? ''
  else if (raw.startsWith('"') && raw.endsWith('"')) raw = raw.slice(1, -1).replace(/\\(.)/gu, '$1')
  let delimiter
  if (match[2].startsWith('"')) delimiter = match[2].slice(1, -1).replace(/\\(.)/gu, '$1')
  else delimiter = null
  return { raw, name: decodeModifiedUtf7(raw), flags, delimiter }
}

function specialUse(flags) {
  for (const flag of flags) {
    const use = SPECIAL_USE_FLAGS.get(flag.toLowerCase())
    if (use) return use
  }
  return undefined
}

function mergeMailboxes(base, extra) {
  const byRaw = new Map(base.map(box => [box.raw, { ...box, flags: [...box.flags] }]))
  for (const box of extra) {
    const current = byRaw.get(box.raw)
    if (current) {
      for (const flag of box.flags) {
        if (!current.flags.some(item => item.toLowerCase() === flag.toLowerCase())) current.flags.push(flag)
      }
    } else {
      byRaw.set(box.raw, { ...box, flags: [...box.flags] })
    }
  }
  return [...byRaw.values()].map(box => ({ ...box, specialUse: specialUse(box.flags) }))
}

function sortMailboxes(boxes) {
  const rank = { inbox: 0, drafts: 1, sent: 2, archive: 3, junk: 4, trash: 5 }
  return [...boxes].sort((a, b) => {
    const aRank = rank[a.specialUse] ?? 20
    const bRank = rank[b.specialUse] ?? 20
    if (aRank !== bRank) return aRank - bRank
    return a.name.localeCompare(b.name, 'zh-CN')
  })
}

const FOLDER_ALIASES = {
  inbox: 'inbox',
  drafts: 'drafts',
  draft: 'drafts',
  '草稿': 'drafts',
  '草稿箱': 'drafts',
  sent: 'sent',
  '已发送': 'sent',
  '已发送邮件': 'sent',
  archive: 'archive',
  '归档': 'archive',
  spam: 'junk',
  junk: 'junk',
  '垃圾邮件': 'junk',
  trash: 'trash',
  '已删除': 'trash',
  '已删除邮件': 'trash',
  '废纸篓': 'trash',
}

export class ImapClient {
  /**
   * @param {{ host: string, port?: number, secure?: boolean, timeoutMs?: number,
   *   signal?: AbortSignal }} options
   */
  constructor(options) {
    this.host = options.host
    this.secure = options.secure !== false
    this.port = options.port ?? (this.secure ? 993 : 143)
    this.timeoutMs = options.timeoutMs ?? 30_000
    this.signal = options.signal
    this._socket = null
    this._buffer = Buffer.alloc(0)
    this._partial = null
    this._literalNeed = 0
    this._literalChunks = []
    this._queue = []
    this._waiters = []
    this._inflight = null
    this._failed = null
    this._closing = false
    this._tag = 0
    this._capabilities = new Set()
    this._mailboxes = null
    this._authenticated = false
    this._connectReject = null
    this._abortHandler = null
    this._mailbox = null
  }

  /** Whether a negotiated capability (for example `LITERAL+`) is available. */
  hasCapability(name) {
    return this._capabilities.has(name.toUpperCase())
  }

  /**
   * Open the socket, read the greeting, authenticate with LOGIN, and refresh capabilities.
   * @param {string} user
   * @param {string} password
   */
  async connect(user, password) {
    if (this._socket) throw new Error('IMAP connection already exists')
    if (this.signal?.aborted) this._abort()
    else if (this.signal) {
      this._abortHandler = () => this._abort()
      this.signal.addEventListener('abort', this._abortHandler, { once: true })
    }
    if (this._failed) throw this._failed

    await this._openSocket()

    const greeting = await this._nextRecord()
    if (!/^\* (OK|PREAUTH)\b/iu.test(greeting.text)) {
      throw new MailError('邮箱服务器拒绝了连接。', 'IMAP_CONNECTION_FAILED')
    }

    const initialCapabilities = await this._command([textToken('CAPABILITY')])
    if (initialCapabilities.status !== 'OK') {
      throw new MailError('无法读取邮箱服务器能力。', 'IMAP_COMMAND_FAILED')
    }
    this._readCapabilities(initialCapabilities.records)

    if (/^\* PREAUTH\b/iu.test(greeting.text)) {
      this._authenticated = true
      return
    }

    const login = await this._command([textToken('LOGIN'), stringToken(user), stringToken(password)])
    if (login.status !== 'OK') {
      throw new MailError(
        '学校邮箱登录失败：请确认邮箱地址正确，并使用网页邮箱「设置 → 安全设置 → 客户端专用密码」中生成的专用密码（不是网页登录密码）。若仍失败，请确认学校已为账号开启 IMAP 并使用客户端专用密码登录。',
        'IMAP_AUTH_FAILED',
      )
    }
    this._authenticated = true
    this._capabilities.clear()
    const refreshed = await this._command([textToken('CAPABILITY')])
    if (refreshed.status === 'OK') this._readCapabilities(refreshed.records)
    if (this.hasCapability('ID')) {
      const identified = await this._command([
        textToken('ID'),
        textToken('("name" "dsh-school-mail" "version" "1.0.0" "vendor" "DeepSeek Harness")'),
      ])
      // ID is advisory. A server that advertises it but rejects this form remains usable.
      void identified
    }
  }

  async _openSocket() {
    await new Promise((resolve, reject) => {
      let settled = false
      const socket = this.secure
        ? tls.connect({
            host: this.host,
            port: this.port,
            servername: this.host,
            rejectUnauthorized: true,
          })
        : net.connect({ host: this.host, port: this.port })
      this._socket = socket

      const readyEvent = this.secure ? 'secureConnect' : 'connect'
      const cleanup = () => {
        clearTimeout(timer)
        socket.removeListener(readyEvent, onReady)
      }
      const onReady = () => {
        if (settled) return
        settled = true
        cleanup()
        this._connectReject = null
        resolve()
      }
      const timer = setTimeout(() => {
        this._fail(new MailError(`连接邮箱服务器 ${this.host}:${this.port} 超时。请检查网络后重试。`, 'IMAP_TIMEOUT'))
      }, this.timeoutMs)

      this._connectReject = error => {
        if (settled) return
        settled = true
        cleanup()
        this._connectReject = null
        reject(error)
      }

      socket.on(readyEvent, onReady)
      socket.on('data', chunk => this._onData(chunk))
      socket.on('error', error => this._fail(this._wrapConnectionError(error)))
      socket.on('close', () => {
        if (!this._closing && !this._failed) {
          this._fail(new MailError('与邮箱服务器的连接已断开。', 'IMAP_CONNECTION_CLOSED'))
        }
      })

      if (this.secure) {
        // Certificate failures surface through the error event before secureConnect.
        socket.once('secureConnect', () => {
          socket.setTimeout(this.timeoutMs, () => {
            this._fail(new MailError('与邮箱服务器通信超时，请稍后重试。', 'IMAP_TIMEOUT'))
          })
        })
      } else {
        socket.once('connect', () => {
          socket.setTimeout(this.timeoutMs, () => {
            this._fail(new MailError('与邮箱服务器通信超时，请稍后重试。', 'IMAP_TIMEOUT'))
          })
        })
      }
    })
  }

  _abort() {
    this._fail(new MailError('学校邮箱操作已取消。', 'IMAP_ABORTED'))
  }

  _wrapConnectionError(error) {
    if (error instanceof MailError) return error
    const code = error?.code
    const where = `${this.host}:${this.port}`
    if (code === 'ENOTFOUND') {
      return new MailError(`找不到邮箱服务器 ${this.host}，请检查网络或 DNS 设置。`, 'IMAP_CONNECTION_FAILED', { cause: error })
    }
    if (['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH'].includes(code)) {
      return new MailError(`无法连接邮箱服务器 ${where}（${code}）。请确认当前网络可以访问学校邮箱，校外可尝试连接学校 VPN。`, 'IMAP_CONNECTION_FAILED', { cause: error })
    }
    if (code?.startsWith?.('ERR_TLS') || /certificate|self[- ]signed|altnames?/iu.test(error?.message ?? '')) {
      return new MailError(`邮箱服务器 ${where} 的 TLS 证书校验失败（${code ?? 'TLS_ERROR'}），已停止连接。`, 'IMAP_TLS_ERROR', { cause: error })
    }
    const detail = error?.message || code || '未知错误'
    return new MailError(`连接邮箱服务器 ${where} 失败：${detail}`, 'IMAP_CONNECTION_FAILED', { cause: error })
  }

  _onData(chunk) {
    if (this._failed || this._closing) return
    this._buffer = this._buffer.length === 0 ? chunk : Buffer.concat([this._buffer, chunk])
    this._pump()
  }

  _pump() {
    for (;;) {
      if (this._literalNeed > 0) {
        if (this._buffer.length === 0) return
        const take = Math.min(this._literalNeed, this._buffer.length)
        this._literalChunks.push(this._buffer.subarray(0, take))
        this._buffer = this._buffer.subarray(take)
        this._literalNeed -= take
        if (this._literalNeed === 0) {
          this._partial.literals.push(Buffer.concat(this._literalChunks))
          this._literalChunks = []
        }
        continue
      }
      if (!this._partial) this._partial = { text: '', literals: [] }
      const newline = this._buffer.indexOf(CRLF)
      if (newline < 0) return
      const line = this._buffer.subarray(0, newline).toString('utf8')
      this._buffer = this._buffer.subarray(newline + 2)
      const literal = /\{(\d+)\+?\}[ \t]*$/u.exec(line)
      if (literal) {
        this._partial.text += line.slice(0, literal.index) + `\u0000L${this._partial.literals.length}\u0000`
        this._literalNeed = Number(literal[1])
        this._literalChunks = []
        continue
      }
      this._partial.text += line
      const record = this._partial
      this._partial = null
      this._deliver(record)
    }
  }

  _deliver(record) {
    if (this._inflight) {
      const inflight = this._inflight
      const completion = new RegExp('^' + inflight.tag + ' (OK|NO|BAD)(?:\\s+(.*))?$', 'i').exec(record.text)
      if (completion) {
        this._inflight = null
        clearTimeout(inflight.timer)
        inflight.resolve({
          status: completion[1].toUpperCase(),
          info: completion[2] ?? '',
          text: record.text,
          records: inflight.records,
        })
      } else {
        inflight.records.push(record)
      }
      return
    }
    const waiter = this._waiters.shift()
    if (waiter) waiter.resolve(record)
    else this._queue.push(record)
  }

  _fail(error) {
    if (this._failed) return
    const mailError = error instanceof MailError
      ? error
      : new MailError(`学校邮箱连接失败：${error?.message || '未知错误'}`, 'IMAP_CONNECTION_FAILED', { cause: error })
    this._failed = mailError
    this._closing = true
    try {
      this._socket?.destroy()
    } catch {
      // The socket may already be gone.
    }
    if (this._connectReject) {
      const reject = this._connectReject
      this._connectReject = null
      reject(mailError)
    }
    if (this._inflight) {
      const inflight = this._inflight
      this._inflight = null
      clearTimeout(inflight.timer)
      inflight.reject(mailError)
    }
    for (const waiter of this._waiters.splice(0)) waiter.reject(mailError)
  }

  _nextRecord() {
    if (this._queue.length > 0) return Promise.resolve(this._queue.shift())
    if (this._failed) return Promise.reject(this._failed)
    return new Promise((resolve, reject) => this._waiters.push({ resolve, reject }))
  }

  _readCapabilities(records) {
    for (const record of records) {
      const match = /^\* CAPABILITY\s+(.+)$/iu.exec(record.text)
      if (!match) continue
      for (const capability of match[1].trim().split(/\s+/u)) this._capabilities.add(capability.toUpperCase())
    }
  }

  _encodeCommand(tag, tokens) {
    const pieces = [Buffer.from(tag + ' ', 'ascii')]
    for (let index = 0; index < tokens.length; index += 1) {
      if (index > 0) pieces.push(Buffer.from(' '))
      const token = tokens[index]
      if (token.literal !== undefined) {
        if (!this.hasCapability('LITERAL+')) {
          throw new MailError('邮箱服务器未声明支持 LITERAL+，无法发送这段非 ASCII 内容。', 'IMAP_LITERAL_UNSUPPORTED')
        }
        pieces.push(Buffer.from(`{${token.literal.length}+}\r\n`, 'ascii'))
        pieces.push(token.literal)
      } else {
        pieces.push(Buffer.from(token.text, 'utf8'))
      }
    }
    pieces.push(CRLF)
    return Buffer.concat(pieces)
  }

  _command(tokens) {
    if (this._failed) return Promise.reject(this._failed)
    if (this._inflight) return Promise.reject(new Error('IMAP commands cannot overlap'))
    const tag = 'S' + String(++this._tag).padStart(4, '0')
    let payload
    try {
      payload = this._encodeCommand(tag, tokens)
    } catch (error) {
      return Promise.reject(error)
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._fail(new MailError('等待邮箱服务器响应超时，请稍后重试。', 'IMAP_TIMEOUT'))
      }, this.timeoutMs)
      this._inflight = {
        tag,
        records: this._queue.splice(0),
        timer,
        resolve,
        reject,
      }
      try {
        this._socket.write(payload)
      } catch (error) {
        this._fail(this._wrapConnectionError(error))
      }
    })
  }

  _commandError(operation, result) {
    const detail = String(result.info ?? '').replace(/\s+/gu, ' ').trim().slice(0, 260)
    return new MailError(`${operation}失败${detail ? `：${detail}` : '。'}`, 'IMAP_COMMAND_FAILED')
  }

  /**
   * List all folders, including special-use markers when the server provides them.
   * @returns {Promise<Array<{ raw: string, name: string, flags: string[], delimiter: string | null, specialUse?: string }>>}
   */
  async listMailboxes() {
    if (this._mailboxes) return this._mailboxes
    const list = await this._command([textToken('LIST'), textToken('""'), textToken('"*"')])
    if (list.status !== 'OK') throw this._commandError('列出邮件文件夹', list)
    let boxes = mergeMailboxes(list.records.map(parseListRecord).filter(Boolean), [])
    if (!boxes.some(box => box.specialUse)) {
      try {
        const xlist = await this._command([textToken('XLIST'), textToken('""'), textToken('"*"')])
        if (xlist.status === 'OK') {
          const extra = xlist.records.map(parseListRecord).filter(Boolean)
          boxes = mergeMailboxes(boxes, extra)
        }
      } catch {
        // XLIST is an extension; a server without it may still return SPECIAL-USE flags from LIST.
      }
    }
    this._mailboxes = sortMailboxes(boxes)
    return this._mailboxes
  }

  /**
   * Resolve a user-facing folder name or a special-use alias to its wire name.
   * @param {string | undefined} value
   */
  async resolveMailbox(value) {
    const boxes = await this.listMailboxes()
    const wanted = (typeof value === 'string' && value.trim()) || 'INBOX'
    const exact = boxes.find(box => box.raw === wanted || box.name === wanted)
      ?? boxes.find(box => box.raw.toLowerCase() === wanted.toLowerCase() || box.name.toLowerCase() === wanted.toLowerCase())
    if (exact) return exact
    if (wanted.toUpperCase() === 'INBOX') return boxes.find(box => box.specialUse === 'inbox') ?? { raw: 'INBOX', name: 'INBOX', flags: [], delimiter: null, specialUse: 'inbox' }
    const alias = FOLDER_ALIASES[wanted.toLowerCase()]
    if (alias) {
      const match = boxes.find(box => box.specialUse === alias)
      if (match) return match
    }
    throw new MailError(`找不到邮件文件夹「${wanted}」。可用的文件夹：${boxes.slice(0, 30).map(box => box.name).join('、') || '（无）'}`, 'MAIL_FOLDER_NOT_FOUND')
  }

  /**
   * Open a mailbox in read-only mode (EXAMINE) or read-write mode (SELECT).
   * @param {string | undefined} folder
   * @param {{ readOnly?: boolean }} [options]
   */
  async openMailbox(folder, options = {}) {
    const box = await this.resolveMailbox(folder)
    const readOnly = options.readOnly !== false
    const command = readOnly ? 'EXAMINE' : 'SELECT'
    const result = await this._command([textToken(command), stringToken(box.raw)])
    if (result.status !== 'OK') throw this._commandError(`打开邮件文件夹「${box.name}」`, result)
    let exists = 0
    let uidValidity
    for (const record of result.records) {
      const existsMatch = /^\* (\d+) EXISTS\b/iu.exec(record.text)
      if (existsMatch) exists = Number(existsMatch[1])
      const validityMatch = /UIDVALIDITY (\d+)/iu.exec(record.text)
      if (validityMatch) uidValidity = Number(validityMatch[1])
    }
    this._mailbox = { ...box, exists, uidValidity }
    return this._mailbox
  }

  // Sequence numbers select a small recent window. Cache by stable UID,
  // never by position. Refresh flags even for immutable header cache hits.
  async incrementalHeaders(uids){
    const box=this._mailbox
    if(!box?.uidValidity||!uids.length)return this.fetchHeaders(uids)
    const cache=this.headerCache??=new Map()
    const key=uid=>JSON.stringify([box.raw,box.uidValidity,uid])
    const hits=uids.filter(uid=>cache.has(key(uid)))
    const rows=new Map()
    if(hits.length){
      const result=await this._command([textToken('UID FETCH '+toUidSet(hits)+' (UID FLAGS)')])
      if(result.status==='OK')for(const record of result.records){
        const uid=parseUid(record.text)
        if(hits.includes(uid)&&/\bFLAGS \(/i.test(record.text))rows.set(uid,{...cache.get(key(uid)),flags:parseFlags(record.text)})
      }
    }
    const missing=uids.filter(uid=>!rows.has(uid))
    if(missing.length)for(const header of await this.fetchHeaders(missing)){
      rows.set(header.uid,header)
      cache.set(key(header.uid),header)
      if(cache.size>3000)cache.delete(cache.keys().next().value)
    }
    return uids.map(uid=>rows.get(uid)).filter(Boolean)
  }

  async recentHeaders(limit) {
    const box = this._mailbox
    if (!Number.isSafeInteger(box?.exists) || box.exists < 0 || !box.uidValidity) return null
    if (!box.exists) return []
    const first = Math.max(1, box.exists - limit + 1)
    const result = await this._command([textToken(`FETCH ${first}:${box.exists} (UID FLAGS)`)])
    if (result.status !== 'OK') return null
    const rows = new Map()
    for (const record of result.records) {
      const match = /^\* (\d+) FETCH\b/iu.exec(record.text)
      if (!match || Number(match[1]) < first || Number(match[1]) > box.exists) continue
      const uid = parseUid(record.text)
      if (uid && /\bFLAGS \(/iu.test(record.text)) rows.set(Number(match[1]), { uid, flags: parseFlags(record.text) })
    }
    if (rows.size !== box.exists - first + 1) return null
    const cache = this.headerCache ??= new Map()
    const key = uid => JSON.stringify([box.raw, box.uidValidity, uid])
    const ordered = [...rows].sort(([a], [b]) => a - b).map(([, row]) => row)
    const missing = ordered.filter(row => !cache.has(key(row.uid))).map(row => row.uid)
    const fresh = missing.length ? await this.fetchHeaders(missing) : []
    for (const header of fresh) {
      cache.set(key(header.uid), header)
      if (cache.size > 3000) cache.delete(cache.keys().next().value)
    }
    const headers = []
    for (const { uid, flags } of ordered) {
      const header = cache.get(key(uid))
      if (!header) return null
      headers.push({ ...header, flags })
    }
    return headers
  }

  /**
   * Search in the currently open mailbox.
   * Criteria tokens must be prepared by the caller and use IMAP SEARCH grammar.
   * @param {Array<{ text?: string, literal?: Buffer }>} criteriaTokens
   * @returns {Promise<number[]>}
   */
  async uidSearch(criteriaTokens) {
    // Coremail requires CHARSET UTF-8 for CJK literals, while some Coremail
    // deployments reject an explicit CHARSET on otherwise ASCII-only searches.
    // Declare it only when the caller actually supplied a non-ASCII literal.
    const needsCharset = criteriaTokens.some(token => token.literal !== undefined)
    const command = [textToken('UID'), textToken('SEARCH')]
    if (needsCharset) command.push(textToken('CHARSET'), textToken('UTF-8'))
    command.push(...criteriaTokens)
    const result = await this._command(command)
    if (result.status !== 'OK') throw this._commandError('搜索邮件', result)
    const uids = []
    for (const record of result.records) {
      const match = /^\* SEARCH(?:\s+(.*))?$/iu.exec(record.text)
      if (!match?.[1]) continue
      for (const part of match[1].split(/\s+/u)) {
        const uid = Number(part)
        if (Number.isInteger(uid) && uid > 0) uids.push(uid)
      }
    }
    return [...new Set(uids)].sort((a, b) => a - b)
  }

  /** Build an IMAP string token for SEARCH values. */
  searchString(value) {
    return stringToken(value)
  }

  /** Build plain SEARCH keyword tokens. */
  searchWord(value) {
    return textToken(value)
  }

  /**
   * Fetch header summaries for UIDs in the current mailbox.
   * @param {number[]} uids
   */
  async fetchHeaders(uids) {
    if (uids.length === 0) return []
    const set = toUidSet(uids)
    if (!set) return []
    const result = await this._command([
      textToken(`UID FETCH ${set} (UID FLAGS INTERNALDATE RFC822.SIZE BODY.PEEK[HEADER.FIELDS (FROM TO CC SUBJECT DATE MESSAGE-ID)])`),
    ])
    if (result.status !== 'OK') throw this._commandError('读取邮件头部', result)
    const byUid = new Map()
    for (const record of result.records) {
      if (!/^\* \d+ FETCH\b/iu.test(record.text)) continue
      const uid = parseUid(record.text)
      if (uid === undefined) continue
      const headerBytes = record.literals[0] ?? Buffer.alloc(0)
      const headers = parseHeaders(headerBytes)
      const sizeMatch = /RFC822\.SIZE (\d+)/iu.exec(record.text)
      byUid.set(uid, {
        uid,
        flags: parseFlags(record.text),
        internalDate: parseInternalDate(record.text),
        size: sizeMatch ? Number(sizeMatch[1]) : undefined,
        subject: headerValue(headers, 'subject'),
        from: headerValue(headers, 'from'),
        to: headerValue(headers, 'to'),
        cc: headerValue(headers, 'cc'),
        date: headerValue(headers, 'date'),
        messageId: headerValue(headers, 'message-id'),
      })
    }
    return uids.map(uid => byUid.get(uid)).filter(Boolean)
  }

  /**
   * Fetch lightweight metadata for one UID.
   * @param {number} uid
   */
  async fetchMessageMeta(uid) {
    const result = await this._command([textToken(`UID FETCH ${uid} (UID FLAGS INTERNALDATE RFC822.SIZE)`)])
    if (result.status !== 'OK') throw this._commandError('读取邮件信息', result)
    const record = result.records.find(item => /^\* \d+ FETCH\b/iu.test(item.text) && parseUid(item.text) === uid)
    if (!record) {
      throw new MailError(`在当前文件夹中找不到 UID 为 ${uid} 的邮件，它可能已被移动或删除。请重新列出邮件。`, 'MAIL_MESSAGE_NOT_FOUND')
    }
    const sizeMatch = /RFC822\.SIZE (\d+)/iu.exec(record.text)
    return {
      uid,
      flags: parseFlags(record.text),
      internalDate: parseInternalDate(record.text),
      size: sizeMatch ? Number(sizeMatch[1]) : undefined,
    }
  }

  /**
   * Fetch the raw RFC 5322 bytes of one message in the current mailbox.
   * @param {number} uid
   * @param {{ maxBytes?: number }} [options]
   */
  async fetchMessage(uid, options = {}) {
    const maxBytes = options.maxBytes ?? 35 * 1024 * 1024
    const meta = await this.fetchMessageMeta(uid)
    if (meta.size !== undefined && meta.size > maxBytes) {
      throw new MailError(
        `这封邮件大小为 ${(meta.size / 1024 / 1024).toFixed(1)} MB，超过单次读取上限 ${Math.round(maxBytes / 1024 / 1024)} MB。请改用网页邮箱查看。`,
        'MAIL_MESSAGE_TOO_LARGE',
      )
    }
    const result = await this._command([textToken(`UID FETCH ${uid} (UID FLAGS INTERNALDATE RFC822.SIZE BODY.PEEK[])`)])
    if (result.status !== 'OK') throw this._commandError('读取邮件', result)
    const record = result.records.find(item => /^\* \d+ FETCH\b/iu.test(item.text) && parseUid(item.text) === uid && item.literals.length > 0)
    if (!record) {
      throw new MailError(`在当前文件夹中找不到 UID 为 ${uid} 的邮件，它可能已被移动或删除。请重新列出邮件。`, 'MAIL_MESSAGE_NOT_FOUND')
    }
    const body = record.literals.reduce((largest, current) => current.length > largest.length ? current : largest, Buffer.alloc(0))
    return { ...meta, raw: body }
  }

  /**
   * Add the IMAP \\Seen flag to one message in the currently selected read-write mailbox.
   * @param {number} uid
   */
  async markSeen(uid) {
    const result = await this._command([textToken(`UID STORE ${uid} +FLAGS.SILENT (\\Seen)`)])
    if (result.status !== 'OK') throw this._commandError('标记邮件为已读', result)
  }

  /**
   * Append a message to the drafts folder with the IMAP \Draft flag.
   * @param {string} mailboxRaw wire-format mailbox name
   * @param {Buffer} raw RFC 5322 message
   * @returns {Promise<{ uid?: number }>}
   */
  async appendDraft(mailboxRaw, raw) {
    const message = Buffer.isBuffer(raw) ? raw : Buffer.from(raw)
    const date = formatImapDateTime(new Date())
    const result = await this._command([
      textToken('APPEND'),
      stringToken(mailboxRaw),
      textToken('(\\Draft)'),
      textToken('INTERNALDATE'),
      stringToken(date),
      literalToken(message),
    ])
    if (result.status !== 'OK') throw this._commandError('保存草稿', result)
    const appended = /\[APPENDUID (\d+) (\d+)\]/iu.exec(result.info || result.text)
    return appended ? { uid: Number(appended[2]) } : {}
  }

  /** Best-effort polite close; never throws. */
  close() {
    this._closing = true
    if (this.signal && this._abortHandler) {
      this.signal.removeEventListener('abort', this._abortHandler)
      this._abortHandler = null
    }
    const socket = this._socket
    this._socket = null
    if (!socket || socket.destroyed) return
    try {
      if (!this._failed) {
        socket.write('ZZ LOGOUT\r\n')
        socket.end()
        setTimeout(() => socket.destroy(), 1000).unref?.()
      } else {
        socket.destroy()
      }
    } catch {
      socket.destroy()
    }
  }
}

export { SPECIAL_USE_FLAGS }
