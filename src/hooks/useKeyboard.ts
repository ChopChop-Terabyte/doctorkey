import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { defaultKeymap, sameKeys, type Keymap } from '../keyboard/keymap.ts'
import type { KeyboardModel } from '../keyboard/model.ts'
import { isSupported, modelOf, UsbKeyboard, type KeyboardInfo } from '../keyboard/usb.ts'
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
  const running = useRef(false)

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
  }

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
    void run(async () => {
      const keyboard = await UsbKeyboard.reconnect(device)
      if (!keyboard) return
      await attach(keyboard)
      notify('Đã tự kết nối với bàn phím.', 'success')
    })
  })
  const onUnplugged = useEffectEvent((device: HIDDevice) => {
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
  useEffect(() => {
    if (!changed) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  return {
    keymap: doc?.keymap ?? null,
    /** Of the connected keyboard */
    model: connection?.keyboard.model ?? null,
    info: connection?.info ?? null,
    changed,
    busy,
    connect,
    save,
    reset,
    disconnect,
    change,
    open,
    openDemo,
  }
}
