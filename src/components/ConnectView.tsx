import { ArrowRight, Cable, FileJson, TriangleAlert, Usb } from 'lucide-react'
import type { KeyboardModel } from '../keyboard/model.ts'
import { LinuxNote } from './LinuxNote.tsx'

interface Props {
  models: KeyboardModel[]
  supported: boolean
  busy: boolean
  onConnect: () => void
  onOpenFile: () => void
  onDemo: (model: KeyboardModel) => void
}

export function ConnectView({ models, supported, busy, onConnect, onOpenFile, onDemo }: Props) {
  return (
    <section className="mx-auto max-w-2xl animate-fade-up pt-4 sm:pt-10">
      <div className="rounded-3xl border border-line bg-card p-7 text-center shadow-[0_12px_40px_rgb(31_36_41/0.06)] sm:p-11">
        <div className="relative mx-auto mb-7 flex size-24 items-center justify-center">
          <span className="absolute inset-0 animate-ring rounded-full bg-brand/15" />
          <div className="relative flex size-20 animate-float items-center justify-center rounded-3xl border border-brand-line bg-brand-soft text-brand-ink shadow-sm">
            <Usb className="size-9" />
          </div>
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Cắm cáp USB để bắt đầu</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted sm:text-base">
          Kết nối bàn phím với cáp USB.
        </p>

        {!supported && (
          <p className="mx-auto mt-6 flex max-w-md items-start gap-2 rounded-2xl border border-warn-line bg-warn-soft px-4 py-3 text-left text-xs leading-relaxed font-medium text-warn">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            Trình duyệt này không kết nối được với bàn phím. Hãy mở trang bằng Chrome hoặc Edge trên máy tính.
            Bạn vẫn có thể mở và sửa file JSON.
          </p>
        )}

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onConnect}
            disabled={!supported || busy}
            className="button-primary w-full gap-2.5 rounded-2xl px-6 py-3.5 text-sm shadow-md sm:w-auto"
          >
            <Cable className="size-4" />
            {busy ? 'Đang kết nối…' : 'Kết nối bàn phím qua USB'}
          </button>
          <button
            type="button"
            onClick={onOpenFile}
            className="button w-full gap-2 rounded-2xl bg-surface px-5 py-3.5 text-sm enabled:hover:bg-surface-strong sm:w-auto"
          >
            <FileJson className="size-4 text-brand-ink" />
            Mở file JSON
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center gap-2">
          {models.map((model) => (
            <button
              key={model.id}
              type="button"
              onClick={() => onDemo(model)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted underline decoration-line-strong underline-offset-4 transition hover:text-brand-ink hover:decoration-brand-ink"
            >
              Xem thử {model.name} khi chưa có bàn phím
              <ArrowRight className="size-3.5" />
            </button>
          ))}
        </div>
      </div>

      <LinuxNote models={models} />
    </section>
  )
}
