import { createRoot } from 'react-dom/client'
import { OfflineStatus } from './pwa/OfflineStatus'
import { App } from './ui/App'
import './styles.css'
const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')
createRoot(root).render(<><OfflineStatus/><App/></>)
