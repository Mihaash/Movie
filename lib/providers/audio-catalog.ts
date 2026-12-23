import type { MoviePage } from '../movie-sections'
// Neither VidSrc content-info nor VidBolt's documented public interface supplies
// a discoverable, verified audio inventory. An audio preference is not evidence.
// Keep the catalog empty until an adapter can provide title-specific verification.
export async function verifiedTamilCatalog(page: number): Promise<MoviePage> {
  return {
    items: [],
    page,
    totalPages: 0,
    totalResults: 0,
    status: 'unverified',
    note: 'No verified Tamil-dubbed titles are available yet. Our playback providers do not currently supply a verified audio catalog.',
  }
}
