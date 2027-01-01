import { color } from './catalog'
import { artItem, palette } from './dress'
import { back } from './backs'

/** A flat drawing of the jacket from behind. close: only the back panel, so the design is large. src: the customer's own picture. */
export default function JacketBack({ body, sleeves, rib, ribStyle, stripe, accent, art, src, close, name }) {
  const c = palette({ body, sleeves, rib, stripe, accent })
  const B = color(body).hex, L = color(sleeves).hex, R = color(rib).hex, line = ribStyle === 'plain' ? R : color(stripe).hex
  return <svg className="jk" viewBox={close ? '41 20 118 122' : '8 8 184 176'} aria-hidden="true">
    <g stroke="#0003" strokeWidth=".8" strokeLinejoin="round">
      <path fill={L} d="M54 30C34 40 24 88 17 146l24 6 17-62zM146 30c20 10 30 58 37 116l-24 6-17-62z"/>
      <path fill={R} d="m16 146 26 6-3 17-25-6zM184 146l-26 6 3 17 25-6zM50 156h100l-1 19H51zM74 21c8-12 44-12 52 0l-3 11H77z"/>
      <path fill={B} d="M76 27c14 8 34 8 48 0l26 7c5 34 3 82 0 122H50c-3-40-5-88 0-122z"/></g>
    <g fill="none" stroke={line} strokeWidth="2.6"><path d="M51 162h98M51 168.500h98M17 152l23 5.500M16 157.500l23 5.500M183 152l-23 5.500M184 157.500l-23 5.500M77 18c10-6 36-6 46 0"/></g>
    {art && <image href={back(art).src} x="55" y={name ? 38 : 42} width="90" height="88" style={artItem(art, body).backing && { filter: 'drop-shadow(0 0 1px #17171a) drop-shadow(0 0 1px #17171a)' }}/>}
    {!art && src && <image href={src} x="58" y="44" width="84" height="84"/>}
    {name && <text key={name} x="100" y="146" textAnchor="middle" fill={color(c.main).hex}>{name}</text>}</svg>
}
