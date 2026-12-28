import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(<App />)

// acceso de depuración (solo desarrollo)
if (import.meta.env.DEV) import('./model/store').then((m) => { (window as unknown as { __store: unknown }).__store = m.useStore })
