import { useState } from 'react'
import { MATERIALS, MAT_BY_ID, MAT_CAT_LABEL, PAINT_COLORS, type MatCat } from '../catalog/materials'
import type { Finish, Surface } from '../model/types'

export function Swatch({ s, size = 28 }: { s: Surface; size?: number }) {
  const def = MAT_BY_ID[s.material]
  const tint = s.color && def?.tintable ? s.color : def?.tint
  return (
    <span className="swatch" style={{ width: size, height: size, background: tint ?? '#ccc' }}>
      {def?.tex && <img src={`/textures/${def.tex}_diff.webp`} alt="" style={def.colorOnly ? { mixBlendMode: 'luminosity', opacity: 0.35 } : { mixBlendMode: tint ? 'multiply' : 'normal' }} />}
    </span>
  )
}

export default function MaterialPicker({ label, value, cats, onChange, defaultOpen = false }: { label: string; value: Surface; cats: MatCat[]; onChange: (s: Surface) => void; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const cur = MAT_BY_ID[value.material]
  const [cat, setCat] = useState<MatCat>(cur && cats.includes(cur.cat) ? cur.cat : cats[0])
  const list = MATERIALS.filter((m) => m.cat === cat)
  return (
    <div className="matpicker">
      <button className="matpicker-head" onClick={() => setOpen(!open)}>
        <Swatch s={value} />
        <span className="matpicker-label">
          <small>{label}</small>
          <b>{cur?.name ?? value.material}</b>
        </span>
        <span className="chev">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="matpicker-body">
          {cats.length > 1 && (
            <div className="chips">
              {cats.map((c) => (
                <button key={c} className={'chip' + (c === cat ? ' on' : '')} onClick={() => setCat(c)}>{MAT_CAT_LABEL[c]}</button>
              ))}
            </div>
          )}
          <div className="swatch-grid">
            {list.map((m) => (
              <button key={m.id} title={m.name} className={'swatch-btn' + (m.id === value.material ? ' on' : '')}
                onClick={() => onChange({ material: m.id, color: m.tintable ? value.color ?? m.tint : undefined, finish: value.finish })}>
                <Swatch s={{ material: m.id, color: m.tintable ? value.color : undefined }} size={40} />
                <span>{m.name}</span>
              </button>
            ))}
          </div>
          {cur?.tintable && (
            <>
              <div className="sub-title">Color</div>
              <div className="palette">
                {PAINT_COLORS.map((c) => (
                  <button key={c.hex} title={c.name} className={'pal' + (value.color === c.hex ? ' on' : '')} style={{ background: c.hex }} onClick={() => onChange({ ...value, color: c.hex })} />
                ))}
                <label className="pal custom" title="Otro color">
                  🎨
                  <input type="color" value={value.color ?? cur.tint ?? '#ffffff'} onChange={(e) => onChange({ ...value, color: e.target.value })} />
                </label>
              </div>
              {cur.cat === 'pintura' && (
                <div className="chips">
                  {(['mate', 'satinado', 'brillante'] as Finish[]).map((f) => (
                    <button key={f} className={'chip' + ((value.finish ?? 'mate') === f ? ' on' : '')} onClick={() => onChange({ ...value, finish: f })}>
                      {f === 'mate' ? 'Mate' : f === 'satinado' ? 'Satinado' : 'Brillante'}
                    </button>
                  ))}
                </div>
              )}
              <div className="hint">{PAINT_COLORS.find((c) => c.hex === value.color)?.name ?? ''}</div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
