import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import type { KeyboardModel } from '../keyboard/model.ts'
import { allowCommands, removeCommands } from '../keyboard/udev.ts'

function Commands({ title, text }: { title: string; text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch (error) {
      console.error(error) // the text can still be selected
    }
  }
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <h3 className="text-xs font-semibold">{title}</h3>
        <button
          type="button"
          onClick={copy}
          aria-label={`Sao chép lệnh: ${title}`}
          className="button shrink-0 px-2.5 py-1"
        >
          {copied ? <Check className="size-3.5 text-brand-ink" /> : <Copy className="size-3.5 text-muted" />}
          {copied ? 'Đã chép' : 'Sao chép'}
        </button>
      </div>
      <pre className="rounded-xl border border-line bg-surface px-3 py-2.5 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap select-text">
        {text}
      </pre>
    </div>
  )
}

export function LinuxNote({ models }: { models: KeyboardModel[] }) {
  return (
    <section className="mt-6 space-y-4 rounded-3xl border border-line bg-card p-5 sm:p-6">
      <div>
        <h2 className="text-sm font-bold">Lưu ý khi dùng Linux</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Trình duyệt cần được cấp quyền mở bàn phím. Mở Terminal, chạy lệnh dưới đây một lần, rồi rút cáp và
          cắm lại. Windows không cần bước này.
        </p>
      </div>
      <Commands title="Cấp quyền" text={allowCommands(models)} />
      <Commands title="Xóa cấu hình khi không cần nữa" text={removeCommands(models)} />
    </section>
  )
}
