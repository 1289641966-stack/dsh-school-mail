import { parseImapDateTime } from './modutf7.js'

const SPECIAL_LABELS = {
  inbox: '收件箱',
  drafts: '草稿箱',
  sent: '已发送',
  trash: '已删除',
  junk: '垃圾邮件',
  archive: '归档',
  flagged: '星标邮件',
  all: '全部邮件',
  important: '重要邮件',
}

const shanghaiFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/**
 * @param {unknown} value
 * @param {number} length
 */
export function clip(value, length = 180) {
  const text = String(value ?? '').replace(/\s+/gu, ' ').trim()
  return text.length > length ? text.slice(0, length - 1) + '…' : text
}

/** @param {string[]} flags */
export function isUnread(flags) {
  return !flags.some(flag => flag.toLowerCase() === '\\seen')
}

/** @param {string | undefined} value */
function parseHeaderDate(value) {
  if (!value) return undefined
  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time) : undefined
}

/**
 * @param {Date | undefined} date
 * @returns {string}
 */
export function formatShanghaiTimestamp(date) {
  if (!date) return ''
  try {
    return shanghaiFormatter.format(date)
  } catch {
    return date.toISOString()
  }
}

/**
 * Use the RFC 5322 Date when it parses and fall back to the server's INTERNALDATE.
 * @param {string | undefined} headerDate
 * @param {string | undefined} internalDate
 */
export function formatMailTimestamp(headerDate, internalDate) {
  const date = parseHeaderDate(headerDate) ?? parseImapDateTime(internalDate)
  if (date) return formatShanghaiTimestamp(date)
  return clip(headerDate || internalDate || '未知时间', 80)
}

/** @param {number} bytes */
export function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return '未知大小'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/**
 * @param {Array<{ name: string, specialUse?: string }>} boxes
 */
export function describeFolders(boxes) {
  if (boxes.length === 0) return '邮箱服务器没有返回任何可用的文件夹。'
  const lines = [`邮箱文件夹（共 ${boxes.length} 个，名称可用于 school_mail_list / school_mail_search 的 folder 参数）：`]
  for (const box of boxes) {
    const label = box.specialUse ? SPECIAL_LABELS[box.specialUse] ?? box.specialUse : undefined
    lines.push(`- ${box.name}${label ? `（${label}）` : ''}`)
  }
  return lines.join('\n')
}

/**
 * @param {{ uid: number, subject?: string, from?: string, date?: string, flags: string[] }} summary
 */
export function describeSummary(summary) {
  const state = isUnread(summary.flags ?? []) ? '未读' : '已读'
  return `- UID ${summary.uid} | ${state} | ${summary.date || '未知时间'} | ${clip(summary.from || '（未知发件人）', 100)} | ${clip(summary.subject || '（无主题）', 180)}`
}

/**
 * @param {{ folderName: string, total: number, returned: number, hasMore: boolean,
 *   messages: Array<{ uid: number, subject?: string, from?: string, date?: string, flags: string[] }> }} result
 */
export function describeMessageList(result) {
  const lines = []
  if (result.returned === 0) {
    lines.push(result.total === 0
      ? `文件夹「${result.folderName}」中没有符合条件的邮件。`
      : `文件夹「${result.folderName}」中有 ${result.total} 封符合条件的邮件，但本次没有取到摘要。`)
    return lines.join('\n')
  }
  lines.push(`文件夹「${result.folderName}」：共 ${result.total} 封符合条件的邮件，显示其中最新 ${result.returned} 封（新 → 旧）。`)
  for (const summary of result.messages) lines.push(describeSummary(summary))
  if (result.hasMore) {
    const oldest = result.messages[result.messages.length - 1].uid
    lines.push(`还有更早的邮件。查看下一页：school_mail_list，folder="${result.folderName}"，beforeUid=${oldest}。`)
  }
  return lines.join('\n')
}

/**
 * @param {{
 *   folderName: string, uid: number, subject?: string, from?: string, to?: string, cc?: string,
 *   date?: string, size?: number, flags?: string[], body: string, truncated?: boolean, totalChars?: number,
 *   attachments?: Array<{ filename: string, contentType: string, size: number, disposition?: string }>
 * }} message
 */
export function describeMessage(message) {
  const lines = []
  lines.push(`文件夹：${message.folderName}`)
  lines.push(`UID：${message.uid}`)
  lines.push(`主题：${message.subject || '（无主题）'}`)
  lines.push(`发件人：${message.from || '（未知）'}`)
  if (message.to) lines.push(`收件人：${message.to}`)
  if (message.cc) lines.push(`抄送：${message.cc}`)
  lines.push(`时间：${message.date || '未知时间'}（北京时间）`)
  if (message.size !== undefined) lines.push(`大小：${formatBytes(message.size)}`)
  if (Array.isArray(message.flags)) lines.push(`状态：${isUnread(message.flags) ? '未读' : '已读'}（读取不会改变已读状态）`)
  const attachments = message.attachments ?? []
  if (attachments.length > 0) {
    lines.push(`附件（${attachments.length} 个，用 school_mail_download_attachment 的 attachment 编号下载）：`)
    attachments.forEach((attachment, index) => {
      lines.push(`  ${index + 1}. ${attachment.filename}（${attachment.contentType}，${formatBytes(attachment.size)}${attachment.disposition === 'inline' ? '，内嵌' : ''}）`)
    })
  } else {
    lines.push('附件：无')
  }
  lines.push('')
  lines.push(message.body && message.body.trim() ? '正文：' : '正文：（没有可读的文本正文）')
  if (message.body && message.body.trim()) lines.push(message.body)
  if (message.truncated) {
    lines.push('')
    lines.push(`[正文已截断：显示前 ${message.body.length} 个字符，共 ${message.totalChars ?? '更多'} 个字符。可增大 maxBodyChars 重新读取。]`)
  }
  return lines.join('\n')
}
