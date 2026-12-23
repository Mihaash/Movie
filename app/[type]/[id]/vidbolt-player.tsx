'use client'

import { useEffect, useRef, useState } from 'react'
import {
  isTamil,
  preferredTrack,
  vidBoltPanel,
  type VidBoltOption,
} from '../../../lib/providers/playback'

export function PlaybackFrame({
  title,
  url,
  frame,
}: {
  title: string
  url: string
  frame?: React.Ref<HTMLIFrameElement>
}) {
  return (
    <iframe
      ref={frame}
      className="screen"
      title={title}
      src={url}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  )
}

function audioLabel(track: VidBoltOption) {
  return isTamil(track) && !track.label.includes('தமிழ்') ? 'Tamil (தமிழ்)' : track.label
}

export default function VidBoltPlayer({ url }: { url: string }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const initialized = useRef(false)
  const [tracks, setTracks] = useState<VidBoltOption[]>([])
  const [selected, setSelected] = useState('')
  const [settings, setSettings] = useState<VidBoltOption[]>([])
  const [group, setGroup] = useState('')
  const origin = new URL(url).origin

  function apply(row: VidBoltOption) {
    frame.current?.contentWindow?.postMessage(
      { type: 'mobile-option', option: row.option, value: row.value },
      origin,
    )
  }

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== origin || event.source !== frame.current?.contentWindow) return
      const panel = vidBoltPanel(event.data)
      if (!panel) return

      const available = panel.options.filter((row) => row.option === 'audio')
      // Subtitle-only panels do not report audio. An audio/settings panel can
      // replace the list when the active source has changed.
      if (
        available.length ||
        (panel.group !== 'Subtitles' && panel.options.some((row) => row.option !== 'subtitles'))
      ) {
        setTracks(available)
        const current = available.find((row) => row.selected)
        const firstReport = !initialized.current && available.length > 0
        const track = firstReport ? preferredTrack(available) : current
        setSelected(track ? String(track.value) : '')
        if (firstReport) {
          initialized.current = true
          if (track && track !== current && available.length > 1) {
            frame.current?.contentWindow?.postMessage(
              { type: 'mobile-option', option: 'audio', value: track.value },
              origin,
            )
          }
        }
      }
      if (panel.options.length) {
        setSettings(panel.options)
        setGroup(
          panel.options.some((row) => row.group === panel.group)
            ? panel.group
            : panel.options[0].group,
        )
        if (!dialog.current?.open) dialog.current?.showModal()
      }
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [origin])

  function chooseAudio(value: string) {
    const track = tracks.find((row) => String(row.value) === value)
    if (track) {
      apply(track)
      setSelected(value)
    }
  }

  function audioControl() {
    if (tracks.length === 0) return <p>Audio languages available inside player</p>
    if (tracks.length === 1) return <p>Available Audio Languages · {audioLabel(tracks[0])}</p>
    return (
      <label>
        Available Audio Languages
        <select
          aria-label="Available Audio Languages"
          value={selected}
          onChange={(event) => chooseAudio(event.target.value)}
        >
          {!selected && (
            <option value="" disabled>
              Select audio
            </option>
          )}
          {tracks.map((track) => (
            <option key={track.value} value={track.value}>
              {audioLabel(track)}
            </option>
          ))}
        </select>
      </label>
    )
  }

  const groups = [...new Set(settings.map((row) => row.group))]
  return (
    <>
      <div className="audioPreference" aria-live="polite">
        {audioControl()}
      </div>
      <PlaybackFrame frame={frame} title="VidBolt player" url={url} />
      <dialog ref={dialog} className="playerSettings" aria-label="VidBolt player settings">
        <div className="sheet">
          <form method="dialog">
            <button className="soft">Close settings</button>
          </form>
          <div className="actions">
            {groups.map((name) => (
              <button
                key={name}
                className={name === group ? 'primary' : 'soft'}
                onClick={() => setGroup(name)}
              >
                {name}
              </button>
            ))}
          </div>
          {settings.some((row) => row.group === group && row.option === 'audio') ? (
            <div className="audioPreference">
              {tracks.length < 2 ? (
                audioControl()
              ) : (
                <div className="actions">
                  {tracks.map((row) => (
                    <button
                      className={String(row.value) === selected ? 'primary' : 'soft'}
                      key={row.value}
                      onClick={() => {
                        chooseAudio(String(row.value))
                        dialog.current?.close()
                      }}
                    >
                      {audioLabel(row)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="actions">
              {settings
                .filter((row) => row.group === group)
                .map((row) => (
                  <button
                    key={row.option + ':' + row.value}
                    className={row.selected ? 'primary' : 'soft'}
                    onClick={() => {
                      apply(row)
                      if (row.option === 'server') {
                        setTracks([])
                        setSelected('')
                        initialized.current = false
                      }
                      dialog.current?.close()
                    }}
                  >
                    {row.label}
                  </button>
                ))}
            </div>
          )}
        </div>
      </dialog>
    </>
  )
}
