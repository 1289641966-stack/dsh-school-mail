/**
 * IMAP mailbox names use UTF-7 modified for IMAP (RFC 3501 section 5.1.3):
 * printable ASCII stays literal, `&` becomes `&-`, and other characters are
 * encoded as unpadded BASE64 (with `,` replacing `/`) inside `&...-`.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * Encode a human-readable mailbox name for the wire.
 * @param {string} text
 * @returns {string}
 */
export function encodeModifiedUtf7(text) {
  let output = ''
  let index = 0
  while (index < text.length) {
    const char = text[index]
    if (char === '&') {
      output += '&-'
      index += 1
      continue
    }
    const code = text.charCodeAt(index)
    if (code >= 0x20 && code <= 0x7e) {
      output += char
      index += 1
      continue
    }
    let end = index
    while (end < text.length) {
      const next = text.charCodeAt(end)
      if (next >= 0x20 && next <= 0x7e) break
      if (text[end] === '&') break
      end += 1
    }
    const segment = text.slice(index, end)
    const littleEndian = Buffer.from(segment, 'utf16le')
    const bigEndian = Buffer.alloc(littleEndian.length)
    for (let offset = 0; offset + 1 < littleEndian.length; offset += 2) {
      bigEndian[offset] = littleEndian[offset + 1]
      bigEndian[offset + 1] = littleEndian[offset]
    }
    output += '&' + bigEndian.toString('base64').replace(/=+$/u, '').replace(/\//gu, ',') + '-'
    index = end
  }
  return output
}

/**
 * Decode an IMAP modified-UTF-7 mailbox name for display.
 * @param {string} text
 * @returns {string}
 */
export function decodeModifiedUtf7(text) {
  let output = ''
  let index = 0
  while (index < text.length) {
    if (text[index] !== '&') {
      output += text[index]
      index += 1
      continue
    }
    const end = text.indexOf('-', index + 1)
    if (end < 0) {
      output += text.slice(index)
      break
    }
    const payload = text.slice(index + 1, end)
    if (payload === '') {
      output += '&'
    } else {
      const base64 = payload.replace(/,/gu, '/')
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
      const bigEndian = Buffer.from(padded, 'base64')
      const littleEndian = Buffer.alloc(bigEndian.length - (bigEndian.length % 2))
      for (let offset = 0; offset + 1 < bigEndian.length; offset += 2) {
        littleEndian[offset] = bigEndian[offset + 1]
        littleEndian[offset + 1] = bigEndian[offset]
      }
      output += littleEndian.toString('utf16le')
    }
    index = end + 1
  }
  return output
}

/**
 * Convert an IMAP INTERNALDATE string to a Date.
 * @param {string} value
 * @returns {Date | undefined}
 */
export function parseImapDateTime(value) {
  if (typeof value !== 'string') return undefined
  const match = /^(\d{1,2})-([A-Za-z]{3})-(\d{4}) (\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})$/u.exec(value.trim())
  if (!match) return undefined
  const monthIndex = MONTHS.findIndex(month => month.toLowerCase() === match[2].toLowerCase())
  if (monthIndex < 0) return undefined
  const [, day, , year, hour, minute, second, sign, zoneHour, zoneMinute] = match
  const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${day.padStart(2, '0')}T${hour}:${minute}:${second}${sign}${zoneHour}:${zoneMinute}`
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? undefined : date
}

/**
 * Format the current local time as the IMAP date-time string used by APPEND.
 * @param {Date} date
 * @returns {string}
 */
export function formatImapDateTime(date) {
  const day = String(date.getDate())
  const month = MONTHS[date.getMonth()]
  const year = String(date.getFullYear())
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(value => String(value).padStart(2, '0')).join(':')
  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const absolute = Math.abs(offsetMinutes)
  return `${day}-${month}-${year} ${time} ${sign}${String(Math.floor(absolute / 60)).padStart(2, '0')}${String(absolute % 60).padStart(2, '0')}`
}

/**
 * Format an IMAP SEARCH date from YYYY-MM-DD in UTC.
 * @param {string} value
 * @returns {string | undefined}
 */
export function formatImapSearchDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return undefined
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return undefined
  return `${day}-${MONTHS[month - 1]}-${year}`
}
