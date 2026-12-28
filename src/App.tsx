import { lazy, Suspense, useEffect, useState } from 'react'
import { useStore } from './model/store'
import TopBar from './components/TopBar'
import Toolbar from './components/Toolbar'
import Editor2D from './components/Editor2D'
import Properties from './components/Properties'
import Catalog from './components/Catalog'
import type { Quality } from './three/materials'

const Scene3D = lazy(() => import('./components/Scene3D'))
const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

function detectQuality(): Quality {
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') as WebGL2RenderingContext | null
    if (!gl) return 'bajo'
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const r = (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) as string
    const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent)
    if (mobile) return 'bajo'
    if (/RTX|RX [5-9]\d{3}|Radeon Pro|GTX 1[0-9]{3}/i.test(r)) return 'ultra'
    if (/Apple M[2-9]|Apple M1 (Pro|Max)/i.test(r)) return 'alto'
    if (/Apple|NVIDIA|Radeon/i.test(r)) return 'medio'
    return 'medio' // Intel integrada, etc.
  } catch {
    return 'medio'
  }
}

function SceneControls() {
  const hour = useStore((s) => s.hour)
  const month = useStore((s) => s.month)
  const wallView = useStore((s) => s.wallView)
  const set = useStore((s) => s.set)
  const hh = Math.floor(hour), mm = Math.round((hour - hh) * 60)
  return (
    <div className="scene-controls">
      <div className="sun-ctl">
        <span>{hour < 6.2 || hour > 18.6 ? '🌙' : '☀️'} {String(hh).padStart(2, '0')}:{String(mm).padStart(2, '0')}</span>
        <input type="range" min={5} max={21} step={0.25} value={hour} onChange={(e) => set({ hour: +e.target.value })} />
        <select value={month} onChange={(e) => set({ month: +e.target.value })}>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
      </div>
      <button className="chip on" onClick={() => set({ wallView: wallView === 'completas' ? 'bajas' : 'completas' })}>
        {wallView === 'completas' ? '🧱 Paredes completas' : '✂️ Paredes cortadas'}
      </button>
    </div>
  )
}

export default function App() {
  const view = useStore((s) => s.view)
  const sel = useStore((s) => s.selection)
  const toast = useStore((s) => s.toast)
  const [catalog, setCatalog] = useState(false)
  const [sheet, setSheet] = useState(false)
  const mobile = window.innerWidth < 800

  useEffect(() => {
    let has = false
    try { has = !!JSON.parse(localStorage.getItem('nuestro-hogar:prefs') || '{}').quality } catch { /* */ }
    if (!has) useStore.getState().set({ quality: detectQuality() })
  }, [])
  useEffect(() => { if (sel) setSheet(true) }, [sel])

  const show2d = view !== '3d'
  const show3d = view !== '2d'

  return (
    <div className={'app view-' + view}>
      <TopBar />
      <div className="main">
        <Toolbar onCatalog={() => setCatalog(!catalog)} catalogOpen={catalog} />
        {catalog && <Catalog onClose={() => setCatalog(false)} />}
        <div className="views">
          {show2d && <div className="pane pane-2d"><Editor2D /></div>}
          {show3d && (
            <div className="pane pane-3d scene3d">
              <Suspense fallback={<div className="loading-3d">Cargando 3D…</div>}>
                <Scene3D />
              </Suspense>
              <SceneControls />
            </div>
          )}
        </div>
        <aside className={'side' + (mobile ? (sheet ? ' open' : '') : '')}>
          {mobile && <button className="sheet-handle" onClick={() => setSheet(!sheet)}>{sheet ? '▾ Ocultar' : '▴ Propiedades'}</button>}
          <Properties />
        </aside>
      </div>
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
