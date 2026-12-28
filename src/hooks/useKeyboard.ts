import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Firmware } from '../keyboard/firmware.ts'
import { defaultKeymap, sameKeys, type Keymap } from '../keyboard/keymap.ts'
import type { KeyboardModel } from '../keyboard/model.ts'
import { isSupported, modelOf, UsbKeyboard, type KeyboardInfo, type UpdateProgress } from '../keyboard/usb.ts'
import type { Notify } from './useToasts.ts'

interface Doc {
  keymap: Keymap
  /** What the keyboard has. Without a keyboard: what was opened. */
  saved: Keymap
  imported: boolean
}
interface Connection {
  keyboard: UsbKeyboard
  info: KeyboardInfo
}

export type UpdateResult =
  /** same-version: the version does not tell whether the new firmware runs or the old one */
  | { kind: 'updated' | 'reverted' | 'same-version'; version: string }
  | { kind: 'cancelled' }
  | { kind: 'failed'; message: string }

const isChanged = (doc: Doc) => !sameKeys(doc.keymap, doc.saved)
const mustKeep = (doc: Doc) => doc.imported || isChanged(doc)

// The browser's own messages are English and not helpful here
const messageOf = (error: unknown) =>
  error instanceof DOMException
    ? 'Mất kết nối với bàn phím. Hãy rút cáp, cắm lại rồi thử lần nữa.'
    : error instanceof Error
      ? error.message
      : String(error)

/** The keymap being edited, and the keyboard on the cable */
export function useKeyboard(notify: Notify) {
  const [doc, setDoc] = useState<Doc | null>(null)
  const [connection, setConnection] = useState<Connection | null>(null)
  const [busy, setBusy] = useState(false)
  const [update, setUpdate] = useState<UpdateProgress | null>(null)
  const running = useRef(false)
  const cancelling = useRef<AbortController>(null)
  /** Unplugged during an update, where the restart does that too */
  const unplugged = useRef<HIDDevice[]>([])

  // One task at a time; errors are shown to the user
  const run = async (task: () => Promise<void>) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      await task()
    } catch (error) {
      console.error(error)
      notify(messageOf(error), 'error')
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  // Reads the keyboard. An opened file and unsaved changes stay, unless they are to be replaced.
  const attach = async (keyboard: UsbKeyboard, replace = false) => {
    const { model } = keyboard
    if (doc && !replace && mustKeep(doc) && doc.keymap.model !== model) {
      await keyboard.close()
      throw new Error(
        `Trang đang mở keymap của ${doc.keymap.model.name} nên chưa kết nối ${model.name}. ` +
          'Hãy xuất file nếu cần giữ, rồi về trang đầu để kết nối.',
      )
    }
    const { keymap, info } = await keyboard.read()
    setConnection({ keyboard, info })
    setDoc((old) =>
      old && !replace && mustKeep(old) && old.keymap.model === model
        ? { ...old, saved: keymap }
        : { keymap, saved: keymap, imported: false },
    )
    return info
  }

  const connectAgain = (device?: HIDDevice) =>
    run(async () => {
      const keyboard = await UsbKeyboard.reconnect(device)
      if (!keyboard) return
      await attach(keyboard)
      notify('Đã tự kết nối với bàn phím.', 'success')
    })

  const connect = () =>
    run(async () => {
      const keyboard = await UsbKeyboard.connect()
      if (!keyboard) return
      await attach(keyboard)
      notify('Đã kết nối và đọc keymap từ bàn phím.', 'success')
    })

  const save = () =>
    run(async () => {
      if (!doc) return
      let current = connection
      if (!current) {
        const keyboard = await UsbKeyboard.connect([doc.keymap.model])
        if (!keyboard) return
        current = { keyboard, info: await keyboard.info() }
      }
      const { keyboard } = current
      await keyboard.write(doc.keymap)
      setConnection({ keyboard, info: await keyboard.info() })
      setDoc((old) => old && { ...old, saved: doc.keymap, imported: false })
      notify('Đã lưu lên bàn phím. Keymap mới dùng được ngay.', 'success')
    })

  const reset = () =>
    run(async () => {
      if (!connection) return
      await connection.keyboard.reset()
      await attach(connection.keyboard, true)
      notify('Bàn phím đã về keymap mặc định.', 'success')
    })

  /** Can the connected keyboard install a firmware from here? Undefined if it does not answer. */
  const checkUpdate = async (): Promise<boolean | undefined> => {
    let possible: boolean | undefined
    await run(async () => {
      if (connection) possible = (await connection.keyboard.updateInfo()) !== null
    })
    return possible
  }

  /** Null if there is no keyboard or it is busy */
  const updateFirmware = async (firmware: Firmware): Promise<UpdateResult | null> => {
    if (!connection) return null
    const { keyboard, info } = connection
    const { signal } = (cancelling.current = new AbortController())
    let result: UpdateResult | null = null
    let installed = false
    await run(async () => {
      unplugged.current = []
      setUpdate({ step: 'waiting-for-fn' })
      try {
        await keyboard.installFirmware(firmware.bytes, setUpdate, signal)
        installed = true
        // The browser has a new device for it now
        const { firmware: version } = await attach(await UsbKeyboard.waitForRestart(keyboard.model))
        const kind =
          firmware.version === info.firmware
            ? 'same-version'
            : version === firmware.version
              ? 'updated'
              : 'reverted'
        result = { kind, version }
      } catch (error) {
        console.error(error)
        const cancelled = signal.aborted && error === signal.reason
        result = cancelled ? { kind: 'cancelled' } : { kind: 'failed', message: messageOf(error) }
        if (installed || unplugged.current.includes(keyboard.device)) setConnection(null)
      } finally {
        setUpdate(null)
      }
    })
    // It may be back already, and that was ignored during the update
    if (!installed && unplugged.current.includes(keyboard.device)) void connectAgain()
    return result
  }

  const cancelUpdate = () => cancelling.current?.abort()

  const disconnect = () => {
    connection?.keyboard.close().catch(console.error)
    setConnection(null)
    setDoc(null)
  }

  const change = (keymap: Keymap) => setDoc((old) => old && { ...old, keymap })
  /** From a file. With a keyboard connected it counts as an unsaved change. */
  const open = (keymap: Keymap) =>
    setDoc((old) => ({ keymap, saved: connection && old ? old.saved : keymap, imported: true }))
  const openDemo = (model: KeyboardModel) => {
    const keymap = defaultKeymap(model)
    setDoc({ keymap, saved: keymap, imported: false })
  }

  const onPlugged = useEffectEvent((device?: HIDDevice) => {
    if (connection || (device && !modelOf(device))) return
    void connectAgain(device)
  })
  const onUnplugged = useEffectEvent((device: HIDDevice) => {
    if (update) {
      unplugged.current.push(device)
      return
    }
    if (device !== connection?.keyboard.device) return
    setConnection(null)
    notify('Bàn phím đã ngắt kết nối. Các thay đổi trên trang vẫn còn.', 'warning')
  })

  useEffect(() => {
    if (!isSupported()) return
    const plugged = (event: HIDConnectionEvent) => onPlugged(event.device)
    const unplugged = (event: HIDConnectionEvent) => onUnplugged(event.device)
    navigator.hid.addEventListener('connect', plugged)
    navigator.hid.addEventListener('disconnect', unplugged)
    onPlugged()
    return () => {
      navigator.hid.removeEventListener('connect', plugged)
      navigator.hid.removeEventListener('disconnect', unplugged)
    }
  }, [])

  const changed = doc !== null && isChanged(doc)
  const mustStay = changed || update !== null
  useEffect(() => {
    if (!mustStay) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [mustStay])

  return {
    keymap: doc?.keymap ?? null,
    /** Of the connected keyboard */
    model: connection?.keyboard.model ?? null,
    info: connection?.info ?? null,
    changed,
    busy,
    /** While a firmware is being installed */
    update,
    connect,
    save,
    reset,
    checkUpdate,
    updateFirmware,
    cancelUpdate,
    disconnect,
    change,
    open,
    openDemo,
  }
}
