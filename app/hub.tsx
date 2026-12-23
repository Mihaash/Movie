'use client'
import { useEffect, useRef, useState } from 'react'
import {
  Search,
  Bookmark,
  Play,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Star,
  Info,
  Flame,
  LayoutGrid,
  Clapperboard,
  Swords,
  MonitorPlay,
  SlidersHorizontal,
  X,
  ArrowRight,
  Globe,
  History,
  Compass,
  House,
  ExternalLink,
  Radio,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'
import {
  Data,
  defaults,
  Filters,
  filters,
  Item,
  Kind,
  kinds,
  labels,
  matches,
  providers,
  regions,
  uid,
} from '../lib/model'
import { Logo, Save, Metadata } from './common'
import { useShelf } from './storage'
import Content from './content'
import MovieBrowse from './movie-browse'
import { movieGenres, sectionId, pageNumber, SectionId } from '../lib/movie-sections'
const icons = {
  all: LayoutGrid,
  movies: Clapperboard,
  anime: Swords,
  videos: MonitorPlay,
}
const tabs = { all: 'All', ...labels }
type Tab = keyof typeof tabs
type Results = Partial<Record<Kind, Data>>
type View = 'home' | 'explore' | 'library'
type State = Filters & { view: View; tab: Tab; section: SectionId | ''; page: string }
const start: State = { ...defaults, view: 'home', tab: 'all', section: '', page: '1' }
function stateFromLocation() {
  const p = new URLSearchParams(location.search),
    t = p.get('tab') || '',
    v = p.get('view')
  return {
    ...filters(p),
    section: sectionId(p.get('section')),
    page: String(pageNumber(p.get('page'))),
    view: v === 'library' || v === 'explore' ? v : 'home',
    tab: Object.hasOwn(tabs, t) ? (t as Tab) : 'all',
  } as State
}
function homeUrl(s: State) {
  const p = new URLSearchParams()
  for (const key of Object.keys(start) as (keyof State)[])
    if (s[key] !== start[key]) p.set(key, s[key])
  return p.size ? '/?' + p : '/'
}
function Dialog({ close, children }: { close: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="sheet">
        <button className="icon close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}
export default function Hub() {
  const [s, set] = useState<State>(start),
    [text, type] = useState(''),
    [ready, init] = useState(false),
    [more, expand] = useState(true),
    [revision, reload] = useState(0)
  const [data, put] = useState<Results>({}),
    [item, select] = useState<Item>(),
    [status, show] = useState(false),
    [hist, switchList] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const { q, view, tab, region, lang, genre, year, section, page } = s
  const library = view === 'library',
    home = view === 'home' && !q && tab === 'all' && !lang
  const saved = useShelf('saved'),
    historyList = useShelf('history')
  const list = (hist ? historyList : saved).filter(
    (x) => (tab === 'all' || x.kind === tab) && matches(x, s),
  )
  const browsingMovies = !library && !q && (tab === 'all' || tab === 'movies')
  const categories = (tab === 'all' ? kinds : [tab]).filter(
    (k) => !browsingMovies || k !== 'movies',
  )
  const demo = Object.values(data).some((d) => d.demo)
  function change(p: Partial<State>, replace = false) {
    const next = { ...s, ...p, page: p.page || '1' }
    if (p.tab !== undefined || p.q) next.section = ''
    window.history[replace ? 'replaceState' : 'pushState'](null, '', homeUrl(next))
    set(next)
    if (next.q || next.tab !== 'all' || next.view !== 'home' || next.lang) expand(true)
    if (p.q !== undefined) type(p.q)
    if (!replace) window.scrollTo(0, 0)
  }
  useEffect(() => {
    const restore = () => {
      const next = stateFromLocation()
      set(next)
      type(next.q)
      expand(true)
      init(true)
    }
    restore()
    function key(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !document.querySelector('dialog') &&
        document.activeElement !== input.current
      ) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('popstate', restore)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('popstate', restore)
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    if (text.trim() === q) return
    const t = setTimeout(() => change({ q: text.trim() }, true), 400)
    return () => clearTimeout(t)
  }, [text, s])
  useEffect(() => {
    if (!ready || library) return
    const ctrl = new AbortController()
    put({})
    const params = new URLSearchParams({ q, region, lang, genre, year })
    async function update(kind: Kind) {
      try {
        const r = await fetch('/api/catalog/' + kind + '?' + params, { signal: ctrl.signal })
        if (!r.ok) throw Error()
        const result: Data = await r.json()
        if (!ctrl.signal.aborted) put((old) => ({ ...old, [kind]: result }))
      } catch {
        if (!ctrl.signal.aborted)
          put((old) => ({
            ...old,
            [kind]: {
              items: old[kind]?.items || [],
              note: providers[kind] + ' unavailable. Please retry.',
            },
          }))
      }
    }
    for (const kind of categories) {
      void update(kind)
    }
    return () => {
      ctrl.abort()
    }
  }, [ready, q, region, lang, tab, library, revision, genre, year, browsingMovies])
  function path(x: Item, trailer = false) {
    return (
      '/' +
      x.type +
      '/' +
      x.id +
      '?region=' +
      region +
      '&from=' +
      encodeURIComponent(homeUrl(s)) +
      (trailer ? '&play=1&trailer=1' : '')
    )
  }
  function open(x: Item) {
    if (x.type) location.assign(path(x))
    else select(x)
  }
  function grid(items: Item[]) {
    return (
      <div className="grid">
        {items.map((x) => (
          <article className={x.kind} key={uid(x)}>
            <button className="card" aria-description={x.access} onClick={() => open(x)}>
              <div className="art" aria-hidden="true">
                <span className="fallback">{x.title}</span>
                {x.image && (
                  <img
                    key={x.image}
                    loading="lazy"
                    alt=""
                    src={x.image}
                    onError={(e) => (e.currentTarget.hidden = true)}
                  />
                )}
                {x.rating && (
                  <span className="rating">
                    <Star fill="#ffc34a" stroke="none" size={15} />
                    {x.rating}
                  </span>
                )}
                {x.access && <span className="rating">{x.access}</span>}
                <span className="onhover">{x.embed || x.type ? <Play /> : <ExternalLink />}</span>
              </div>
              <b>{x.title}</b>
              <small>{x.year ? x.year + ' • ' + (x.type === 'tv' ? 'TV' : 'Movie') : x.sub}</small>
              <span className="action">
                {x.type || x.embed ? 'Watch' : 'Open in Provider'} <ArrowRight size={13} />
              </span>
            </button>
            <Save x={x} />
          </article>
        ))}
      </div>
    )
  }
  const nav = (v: View, name: string, Icon: typeof House) => (
    <button
      className={view === v ? 'current' : ''}
      onClick={() => {
        change({ view: v, tab: 'all', q: '', section: '' })
        expand(true)
      }}
    >
      <Icon />
      {name}
    </button>
  )
  return (
    <>
      <header>
        <Logo />
        <nav>
          {nav('home', 'Home', House)}
          {nav('explore', 'Explore', Compass)}
          {nav('library', 'My Library', Bookmark)}
        </nav>
        <form
          className="search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            change({ q: text.trim() }, true)
            input.current?.blur()
          }}
        >
          <Search />
          <input
            aria-label="Search entertainment"
            ref={input}
            maxLength={120}
            value={text}
            onChange={(e) => type(e.target.value)}
            autoComplete="off"
            placeholder={library ? 'Search your library' : 'Search movies, anime, and more...'}
          />
          {text ? (
            <button type="button" aria-label="Clear search" onClick={() => change({ q: '' }, true)}>
              <X />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </form>
        <button className="demo" onClick={() => show(true)}>
          <i />
          {demo ? 'Demo mode' : 'Providers'}
        </button>
        <label className="region">
          <Globe />
          {region}
          <ChevronDown size={14} />
          <select
            aria-label="Region"
            value={region}
            onChange={(e) => change({ region: e.target.value })}
          >
            {Object.entries(regions).map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </header>
      <main>
        {!home && !browsingMovies && (
          <div className="heading">
            <h1 aria-live="polite">
              {library
                ? 'My Library'
                : q
                  ? 'Results for “' + q + '”'
                  : tab === 'all'
                    ? 'Explore'
                    : labels[tab]}
            </h1>
            {library && (
              <div className="actions">
                <button className={!hist ? 'primary' : 'soft'} onClick={() => switchList(false)}>
                  <Bookmark />
                  Bookmarks
                </button>
                <button className={hist ? 'primary' : 'soft'} onClick={() => switchList(true)}>
                  <History />
                  History
                </button>
              </div>
            )}
          </div>
        )}
        <div className="filters">
          <div className="tabs">
            {(Object.keys(tabs) as Tab[]).map((k) => {
              const Icon = icons[k]
              return (
                <button
                  key={k}
                  className={k + (tab === k ? ' active' : '')}
                  aria-pressed={tab === k}
                  onClick={() => change({ tab: k })}
                >
                  <Icon />
                  {tabs[k]}
                </button>
              )
            })}
          </div>
          <button
            className={'filter icon ' + (more || lang ? 'saved' : '')}
            aria-label="Filters"
            aria-expanded={more}
            onClick={() => expand(!more)}
          >
            <SlidersHorizontal />
          </button>
        </div>
        {more && (
          <div className="options">
            <label>
              Language{' '}
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => change({ lang: e.target.value })}
              >
                <option value="">All languages</option>
                <option value="ta">Tamil</option>
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="te">Telugu</option>
                <option value="ml">Malayalam</option>
                <option value="kn">Kannada</option>
                <option value="ja">Japanese</option>
              </select>
            </label>
            <label>
              Genre{' '}
              <select
                aria-label="Genre"
                value={genre}
                onChange={(e) => change({ genre: e.target.value })}
              >
                <option value="">All genres</option>
                {Object.entries(movieGenres).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Release year{' '}
              <select
                aria-label="Release year"
                value={year}
                onChange={(e) => change({ year: e.target.value })}
              >
                <option value="">All years</option>
                {Array.from({ length: new Date().getUTCFullYear() - 1874 + 6 }, (_, i) =>
                  String(new Date().getUTCFullYear() + 5 - i),
                ).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => {
                change({ lang: '', genre: '', year: '', region: 'IN' })
                expand(false)
              }}
            >
              Reset filters
            </button>
            {!library && (
              <small>
                Genre and release year apply to movies. Language and region apply where supported.
              </small>
            )}
          </div>
        )}
        {browsingMovies && ready && (
          <MovieBrowse
            key={[lang, genre, year, region, section, page].join('|')}
            filters={s}
            section={section}
            page={Number(page)}
            navigate={(section, page = 1) => change({ section, page: String(page) })}
            moviePath={path}
          />
        )}
        {library ? (
          list.length ? (
            grid(list)
          ) : (
            <p className="empty">
              {q || tab !== 'all' || lang
                ? 'No matching titles.'
                : hist
                  ? 'Start watching to see your history.'
                  : 'Bookmark a title to save it here.'}
            </p>
          )
        ) : (
          (section && browsingMovies ? [] : categories).map((kind) => {
            const group = data[kind],
              Icon = kind === 'movies' && home ? Flame : icons[kind]
            const name = kind === 'movies' && home ? 'Trending now' : labels[kind]
            const limit = kind === 'videos' ? 3 : 6
            return (
              <section className="row" key={kind} aria-label={labels[kind]}>
                <div className="rowhead">
                  <h2>
                    <Icon />
                    {name}
                    {home && kind !== 'movies' && group?.demo && (
                      <small className="sampleTag">Demo</small>
                    )}
                  </h2>
                  {tab === 'all' && group && group.items.length > limit && (
                    <button
                      onClick={() => change({ tab: kind })}
                      aria-label={'View all ' + labels[kind]}
                    >
                      View all <ChevronRight size={17} />
                    </button>
                  )}
                </div>
                {group?.note &&
                  (!home ||
                    !group.demo ||
                    !group.items.length ||
                    group.note.includes('unavailable')) && (
                    <p className="note">
                      <TriangleAlert size={16} />
                      {group.note}
                      {group.note.includes('unavailable') && (
                        <button onClick={() => reload(revision + 1)}>Retry</button>
                      )}
                    </p>
                  )}
                {!group ? (
                  <div aria-label={'Loading ' + name} role="status" className="skeleton" />
                ) : group.items.length ? (
                  grid(tab === 'all' ? group.items.slice(0, limit) : group.items)
                ) : (
                  <p className="empty">
                    No matches in {labels[kind]}. Try another search or filter.
                  </p>
                )}
              </section>
            )
          })
        )}
        <footer>
          <button onClick={() => show(true)}>Provider status</button>
          <span>This product uses the TMDB API but is not endorsed or certified by TMDB.</span>
        </footer>
      </main>
      {status && (
        <Dialog close={() => show(false)}>
          <h2>
            <Radio />
            Provider status
          </h2>
          {kinds.map((k) => (
            <div key={k} className="status">
              <b>{providers[k]}</b>
              <p>
                {data[k]?.note ||
                  (data[k]
                    ? 'Connected'
                    : k === 'movies' && browsingMovies
                      ? 'Live TMDB collections. Each collection reports its own availability.'
                      : 'Not loaded in this view')}
              </p>
            </div>
          ))}
        </Dialog>
      )}
      {item && (
        <Dialog close={() => select(undefined)}>
          <Content x={item} />
        </Dialog>
      )}
    </>
  )
}
