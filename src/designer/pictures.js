// Photographs of the 3D jacket, made by tools/jacket-pictures. Run it again after changing PRESETS or LOOKS.
import { PRESETS } from './catalog.js'

const url = id => new URL(`./assets/jackets/${id}.webp`, import.meta.url).href
export const presetPicture = p => url('set' + PRESETS.findIndex(q => q.en === p.en))
export const lookPicture = i => url('look' + i)
export const namedPicture = i => url('name' + i)
