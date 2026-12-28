import { useRef, useState } from 'react'
import { ConnectView } from './components/ConnectView.tsx'
import { Editor } from './components/Editor.tsx'
import { FirmwareDialog } from './components/FirmwareDialog.tsx'
import { Header } from './components/Header.tsx'
import { Toasts } from './components/Toasts.tsx'
import { useKeyboard } from './hooks/useKeyboard.ts'
import { useToasts } from './hooks/useToasts.ts'
import { parseKeymap, toFile, type Keymap } from './keyboard/keymap.ts'
import type { KeyboardModel } from './keyboard/model.ts'
import { MODELS } from './keyboard/models/index.ts'
import { isSupported } from './keyboard/usb.ts'

function download(keymap: Keymap): string {
  const now = new Date()
  const date = [now.getFullYear() % 100, now.getMonth() + 1, now.getDate()]
  const fileName = `${keymap.model.id}_keymap_${date.map((n) => String(n).padStart(2, '0')).join('')}.json`
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(toFile(keymap), null, 2)], { type: 'application/json' }),
  )
  Object.assign(document.createElement('a'), { href: url, download: fileName }).click()
  URL.revokeObjectURL(url)
  return fileName
}

export default function App() {
  const { toasts, notify, dismiss } = useToasts()
  const keyboard = useKeyboard(notify)
  const fileInput = useRef<HTMLInputElement>(null)
  const { keymap, model, info, changed, busy } = keyboard
  const [updating, setUpdating] = useState<{ model: KeyboardModel; supported: boolean } | null>(null)

  const mayDiscard = () => !changed || confirm('Các thay đổi chưa lưu sẽ mất. Bạn vẫn muốn tiếp tục?')
  const openFile = async (file: File) => {
    try {
      const opened = parseKeymap(JSON.parse(await file.text()), model ? [model] : MODELS)
      if (!mayDiscard()) return
      keyboard.open(opened)
      notify(info ? `Đã nạp "${file.name}". Bấm "Lưu lên phím" để dùng.` : `Đã mở "${file.name}".`, 'success')
    } catch (error) {
      notify(
        error instanceof SyntaxError ? 'File này không phải JSON hợp lệ.' : (error as Error).message,
        'error',
      )
    }
  }

  return (
    <>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void openFile(file)
        }}
      />
      <Header
        connected={model && info && { name: model.name, firmware: info.firmware }}
        editing={keymap !== null}
        changed={changed}
        busy={busy}
        onHome={() => {
          if (keymap && mayDiscard()) keyboard.disconnect()
        }}
        onImport={() => fileInput.current?.click()}
        onExport={() => keymap && notify(`Đã xuất ${download(keymap)}.`, 'success')}
        onSave={keyboard.save}
        onUpdate={
          model?.firmwareProject
            ? async () => {
                const supported = await keyboard.checkUpdate()
                if (supported !== undefined) setUpdating({ model, supported })
              }
            : null
        }
      />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {keymap ? (
          <Editor
            key={keymap.model.id}
            keymap={keymap}
            changed={changed}
            canReset={info !== null && !busy && (info.custom || changed)}
            notify={notify}
            onChange={keyboard.change}
            onReset={() => {
              if (confirm('Xóa keymap đã lưu trong bàn phím và về keymap mặc định?')) void keyboard.reset()
            }}
            onFile={openFile}
          />
        ) : (
          <ConnectView
            models={MODELS}
            supported={isSupported()}
            busy={busy}
            onConnect={keyboard.connect}
            onOpenFile={() => fileInput.current?.click()}
            onDemo={keyboard.openDemo}
          />
        )}
      </main>
      {updating && (
        <FirmwareDialog
          {...updating}
          current={info?.firmware ?? null}
          progress={keyboard.update}
          onStart={keyboard.updateFirmware}
          onCancel={keyboard.cancelUpdate}
          onClose={() => setUpdating(null)}
        />
      )}
      <Toasts toasts={toasts} onDismiss={dismiss} />
    </>
  )
}
