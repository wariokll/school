import { createRoot } from 'react-dom/client'
import { title } from './title'
import './styles.css'
const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')
createRoot(root).render(<main><h1>{title}</h1><p>Здесь появятся задания на внимание, память и логику.</p></main>)
