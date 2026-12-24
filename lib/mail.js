import { randomUUID } from 'node:crypto'
import { MailError } from './errors.js'
import { encodeAddressPhrase, encodeHeaderWord, parseMessage } from './mime.js'
import { formatImapSearchDate } from './modutf7.js'
import { formatBytes, formatMailTimestamp, isUnread } from './format.js'

export const IMAP_HOST = 'imap.tongji.edu.cn'
export const IMAP_PORT = 993
export const MAX_LIST_LIMIT = 30
export const DEFAULT_BODY_CHARS = 12_000
export const MAX_BODY_CHARS = 50_000
export const MAX_MESSAGE_BYTES = 35 * 1024 * 1024

function invalid(message) {
  return new MailError(message, 'MAIL_INVALID_ARGS')
}

function boundedLimit(value) {
  if (value === undefined) return 10
  const number = Number(value)
  if (!Number.isInteger(number) || number < 1 || number > MAX_LIST_LIMIT) {
    throw invalid(`limit 必须是 1–${MAX_LIST_LIMIT} 的整数。`)
  }
  return number
}

function boundedBodyChars(value) {
  if (value === undefined) return DEFAULT_BODY_CHARS
  const number = Number(value)
  if (!Number.isInteger(number) || number < 500 || number > MAX_BODY_CHARS) {
    throw invalid(`maxBodyChars 必须是 500–${MAX_BODY_CHARS} 的整数。`)
  }
  return number
}

function ensureNumber(value, label) {
  const number = Number(value)
  if (!Number.isInteger(number) || number <= 0) throw invalid(`${label} 必须是正整数。`)
  return number
}

function normalizedText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function headersFor(client,uids){
  return client.incrementalHeaders?client.incrementalHeaders(uids):client.fetchHeaders(uids)
}

function toSummary(header) {
  return {
    uid: header.uid,
    flags: header.flags,
    subject: header.subject,
    from: header.from,
    to: header.to,
    date: formatMailTimestamp(header.date, header.internalDate),
    size: header.size,
  }
}

/**
 * @param {import('./imap.js').ImapClient} client
 */
export async function listFolders(client) {
  return client.listMailboxes()
}

/**
 * @param {import('./imap.js').ImapClient} client
 * @param {{ folder?: string, limit?: number, unreadOnly?: boolean, beforeUid?: number }} input
 */
export async function listMessages(client, input = {}) {
  const limit = boundedLimit(input.limit)
  const unreadOnly = input.unreadOnly === true
  const beforeUid = input.beforeUid === undefined ? undefined : ensureNumber(input.beforeUid, 'beforeUid')
  const box = await client.openMailbox(input.folder || 'INBOX', { readOnly: true })
  if (!unreadOnly && beforeUid === undefined && client.recentHeaders) {
    const recent = await client.recentHeaders(limit)
    if (recent) {
      const messages = recent.slice().reverse().map(toSummary)
      return { folderName: box.name, total: box.exists, returned: messages.length, hasMore: box.exists > messages.length, messages }
    }
  }
  const criteria=[client.searchWord(unreadOnly?'UNSEEN':'ALL')]
  if(beforeUid>1)criteria.push(client.searchWord('UID'),client.searchWord('1:'+(beforeUid-1)))
  const uids=beforeUid===1?[]:await client.uidSearch(criteria)
  const candidates = uids.filter(uid => beforeUid === undefined || uid < beforeUid)
  const total = candidates.length
  const selected = candidates.slice(-limit).reverse()
  const headers = await headersFor(client,selected)
  const byUid = new Map(headers.map(header => [header.uid, header]))
  const messages = selected.map(uid => byUid.get(uid)).filter(Boolean).map(toSummary)
  return {
    folderName: box.name,
    total,
    returned: messages.length,
    hasMore: total > messages.length,
    messages,
  }
}

/**
 * @param {import('./imap.js').ImapClient} client
 * @param {{ folder?: string, query?: string, from?: string, subject?: string, since?: string,
 *   before?: string, unseen?: boolean, limit?: number }} input
 */
export async function searchMessages(client, input = {}) {
  const limit = boundedLimit(input.limit)
  const query = normalizedText(input.query)
  const from = normalizedText(input.from)
  const subject = normalizedText(input.subject)
  const sinceInput = normalizedText(input.since)
  const beforeInput = normalizedText(input.before)
  if (!query && !from && !subject && !sinceInput && !beforeInput && input.unseen !== true) {
    throw invalid('请至少提供一个搜索条件（query、from、subject、since、before 或 unseen）。')
  }
  const criteria = []
  if (sinceInput) {
    const date = formatImapSearchDate(sinceInput)
    if (!date) throw invalid('since 的日期格式应为 YYYY-MM-DD，且必须是有效日期。')
    criteria.push(client.searchWord('SINCE'), client.searchWord(date))
  }
  if (beforeInput) {
    const date = formatImapSearchDate(beforeInput)
    if (!date) throw invalid('before 的日期格式应为 YYYY-MM-DD，且必须是有效日期。')
    criteria.push(client.searchWord('BEFORE'), client.searchWord(date))
  }
  if (input.unseen === true) criteria.push(client.searchWord('UNSEEN'))
  if (from) criteria.push(client.searchWord('FROM'), client.searchString(from))
  if (subject) criteria.push(client.searchWord('SUBJECT'), client.searchString(subject))
  if (query) criteria.push(client.searchWord('TEXT'), client.searchString(query))

  const box = await client.openMailbox(input.folder || 'INBOX', { readOnly: true })
  const uids = await client.uidSearch(criteria)
  const selected = [...uids].sort((a, b) => a - b).slice(-limit).reverse()
  const headers = await headersFor(client,selected)
  const byUid = new Map(headers.map(header => [header.uid, header]))
  const messages = selected.map(uid => byUid.get(uid)).filter(Boolean).map(toSummary)
  return {
    folderName: box.name,
    total: uids.length,
    returned: messages.length,
    hasMore: uids.length > messages.length,
    messages,
  }
}

async function loadMessage(client, input, markRead) {
  const uid = ensureNumber(input.uid, 'uid')
  const maxBodyChars = boundedBodyChars(input.maxBodyChars)
  const box = await client.openMailbox(input.folder || 'INBOX', { readOnly: !markRead })
  const fetched = await client.fetchMessage(uid, { maxBytes: MAX_MESSAGE_BYTES })
  const parsed = parseMessage(fetched.raw)
  const allText = parsed.text ?? ''
  const body = allText.length > maxBodyChars ? allText.slice(0, maxBodyChars) : allText
  const marked = markRead
    ? await markSelectedMessageRead(client, uid, fetched.flags)
    : { flags: fetched.flags, changed: false }
  return {
    folderName: box.name,
    uidValidity: box.uidValidity,
    uid,
    subject: parsed.subject,
    from: parsed.from,
    to: parsed.to,
    cc: parsed.cc,
    date: formatMailTimestamp(parsed.date, fetched.internalDate),
    size: fetched.size,
    flags: marked.flags,
    markedRead: marked.changed,
    body,
    truncated: allText.length > body.length,
    totalChars: allText.length,
    attachments: parsed.attachments.map(attachment => ({
      filename: attachment.filename,
      contentType: attachment.contentType,
      disposition: attachment.disposition,
      size: attachment.size,
      content: attachment.content,
    })),
  }
}

/**
 * Read a message and add its \Seen flag on the server. This is what opening
 * a message in the sidebar UI uses. The body is
 * fetched with BODY.PEEK[] first, so an unparseable or oversized message is
 * not marked read by a failed fetch. Once the read succeeds, the flag is
 * stored with UID STORE and confirmed with a metadata fetch.
 * @param {import('./imap.js').ImapClient} client
 * @param {{ folder?: string, uid: number, maxBodyChars?: number }} input
 */
export async function readMessage(client, input) {
  return loadMessage(client, input, true)
}

/**
 * Read a message without changing its flags (EXAMINE + BODY.PEEK[]).
 * Used to obtain attachment data without triggering the auto-read behavior.
 * @param {import('./imap.js').ImapClient} client
 * @param {{ folder?: string, uid: number, maxBodyChars?: number }} input
 */
export async function peekMessage(client, input) {
  return loadMessage(client, input, false)
}

async function markSelectedMessageRead(client, uid, currentFlags) {
  if (!isUnread(currentFlags)) return { flags: currentFlags, changed: false }
  await client.markSeen(uid)
  const after = await client.fetchMessageMeta(uid)
  if (isUnread(after.flags)) {
    throw new MailError('邮箱服务器没有确认已读标记，请稍后重试。', 'IMAP_COMMAND_FAILED')
  }
  return { flags: after.flags, changed: true }
}

/**
 * Mark one message as read on the IMAP server by adding its \Seen flag.
 * Reading a message already does this automatically; this operation remains
 * for marking a message without fetching its body.
 * @param {import('./imap.js').ImapClient} client
 * @param {{ folder?: string, uid: number }} input
 */
export async function markMessageRead(client, input) {
  const uid = ensureNumber(input.uid, 'uid')
  const box = await client.openMailbox(input.folder || 'INBOX', { readOnly: false })
  const before = await client.fetchMessageMeta(uid)
  const marked = await markSelectedMessageRead(client, uid, before.flags)
  return { folderName: box.name, uid, flags: marked.flags, changed: marked.changed }
}

const SUMMARY_MESSAGE_LIMIT = 500

function inboxMailbox(boxes) {
  return boxes.find(box => box.specialUse === 'inbox')
    ?? boxes.find(box => box.name.toUpperCase() === 'INBOX')
    ?? { raw: 'INBOX', name: 'INBOX', flags: [], delimiter: null, specialUse: 'inbox' }
}

function junkMailbox(boxes) {
  return boxes.find(box => box.specialUse === 'junk')
    ?? boxes.find(box => /junk|spam|垃圾邮件|垃圾箱/iu.test(box.name))
}

async function collectFolderForSummary(client, box) {
  const opened = await client.openMailbox(box.name, { readOnly: true })
  const recent = await client.recentHeaders?.(SUMMARY_MESSAGE_LIMIT)
  const allUids = recent ? null : await client.uidSearch([client.searchWord('ALL')])
  const total = recent ? opened.exists : allUids.length
  const unreadUids = await client.uidSearch([client.searchWord('UNSEEN')])
  const selected = recent ? recent.map(header => header.uid) : allUids.slice(-SUMMARY_MESSAGE_LIMIT)
  const headers = recent ?? await headersFor(client,selected)
  const known=new Set(selected)
  const older=unreadUids.filter(uid=>!known.has(uid)).slice(-200)
  if(older.length){
    headers.push(...await headersFor(client,older))
    selected.unshift(...older)
  }
  const byUid = new Map(headers.map(header => [header.uid, header]))
  const messages = selected
    .slice()
    .reverse()
    .map(uid => byUid.get(uid))
    .filter(Boolean)
    .map(header => ({ ...toSummary(header), folder: box.name }))
  return {
    name: box.name,
    total,
    unread: unreadUids.length,
    truncated: total > selected.length,
    messages,
  }
}

/**
 * Collect the inbox and junk mailbox into one sender-readable summary.
 * The latest 500 messages of each folder are returned; counts always describe the whole folder.
 * @param {import('./imap.js').ImapClient} client
 */
export async function summarizeInboxAndJunk(client) {
  const boxes = await client.listMailboxes()
  const inboxBox = inboxMailbox(boxes)
  const junkBox = junkMailbox(boxes)
  const inbox = await collectFolderForSummary(client, inboxBox)
  const junk = junkBox
    ? await collectFolderForSummary(client, junkBox)
    : { name: null, total: 0, unread: 0, truncated: false, messages: [] }
  const messages = [...inbox.messages, ...junk.messages].sort((a, b) => {
    const byDate = String(b.date ?? '').localeCompare(String(a.date ?? ''))
    return byDate !== 0 ? byDate : b.uid - a.uid
  })
  return {
    inbox: { name: inbox.name, total: inbox.total, unread: inbox.unread, truncated: inbox.truncated },
    junk: { name: junk.name, total: junk.total, unread: junk.unread, truncated: junk.truncated },
    total: inbox.total + junk.total,
    unread: inbox.unread + junk.unread,
    messages,
  }
}

/**
 * Lightweight unread count for the sidebar badge: INBOX plus the junk folder.
 * @param {import('./imap.js').ImapClient} client
 */
export async function countUnreadInboxAndJunk(client) {
  const boxes = await client.listMailboxes()
  let inboxUnread = 0
  let junkUnread = 0
  const inbox = inboxMailbox(boxes)
  await client.openMailbox(inbox.name, { readOnly: true })
  inboxUnread = (await client.uidSearch([client.searchWord('UNSEEN')])).length
  const junk = junkMailbox(boxes)
  if (junk) {
    await client.openMailbox(junk.name, { readOnly: true })
    junkUnread = (await client.uidSearch([client.searchWord('UNSEEN')])).length
  }
  return { inbox: inboxUnread, junk: junkUnread, total: inboxUnread + junkUnread }
}

function splitAddressList(value) {
  const items = []
  let current = ''
  let quoted = false
  let angle = false
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index]
    if (char === '"' && value[index - 1] !== '\\') quoted = !quoted
    if (char === '<' && !quoted) angle = true
    if (char === '>' && !quoted) angle = false
    if (char === ',' && !quoted && !angle) {
      if (current.trim()) items.push(current.trim())
      current = ''
      continue
    }
    current += char
  }
  if (current.trim()) items.push(current.trim())
  return items
}

function validateHeaderText(value, label) {
  if (typeof value !== 'string') return ''
  if (/[\r\n]/u.test(value)) throw invalid(`${label}不能包含换行符。`)
  return value.trim()
}

function encodeAddressHeader(value, label) {
  const text = validateHeaderText(value, label)
  if (!text) return ''
  return splitAddressList(text).map(encodeAddressPhrase).join(', ')
}

function encodeBody(body) {
  return Buffer.from(body, 'utf8').toString('base64').replace(/.{1,76}/gu, '$&\r\n')
}

/**
 * Build a minimal RFC 5322 draft message. It is intentionally plain text.
 * @param {{ fromEmail: string, to: string, cc?: string, bcc?: string, subject?: string, body: string }} input
 */
export function buildDraftMessage(input) {
  const to = encodeAddressHeader(input.to, '收件人（to）')
  if (!to) throw invalid('收件人（to）不能为空。')
  const cc = encodeAddressHeader(input.cc ?? '', '抄送（cc）')
  const bcc = encodeAddressHeader(input.bcc ?? '', '密送（bcc）')
  const subject = validateHeaderText(input.subject ?? '', '主题（subject）')
  const body = typeof input.body === 'string' ? input.body.replace(/\r\n?/gu, '\n') : ''
  const fromEmail = validateHeaderText(input.fromEmail ?? '', '发件人邮箱')
  const domain = fromEmail.includes('@') ? fromEmail.split('@').pop() : 'tongji.edu.cn'
  const headers = [
    `From: <${fromEmail}>`,
    `To: ${to}`,
  ]
  if (cc) headers.push(`Cc: ${cc}`)
  if (bcc) headers.push(`Bcc: ${bcc}`)
  headers.push(`Subject: ${encodeHeaderWord(subject)}`)
  headers.push(`Date: ${new Date().toUTCString()}`)
  headers.push(`Message-ID: <${randomUUID()}@${domain}>`)
  headers.push('MIME-Version: 1.0')
  headers.push('Content-Type: text/plain; charset=UTF-8')
  headers.push('Content-Transfer-Encoding: base64')
  const bodyBase64 = encodeBody(body)
  return Buffer.from(headers.join('\r\n') + '\r\n\r\n' + bodyBase64 + (bodyBase64.endsWith('\r\n') ? '' : '\r\n'), 'utf8')
}

/**
 * @param {import('./imap.js').ImapClient} client
 * @param {{ fromEmail: string, to: string, cc?: string, bcc?: string, subject?: string, body: string }} input
 */
export async function saveDraft(client, input) {
  const raw = buildDraftMessage(input)
  const boxes = await client.listMailboxes()
  const drafts = boxes.find(box => box.specialUse === 'drafts')
    ?? boxes.find(box => /draft|草稿/iu.test(box.name))
  if (!drafts) {
    throw new MailError('找不到草稿箱文件夹，无法保存草稿。请先在网页邮箱中确认草稿箱存在。', 'MAIL_DRAFTS_FOLDER_MISSING')
  }
  const appended = await client.appendDraft(drafts.raw, raw)
  return {
    folderName: drafts.name,
    uid: appended.uid,
    to: input.to,
    subject: input.subject ?? '',
  }
}

export { isUnread, formatBytes }
