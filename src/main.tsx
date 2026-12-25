import { createRoot } from 'react-dom/client'
import './shadcn.css'
import './styles.css'
import './components/mobile/mobile.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<App />)
