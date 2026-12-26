import { createRoot } from 'react-dom/client'
import '@fontsource-variable/figtree'
import './styles.css'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { savedColor, applyColor } from './ui/look'
import './ui/install'
import { firebaseConfig } from './config'

applyColor(savedColor())
const root = createRoot(document.getElementById('root')!)
const show = (App: React.ComponentType) => root.render(<ErrorBoundary><App /></ErrorBoundary>)

// Until the Firebase settings are added, the site shows the demo.
if (__DEMO__ || !firebaseConfig) void import('./demo/DemoApp').then(m => show(m.DemoApp))
else void import('./LiveApp').then(m => show(m.LiveApp))

if (!__DEMO__ && import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js')
