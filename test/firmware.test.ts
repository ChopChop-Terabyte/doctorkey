import assert from 'node:assert/strict'
import { test } from 'vitest'
import { isOlder, parseFirmware } from '../src/keyboard/firmware.ts'
import { WAVE75S3 } from '../src/keyboard/models/wave75s3.ts'
import { UsbKeyboard, type UpdateProgress } from '../src/keyboard/usb.ts'
import { FakeKeyboard, plugIn } from './fake-keyboard.ts'

function firmwareFile(size = 10_000, project = 'wave75_s3') {
  const bytes = Uint8Array.from({ length: size }, (_, i) => (i * 7) & 0xff)
  bytes.fill(0, 0, 288)
  const view = new DataView(bytes.buffer)
  view.setUint8(0, 0xe9)
  view.setUint16(12, 9, true)
  view.setUint32(32, 0xabcd5432, true)
  bytes.set(new TextEncoder().encode('v2.5.0'), 48)
  bytes.set(new TextEncoder().encode(project), 80)
  return bytes
}

async function connected() {
  const device = new FakeKeyboard()
  plugIn(device)
  const keyboard = await UsbKeyboard.connect()
  assert.ok(keyboard)
  return { device, keyboard }
}

test('the file', () => {
  assert.equal(parseFirmware(firmwareFile().buffer, WAVE75S3).version, 'v2.5.0')
  for (const wrong of [firmwareFile(1000, 'other'), firmwareFile(287), new Uint8Array(5000)]) {
    assert.throws(() => parseFirmware(wrong.buffer, WAVE75S3), /không phải firmware/)
  }
})

test('older versions', () => {
  assert.ok(isOlder('v2.4.0', 'v2.5.0'))
  assert.ok(isOlder('v2.9.0', 'v2.10.0-3-gabc'))
  assert.ok(!isOlder('v2.5.0', 'v2.5.0'))
  assert.ok(!isOlder('v3.0.0', 'v2.5.9'))
  assert.ok(!isOlder('abc1234', 'v2.5.0'))
})

test('install', async () => {
  const { device, keyboard } = await connected()
  const bytes = firmwareFile()
  const steps: UpdateProgress[] = []
  await keyboard.installFirmware(bytes, (progress) => steps.push(progress))
  assert.deepEqual(device.firmware, bytes)
  assert.equal(device.updateState.state, 3)
  assert.deepEqual(
    steps.map((s) => (s.step === 'sending' ? s.received : s.step)),
    ['waiting-for-fn', 0, 4096, 8192, 'checking', 'restarting'],
  )
})

test('lost reports', { timeout: 15_000 }, async () => {
  const { device, keyboard } = await connected()
  const bytes = firmwareFile()
  device.loseData = new Set([5, 71 + 60])
  await keyboard.installFirmware(bytes, () => {})
  assert.deepEqual(device.firmware, bytes)
})

test('Fn is not held', async () => {
  const { device, keyboard } = await connected()
  device.holdsFn = false
  await assert.rejects(
    keyboard.installFirmware(firmwareFile(), () => {}),
    /giữ phím Fn/,
  )
})

test('cancel', async () => {
  const { device, keyboard } = await connected()
  const controller = new AbortController()
  const install = keyboard.installFirmware(
    firmwareFile(),
    ({ step }) => step === 'sending' && controller.abort(),
    controller.signal,
  )
  await assert.rejects(install, { name: 'AbortError' })
  assert.equal(device.updateState.state, 0)
})

test('an older firmware cannot do it', async () => {
  const { device, keyboard } = await connected()
  device.updateState.protocol = 0
  assert.equal(await keyboard.updateInfo(), null)
  assert.equal((await keyboard.info()).firmware, 'v2.4.0')
})
