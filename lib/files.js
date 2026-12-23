import { promises as fs } from 'node:fs'
import path from 'node:path'

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/iu

/**
 * Produce a single safe filename component for any host filesystem.
 * @param {string} raw
 * @param {string} [fallback]
 * @returns {string}
 */
export function sanitizeFilename(raw, fallback = 'attachment.bin') {
  let name = typeof raw === 'string' ? raw.normalize('NFC') : ''
  name = name.replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/gu, '_')
  name = name.replace(/^\.+/gu, '').replace(/[. ]+$/gu, '').trim()
  if (!name) name = fallback
  if (WINDOWS_RESERVED.test(name)) name = '_' + name
  if (name.length > 120) {
    const extension = path.extname(name).slice(0, 20)
    name = name.slice(0, 120 - extension.length) + extension
  }
  return name
}

/**
 * @param {string} root absolute directory
 * @param {string} target absolute path
 */
export function isWithin(root, target) {
  const relative = path.relative(path.resolve(root), path.resolve(target))
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative))
}

/**
 * Create the directory and write a file without ever replacing an existing one.
 * @param {string} directory
 * @param {string} filename
 * @param {Buffer} data
 * @returns {Promise<string>} the absolute path written
 */
export async function writeUniqueFile(directory, filename, data) {
  await fs.mkdir(directory, { recursive: true })
  const extension = path.extname(filename)
  const stem = filename.slice(0, filename.length - extension.length)
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const candidate = path.join(directory, attempt === 0 ? filename : `${stem} (${attempt})${extension}`)
    try {
      await fs.writeFile(candidate, data, { flag: 'wx' })
      return candidate
    } catch (error) {
      if (error?.code === 'EEXIST') continue
      throw error
    }
  }
  throw new Error('无法为附件找到可用的文件名。')
}
