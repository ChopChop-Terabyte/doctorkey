// Talks to a keyboard over its own USB HID interface. All models use the same protocol, which is described in
// keymap/README.md of the firmware repo.
import { fromCodes, KeymapError, toCodes, type Keymap } from './keymap.ts'
import { LAYERS, type KeyboardModel } from './model.ts'
import { MODELS } from './models/index.ts'

const USAGE_PAGE = 0xff00
const USAGE = 0x01

const PROTOCOL_VERSION = 1
const REPORT_SIZE = 64
const ANSWER_TIMEOUT_MS = 500
const ATTEMPTS = 3

const INFO = 1
const READ_ROW = 2
const WRITE_ROW = 3
const APPLY = 4
const RESET = 5

const STATUS_OK = 0
const STATUS_NOT_ALLOWED = 4

export interface KeyboardInfo {
  firmware: string
  /** Not the default keymap */
  custom: boolean
}

export const isSupported = () => 'hid' in navigator

/** Which keyboard this is, or undefined for any other device or interface */
export const modelOf = (device: HIDDevice, models = MODELS) =>
  device.collections.some((c) => c.usagePage === USAGE_PAGE && c.usage === USAGE)
    ? models.find((m) => m.vendorId === device.vendorId && m.productId === device.productId)
    : undefined

// A device refuses a second open() while the first one is running
const opening = new WeakMap<HIDDevice, Promise<void>>()

export class UsbKeyboard {
  readonly device: HIDDevice
  readonly model: KeyboardModel
  #sequence = 0
  #queue: Promise<unknown> = Promise.resolve()

  private constructor(device: HIDDevice, model: KeyboardModel) {
    this.device = device
    this.model = model
  }

  /** Lets the user choose a keyboard, so it must be called from a click. Null if nothing was chosen. */
  static async connect(models = MODELS): Promise<UsbKeyboard | null> {
    const filters = models.map(({ vendorId, productId }) => ({
      vendorId,
      productId,
      usagePage: USAGE_PAGE,
      usage: USAGE,
    }))
    return UsbKeyboard.#open(await navigator.hid.requestDevice({ filters }), models)
  }

  /** This device, or else any keyboard on the cable that the user has allowed before. Null if there is none. */
  static async reconnect(device?: HIDDevice): Promise<UsbKeyboard | null> {
    return UsbKeyboard.#open(device ? [device] : await navigator.hid.getDevices(), MODELS)
  }

  static async #open(devices: HIDDevice[], models: KeyboardModel[]): Promise<UsbKeyboard | null> {
    const device = devices.find((d) => modelOf(d, models))
    const model = device && modelOf(device, models)
    if (!model) return null
    if (!device.opened) {
      let open = opening.get(device)
      if (!open) {
        open = device.open().finally(() => opening.delete(device))
        opening.set(device, open)
      }
      try {
        await open
      } catch (cause) {
        throw new Error(
          'Trình duyệt không mở được bàn phím. Trên Linux cần chạy lệnh cấp quyền ở trang đầu.',
          {
            cause,
          },
        )
      }
    }
    return new UsbKeyboard(device, model)
  }

  close = () => this.device.close()

  async info(): Promise<KeyboardInfo> {
    const data = await this.#request(INFO)
    const [protocol, layers, rows, columns, custom] = data
    const known =
      protocol === PROTOCOL_VERSION &&
      layers === LAYERS.length &&
      rows === this.model.rows &&
      columns === this.model.columns
    if (!known) {
      throw new Error('Trang này chưa hỗ trợ phiên bản firmware của bàn phím.')
    }
    const text = data.subarray(5)
    const end = text.indexOf(0)
    return {
      firmware: new TextDecoder().decode(end < 0 ? text : text.subarray(0, end)),
      custom: custom !== 0,
    }
  }

  async read(): Promise<{ keymap: Keymap; info: KeyboardInfo }> {
    const info = await this.info()
    const codes: number[][][] = []
    for (let layer = 0; layer < LAYERS.length; ++layer) {
      const rows: number[][] = []
      for (let row = 0; row < this.model.rows; ++row) {
        const data = await this.#request(READ_ROW, [layer, row])
        rows.push(Array.from({ length: this.model.columns }, (_, i) => data[2 * i] | (data[2 * i + 1] << 8)))
      }
      codes.push(rows)
    }
    return { keymap: fromCodes(this.model, codes, info.custom ? 'Custom' : 'Default'), info }
  }

  /** The keyboard uses the keymap at once and saves it. If this throws, the old keymap is still in use. */
  async write(keymap: Keymap): Promise<void> {
    if (keymap.model !== this.model) {
      throw new KeymapError(`Keymap này của ${keymap.model.name}, không dùng được cho ${this.model.name}.`)
    }
    const codes = toCodes(keymap)
    await this.info() // also starts a new transfer
    for (let layer = 0; layer < LAYERS.length; ++layer) {
      for (let row = 0; row < this.model.rows; ++row) {
        const bytes = codes[layer][row].flatMap((code) => [code & 0xff, code >> 8])
        await this.#request(WRITE_ROW, [layer, row, ...bytes])
      }
    }
    await this.#request(APPLY)
  }

  async reset(): Promise<void> {
    await this.#request(RESET)
  }

  // One request at a time
  #request(command: number, args: number[] = []): Promise<Uint8Array> {
    const result = this.#queue.then(() => this.#exchange(command, args))
    this.#queue = result.catch(() => {})
    return result
  }

  async #exchange(command: number, args: number[]): Promise<Uint8Array> {
    this.#sequence = (this.#sequence + 1) & 0xff
    const request = new Uint8Array(REPORT_SIZE)
    request.set([command, this.#sequence, ...args])

    // Every request can be repeated safely
    for (let attempt = 0; attempt < ATTEMPTS; ++attempt) {
      const answer = await this.#sendAndWait(request)
      if (!answer) continue
      const status = answer[2]
      const data = answer.subarray(3)
      if (status === STATUS_OK) return data
      if (status === STATUS_NOT_ALLOWED) {
        const at = { layer: LAYERS[data[0]], row: data[1], column: data[2] }
        throw new KeymapError(
          `Bàn phím từ chối phím ở lớp ${at.layer}, hàng ${at.row}, cột ${at.column}.`,
          at,
        )
      }
      throw new Error(`Bàn phím báo lỗi ${status}.`)
    }
    throw new Error('Bàn phím không trả lời.')
  }

  async #sendAndWait(request: Uint8Array<ArrayBuffer>): Promise<Uint8Array | null> {
    const { promise, resolve } = Promise.withResolvers<Uint8Array | null>()
    const onReport = ({ data }: HIDInputReportEvent) => {
      const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      if (bytes[0] === request[0] && bytes[1] === request[1]) resolve(bytes)
    }
    const timer = setTimeout(resolve, ANSWER_TIMEOUT_MS, null)
    this.device.addEventListener('inputreport', onReport)
    try {
      await this.device.sendReport(0, request)
      return await promise
    } finally {
      clearTimeout(timer)
      this.device.removeEventListener('inputreport', onReport)
    }
  }
}
