import test from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { isWithin, sanitizeFilename, writeUniqueFile } from '../lib/files.js'

test('sanitizeFilename removes path syntax and Windows-reserved names', () => {
  assert.equal(sanitizeFilename('../../evil.pdf'), '_.._evil.pdf')
  assert.equal(sanitizeFilename('CON.txt'), '_CON.txt')
  assert.equal(sanitizeFilename('  report.pdf  '), 'report.pdf')
  assert.equal(sanitizeFilename(''), 'attachment.bin')
  assert.ok(!sanitizeFilename('a/b\\c:d*e?f"g<h>i|j.pdf').includes('/'))
})

test('isWithin rejects sibling directories and parent traversal', () => {
  const root = path.resolve(os.tmpdir(), 'tjmail-root')
  assert.equal(isWithin(root, path.join(root, 'a', 'b.txt')), true)
  assert.equal(isWithin(root, path.join(root, '..', 'other', 'b.txt')), false)
  assert.equal(isWithin(root, root + '-sibling'), false)
})

test('writeUniqueFile never overwrites an existing attachment', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'tjmail-test-'))
  try {
    const first = await writeUniqueFile(directory, 'report.pdf', Buffer.from('one'))
    const second = await writeUniqueFile(directory, 'report.pdf', Buffer.from('two'))
    assert.notEqual(first, second)
    assert.equal((await readFile(first)).toString(), 'one')
    assert.equal((await readFile(second)).toString(), 'two')
    assert.equal(path.basename(second), 'report (1).pdf')
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
