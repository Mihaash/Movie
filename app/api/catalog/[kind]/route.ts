import { filters, Kind } from '../../../../lib/model'
import { movies } from '../../../../lib/providers/tmdb'
import { anilist } from '../../../../lib/providers/anilist'
import { youtube } from '../../../../lib/providers/youtube'
const adapters = {
  movies,
  anime: anilist,
  videos: youtube,
}
export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params
  if (!Object.hasOwn(adapters, kind)) return new Response(null, { status: 404 })
  const f = filters(new URL(req.url).searchParams)
  return Response.json(await adapters[kind as Kind](f))
}
