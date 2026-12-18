import { createContext, useContext, useEffect, useState } from 'react'

// Three colour modes: light, dark and eye protection (warm, low blue light).
// index.html sets data-theme before React loads, so the page never flashes.
// White is the default for everyone; dark or eye mode only when the visitor picks it.
const ThemeCtx = createContext({ theme: 'light', setTheme: () => {} })
export const THEMES = ['light', 'dark', 'eye']

function initial() {
  const t = document.documentElement.dataset.theme
  return THEMES.includes(t) ? t : 'light'
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initial)
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#171717' : theme === 'eye' ? '#fbf5e9' : '#ffffff')
    try { localStorage.setItem('drd_theme_v2', theme) } catch { /* storage blocked */ }
  }, [theme])
  return <ThemeCtx.Provider value={{ theme, setTheme }}>{children}</ThemeCtx.Provider>
}

export const useTheme = () => useContext(ThemeCtx)
