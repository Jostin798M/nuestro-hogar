import { useEffect, useMemo, useState } from 'react'
import { CATALOG, FURN_CAT_LABEL, STYLE_LABEL, type FurnCat } from '../catalog/furniture'
import { useStore } from '../model/store'
import { catalogThumb, onThumb } from '../three/thumbs'
import { viewState } from './Editor2D'
import { money } from '../model/budget'

export default function Catalog({ onClose }: { onClose: () => void }) {
  const [cat, setCat] = useState<FurnCat | 'todo'>('sala')
  const [q, setQ] = useState('')
  const [, force] = useState(0)
  const region = useStore((s) => s.project.region)
  useEffect(() => onThumb(() => force((x) => x + 1)), [])
  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return CATALOG.filter((c) => (t ? (c.name + ' ' + c.styles.join(' ')).toLowerCase().includes(t) : cat === 'todo' || c.cat === cat))
  }, [cat, q])

  const add = (type: string, style?: string) => {
    useStore.getState().addItem(type, { ...viewState.center }, style)
    if (window.innerWidth < 800) onClose()
  }

  return (
    <div className="catalog">
      <div className="catalog-head">
        <h3>🛋️ Muebles y objetos</h3>
        <button className="icon-btn" onClick={onClose}>✕</button>
      </div>
      <input className="search" placeholder="Buscar: cama, refri, árbol, auto…" value={q} onChange={(e) => setQ(e.target.value)} />
      {!q && (
        <div className="chips scroll">
          {(Object.keys(FURN_CAT_LABEL) as FurnCat[]).map((c) => (
            <button key={c} className={'chip' + (c === cat ? ' on' : '')} onClick={() => setCat(c)}>{FURN_CAT_LABEL[c]}</button>
          ))}
        </div>
      )}
      <div className="catalog-grid">
        {list.map((c) => (
          <div key={c.id} className="cat-card">
            <button className="cat-main" onClick={() => add(c.id)} title="Agregar al plano">
              <Thumb type={c.id} style={c.styles[0]} />
              <span className="cat-name">{c.name}</span>
              {c.price[region] > 0 && <span className="cat-price">{money(c.price[region], region)}</span>}
            </button>
            {c.styles.length > 1 && (
              <div className="cat-styles">
                {c.styles.map((s) => (
                  <button key={s} title={STYLE_LABEL[s] ?? s} onClick={() => add(c.id, s)}>
                    <Thumb type={c.id} style={s} small />
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="hint">Toca un mueble para agregarlo en el centro del plano. Las miniaturitas de abajo son los estilos disponibles.</p>
    </div>
  )
}

function Thumb({ type, style, small }: { type: string; style: string; small?: boolean }) {
  const src = catalogThumb(type, style)
  return src ? <img src={src} alt="" className={small ? 'thumb-s' : 'thumb'} /> : <span className={(small ? 'thumb-s' : 'thumb') + ' loading'} />
}
