import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import App from './App'
import { applyTheme } from './utils/theme'
import './index.css'

applyTheme()
try { window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme()) } catch { /* older browsers */ }
// Cursor spotlight on `.spotlight` cards: one passive listener for the whole app, pointer devices only.
try {
  if (window.matchMedia('(hover: hover)').matches) window.addEventListener('pointermove', e => {
    const el = (e.target as Element | null)?.closest?.('.spotlight') as HTMLElement | null
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`)
  }, { passive: true })
} catch { /* matchMedia unavailable */ }
// The single-file build (for static hosting) uses hash URLs so deep links work without server rewrites.
const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><Router><App /></Router></React.StrictMode>)
