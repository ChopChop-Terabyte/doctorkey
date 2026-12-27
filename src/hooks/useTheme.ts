import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

// index.html uses the same key, to set the theme before the page is drawn
const KEY = 'doctor-key-theme'
const root = document.documentElement

/** Follows the computer until the user chooses a theme. The choice is remembered. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(root.dataset.theme === 'dark' ? 'dark' : 'light')

  useEffect(() => {
    root.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)')
    const follow = () => {
      if (!readChoice()) setTheme(system.matches ? 'dark' : 'light')
    }
    system.addEventListener('change', follow)
    return () => system.removeEventListener('change', follow)
  }, [])

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // Storage may be blocked: then the choice lasts until the page is closed
    }
  }
  return { theme, toggle }
}

function readChoice() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}
