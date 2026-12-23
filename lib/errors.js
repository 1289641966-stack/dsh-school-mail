/** Errors raised by the school-mail plugin. Messages are safe to show to the model and the user. */
export class MailError extends Error {
  /**
   * @param {string} message user-facing explanation
   * @param {string} code stable identifier for a UI or test
   * @param {{ cause?: unknown }} [options]
   */
  constructor(message, code = 'MAIL_ERROR', options = undefined) {
    super(message, options)
    this.name = 'MailError'
    this.code = code
  }
}

/**
 * Turn an unknown failure into a MailError without exposing secrets.
 * @param {unknown} error
 * @param {string} fallback
 * @returns {MailError}
 */
export function asMailError(error, fallback = '学校邮箱操作失败，请稍后重试。') {
  if (error instanceof MailError) return error
  const detail = error instanceof Error && error.message ? error.message : ''
  return new MailError(detail ? `${fallback}（${detail}）` : fallback, 'MAIL_ERROR', { cause: error })
}
