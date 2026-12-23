const base = (process.env.VIDSRC_BASE_URL || 'https://vidsrc.io').replace(/\/$/, '')
export async function vidSrc(path: string) {
  if (base === 'off') return {}
  const src = base + '/embed/' + path
  if (process.env.DEMO_MODE === 'true') return { src }
  try {
    const response = await fetch(base + '/info/' + path + '.json', {
      signal: AbortSignal.timeout(2800),
      next: { revalidate: 900 },
    })
    if (response.status === 404 && response.headers.get('content-type')?.includes('json'))
      return { missing: true }
    if (response.ok && (await response.json()).status_code === 200) return { src, verified: true }
  } catch {
    /* A custom domain may only implement embeds. */
  }
  return { src }
}
