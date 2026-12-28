import { Check, Cpu, Download, Stethoscope, Unplug, Upload } from 'lucide-react'
import { ThemeButton } from './ThemeButton.tsx'

interface Props {
  connected: { name: string; firmware: string } | null
  editing: boolean
  changed: boolean
  busy: boolean
  onHome: () => void
  onImport: () => void
  onExport: () => void
  onSave: () => void
  /** Null if the page cannot update this keyboard */
  onUpdate: (() => void) | null
}

export function Header({
  connected,
  editing,
  changed,
  busy,
  onHome,
  onImport,
  onExport,
  onSave,
  onUpdate,
}: Props) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-page/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <button type="button" onClick={onHome} className="group flex shrink-0 items-center gap-2.5 text-left">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-brand text-white shadow-sm shadow-brand/25 transition group-hover:bg-brand-hover">
            <Stethoscope className="size-5" />
          </span>
          <span className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight">Doctor KEY</span>
            <span className="block text-[11px] font-medium text-muted">Trình tùy chỉnh bàn phím cơ</span>
          </span>
        </button>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {connected ? (
            <span
              title={`Firmware ${connected.firmware}`}
              className="inline-flex items-center gap-2 rounded-full border border-ok-line bg-ok-soft px-3 py-1.5 text-xs font-semibold text-ok"
            >
              <span className="size-2 rounded-full bg-emerald-500" />
              {connected.name} • USB
              <span className="max-w-32 truncate font-medium">{connected.firmware}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-medium text-muted">
              <span className="size-2 rounded-full bg-amber-400" />
              Chưa kết nối bàn phím
            </span>
          )}

          {onUpdate && (
            <button
              type="button"
              onClick={onUpdate}
              disabled={busy}
              title="Cập nhật firmware"
              className="button"
            >
              <Cpu className="size-3.5 text-brand-ink" />
              <span className="hidden sm:inline">Cập nhật firmware</span>
            </button>
          )}
          {editing && (
            <>
              <button type="button" onClick={onImport} title="Nạp file JSON" className="button">
                <Upload className="size-3.5 text-brand-ink" />
                <span className="hidden sm:inline">Nạp JSON</span>
              </button>
              <button type="button" onClick={onExport} title="Xuất file JSON" className="button">
                <Download className="size-3.5 text-muted" />
                <span className="hidden sm:inline">Xuất JSON</span>
              </button>
              <button
                type="button"
                onClick={onSave}
                disabled={busy || (connected !== null && !changed)}
                title={changed ? 'Có thay đổi chưa lưu' : undefined}
                className="button-primary"
              >
                <Check className="size-3.5" />
                {busy ? 'Đang xử lý…' : 'Lưu lên phím'}
                {changed && !busy && <span className="size-1.5 rounded-full bg-amber-300" />}
              </button>
              <button
                type="button"
                onClick={onHome}
                title="Ngắt kết nối và về trang đầu"
                className="button px-2 text-muted enabled:hover:border-bad-line enabled:hover:bg-bad-soft enabled:hover:text-bad"
              >
                <Unplug className="size-4" />
              </button>
            </>
          )}
          <ThemeButton />
        </div>
      </div>
    </header>
  )
}
