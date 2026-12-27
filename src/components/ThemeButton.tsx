import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../hooks/useTheme.ts'

export function ThemeButton() {
  const { theme, toggle } = useTheme()
  const label = theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
  const Icon = theme === 'dark' ? Sun : Moon
  return (
    <button
      type="button"
      onClick={toggle}
      title={label}
      aria-label={label}
      className="button px-2 text-muted"
    >
      <Icon className="size-4" />
    </button>
  )
}
