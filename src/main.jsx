import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/anek-latin/wght.css'
import '@fontsource-variable/newsreader/opsz.css'
import '@fontsource-variable/newsreader/wght-italic.css'
import './styles.css'
import App from './App'
import { StoreProvider } from './store'

createRoot(document.getElementById('root')).render(
  <StrictMode><BrowserRouter basename={import.meta.env.BASE_URL}><StoreProvider><App /></StoreProvider></BrowserRouter></StrictMode>,
)
