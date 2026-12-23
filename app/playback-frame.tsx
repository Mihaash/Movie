export function PlaybackFrame({
  title,
  url,
  frame,
  blockPopups = true,
}: {
  title: string
  url: string
  frame?: React.Ref<HTMLIFrameElement>
  blockPopups?: boolean
}) {
  return (
    <iframe
      ref={frame}
      className="screen"
      title={title}
      src={url}
      sandbox={blockPopups ? 'allow-scripts allow-same-origin allow-presentation' : undefined}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  )
}
