/**
 * Tongji University school-mail plugin — Host half.
 *
 * Connects the single configured mailbox to imap.tongji.edu.cn over TLS for
 * the owner-only sidebar UI. Opening or reading a message marks it read on
 * the server. This plugin intentionally registers no model-facing tools: mail
 * data is returned only over the authenticated DSH web route used by the
 * sidebar. The account credential lives in the DSH credential store, never in
 * the conversation or in profile configuration.
 */
import { ImapClient } from './lib/imap.js'
import { MailError, asMailError } from './lib/errors.js'
import {
  IMAP_HOST,
  IMAP_PORT,
  listFolders,
  listMessages,
  countUnreadInboxAndJunk,
  readMessage,
  searchMessages,
  summarizeInboxAndJunk,
} from './lib/mail.js'
import { trackNativeUninstall } from './lib/uninstall.js'

export const inject = ['webServer', 'credentials']

const API_PREFIX = '/api/school-mail'
const ACCOUNT_KEY = 'school-mail/account'
const MAX_REQUEST_BYTES = 32 * 1024
const EMAIL_PATTERN = /^[^\s@]+@(?:[a-z0-9-]+\.)*tongji\.edu\.cn$/iu
const SETTINGS_HINT = '请点击 DSH 左下角的「账号菜单」→「设置」→「同济大学邮箱」，填写邮箱地址和网页邮箱生成的客户端专用密码，然后再试。'

class RequestError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'RequestError'
    this.code = code
    this.status = status
  }
}

function invalidArgs(message) {
  return new MailError(message, 'MAIL_INVALID_ARGS')
}

function asObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalidArgs('工具参数必须是一个对象。')
  return value
}

function stringArg(args, key, required = false) {
  const value = args[key]
  if (value === undefined || value === null) {
    if (required) throw invalidArgs(`缺少参数 ${key}。`)
    return undefined
  }
  if (typeof value !== 'string') throw invalidArgs(`${key} 必须是字符串。`)
  if (required && value.trim() === '') throw invalidArgs(`${key} 不能为空。`)
  return value
}

function integerArg(args, key, required = false) {
  const value = args[key]
  if (value === undefined || value === null) {
    if (required) throw invalidArgs(`缺少参数 ${key}。`)
    return undefined
  }
  if (typeof value !== 'number' && typeof value !== 'string') throw invalidArgs(`${key} 必须是正整数。`)
  const number = Number(value)
  if (!Number.isInteger(number) || number <= 0) throw invalidArgs(`${key} 必须是正整数。`)
  return number
}

function booleanArg(args, key) {
  const value = args[key]
  if (value === undefined || value === null) return false
  if (typeof value === 'boolean') return value
  if (value === 'true') return true
  if (value === 'false') return false
  throw invalidArgs(`${key} 必须是布尔值。`)
}

/**
 * @param {any} ctx
 * @returns {Promise<{ email: string, password: string, updatedAt?: string } | undefined>}
 */
async function readAccount(ctx) {
  const record = await ctx.credentials.readRecord(ACCOUNT_KEY)
  if (!record || record.kind !== 'grant' || !record.payload || typeof record.payload !== 'object') return undefined
  const payload = record.payload
  if (typeof payload.email !== 'string' || typeof payload.password !== 'string') return undefined
  if (!payload.email || !payload.password) return undefined
  return {
    email: payload.email,
    password: payload.password,
    updatedAt: typeof payload.updatedAt === 'string' ? payload.updatedAt : undefined,
  }
}

function publicState(account) {
  return {
    configured: Boolean(account),
    email: account?.email ?? '',
    imapHost: IMAP_HOST,
    imapPort: IMAP_PORT,
    secure: true,
    updatedAt: account?.updatedAt ?? null,
  }
}

function createClient(signal) {
  return new ImapClient({ host: IMAP_HOST, port: IMAP_PORT, secure: true, timeoutMs: 30_000, signal })
}

async function withMailClient(ctx, signal, callback) {
  const account = await readAccount(ctx)
  if (!account) {
    throw new MailError(`同济大学邮箱尚未连接。${SETTINGS_HINT}`, 'MAIL_NOT_CONFIGURED')
  }
  const client = createClient(signal)
  try {
    await client.connect(account.email, account.password)
    return await callback(client, account)
  } catch (error) {
    throw asMailError(error, '学校邮箱操作失败，请稍后重试。')
  } finally {
    client.close()
  }
}

async function testCredentials(email, password, signal) {
  const client = createClient(signal)
  try {
    await client.connect(email, password)
    await client.listMailboxes()
  } catch (error) {
    throw asMailError(error, '连接学校邮箱失败，请稍后重试。')
  } finally {
    client.close()
  }
}

function sendJson(response, status, payload, extraHeaders = {}) {
  if (response.headersSent) return
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': body.length,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...extraHeaders,
  })
  response.end(body)
}

function sendMethodNotAllowed(response, allow) {
  sendJson(response, 405, { ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: '不支持的请求方法。' } }, { allow })
}

async function readJsonBody(request) {
  if (Number(request.headers['content-length'] || 0) > MAX_REQUEST_BYTES) {
    throw new RequestError(413, 'REQUEST_TOO_LARGE', '请求内容过大。')
  }
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > MAX_REQUEST_BYTES) throw new RequestError(413, 'REQUEST_TOO_LARGE', '请求内容过大。')
    chunks.push(chunk)
  }
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new RequestError(400, 'INVALID_JSON', '请求内容必须是有效的 JSON。')
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new RequestError(400, 'INVALID_JSON', '请求内容必须是一个 JSON 对象。')
  }
  return body
}

function validateConnectInput(body) {
  const email = typeof body.email === 'string' ? body.email.trim() : ''
  if (!EMAIL_PATTERN.test(email)) {
    throw new RequestError(400, 'INVALID_EMAIL', '请输入有效的同济大学邮箱地址（例如 name@tongji.edu.cn）。')
  }
  let password = typeof body.password === 'string' ? body.password.trim() : ''
  if (password.length > 1024 || /[\r\n]/u.test(password)) {
    throw new RequestError(400, 'INVALID_PASSWORD', '客户端专用密码的格式不正确。')
  }
  return { email, password }
}

function httpStatusFor(error) {
  if (typeof error?.status === 'number') return error.status
  const table = {
    INVALID_EMAIL: 400,
    INVALID_PASSWORD: 400,
    MAIL_INVALID_ARGS: 400,
    INVALID_JSON: 400,
    REQUEST_TOO_LARGE: 413,
    MAIL_NOT_CONFIGURED: 409,
    IMAP_AUTH_FAILED: 401,
    IMAP_CONNECTION_FAILED: 502,
    IMAP_CONNECTION_CLOSED: 502,
    IMAP_TIMEOUT: 504,
    IMAP_COMMAND_FAILED: 502,
    IMAP_LITERAL_UNSUPPORTED: 502,
    IMAP_TLS_ERROR: 502,
    MAIL_FOLDER_NOT_FOUND: 404,
    MAIL_MESSAGE_NOT_FOUND: 404,
    MAIL_ATTACHMENT_NOT_FOUND: 404,
    MAIL_MESSAGE_TOO_LARGE: 413,
    MAIL_DRAFTS_FOLDER_MISSING: 502,
    MAIL_ATTACHMENT_WRITE_FAILED: 500,
  }
  return table[error?.code] ?? 500
}

function errorPayload(error) {
  if (error instanceof RequestError || error instanceof MailError || typeof error?.code === 'string') {
    return { code: error.code || 'ERROR', message: error.message || '操作失败。' }
  }
  return { code: 'INTERNAL_ERROR', message: '处理请求时发生内部错误。' }
}

export function apply(ctx) {
  const cleanupOnUninstall = trackNativeUninstall(ctx, '@local/dsh-school-mail')

  const handler = async (request, response) => {
    try {
      const pathname = new URL(request.url || '/', 'http://localhost').pathname
      if (pathname === `${API_PREFIX}/state`) {
        if (request.method !== 'GET') return sendMethodNotAllowed(response, 'GET')
        sendJson(response, 200, { ok: true, state: publicState(await readAccount(ctx)) })
        return
      }
      if (pathname === `${API_PREFIX}/folders`) {
        if (request.method !== 'GET') return sendMethodNotAllowed(response, 'GET')
        const boxes = await withMailClient(ctx, request.signal, client => listFolders(client))
        sendJson(response, 200, {
          ok: true,
          folders: boxes.map(box => ({ name: box.name, specialUse: box.specialUse ?? null })),
        })
        return
      }
      if (pathname === `${API_PREFIX}/list`) {
        if (request.method !== 'POST') return sendMethodNotAllowed(response, 'POST')
        const body = await readJsonBody(request)
        const result = await withMailClient(ctx, request.signal, client => listMessages(client, {
          folder: stringArg(body, 'folder'),
          limit: integerArg(body, 'limit'),
          unreadOnly: booleanArg(body, 'unreadOnly'),
          beforeUid: integerArg(body, 'beforeUid'),
        }))
        sendJson(response, 200, { ok: true, result })
        return
      }
      if (pathname === `${API_PREFIX}/search`) {
        if (request.method !== 'POST') return sendMethodNotAllowed(response, 'POST')
        const body = await readJsonBody(request)
        const result = await withMailClient(ctx, request.signal, client => searchMessages(client, {
          folder: stringArg(body, 'folder'),
          query: stringArg(body, 'query'),
          from: stringArg(body, 'from'),
          subject: stringArg(body, 'subject'),
          since: stringArg(body, 'since'),
          before: stringArg(body, 'before'),
          unseen: booleanArg(body, 'unseen'),
          limit: integerArg(body, 'limit'),
        }))
        sendJson(response, 200, { ok: true, result })
        return
      }
      if (pathname === `${API_PREFIX}/read`) {
        if (request.method !== 'POST') return sendMethodNotAllowed(response, 'POST')
        const body = await readJsonBody(request)
        const message = await withMailClient(ctx, request.signal, client => readMessage(client, {
          folder: stringArg(body, 'folder'),
          uid: integerArg(body, 'uid', true),
          maxBodyChars: integerArg(body, 'maxBodyChars'),
        }))
        const attachments = message.attachments.map((attachment, index) => ({
          index: index + 1,
          filename: attachment.filename,
          contentType: attachment.contentType,
          size: attachment.size,
          disposition: attachment.disposition,
        }))
        sendJson(response, 200, { ok: true, message: { ...message, attachments } })
        return
      }
      if (pathname === `${API_PREFIX}/summary`) {
        if (request.method !== 'GET') return sendMethodNotAllowed(response, 'GET')
        const summary = await withMailClient(ctx, request.signal, client => summarizeInboxAndJunk(client))
        sendJson(response, 200, { ok: true, summary })
        return
      }
      if (pathname === `${API_PREFIX}/unread`) {
        if (request.method !== 'GET') return sendMethodNotAllowed(response, 'GET')
        const account = await readAccount(ctx)
        if (!account) {
          sendJson(response, 200, { ok: true, configured: false, inbox: 0, junk: 0, total: 0 })
          return
        }
        const unread = await withMailClient(ctx, request.signal, client => countUnreadInboxAndJunk(client))
        sendJson(response, 200, { ok: true, configured: true, ...unread })
        return
      }
      if (pathname === `${API_PREFIX}/connect`) {
        if (request.method !== 'POST') return sendMethodNotAllowed(response, 'POST')
        const body = await readJsonBody(request)
        const { email, password: supplied } = validateConnectInput(body)
        const existing = await readAccount(ctx)
        let password = supplied
        if (!password && existing && existing.email.toLowerCase() === email.toLowerCase()) password = existing.password
        if (!password) {
          throw new RequestError(400, 'INVALID_PASSWORD', '请输入网页邮箱生成的客户端专用密码。')
        }
        await testCredentials(email, password, request.signal)
        await ctx.credentials.modifyRecord(ACCOUNT_KEY, async () => ({
          kind: 'grant',
          payload: {
            version: 1,
            email,
            password,
            updatedAt: new Date().toISOString(),
          },
        }))
        sendJson(response, 200, { ok: true, state: publicState(await readAccount(ctx)) })
        return
      }
      if (pathname === `${API_PREFIX}/test`) {
        if (request.method !== 'POST') return sendMethodNotAllowed(response, 'POST')
        const account = await readAccount(ctx)
        if (!account) throw new MailError(`同济大学邮箱尚未连接。${SETTINGS_HINT}`, 'MAIL_NOT_CONFIGURED')
        await testCredentials(account.email, account.password, request.signal)
        sendJson(response, 200, { ok: true, message: `连接正常：${IMAP_HOST}:${IMAP_PORT}（TLS）登录成功。` })
        return
      }
      if (pathname === `${API_PREFIX}/disconnect`) {
        if (request.method !== 'POST') return sendMethodNotAllowed(response, 'POST')
        await ctx.credentials.deleteRecord(ACCOUNT_KEY)
        sendJson(response, 200, { ok: true, state: publicState(undefined) })
        return
      }
      sendJson(response, 404, { ok: false, error: { code: 'NOT_FOUND', message: '找不到请求的学校邮箱接口。' } })
    } catch (error) {
      if (!response.headersSent) {
        const safe = error instanceof MailError || error instanceof RequestError
          ? error
          : new RequestError(500, 'INTERNAL_ERROR', '处理请求时发生内部错误。')
        sendJson(response, httpStatusFor(safe), { ok: false, error: errorPayload(safe) })
      } else {
        try {
          response.end()
        } catch {
          // Response is already gone.
        }
      }
    }
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: API_PREFIX,
    auth: 'required',
    handler: (request, response) => handler(request, response),
  }), 'school-mail: owner-only settings and mailbox bridge')

  ctx.effect(() => async () => {
    if (!cleanupOnUninstall()) return
    // Mail and downloaded attachments are user data; the only plugin-owned
    // persistent state is the mailbox credential record.
    await ctx.credentials.deleteRecord(ACCOUNT_KEY)
  }, 'school-mail: remove saved mailbox credentials on native uninstall')
}
