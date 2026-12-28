import { useRef, useState } from 'react'
import { useStore, type ViewMode } from '../model/store'
import { TEMPLATES } from '../model/templates'
import type { Project } from '../model/types'
import type { Quality } from '../three/materials'

export default function TopBar() {
  const view = useStore((s) => s.view)
  const quality = useStore((s) => s.quality)
  const canUndo = useStore((s) => s.past.length > 0)
  const canRedo = useStore((s) => s.future.length > 0)
  const name = useStore((s) => s.project.name)
  const { undo, redo, setView, set } = useStore.getState()
  const [menu, setMenu] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const exportJSON = () => {
    const p = useStore.getState().project
    const blob = new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${p.name.replace(/[^\wáéíóúñ ]/gi, '').trim() || 'hogar'}.hogar.json`
    a.click()
    setMenu(false)
  }
  const importJSON = (f: File) => {
    f.text().then((t) => {
      try {
        const p = JSON.parse(t) as Project
        if (p.version !== 1 || !p.levels) throw new Error()
        useStore.getState().loadProject(p)
        useStore.getState().showToast('Proyecto cargado ✔')
      } catch {
        useStore.getState().showToast('Ese archivo no es un proyecto válido')
      }
    })
    setMenu(false)
  }
  const screenshot = () => {
    const c = document.querySelector('.scene3d canvas') as HTMLCanvasElement | null
    if (!c) { useStore.getState().showToast('Abre la vista 3D para sacar una foto'); return }
    const a = document.createElement('a')
    a.href = c.toDataURL('image/png')
    a.download = 'nuestro-hogar.png'
    a.click()
    setMenu(false)
  }

  return (
    <header className="topbar">
      <div className="brand">
        <span className="logo">🏡</span>
        <span className="brand-name">Nuestro Hogar</span>
        <span className="proj-name">{name}</span>
      </div>
      <div className="top-actions">
        <button className="icon-btn" disabled={!canUndo} onClick={undo} title="Deshacer (Ctrl+Z)">↶</button>
        <button className="icon-btn" disabled={!canRedo} onClick={redo} title="Rehacer (Ctrl+Y)">↷</button>
        <div className="seg">
          {(['2d', 'split', '3d'] as ViewMode[]).map((v) => (
            <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v === '2d' ? 'Plano' : v === '3d' ? '3D' : 'Plano + 3D'}</button>
          ))}
        </div>
        <label className="quality" title="Calidad gráfica">
          <span>🎮</span>
          <select value={quality} onChange={(e) => set({ quality: e.target.value as Quality })}>
            <option value="bajo">Rendimiento</option>
            <option value="medio">Medio</option>
            <option value="alto">Alto</option>
            <option value="ultra">Ultra</option>
          </select>
        </label>
        <div className="tool-wrap">
          <button className="icon-btn" onClick={() => setMenu(!menu)} title="Archivo">☰</button>
          {menu && (
            <div className="tool-menu right">
              <div className="tool-menu-title">Nuevo proyecto desde…</div>
              {TEMPLATES.map((t) => (
                <button key={t.id} onClick={() => {
                  if (confirm(`¿Empezar "${t.name}"? (Puedes deshacer con Ctrl+Z)`)) { useStore.getState().loadProject(t.make()); setMenu(false) }
                }}>
                  <b>{t.name}</b><br /><small>{t.desc}</small>
                </button>
              ))}
              <div className="tool-menu-title">Archivo</div>
              <button onClick={exportJSON}>💾 Descargar proyecto (.json)</button>
              <button onClick={() => file.current?.click()}>📂 Abrir proyecto…</button>
              <button onClick={screenshot}>📸 Foto de la vista 3D</button>
              <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => e.target.files?.[0] && importJSON(e.target.files[0])} />
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
