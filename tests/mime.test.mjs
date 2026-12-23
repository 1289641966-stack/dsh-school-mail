import test from 'node:test'
import assert from 'node:assert/strict'
import {
  decodeHeaderValue,
  encodeHeaderWord,
  htmlToText,
  parseMessage,
  splitMultipart,
} from '../lib/mime.js'
import {
  decodeModifiedUtf7,
  encodeModifiedUtf7,
  formatImapDateTime,
  formatImapSearchDate,
  parseImapDateTime,
} from '../lib/modutf7.js'

function b64(value) {
  return Buffer.from(value, 'utf8').toString('base64')
}

test('parses a multipart message, prefers the plain-text alternative, and keeps an attachment', () => {
  const raw = [
    `From: =?UTF-8?B?${b64('教务处')}?= <jwc@tongji.edu.cn>`,
    'To: student@tongji.edu.cn',
    `Subject: ${encodeHeaderWord('期末安排：请查看附件')}`,
    'Date: Tue, 23 Dec 2026 18:00:00 +0800',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="mix-boundary"',
    '',
    '--mix-boundary',
    'Content-Type: multipart/alternative; boundary="alt-boundary"',
    '',
    '--alt-boundary',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64('你好，同学！\r\n请查看附件。'),
    '--alt-boundary',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64('<p>HTML 版本不应被选中</p>'),
    '--alt-boundary--',
    '--mix-boundary',
    'Content-Type: application/pdf',
    `Content-Disposition: attachment; filename="=?UTF-8?B?${b64('成绩单')}?=.pdf"`,
    'Content-Transfer-Encoding: base64',
    '',
    b64('PDF-DATA'),
    '--mix-boundary--',
    '',
  ].join('\r\n')
  const parsed = parseMessage(Buffer.from(raw, 'utf8'))
  assert.equal(parsed.subject, '期末安排：请查看附件')
  assert.equal(parsed.from, '教务处 <jwc@tongji.edu.cn>')
  assert.ok(parsed.text.includes('你好，同学！'))
  assert.ok(parsed.text.includes('请查看附件。'))
  assert.ok(!parsed.text.includes('HTML 版本'))
  assert.equal(parsed.attachments.length, 1)
  assert.equal(parsed.attachments[0].filename, '成绩单.pdf')
  assert.equal(parsed.attachments[0].contentType, 'application/pdf')
  assert.equal(parsed.attachments[0].content.toString(), 'PDF-DATA')
})

test('falls back to HTML and decodes quoted-printable UTF-8 text', () => {
  const raw = [
    'From: test@tongji.edu.cn',
    'Subject: HTML only',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: quoted-printable',
    '',
    '<p>Hello =E4=B8=96=E7=95=8C=EF=BC=81</p><p>Second line</p>',
  ].join('\r\n')
  const parsed = parseMessage(Buffer.from(raw, 'utf8'))
  assert.equal(parsed.text, 'Hello 世界！\nSecond line')
  assert.equal(parsed.attachments.length, 0)
  assert.equal(htmlToText('<script>alert(1)</script><p>A &amp; B<br>C</p>'), 'A & B\nC')
})

test('HTML link targets survive conversion to plain text, while unsafe schemes do not', () => {
  const html = '<p>访问 <a href="https://example.com/event?a=1&amp;b=2">活动页面</a>。</p>'
    + '<p><a href="https://example.com/same">https://example.com/same</a></p>'
    + '<p><a href="javascript:alert(1)">危险链接</a></p>'
  const text = htmlToText(html)
  assert.ok(text.includes('活动页面 (https://example.com/event?a=1&b=2)'))
  assert.ok(text.includes('https://example.com/same'))
  assert.ok(!text.includes('example.com/same (https://example.com/same)'))
  assert.ok(text.includes('危险链接'))
  assert.ok(!text.includes('javascript:'))
})

test('decodes adjacent RFC 2047 words and round-trips a long encoded subject', () => {
  assert.equal(decodeHeaderValue('=?UTF-8?B?5L2g5aW9?= =?UTF-8?B?5LiW55WM?= <x@y>'), '你好世界 <x@y>')
  const long = '同济大学'.repeat(20) + ' ABC'
  assert.equal(decodeHeaderValue(encodeHeaderWord(long)), long)
  assert.equal(decodeHeaderValue('=?GBK?Q?=C4=E3=BA=C3?='), '你好')
})

test('modified UTF-7 and IMAP date helpers round-trip', () => {
  for (const name of ['INBOX', '草稿箱', 'A&B', '测试/草稿箱 2026', 'Sent']) {
    assert.equal(decodeModifiedUtf7(encodeModifiedUtf7(name)), name)
  }
  assert.equal(encodeModifiedUtf7('草稿箱'), '&g0l6P3ux-')
  assert.equal(formatImapSearchDate('2026-12-23'), '23-Dec-2026')
  assert.equal(formatImapSearchDate('2026-02-30'), undefined)
  const parsed = parseImapDateTime('23-Dec-2026 20:00:00 +0800')
  assert.equal(parsed?.toISOString(), '2026-12-23T12:00:00.000Z')
  const original = new Date('2026-12-23T12:34:56.000Z')
  const roundTripped = parseImapDateTime(formatImapDateTime(original))
  assert.equal(roundTripped?.getTime(), original.getTime())
})

test('splitMultipart preserves payload bytes and ignores preambles', () => {
  const body = Buffer.from('This is a preamble.\r\n--b\r\nContent-Type: text/plain\r\n\r\nhello\r\n--b\r\nX: y\r\n\r\n\u0000\u0001binary\r\n--b--\r\n', 'latin1')
  const parts = splitMultipart(body, 'b')
  assert.equal(parts.length, 2)
  assert.ok(parts[0].toString('utf8').endsWith('hello'))
  assert.ok(parts[1].toString('latin1').endsWith('\u0000\u0001binary'))
})
