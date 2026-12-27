// The firmware's side of the protocol (KeymapProtocol in the firmware repo), behind a fake HIDDevice
import { isAssignable } from '../src/keyboard/codes.ts'
import { defaultKeymap, toCodes } from '../src/keyboard/keymap.ts'
import { hasKey, isLocked, LAYERS, type KeyboardModel } from '../src/keyboard/model.ts'
import { WAVE75S3 } from '../src/keyboard/models/wave75s3.ts'

export class FakeKeyboard extends EventTarget {
  readonly model: KeyboardModel
  vendorId: number
  productId: number
  collections = [{ usagePage: 0xff00, usage: 1 }]
  opened = false

  codes: number[][][]
  loseAnswers = 0
  requests = 0
  #default: number[][][]
  #new: number[][][]
  #written = new Set<string>()

  constructor(model = WAVE75S3) {
    super()
    this.model = model
    this.vendorId = model.vendorId
    this.productId = model.productId
    this.#default = toCodes(defaultKeymap(model))
    this.codes = structuredClone(this.#default)
    this.#new = structuredClone(this.#default)
  }

  async open() {
    this.opened = true
  }
  async close() {
    this.opened = false
  }

  async sendReport(reportId: number, request: Uint8Array) {
    if (reportId !== 0 || request.length !== 64) throw new Error('wrong report')
    ++this.requests
    const answer = new Uint8Array(64)
    answer.set(request.subarray(0, 2))
    answer[2] = this.#handle(request, answer.subarray(3))
    if (this.loseAnswers > 0) {
      --this.loseAnswers
      return
    }
    const event = Object.assign(new Event('inputreport'), { data: new DataView(answer.buffer) })
    queueMicrotask(() => this.dispatchEvent(event))
  }

  #handle([command, , layer, row, ...bytes]: Uint8Array, data: Uint8Array): number {
    const { rows, columns } = this.model
    const inRange = layer < 2 && row < rows
    switch (command) {
      case 1:
        this.#written.clear()
        data.set([1, 2, rows, columns, Number(JSON.stringify(this.codes) !== JSON.stringify(this.#default))])
        data.set(new TextEncoder().encode('v2.2.0'), 5)
        return 0
      case 2:
        if (!inRange) return 2
        data.set(this.codes[layer][row].flatMap((code) => [code & 0xff, code >> 8]))
        return 0
      case 3:
        if (!inRange) return 2
        this.#new[layer][row] = Array.from(
          { length: columns },
          (_, i) => bytes[2 * i] | (bytes[2 * i + 1] << 8),
        )
        this.#written.add(`${layer},${row}`)
        return 0
      case 4:
        if (this.#written.size !== 2 * rows) return 3
        for (const [l, table] of this.#new.entries()) {
          for (const [r, codes] of table.entries()) {
            for (const [c, code] of codes.entries()) {
              const fixed =
                !hasKey(this.model, { row: r, column: c }) ||
                isLocked(this.model, LAYERS[l], { row: r, column: c })
              if (fixed ? code === this.#default[l][r][c] : isAssignable(code, l === 1)) continue
              data.set([l, r, c])
              return 4
            }
          }
        }
        this.codes = structuredClone(this.#new)
        return 0
      case 5:
        this.codes = structuredClone(this.#default)
        return 0
      default:
        return 1
    }
  }
}

/** Makes these the only devices the browser knows */
export function plugIn(...devices: FakeKeyboard[]) {
  const requestDevice = async ({ filters }: HIDDeviceRequestOptions) =>
    devices.filter((d) => filters.some((f) => f.productId === d.productId)).slice(0, 1)
  const hid = { requestDevice, getDevices: async () => devices }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { hid } })
}
