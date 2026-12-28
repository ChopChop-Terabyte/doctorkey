import assert from 'node:assert/strict'
import { test } from 'vitest'
import { defaultKeymap, withKey } from '../src/keyboard/keymap.ts'
import { WAVE75S3 } from '../src/keyboard/models/wave75s3.ts'
import { UsbKeyboard } from '../src/keyboard/usb.ts'
import { FakeKeyboard, plugIn } from './fake-keyboard.ts'
import { SMALL } from './small-model.ts'

const DEFAULT_KEYMAP = defaultKeymap(WAVE75S3)

const A = { row: 3, column: 1 }

async function connected() {
  const device = new FakeKeyboard()
  plugIn(device)
  const keyboard = await UsbKeyboard.connect()
  assert.ok(keyboard && device.opened)
  return { device, keyboard }
}

test('read, write, reset', async () => {
  const { device, keyboard } = await connected()
  assert.deepEqual(await keyboard.read(), {
    keymap: DEFAULT_KEYMAP,
    info: { firmware: 'v2.4.0', custom: false },
  })

  const changed = withKey(withKey(DEFAULT_KEYMAP, 'base', A, 'KeyB'), 'fn', A, 'media:mute')
  await keyboard.write(changed)
  assert.equal(device.codes[1][3][1], 0x10e2)
  const { keymap, info } = await keyboard.read()
  assert.deepEqual(keymap.layers, changed.layers)
  assert.equal(info.custom, true)

  await keyboard.reset()
  assert.deepEqual((await keyboard.read()).keymap, DEFAULT_KEYMAP)
})

test('a refused keymap changes nothing', async () => {
  const { keyboard } = await connected()
  const wrong = withKey(DEFAULT_KEYMAP, 'fn', { row: 5, column: 9 }, 'KeyA')
  await assert.rejects(keyboard.write(wrong), { at: { layer: 'fn', row: 5, column: 9 } })
  assert.deepEqual((await keyboard.read()).keymap, DEFAULT_KEYMAP)
})

test('lost answers', async () => {
  const { device, keyboard } = await connected()
  device.loseAnswers = 2
  assert.equal((await keyboard.info()).firmware, 'v2.4.0')
  device.loseAnswers = 3
  await assert.rejects(keyboard.info(), /không trả lời/)
})

test('requests wait for each other', async () => {
  const { keyboard } = await connected()
  const [a, , b] = await Promise.all([keyboard.read(), keyboard.write(DEFAULT_KEYMAP), keyboard.info()])
  assert.deepEqual(a.keymap, DEFAULT_KEYMAP)
  assert.equal(b.custom, false)
})

test('several models', async () => {
  const small = new FakeKeyboard(SMALL)
  plugIn(small, new FakeKeyboard())
  assert.equal((await UsbKeyboard.connect([WAVE75S3]))?.model, WAVE75S3)
  assert.equal((await UsbKeyboard.reconnect())?.model, WAVE75S3) // the other one is not in MODELS

  const keyboard = await UsbKeyboard.connect([WAVE75S3, SMALL])
  assert.equal(keyboard?.model, SMALL)
  const changed = withKey(defaultKeymap(SMALL), 'base', { row: 0, column: 1 }, 'KeyC')
  await keyboard.write(changed)
  assert.deepEqual((await keyboard.read()).keymap.layers, changed.layers)

  const requests = small.requests
  await assert.rejects(keyboard.write(DEFAULT_KEYMAP), /Keymap này của Wave75s3/)
  assert.equal(small.requests, requests)
})
