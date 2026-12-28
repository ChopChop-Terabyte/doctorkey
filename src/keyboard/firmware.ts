// The firmware file that ESP-IDF builds, see docs/firmware_update.md in the firmware repo
import type { KeyboardModel } from './model.ts'

export interface Firmware {
  bytes: Uint8Array<ArrayBuffer>
  version: string
}

const MIN_SIZE = 288
const ESP32S3 = 9

/** Throws an Error for the user if this is not a firmware for this keyboard. The keyboard checks it again. */
export function parseFirmware(file: ArrayBuffer, model: KeyboardModel): Firmware {
  const wrong = new Error(`File này không phải firmware của ${model.name}. Hãy chọn đúng file .bin.`)
  if (file.byteLength < MIN_SIZE) throw wrong
  const view = new DataView(file)
  const text = (at: number) => new TextDecoder().decode(new Uint8Array(file, at, 32)).split('\0')[0]
  const right =
    view.getUint8(0) === 0xe9 &&
    view.getUint16(12, true) === ESP32S3 &&
    view.getUint32(32, true) === 0xabcd5432 &&
    text(80) === model.firmwareProject
  if (!right) throw wrong
  return { bytes: new Uint8Array(file), version: text(48) }
}

/** Is version a lower than b? false if one of them is not like v1.2.3 */
export function isOlder(a: string, b: string): boolean {
  const numbers = (version: string) => /^v?(\d+)\.(\d+)\.(\d+)/.exec(version)?.slice(1).map(Number)
  const [x, y] = [numbers(a), numbers(b)]
  if (!x || !y) return false
  const i = x.findIndex((n, at) => n !== y[at])
  return i >= 0 && x[i] < y[i]
}
