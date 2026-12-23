/**
 * Small, dependency-free MIME reader for the school-mail plugin.
 *
 * It favours the ordinary shapes produced by Coremail (multipart/mixed with
 * multipart/alternative bodies, base64 or quoted-printable payloads, and
 * RFC 2047 encoded headers). Unknown structures still yield a readable body
 * or a downloadable attachment rather than throwing.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const MIME_EXTENSIONS = {
  'application/pdf': 'pdf',
  'application/zip': 'zip',
  'application/x-zip-compressed': 'zip',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'text/plain': 'txt',
  'text/html': 'html',
  'message/rfc822': 'eml',
  'application/octet-stream': 'bin',
}

/**
 * Parse an unfolded RFC 5322 header block.
 * @param {Buffer | string} input raw header bytes (without the blank separator)
 * @returns {Map<string, string[]>}
 */
export function parseHeaders(input) {
  const text = Buffer.isBuffer(input) ? input.toString('utf8') : String(input ?? '')
  const headers = new Map()
  let current
  let values
  for (const line of text.split(/\r?\n/u)) {
    if (line.length === 0) continue
    if (/^[ \t]/u.test(line) && current !== undefined) {
      values[values.length - 1] += ' ' + line.trim()
      continue
    }
    const colon = line.indexOf(':')
    if (colon <= 0) continue
    current = line.slice(0, colon).trim().toLowerCase()
    const value = line.slice(colon + 1).trim()
    values = headers.get(current)
    if (!values) {
      values = []
      headers.set(current, values)
    }
    values.push(value)
  }
  return headers
}

/**
 * @param {Map<string, string[]>} headers
 * @param {string} name
 * @returns {string | undefined}
 */
function firstHeader(headers, name) {
  return headers.get(name.toLowerCase())?.[0]
}

function normalizeCharset(charset) {
  if (typeof charset !== 'string') return undefined
  const label = charset.trim().replace(/^['"]|['"]$/gu, '').split('*')[0].toLowerCase()
  if (!label) return undefined
  if (label === 'utf8' || label === 'unicode-1-1-utf-8') return 'utf-8'
  if (label === 'gb2312' || label === 'gbk' || label === 'x-gbk' || label === 'cp936') return 'gb18030'
  if (label === 'big5' || label === 'big5-hkscs') return 'big5'
  return label
}

function decodeUtf8OrGbk(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    try {
      return new TextDecoder('gb18030', { fatal: false }).decode(bytes)
    } catch {
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes)
    }
  }
}

/**
 * Decode bytes using a declared MIME charset, with sensible Chinese-mail fallbacks.
 * @param {Buffer} bytes
 * @param {string | undefined} charset
 * @returns {string}
 */
export function decodeTextBytes(bytes, charset) {
  const label = normalizeCharset(charset)
  if (!label) return decodeUtf8OrGbk(bytes)
  if ((label === 'us-ascii' || label === 'ascii') && /[\x80-\xff]/u.test(bytes.toString('latin1'))) return decodeUtf8OrGbk(bytes)
  try {
    return new TextDecoder(label, { fatal: false }).decode(bytes)
  } catch {
    return decodeUtf8OrGbk(bytes)
  }
}

function decodeQWord(text) {
  const bytes = []
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '_') {
      bytes.push(0x20)
    } else if (char === '=' && /^[0-9a-fA-F]{2}$/u.test(text.slice(index + 1, index + 3))) {
      bytes.push(Number.parseInt(text.slice(index + 1, index + 3), 16))
      index += 2
    } else {
      bytes.push(text.charCodeAt(index) & 0xff)
    }
  }
  return Buffer.from(bytes)
}

function decodeEncodedWord(charset, encoding, payload) {
  const bytes = encoding.toLowerCase() === 'b'
    ? Buffer.from(payload.replace(/[^A-Za-z0-9+/=]/gu, ''), 'base64')
    : decodeQWord(payload)
  return decodeTextBytes(bytes, charset)
}

/**
 * Decode RFC 2047 encoded words in an unstructured header value.
 * Whitespace between adjacent encoded words is not significant.
 * @param {string | undefined} value
 * @returns {string}
 */
export function decodeHeaderValue(value) {
  if (typeof value !== 'string' || !value.includes('=?')) return value ?? ''
  const expression = /=\?([^?\s]+)\?([bBqQ])\?([^?]*)\?=/gu
  let output = ''
  let last = 0
  let previousWasEncoded = false
  let match
  while ((match = expression.exec(value)) !== null) {
    const between = value.slice(last, match.index)
    if (!(previousWasEncoded && /^\s*$/u.test(between))) output += between
    try {
      output += decodeEncodedWord(match[1], match[2], match[3])
    } catch {
      output += match[0]
    }
    previousWasEncoded = true
    last = expression.lastIndex
  }
  output += value.slice(last)
  return output
}

/**
 * @param {Buffer} input
 * @returns {Buffer}
 */
function decodeQuotedPrintable(input) {
  const output = []
  for (let index = 0; index < input.length; index += 1) {
    const byte = input[index]
    if (byte !== 0x3d) {
      output.push(byte)
      continue
    }
    if (input[index + 1] === 0x0d && input[index + 2] === 0x0a) {
      index += 2
      continue
    }
    if (input[index + 1] === 0x0a) {
      index += 1
      continue
    }
    const pair = input.subarray(index + 1, index + 3).toString('ascii')
    if (/^[0-9a-fA-F]{2}$/u.test(pair)) {
      output.push(Number.parseInt(pair, 16))
      index += 2
    } else {
      output.push(byte)
    }
  }
  return Buffer.from(output)
}

function decodeTransferEncoding(input, encoding) {
  const value = (encoding ?? '').trim().toLowerCase()
  if (value === 'base64') {
    return Buffer.from(input.toString('ascii').replace(/[^A-Za-z0-9+/=]/gu, ''), 'base64')
  }
  if (value === 'quoted-printable') return decodeQuotedPrintable(input)
  return input
}

function splitSemicolons(value) {
  const parts = []
  let current = ''
  let quoted = false
  let escaped = false
  for (const char of value) {
    if (escaped) {
      current += char
      escaped = false
      continue
    }
    if (quoted && char === '\\') {
      current += char
      escaped = true
      continue
    }
    if (char === '"') {
      quoted = !quoted
      current += char
      continue
    }
    if (char === ';' && !quoted) {
      parts.push(current)
      current = ''
      continue
    }
    current += char
  }
  parts.push(current)
  return parts
}

function unquoteParameter(value) {
  const trimmed = value.trim()
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\(.)/gu, '$1')
  }
  return trimmed
}

function decodeRfc2231(value) {
  const match = /^([^']*)'[^']*'(.*)$/u.exec(value)
  const charset = match ? match[1] : 'utf-8'
  const encoded = match ? match[2] : value
  try {
    const percentDecoded = decodeURIComponent(encoded)
    if (!match) return percentDecoded
    const bytes = Buffer.from(percentDecoded, 'utf8')
    return decodeTextBytes(bytes, charset)
  } catch {
    return value
  }
}

/**
 * Parse `Content-Type`-style values into a lower-case main value and parameters.
 * @param {string | undefined} raw
 * @returns {{ value: string, params: Record<string, string> }}
 */
export function parseParameterizedHeader(raw) {
  const result = { value: '', params: {} }
  if (typeof raw !== 'string' || raw.length === 0) return result
  const parts = splitSemicolons(raw)
  result.value = parts[0].trim().toLowerCase()
  for (const part of parts.slice(1)) {
    const equals = part.indexOf('=')
    if (equals <= 0) continue
    let key = part.slice(0, equals).trim().toLowerCase()
    const parameterValue = part.slice(equals + 1).trim()
    if (key.endsWith('*')) {
      key = key.slice(0, -1)
      result.params[key] = decodeRfc2231(unquoteParameter(parameterValue))
    } else {
      result.params[key] = decodeHeaderValue(unquoteParameter(parameterValue))
    }
  }
  return result
}

/**
 * Split a complete entity into its header block and body.
 * @param {Buffer} input
 * @returns {{ headers: Buffer, body: Buffer }}
 */
export function splitHeaderBody(input) {
  const crlf = input.indexOf('\r\n\r\n')
  const lf = input.indexOf('\n\n')
  let index = -1
  let separatorLength = 0
  if (crlf >= 0 && (lf < 0 || crlf < lf)) {
    index = crlf
    separatorLength = 4
  } else if (lf >= 0) {
    index = lf
    separatorLength = 2
  }
  if (index < 0) return { headers: input, body: Buffer.alloc(0) }
  return { headers: input.subarray(0, index), body: input.subarray(index + separatorLength) }
}

/**
 * Split a multipart body on its boundary while preserving payload bytes exactly.
 * @param {Buffer} body
 * @param {string} boundary
 * @returns {Buffer[]}
 */
export function splitMultipart(body, boundary) {
  if (typeof boundary !== 'string' || boundary.length === 0) return []
  const raw = body.toString('latin1')
  const marker = '--' + boundary
  const positions = []
  let from = 0
  while (from <= raw.length) {
    const index = raw.indexOf(marker, from)
    if (index < 0) break
    const atLineStart = index === 0 || raw[index - 1] === '\n'
    if (atLineStart) {
      const lineEnd = raw.indexOf('\n', index + marker.length)
      const rest = raw.slice(index + marker.length, lineEnd < 0 ? raw.length : lineEnd).replace(/\r$/u, '').replace(/[ \t]+$/u, '')
      if (rest === '' || rest === '--') positions.push(index)
    }
    from = index + marker.length
  }
  const parts = []
  for (let position = 0; position < positions.length; position += 1) {
    const index = positions[position]
    const afterMarker = index + marker.length
    const lineEnd = raw.indexOf('\n', afterMarker)
    if (lineEnd < 0) break
    const delimiterRest = raw.slice(afterMarker, lineEnd).replace(/\r$/u, '').replace(/[ \t]+$/u, '')
    if (delimiterRest.startsWith('--')) break
    const nextIndex = positions[position + 1]
    if (nextIndex === undefined) break
    let end = nextIndex
    if (end >= 2 && raw[end - 2] === '\r' && raw[end - 1] === '\n') end -= 2
    else if (end >= 1 && raw[end - 1] === '\n') end -= 1
    const start = lineEnd + 1
    if (end >= start) parts.push(Buffer.from(raw.slice(start, end), 'latin1'))
  }
  return parts
}

function decodeHtmlEntities(text) {
  const named = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    copy: '©',
    reg: '®',
    mdash: '—',
    ndash: '–',
    hellip: '…',
    ldquo: '“',
    rdquo: '”',
    lsquo: '‘',
    rsquo: '’',
    middot: '·',
    bull: '•',
    yen: '¥',
  }
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/gu, (whole, entity) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
    }
    return named[entity.toLowerCase()] ?? whole
  })
}

/**
 * Convert HTML mail into readable plain text without executing or loading anything.
 * @param {string} html
 * @returns {string}
 */
export function htmlToText(html) {
  if (typeof html !== 'string') return ''
  let text = html
  text = text.replace(/<head\b[^>]*>[\s\S]*?<\/head>/giu, ' ')
  text = text.replace(/<style\b[^>]*>[\s\S]*?<\/style>/giu, ' ')
  text = text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/giu, ' ')
  text = text.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/giu, ' ')
  text = text.replace(/<!--[\s\S]*?-->/gu, ' ')
  text = text.replace(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/giu, (whole, attributes, inner) => {
    const hrefMatch = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/iu.exec(attributes)
    if (!hrefMatch) return inner
    const href = decodeHtmlEntities(hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '').trim()
    if (!/^https?:\/\//iu.test(href)) return inner
    const label = decodeHtmlEntities(inner.replace(/<[^>]+>/gu, ' ')).replace(/\s+/gu, ' ').trim()
    if (!label) return href
    if (label === href || label.replace(/\/$/u, '') === href.replace(/\/$/u, '')) return label
    return `${label} (${href})`
  })
  text = text.replace(/<br\s*\/?>/giu, '\n')
  text = text.replace(/<\/(p|div|tr|h[1-6]|section|article|blockquote|pre|table|ul|ol)\s*>/giu, '\n')
  text = text.replace(/<li\b[^>]*>/giu, '\n• ')
  text = text.replace(/<\/(td|th)\s*>/giu, ' ')
  text = text.replace(/<[^>]+>/gu, ' ')
  text = decodeHtmlEntities(text)
  text = text.replace(/\u00a0/gu, ' ').replace(/\r\n?/gu, '\n')
  text = text.replace(/[ \t\f\v]+/gu, ' ')
  text = text.replace(/ *\n */gu, '\n').replace(/\n{3,}/gu, '\n\n')
  return text.trim()
}

function fallbackFilename(contentType, index) {
  const extension = MIME_EXTENSIONS[contentType] ?? 'bin'
  return `attachment-${index + 1}.${extension}`
}

/**
 * Parse a raw RFC 5322 message into the fields the tools expose.
 * @param {Buffer} raw
 * @returns {{ subject: string, from: string, to: string, cc: string, date: string,
 *   messageId: string, text: string, html: string, attachments: Array<{ filename: string, contentType: string, disposition: string, size: number, content: Buffer }> }}
 */
export function parseMessage(raw) {
  if (!Buffer.isBuffer(raw)) raw = Buffer.from(raw)
  const root = splitHeaderBody(raw)
  const rootHeaders = parseHeaders(root.headers)
  const bodyTexts = []
  const htmlTexts = []
  const attachments = []
  const MAX_DEPTH = 24

  const addAttachment = (content, contentType, disposition, filename) => {
    attachments.push({
      filename: filename || fallbackFilename(contentType, attachments.length),
      contentType: contentType || 'application/octet-stream',
      disposition: disposition || 'attachment',
      size: content.length,
      content,
    })
  }

  const walk = (entity, depth) => {
    if (depth > MAX_DEPTH) return
    const headers = parseHeaders(entity.headers)
    const contentType = parseParameterizedHeader(firstHeader(headers, 'content-type') || 'text/plain')
    const type = contentType.value || 'text/plain'
    const disposition = parseParameterizedHeader(firstHeader(headers, 'content-disposition') || '')
    const transfer = firstHeader(headers, 'content-transfer-encoding') || '7bit'
    const filename = disposition.params.filename || contentType.params.name || ''

    if (type.startsWith('multipart/')) {
      const boundary = contentType.params.boundary
      if (boundary) {
        for (const part of splitMultipart(entity.body, boundary)) {
          walk(splitHeaderBody(part), depth + 1)
        }
      }
      return
    }

    if (type === 'message/rfc822') {
      addAttachment(entity.body, type, disposition.value || 'attachment', filename)
      return
    }

    const isText = type === 'text/plain' || type === 'text/html'
    const attached = disposition.value === 'attachment' || Boolean(filename) || !isText
    if (attached) {
      addAttachment(decodeTransferEncoding(entity.body, transfer), type, disposition.value || 'inline', filename)
      return
    }

    const decoded = decodeTransferEncoding(entity.body, transfer)
    const text = decodeTextBytes(decoded, contentType.params.charset)
    if (type === 'text/html') htmlTexts.push(text)
    else bodyTexts.push(text)
  }

  walk(root, 0)

  let plain = bodyTexts.join('\n\n').replace(/\r\n?/gu, '\n').trim()
  const html = htmlTexts.join('\n\n')
  if (!plain && html) plain = htmlToText(html)

  return {
    subject: decodeHeaderValue(firstHeader(rootHeaders, 'subject') ?? ''),
    from: decodeHeaderValue(firstHeader(rootHeaders, 'from') ?? ''),
    to: decodeHeaderValue(firstHeader(rootHeaders, 'to') ?? ''),
    cc: decodeHeaderValue(firstHeader(rootHeaders, 'cc') ?? ''),
    date: firstHeader(rootHeaders, 'date') ?? '',
    messageId: firstHeader(rootHeaders, 'message-id') ?? '',
    text: plain,
    html,
    attachments,
  }
}

/**
 * RFC 2047 encode an unstructured header so a UTF-8 subject survives SMTP-era parsers.
 * @param {string} value
 * @returns {string}
 */
export function encodeHeaderWord(value) {
  if (/^[\x20-\x7e]*$/u.test(value) && !value.includes('=?')) return value
  const bytes = Buffer.from(value, 'utf8')
  const words = []
  for (let offset = 0; offset < bytes.length; offset += 45) {
    words.push(`=?UTF-8?B?${bytes.subarray(offset, offset + 45).toString('base64')}?=`)
  }
  return words.join('\r\n ')
}

/**
 * Encode the phrase of a single `Display Name <address>` entry when needed.
 * @param {string} entry
 * @returns {string}
 */
export function encodeAddressPhrase(entry) {
  const match = /^(.*?)\s*<([^<>]+)>\s*$/u.exec(entry)
  if (!match) return entry.trim()
  const phrase = match[1].trim()
  const address = match[2].trim()
  if (!phrase || /^[\x20-\x7e]*$/u.test(phrase)) return phrase ? `${phrase} <${address}>` : `<${address}>`
  return `${encodeHeaderWord(phrase).replace(/\r\n /gu, ' ')} <${address}>`
}

export { MONTHS, decodeTransferEncoding }
