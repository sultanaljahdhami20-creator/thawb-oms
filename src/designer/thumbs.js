// The letters patch as a small picture, for buttons and lists.
import { useEffect, useState } from 'react'
import { drawLetters } from './backs'

export function useLetters(item) {
  const [src, setSrc] = useState(''), key = item ? [item.text, item.font, item.main, item.detail].join() : ''
  useEffect(() => { if (!key) return; let on = true; drawLetters(item).then(c => on && setSrc(c.toDataURL())).catch(() => {}); return () => { on = false } }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return key ? src : ''
}
