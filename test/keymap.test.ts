import assert from 'node:assert/strict'
import { test } from 'vitest'
import { codeOf, isAssignable, labelOf, nameOf, nameOfPressedKey, PALETTE } from '../src/keyboard/codes.ts'
import {
  defaultKeymap,
  findProblem as findProblemOf,
  fromCodes,
  parseKeymap,
  sameKeys,
  toCodes,
  toFile,
  withKey,
} from '../src/keyboard/keymap.ts'
import { hasKey, type Cell, type LayerId } from '../src/keyboard/model.ts'
import { MODELS } from '../src/keyboard/models/index.ts'
import { WAVE75S3 } from '../src/keyboard/models/wave75s3.ts'
import { SMALL } from './small-model.ts'

const DEFAULT_KEYMAP = defaultKeymap(WAVE75S3)
const findProblem = (layer: LayerId, cell: Cell, name: string) => findProblemOf(WAVE75S3, layer, cell, name)

const file = () => structuredClone(toFile(DEFAULT_KEYMAP))
const A = { row: 3, column: 1 }

test('names and codes', () => {
  assert.equal(codeOf('KeyA'), 0x04)
  assert.equal(codeOf('Digit0'), 0x27)
  assert.equal(codeOf('ArrowUp'), 0x52)
  assert.equal(codeOf('F24'), 0x73)
  assert.equal(codeOf('MetaRight'), 0xe7)
  assert.equal(codeOf('media:mute'), 0x10e2)
  assert.equal(codeOf('hid:0x32'), 0x32)
  assert.equal(nameOf(0x32), 'hid:0x32')
  assert.equal(nameOf(0x1123), 'media:0x0123')
  for (const wrong of ['', 'Escap', 'toString', 'hid:32', 'media:0x12345'])
    assert.equal(codeOf(wrong), undefined)
})

test('every choice on the page can be assigned and has a label', () => {
  for (const name of Object.values(PALETTE).flatMap((p) => p.names)) {
    const code = codeOf(name)
    assert.ok(code !== undefined && isAssignable(code, true), name)
    assert.equal(nameOf(code), name)
    assert.ok(labelOf(name).length <= 6, name)
  }
})

test('pressed keys', () => {
  assert.equal(nameOfPressedKey('KeyQ'), 'KeyQ')
  assert.equal(nameOfPressedKey('AudioVolumeUp'), 'media:volume-up')
  assert.equal(nameOfPressedKey('Convert'), undefined)
  assert.equal(nameOfPressedKey(''), undefined)
})

test('every model is complete', () => {
  assert.equal(new Set(MODELS.map((m) => m.id)).size, MODELS.length)
  assert.equal(new Set(MODELS.map((m) => `${m.vendorId} ${m.productId}`)).size, MODELS.length)
  for (const model of [...MODELS, SMALL]) {
    const keymap = defaultKeymap(model)
    assert.deepEqual(parseKeymap(toFile(keymap), [model]), keymap, model.id)
    assert.deepEqual(fromCodes(model, toCodes(keymap), 'Default'), keymap, model.id)
    assert.ok(model.locked.length > 0, model.id)

    const drawn = model.shapes.map((k) => `${k.row},${k.column}`).sort()
    const keys = model.defaults.base.flatMap((names, row) =>
      names.flatMap((_, column) => (hasKey(model, { row, column }) ? [`${row},${column}`] : [])),
    )
    assert.deepEqual(drawn, keys.sort(), model.id)
  }
})

test('shape of the Wave75s3', () => {
  const { shapes, width, height } = WAVE75S3
  assert.equal(shapes.length, 81)
  assert.equal(width, 16.25)
  assert.equal(height, 6.25)
  for (let row = 0; row < 6; ++row) {
    const last = shapes.filter((k) => k.row === row).at(-1)!
    assert.equal(last.x + last.width, row === 4 ? 15.25 : width)
  }
})

test('files of several models', () => {
  const small = defaultKeymap(SMALL)
  assert.equal(parseKeymap(toFile(small), [WAVE75S3, SMALL]).model, SMALL)
  assert.equal(parseKeymap(file(), [WAVE75S3, SMALL]).model, WAVE75S3)
  assert.throws(() => parseKeymap(toFile(small), [WAVE75S3]), /không phải file keymap của Wave75s3/)
  assert.ok(!sameKeys(small, DEFAULT_KEYMAP))
})

test('files and codes convert back and forth', () => {
  assert.deepEqual(parseKeymap(file(), MODELS), DEFAULT_KEYMAP)
  assert.deepEqual(fromCodes(WAVE75S3, toCodes(DEFAULT_KEYMAP), 'Default'), DEFAULT_KEYMAP)
  const changed = withKey(DEFAULT_KEYMAP, 'fn', A, 'media:mute')
  assert.ok(!sameKeys(changed, DEFAULT_KEYMAP))
  assert.deepEqual(parseKeymap(toFile(changed), MODELS), changed)
  assert.ok(sameKeys(withKey(changed, 'fn', A, 'inherit'), DEFAULT_KEYMAP))
})

test('what a key may be set to', () => {
  assert.equal(findProblem('base', A, 'none'), undefined)
  assert.equal(findProblem('fn', A, 'inherit'), undefined)
  assert.ok(findProblem('base', A, 'inherit'))
  assert.ok(findProblem('base', A, 'kb:fn'))
  assert.ok(findProblem('fn', A, 'kb:factory-reset'))
  assert.ok(findProblem('base', A, 'hid:0x90'))
  assert.ok(findProblem('base', A, 'Escap'))
  assert.ok(findProblem('base', { row: 5, column: 9 }, 'KeyA'))
  assert.ok(findProblem('fn', { row: 0, column: 0 }, 'inherit'))
  assert.equal(findProblem('base', { row: 0, column: 0 }, 'KeyA'), undefined)
})

test('wrong files', () => {
  const broken = (change: (f: ReturnType<typeof file>) => unknown) => {
    const f = file()
    change(f)
    return () => parseKeymap(f, MODELS)
  }
  assert.throws(() => parseKeymap(null, MODELS), /không phải file/)
  assert.throws(
    broken((f) => (f.format = 'wave75-keymap')),
    /không phải file/,
  )
  assert.throws(
    broken((f) => (f.version = 2)),
    /phiên bản 2/,
  )
  assert.throws(
    broken((f) => f.layers.pop()),
    /Lớp "fn"/,
  )
  assert.throws(
    broken((f) => f.layers[0].keys[2].pop()),
    /Lớp "base"/,
  )
  assert.throws(
    broken((f) => (f.layers[0].keys[3][13] = 'KeyA')),
    /không có phím/,
  )
  assert.throws(
    broken((f) => (f.layers[0].keys[3][1] = null)),
    /thiếu mã phím/,
  )
  assert.throws(
    broken((f) => (f.layers[0].keys[3][1] = 'Escap')),
    { at: { layer: 'base', ...A } },
  )
  assert.throws(
    broken((f) => (f.layers[0].keys[5][9] = 'KeyA')),
    /bị khóa/,
  )
})
