import { useState } from 'react'
import { useStore } from '../model/store'
import { OPENING_TYPES, ROOM_TYPES, ZONE_TYPES } from '../model/ops'
import type { OpeningKind, RoomType, Tool, ZoneKind } from '../model/types'

type Menu = null | 'room' | 'opening' | 'zone'

export default function Toolbar({ onCatalog, catalogOpen }: { onCatalog: () => void; catalogOpen: boolean }) {
  const tool = useStore((s) => s.tool)
  const setTool = useStore((s) => s.setTool)
  const [menu, setMenu] = useState<Menu>(null)
  const pick = (t: Tool) => { setTool(t); setMenu(null); useStore.getState().select(null) }
  const is = (k: Tool['kind']) => tool.kind === k

  return (
    <div className="toolbar">
      <ToolBtn icon="👆" label="Seleccionar" on={is('select')} onClick={() => pick({ kind: 'select' })} />
      <div className="tool-wrap">
        <ToolBtn icon="⬛" label="Habitación" on={is('room') || menu === 'room'} onClick={() => setMenu(menu === 'room' ? null : 'room')} />
        {menu === 'room' && (
          <div className="tool-menu">
            <div className="tool-menu-title">¿Qué ambiente vas a dibujar?</div>
            {(Object.keys(ROOM_TYPES) as RoomType[]).map((t) => (
              <button key={t} onClick={() => pick({ kind: 'room', roomType: t })}>{ROOM_TYPES[t].icon} {ROOM_TYPES[t].label}</button>
            ))}
          </div>
        )}
      </div>
      <ToolBtn icon="🧱" label="Pared" on={is('wall')} onClick={() => pick({ kind: 'wall' })} />
      <div className="tool-wrap">
        <ToolBtn icon="🚪" label="Puertas y ventanas" on={is('opening') || menu === 'opening'} onClick={() => setMenu(menu === 'opening' ? null : 'opening')} />
        {menu === 'opening' && (
          <div className="tool-menu">
            {(Object.keys(OPENING_TYPES) as OpeningKind[]).map((k) => (
              <button key={k} onClick={() => pick({ kind: 'opening', openingKind: k })}>{OPENING_TYPES[k].icon} {OPENING_TYPES[k].label}</button>
            ))}
          </div>
        )}
      </div>
      <ToolBtn icon="🛋️" label="Muebles" on={catalogOpen} onClick={() => { setMenu(null); onCatalog() }} />
      <div className="tool-wrap">
        <ToolBtn icon="🌳" label="Exterior" on={is('zone') || menu === 'zone'} onClick={() => setMenu(menu === 'zone' ? null : 'zone')} />
        {menu === 'zone' && (
          <div className="tool-menu">
            <div className="tool-menu-title">Dibuja una zona exterior</div>
            {(Object.keys(ZONE_TYPES) as ZoneKind[]).map((k) => (
              <button key={k} onClick={() => pick({ kind: 'zone', zoneKind: k })}>{ZONE_TYPES[k].icon} {ZONE_TYPES[k].label}</button>
            ))}
            <button onClick={() => { setMenu(null); useStore.getState().select({ kind: 'lot' }); setTool({ kind: 'select' }) }}>📐 Editar terreno</button>
          </div>
        )}
      </div>
      <ToolBtn icon="📏" label="Medir" on={is('measure')} onClick={() => pick({ kind: 'measure' })} />
    </div>
  )
}

function ToolBtn({ icon, label, on, onClick }: { icon: string; label: string; on: boolean; onClick: () => void }) {
  return (
    <button className={'tool' + (on ? ' on' : '')} onClick={onClick} title={label}>
      <span className="tool-icon">{icon}</span>
      <span className="tool-label">{label}</span>
    </button>
  )
}
