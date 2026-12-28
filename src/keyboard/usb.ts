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

// Firmware update, see docs/firmware_update.md in the firmware repo
const UPDATE_INFO = 0x10
const UPDATE_BEGIN = 0x11
const UPDATE_DATA = 0x12
const UPDATE_FINISH = 0x13
const UPDATE_ABORT = 0x14

const UPDATE_VERSION = 1
const DATA_SIZE = 58
const BLOCK_SIZE = 4096
const BLOCK_TIMEOUT_MS = 3000
const FINISH_TIMEOUT_MS = 5000
const RESTART_MS = 2000
const RETURN_TIMEOUT_MS = 40_000

const STATUS_OK = 0
const STATUS_UNKNOWN_COMMAND = 1
const STATUS_NOT_ALLOWED = 4

const UPDATE_ERRORS: Record<number, string> = {
  16: 'Bàn phím chưa sẵn sàng để cập nhật. Hãy thử lại.',
  17: 'File firmware quá lớn.',
  18: 'File này không phải firmware của bàn phím đang cắm.',
  19: 'File firmware bị hỏng. Hãy tải lại file.',
  20: 'Bàn phím không ghi được firmware. Hãy thử lại.',
  21: 'Đã hết thời gian chờ. Hãy thử lại và giữ phím Fn trong 2 giây khi logo nháy xanh dương.',
}

class StatusError extends Error {
  readonly status: number
  constructor(status: number) {
    super(UPDATE_ERRORS[status] ?? `Bàn phím báo lỗi ${status}.`)
    this.status = status
  }
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const uint32 = (value: number) => [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, value >>> 24]
const readUint32 = (data: Uint8Array, at: number) =>
  new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(at, true)

export interface KeyboardInfo {
  firmware: string
  /** Not the default keymap */
  custom: boolean
}

export interface UpdateInfo {
  state: 'idle' | 'waiting-for-fn' | 'receiving' | 'restarting'
  /** Status that ended the last update, 0 = no error */
  error: number
  /** false: a restart now would bring back the previous firmware */
  confirmed: boolean
  received: number
  maxSize: number
}
export type UpdateProgress =
  | { step: 'waiting-for-fn' }
  | { step: 'sending'; received: number; total: number }
  | { step: 'checking' }
  | { step: 'restarting' }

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

  /** Null: the firmware of the keyboard is older than this function */
  async updateInfo(): Promise<UpdateInfo | null> {
    try {
      const data = await this.#request(UPDATE_INFO)
      if (data[0] !== UPDATE_VERSION) return null
      return {
        state: (['idle', 'waiting-for-fn', 'receiving', 'restarting'] as const)[data[1]],
        error: data[2],
        confirmed: data[3] !== 0,
        received: readUint32(data, 4),
        maxSize: readUint32(data, 8),
      }
    } catch (error) {
      if (error instanceof StatusError && error.status === STATUS_UNKNOWN_COMMAND) return null
      throw error
    }
  }

  /**
   * Sends the firmware. Afterwards the keyboard restarts, see `waitForRestart`. If this throws, the keyboard
   * goes on with its old firmware. Do not call other functions of this object meanwhile.
   */
  async installFirmware(
    bytes: Uint8Array,
    onProgress: (progress: UpdateProgress) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    try {
      await this.#request(UPDATE_BEGIN, uint32(bytes.length))
      onProgress({ step: 'waiting-for-fn' })
      while ((await this.#runningUpdate(signal)).state === 'waiting-for-fn') await delay(200)

      let received = 0
      let failures = 0
      while (received < bytes.length) {
        onProgress({ step: 'sending', received, total: bytes.length })
        const next = await this.#sendBlock(bytes, received)
        if (next !== null) {
          received = next
          failures = 0
        } else {
          if (++failures === 5) throw new Error('Việc gửi firmware bị gián đoạn. Hãy thử lại.')
          received = (await this.#runningUpdate(signal)).received
        }
        signal?.throwIfAborted()
      }
      onProgress({ step: 'checking' })
      await this.#request(UPDATE_FINISH, [], FINISH_TIMEOUT_MS)
      onProgress({ step: 'restarting' })
    } catch (error) {
      await this.#request(UPDATE_ABORT).catch(() => {})
      throw error
    }
  }

  async #runningUpdate(signal?: AbortSignal): Promise<UpdateInfo> {
    signal?.throwIfAborted()
    const info = await this.updateInfo()
    if (!info || (info.state !== 'waiting-for-fn' && info.state !== 'receiving')) {
      throw new StatusError(info?.error || 16)
    }
    return info
  }

  // From this position to the end of its block, which has a single answer. Null: something got lost.
  async #sendBlock(bytes: Uint8Array, from: number): Promise<number | null> {
    const end = Math.min((Math.floor(from / BLOCK_SIZE) + 1) * BLOCK_SIZE, bytes.length)
    const answer = this.#waitForReport((report) => report[0] === UPDATE_DATA)
    try {
      for (let at = from; at < end; at += DATA_SIZE) {
        const request = new Uint8Array(REPORT_SIZE)
        this.#sequence = (this.#sequence + 1) & 0xff
        request.set([UPDATE_DATA, this.#sequence, ...uint32(at)])
        request.set(bytes.subarray(at, Math.min(at + DATA_SIZE, end)), 6)
        await this.device.sendReport(0, request)
      }
      const report = await answer.within(BLOCK_TIMEOUT_MS)
      if (!report) return null
      if (report[2] !== STATUS_OK) throw new StatusError(report[2])
      return readUint32(report, 3)
    } finally {
      answer.stop()
    }
  }

  /**
   * After installFirmware(): the keyboard again, once it has decided to keep the new firmware. That takes about
   * 15 s, and the cable has to stay in. Compare the version in `info()`: with the old one, the new firmware did
   * not work and the keyboard went back.
   */
  static async waitForRestart(model: KeyboardModel): Promise<UsbKeyboard> {
    const end = Date.now() + RETURN_TIMEOUT_MS
    await delay(RESTART_MS)
    while (Date.now() < end) {
      try {
        const keyboard = await UsbKeyboard.#open(await navigator.hid.getDevices(), [model])
        if (keyboard && (await keyboard.updateInfo())?.confirmed !== false) return keyboard
      } catch {
        // Not ready yet, or restarting again
      }
      await delay(1000)
    }
    throw new Error('Bàn phím chưa kết nối lại. Hãy rút cáp rồi cắm lại.')
  }

  // One request at a time
  #request(command: number, args: number[] = [], timeout = ANSWER_TIMEOUT_MS): Promise<Uint8Array> {
    const result = this.#queue.then(() => this.#exchange(command, args, timeout))
    this.#queue = result.catch(() => {})
    return result
  }

  async #exchange(command: number, args: number[], timeout: number): Promise<Uint8Array> {
    this.#sequence = (this.#sequence + 1) & 0xff
    const request = new Uint8Array(REPORT_SIZE)
    request.set([command, this.#sequence, ...args])

    // Every request can be repeated safely
    for (let attempt = 0; attempt < ATTEMPTS; ++attempt) {
      const answer = await this.#sendAndWait(request, timeout)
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
      throw new StatusError(status)
    }
    throw new Error('Bàn phím không trả lời.')
  }

  async #sendAndWait(request: Uint8Array<ArrayBuffer>, timeout: number): Promise<Uint8Array | null> {
    const answer = this.#waitForReport((report) => report[0] === request[0] && report[1] === request[1])
    try {
      await this.device.sendReport(0, request)
      return await answer.within(timeout)
    } finally {
      answer.stop()
    }
  }

  // Listens from now on, so call it before sending the request
  #waitForReport(matches: (report: Uint8Array) => boolean) {
    const { promise, resolve } = Promise.withResolvers<Uint8Array | null>()
    let timer: ReturnType<typeof setTimeout> | undefined
    const onReport = ({ data }: HIDInputReportEvent) => {
      const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      if (matches(bytes)) resolve(bytes)
    }
    this.device.addEventListener('inputreport', onReport)
    return {
      within: (ms: number) => {
        timer = setTimeout(resolve, ms, null)
        return promise
      },
      stop: () => {
        clearTimeout(timer)
        this.device.removeEventListener('inputreport', onReport)
      },
    }
  }
}
