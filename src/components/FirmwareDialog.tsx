import { CircleCheck, Cpu, FileUp, TriangleAlert, X } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import type { UpdateResult } from '../hooks/useKeyboard.ts'
import { isOlder, parseFirmware, type Firmware } from '../keyboard/firmware.ts'
import type { KeyboardModel } from '../keyboard/model.ts'
import type { UpdateProgress } from '../keyboard/usb.ts'

interface Props {
  model: KeyboardModel
  /** Can the firmware on the keyboard do it? */
  supported: boolean
  /** Version on the keyboard, null while none is connected */
  current: string | null
  progress: UpdateProgress | null
  onStart: (firmware: Firmware) => Promise<UpdateResult | null>
  onCancel: () => void
  onClose: () => void
}

const Version = ({ children }: { children: string }) => (
  <strong className="font-semibold break-all text-ink">{children}</strong>
)

function Note({ tone, children }: { tone: 'ok' | 'warn' | 'bad'; children: ReactNode }) {
  const styles = {
    ok: 'border-ok-line bg-ok-soft text-ok',
    warn: 'border-warn-line bg-warn-soft text-warn',
    bad: 'border-bad-line bg-bad-soft text-bad',
  }
  const Icon = tone === 'ok' ? CircleCheck : TriangleAlert
  return (
    <p
      className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed font-medium ${styles[tone]}`}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  )
}

const RESULT_TONE = {
  updated: 'ok',
  'same-version': 'ok',
  reverted: 'warn',
  cancelled: 'warn',
  failed: 'bad',
} as const

function resultText(result: UpdateResult): string {
  switch (result.kind) {
    case 'updated':
      return `Đã cập nhật lên ${result.version}. Keymap và cài đặt được giữ nguyên.`
    case 'same-version':
      return `Bàn phím đang chạy firmware ${result.version}.`
    case 'reverted':
      return `Firmware mới không chạy được, bàn phím đã tự quay về ${result.version}.`
    case 'cancelled':
      return 'Đã hủy cập nhật. Bàn phím vẫn dùng firmware cũ.'
    case 'failed':
      return result.message
  }
}

const STEP_TEXT: Record<UpdateProgress['step'], string> = {
  'waiting-for-fn': 'Giữ phím Fn trên bàn phím trong 2 giây. Logo đang nháy xanh dương.',
  sending: 'Đang gửi firmware. Đừng rút cáp. Nếu bị ngắt, bàn phím vẫn dùng firmware cũ.',
  checking: 'Đang kiểm tra firmware…',
  restarting: 'Bàn phím đang khởi động lại. Giữ nguyên cáp thêm khoảng 15 giây…',
}

function Running({ progress, onCancel }: { progress: UpdateProgress; onCancel: () => void }) {
  const [cancelling, setCancelling] = useState(false)
  const { step } = progress
  const percent = step === 'sending' ? Math.floor((100 * progress.received) / progress.total) : null
  return (
    <>
      {/* Without a value the bar only shows that something is going on */}
      <div className="flex items-center gap-3">
        <progress
          aria-label="Tiến độ cập nhật"
          className="progress"
          max={100}
          value={percent ?? undefined}
          data-step={step}
        />
        {percent !== null && (
          <span className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums">{percent}%</span>
        )}
      </div>
      {(step === 'waiting-for-fn' || step === 'sending') && (
        <div className="flex justify-end">
          <button
            type="button"
            className="button"
            disabled={cancelling}
            onClick={() => {
              setCancelling(true)
              onCancel()
            }}
          >
            {cancelling ? 'Đang hủy…' : 'Hủy'}
          </button>
        </div>
      )}
    </>
  )
}

/** Installs a firmware file. Stays open while that is running, and covers the page so that nothing else can be done. */
export function FirmwareDialog({ model, supported, current, progress, onStart, onCancel, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<{ name: string; firmware: Firmware } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [result, setResult] = useState<UpdateResult | null>(null)
  const [dropping, setDropping] = useState(false)
  const running = progress !== null
  const choosing = supported && !running && !result

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  const choose = async (chosen: File) => {
    try {
      setFile({ name: chosen.name, firmware: parseFirmware(await chosen.arrayBuffer(), model) })
      setProblem(null)
    } catch (error) {
      setFile(null)
      setProblem((error as Error).message)
    }
  }

  // Everywhere on the page, because the browser would open a file that is dropped next to the box
  const onDrag = (event: DragEvent) => {
    event.preventDefault()
    setDropping(choosing && event.type === 'dragover')
    const dropped = event.type === 'drop' && event.dataTransfer.files[0]
    if (dropped && choosing) void choose(dropped)
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="firmware-title"
      // The browser closes a dialog when Escape is pressed twice, even if the first one was refused
      {...{ closedby: running ? 'none' : 'closerequest' }}
      onCancel={(event) => {
        // The file chooser sends this event too
        if (event.target === dialog.current && running) event.preventDefault()
      }}
      onClose={() => (running ? dialog.current?.showModal() : onClose())}
      onDragOver={onDrag}
      onDragLeave={onDrag}
      onDrop={onDrag}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-line bg-card p-5 text-ink shadow-2xl backdrop:bg-black/55 sm:p-6"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="firmware-title" className="flex items-center gap-2 text-sm font-bold">
            <Cpu className="size-4 text-brand-ink" />
            Cập nhật firmware {model.name}
          </h2>
          {!running && (
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Đóng"
              className="button px-2 text-muted"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div aria-live="polite" className="space-y-3 empty:hidden">
          {!supported && (
            <Note tone="warn">
              Firmware hiện tại chưa hỗ trợ cập nhật qua trang web. Hãy nạp bản mới bằng cáp một lần, sau đó
              có thể cập nhật tại đây.
            </Note>
          )}
          {progress && <p className="text-xs leading-relaxed font-medium">{STEP_TEXT[progress.step]}</p>}
          {!running && result && <Note tone={RESULT_TONE[result.kind]}>{resultText(result)}</Note>}
          {choosing && problem && <Note tone="bad">{problem}</Note>}
          {choosing && file && current !== null && (
            <p className="text-xs leading-relaxed text-muted">
              Đang dùng <Version>{current}</Version> → File này <Version>{file.firmware.version}</Version>
            </p>
          )}
          {choosing && file && current !== null && isOlder(file.firmware.version, current) && (
            <Note tone="warn">File này cũ hơn firmware đang dùng. Bạn vẫn có thể cài.</Note>
          )}
          {choosing && current === null && (
            <Note tone="warn">Bàn phím đã ngắt kết nối. Hãy cắm lại cáp để tiếp tục.</Note>
          )}
        </div>

        {choosing && (
          <>
            <input
              ref={input}
              type="file"
              accept=".bin"
              className="hidden"
              onChange={(event) => {
                const chosen = event.target.files?.[0]
                event.target.value = ''
                if (chosen) void choose(chosen)
              }}
            />
            <button
              type="button"
              onClick={() => input.current?.click()}
              className={`flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-xs transition ${
                dropping ? 'border-brand-ink bg-brand-soft' : 'border-line-strong bg-surface'
              }`}
            >
              <FileUp className="size-6 text-brand-ink" />
              <span className="font-semibold break-all">{file?.name ?? 'Chọn file .bin'}</span>
              <span className="text-muted">
                {file ? 'Bấm hoặc thả file khác để đổi' : 'hoặc thả file vào đây'}
              </span>
            </button>
            <div className="flex justify-end">
              <button
                type="button"
                className="button-primary"
                disabled={!file || current === null}
                onClick={async () => file && setResult(await onStart(file.firmware))}
              >
                Cập nhật
              </button>
            </div>
          </>
        )}

        {progress && <Running progress={progress} onCancel={onCancel} />}

        {(!supported || (!running && result)) && (
          <div className="flex justify-end gap-2">
            {result && RESULT_TONE[result.kind] !== 'ok' && (
              <button type="button" className="button" onClick={() => setResult(null)}>
                Thử lại
              </button>
            )}
            <button
              type="button"
              autoFocus
              className="button-primary"
              onClick={() => dialog.current?.close()}
            >
              Đóng
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}
