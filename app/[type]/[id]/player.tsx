'use client'
import { useEffect, useState } from 'react'
import { youtubeEmbed } from '../../../lib/providers/links'
import { Play } from 'lucide-react'
import { Item } from '../../../lib/model'
import { record } from '../../storage'
import { vidBoltPlayback, vidSrcPlayback } from '../../../lib/providers/playback'
import VidBoltPlayer from './vidbolt-player'
import { PlaybackFrame } from '../../playback-frame'
export default function Player({
  x,
  src,
  bolt,
  missing,
  play,
  initialTrailer = false,
}: {
  x: Item
  src?: string
  bolt?: string
  missing?: boolean
  play: boolean
  initialTrailer?: boolean
}) {
  const [sub, setSub] = useState('')
  const options = {
    VidSrc: vidSrcPlayback(src, sub),
    VidBolt: vidBoltPlayback(bolt),
    Trailer: x.trailer && youtubeEmbed(x.trailer),
  }
  const first = initialTrailer ? 'Trailer' : src ? 'VidSrc' : bolt ? 'VidBolt' : 'Trailer'
  const [choice, set] = useState<keyof typeof options>(first)
  const [active, start] = useState(play)
  const url = options[choice]
  useEffect(() => {
    if (active && url) record(x)
  }, [active, url, x])
  return (
    <section className="playback">
      <div className="actions">
        {Object.keys(options).map((k) => {
          const name = k as keyof typeof options
          return (
            options[name] && (
              <button
                key={name}
                className={choice === name ? 'primary' : 'soft'}
                onClick={() => {
                  set(name)
                  start(true)
                }}
              >
                <Play size={17} fill="currentColor" />{' '}
                {name === 'Trailer' ? 'Watch trailer' : 'Watch on ' + name}
              </button>
            )
          )
        })}
        {choice === 'VidSrc' && src && (
          <select
            aria-label="Preferred subtitles"
            value={sub}
            onChange={(e) => setSub(e.target.value)}
          >
            <option value="">Subtitles • Auto</option>
            <option value="ta">Tamil</option>
            <option value="en">English</option>
          </select>
        )}
      </div>
      {choice !== 'Trailer' && (src || bolt) && !(active && choice === 'VidBolt') && (
        <p>Audio languages available inside player</p>
      )}
      {choice === 'Trailer' && !x.trailer && (
        <p>No supported trailer is available for this title. Choose a playback option above.</p>
      )}
      {!src && !bolt && <p>Full playback unavailable for this title.</p>}
      {missing && <p>VidSrc has no source for this title or episode.</p>}
      {active && choice === 'VidSrc' && url && <p>VidSrc may open ad tabs.</p>}
      {active && url && (
        <>
          {choice === 'VidBolt' ? (
            <VidBoltPlayer key={url} url={url} />
          ) : (
            <PlaybackFrame
              key={choice}
              title={choice + ' player'}
              url={url}
              blockPopups={choice !== 'VidSrc'}
            />
          )}
          {choice === 'Trailer' && (
            <a href={'https://www.youtube.com/watch?v=' + x.trailer}>Open trailer on YouTube</a>
          )}
        </>
      )}
    </section>
  )
}
