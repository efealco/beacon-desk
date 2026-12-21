import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { apiMode, startBackend } from './runtime/backend'
import './styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('#root is missing from index.html')

const boot = document.getElementById('boot-status')
if (boot && apiMode === 'browser') boot.textContent = 'Starting the in-browser backend…'

startBackend()
  .then(() =>
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
  .catch((error: unknown) => {
    console.error(error)
    if (boot) boot.textContent = error instanceof Error ? error.message : 'Could not start the app.'
  })
