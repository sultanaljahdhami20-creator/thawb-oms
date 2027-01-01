import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/alexandria'
import '@fontsource/graduate/latin.css'
import '@fontsource/alfa-slab-one/latin.css'
import '@fontsource/yellowtail/latin.css'
import '@fontsource/cairo/arabic-900.css'
import '@fontsource/lalezar/arabic.css'
import '@fontsource/aref-ruqaa/arabic-700.css'
import './designer.css'
import Designer from './Designer'

createRoot(document.getElementById('designer')).render(<StrictMode><Designer/></StrictMode>)
