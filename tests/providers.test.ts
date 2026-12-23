import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults, filters } from '../lib/model'
const realFetch = globalThis.fetch
test.afterEach(() => {
  globalThis.fetch = realFetch
})
process.env.DEMO_MODE = 'false'
process.env.TMDB_READ_TOKEN = 'test-token'
process.env.YOUTUBE_API_KEY = 'test-key'
process.env.VIDSRC_BASE_URL = 'https://player.example'
test('input validation and script-preserving search', () => {
  assert.deepEqual(filters(new URLSearchParams({ q: '  லியோ ', region: 'XX', lang: 'ta' })), {
    q: 'லியோ',
    region: 'IN',
    lang: 'ta',
    genre: '',
    year: '',
  })
})
test('TMDB movie results survive TV failure and match regional details', async () => {
  const { movies, detail } = await import('../lib/providers/tmdb')
  const leo = {
    id: 949229,
    title: 'Leo',
    original_language: 'ta',
    release_date: '2023-10-19',
    vote_average: 7.2,
  }
  globalThis.fetch = async (url, init) => {
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer test-token')
    const u = new URL(String(url))
    if (u.pathname.endsWith('search/tv')) return new Response(null, { status: 503 })
    if (u.pathname.endsWith('search/movie')) {
      assert.equal(u.searchParams.get('query'), 'லியோ')
      return Response.json({ results: [leo, { ...leo, original_language: 'en' }] })
    }
    return Response.json({
      ...leo,
      videos: { results: [{ type: 'Trailer', site: 'YouTube', key: 'example' }] },
      'watch/providers': {
        results: { IN: { link: 'https://example.org', flatrate: [{ provider_name: 'Test' }] } },
      },
    })
  }
  const data = await movies({ ...defaults, q: 'லியோ', lang: 'ta' })
  assert.equal(data.items.length, 1)
  assert.ok(!data.demo && data.note)
  const item = await detail('movie', '949229', 'IN')
  assert.equal(item.item?.trailer, 'example')
  assert.equal(item.availability?.flatrate?.[0].provider_name, 'Test')
})
test('YouTube embed filters', async () => {
  const { youtube } = await import('../lib/providers/youtube')
  globalThis.fetch = async (url, init) => {
    const u = new URL(String(url))
    assert.equal(u.searchParams.get('videoEmbeddable'), 'true')
    assert.equal(u.searchParams.get('relevanceLanguage'), 'ta')
    return Response.json({
      items: [
        {
          id: { videoId: '123' },
          snippet: {
            title: 'Sample',
            channelTitle: 'Test',
            thumbnails: { high: { url: 'https://example.org/1.jpg' } },
          },
        },
      ],
    })
  }
  const videos = await youtube({ ...defaults, lang: 'ta' })
  assert.match(videos.items[0].embed!, /embed\/123/)
  assert.doesNotMatch(JSON.stringify(videos), /test-key|test-secret|sample-only/)
})
test('outage yields labeled samples and confirmed missing sources stay unavailable', async () => {
  globalThis.fetch = async () => Response.json({}, { status: 404 })
  const { movies } = await import('../lib/providers/tmdb')
  const { vidSrc } = await import('../lib/providers/vidsrc')
  const data = await movies({ ...defaults, q: 'Vikram' })
  assert.ok(data.demo && data.items[0].sample)
  assert.deepEqual(await vidSrc('movie/9'), { missing: true })
})
test('every collection uses Discover with safe pagination and combined filters', async () => {
  const { discoverMovies, discoverParameters } = await import('../lib/providers/tmdb')
  const { movieSections, pageNumber } = await import('../lib/movie-sections')
  const f = { ...defaults, genre: '28', year: '2024', lang: 'ta', region: 'IN' }
  const calls: URL[] = []
  globalThis.fetch = async (input) => {
    const url = new URL(String(input))
    calls.push(url)
    return Response.json({
      page: 2,
      total_pages: 800,
      total_results: 16000,
      results: [
        {
          id: 5,
          title: 'From API',
          original_language: 'ta',
          genre_ids: [28, 35],
          release_date: '2024-03-01',
        },
      ],
    })
  }
  for (const definition of movieSections.filter((s) => s.id !== 'tamil-dubbed')) {
    const data = await discoverMovies(definition.id, f, 2)
    const query = calls.at(-1)!
    assert.equal(query.pathname, '/3/discover/movie')
    assert.equal(query.searchParams.get('region'), 'IN')
    assert.equal(query.searchParams.get('with_original_language'), 'ta')
    assert.equal(query.searchParams.get('primary_release_year'), '2024')
    assert.equal(query.searchParams.get('page'), '2')
    assert.equal(
      query.searchParams.get('with_genres'),
      [...new Set(['genre' in definition ? definition.genre : '', '28'].filter(Boolean))].join(','),
    )
    assert.equal(data.totalPages, 500)
    assert.equal(data.items[0].title, 'From API')
  }
  const now = new Date('2026-12-22T12:00:00Z')
  const latest = discoverParameters('latest', defaults, 1, now)
  assert.equal(latest['release_date.lte'], '2026-12-22')
  assert.equal(latest['release_date.gte'], '2026-09-23')
  assert.equal(latest.sort_by, 'primary_release_date.desc')
  const upcoming = discoverParameters('upcoming', defaults, 1, now)
  assert.equal(upcoming['release_date.gte'], '2026-12-23')
  assert.equal(upcoming.sort_by, 'primary_release_date.asc')
  assert.equal(pageNumber('999999'), 500)
  assert.equal(pageNumber('-2'), 1)
  const before = calls.length
  assert.equal((await discoverMovies('tamil', { ...f, lang: 'en' })).items.length, 0)
  assert.equal(calls.length, before)
})
test('discovery fails visibly without samples and never infers Tamil dubbing', async () => {
  const { discoverMovies } = await import('../lib/providers/tmdb')
  globalThis.fetch = async () => {
    throw Error('network')
  }
  const failed = await discoverMovies('action', defaults)
  assert.equal(failed.status, 'error')
  assert.deepEqual(failed.items, [])
  const dubbed = await discoverMovies('tamil-dubbed', { ...defaults, lang: 'ta' })
  assert.equal(dubbed.status, 'unverified')
  assert.equal(dubbed.items.length, 0)
})
