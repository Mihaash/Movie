import { useState } from 'react'
import { ExternalLink, Play } from 'lucide-react'
import { Item, providers } from '../lib/model'
import { Save } from './common'
import { record } from './storage'

export default function Content({ x }: { x: Item }) {
  const [playing, start] = useState(false)
  function play() {
    start(true)
    record(x)
  }
  return (
    <>
      <h2>{x.title}</h2>
      <p>
        {x.sub}
        {x.sample ? ' • Demo' : ''}
        {x.access ? ' • ' + x.access : ''}
      </p>
      {x.embed && playing && (
        <iframe
          title={x.title}
          className="screen"
          src={x.embed}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
      {x.kind === 'anime' && <p>Viewing options depend on your region.</p>}
      <div className="actions">
        {x.embed && !playing && (
          <button className="primary" onClick={play}>
            <Play size={18} /> Watch
          </button>
        )}
        {x.links?.map((l, i) => (
          <a
            key={i}
            className="soft"
            target="_blank"
            rel="noreferrer"
            href={l.url}
            onClick={() => record(x)}
          >
            {l.name}
            <ExternalLink size={16} />
          </a>
        ))}
        {x.url && (
          <a
            className="soft"
            target="_blank"
            rel="noreferrer"
            href={x.url}
            onClick={() => record(x)}
          >
            Open in {providers[x.kind]}
            <ExternalLink size={16} />
          </a>
        )}
        <Save x={x} />
      </div>
    </>
  )
}
