'use client'
import { Bookmark, Check, Star } from 'lucide-react'
import { Item, uid } from '../lib/model'
import { record, useShelf } from './storage'
export function Logo() {
  return (
    <a className="logo" href="/">
      <svg width="38" height="38" viewBox="0 0 40 40" fill="currentColor" aria-hidden>
        <path d="M7 5Q8 3 10 4L16 7 12 33 5 36Q2 37 3 33Z M25 5Q26 3 28 4L35 8 31 34Q30 37 28 36L21 32Z" />
        <path d="M14 12L27 20 12 28Z" />
      </svg>
      Hedone
    </a>
  )
}
export function Save({ x }: { x: Item }) {
  const saved = useShelf('saved').some((y) => uid(y) === uid(x))
  const label = (saved ? 'Remove bookmark for ' : 'Bookmark ') + x.title
  return (
    <button
      aria-label={label}
      title={label}
      className={'save icon ' + (saved ? 'saved' : '')}
      onClick={() => record(x, 'saved')}
    >
      {saved ? <Check /> : <Bookmark />}
    </button>
  )
}
export function Metadata({ x }: { x: Item }) {
  return (
    <div className="meta">
      {x.rating && (
        <strong>
          <Star size={16} fill="#ffbf38" color="#ffbf38" /> {x.rating}
        </strong>
      )}
      {[x.year, ...x.sub.split(' • ')].filter(Boolean).map((a) => (
        <span key={a}>{a}</span>
      ))}
    </div>
  )
}
