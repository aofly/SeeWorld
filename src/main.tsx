import { createRoot } from 'react-dom/client'
import { useEffect, useState, useRef, lazy, Suspense } from 'react'
import type { Map as GL } from 'maplibre-gl'
import {
  BookOpen,
  ChartNoAxesCombined,
  Map as MapIcon,
  Database,
  History,
  Moon,
  Sun,
  Search,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  Globe2,
  Layers,
  Check,
  MapPinned,
  Mountain,
  Building2,
  Waves,
  UsersRound,
  ChartColumn,
  Plus,
  Minus,
  Maximize,
  Minimize,
  Scan,
  Share2,
  X,
  ArrowUpRight,
  MapPin,
  Info,
  Menu,
  Ruler,
  ChartSpline,
} from 'lucide-react'
import AtlasMap from './AtlasMap'
import { Switch } from './components/ui/switch'
import { Button } from './components/ui/button'
import {
  lineColors,
  getAtlas,
  levels,
  initialLayers,
  find,
  github,
  read,
  ranking,
  unit,
  fmt,
  colors,
  metrics,
  metricNames,
  years,
  era,
  type Atlas,
  type Metric,
  type Phase,
  type Region,
  type Layers as LayerFlags,
} from './model'
import { Detail, Library, DataCenter } from './Pages'
import { Icon } from './components/Icon'
import './style.css'
const Chart = lazy(() => import('./Chart'))
const tabs = ['地图探索', '地理百科', '数据研究', '历史时空', '数据中心']
const icons = [MapIcon, BookOpen, ChartNoAxesCombined, History, Database]
const overlayIcons = [MapPinned, Building2, Waves, Mountain]
const layerText = ['行政边界', '城市标注', '河流湖泊', '自然地标']
const flags = Object.keys(initialLayers) as (keyof LayerFlags)[]
const params = new URLSearchParams(location.hash.slice(1))

function App({ a }: { a: Atlas }) {
  const id = params.get('id') || ''
  const initial = Object.hasOwn(a.regions, id) ? a.regions[id] : undefined
  const mobile = () => window.innerWidth < 760
  const [tab, setTab] = useState(0),
    [menu, setMenu] = useState(false),
    [dark, setDark] = useState(localStorage.getItem('night') === '1')
  const [world, setWorld] = useState(
    params.get('world') === '1' ||
      (!!initial && !initial.parent && !initial.description && initial.id !== 'CHN'),
  )
  const [mode, setMode] = useState(0),
    [layers, setLayers] = useState(initialLayers),
    [panel, setPanel] = useState(!mobile() && !world),
    [fold, setFold] = useState(false)
  const [focus, setFocus] = useState<Region | undefined>(initial),
    [q, setQ] = useState(''),
    [search, setSearch] = useState(false)
  const [metric, setMetric] = useState<Metric>('pop'),
    [theme, setTheme] = useState<Metric>(),
    [year, setYear] = useState(2024)
  const [compare, setCompare] = useState<string[]>([]),
    [phases, setPhases] = useState<Phase[]>([]),
    [date, setDate] = useState(129),
    [note, setNote] = useState(false)
  const [dataset, setDataset] = useState(''),
    [measure, setMeasure] = useState(false),
    [reset, setReset] = useState(0),
    [toast, setToast] = useState(''),
    [full, setFull] = useState(false)
  const input = useRef<HTMLInputElement>(null),
    map = useRef<GL | undefined>(undefined)
  const history = tab === 3,
    research = tab === 2
  const activeTheme = research ? metric : theme
  const matches = search && q ? find(a, q) : []
  const current = history ? phases[date] : undefined
  const rows = ranking(a, world, metric, year)
  const included = compare.length ? compare : rows.slice(0, 3).map((t) => t.r.id)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('night', dark ? '1' : '0')
  }, [dark])
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(''), 3300)
      return () => clearTimeout(t)
    }
  }, [toast])
  useEffect(() => {
    if (history && !phases.length)
      read<Phase[]>('history/index.json')
        .then(setPhases)
        .catch(() => setToast('分期数据未能加载，请稍后重试'))
  }, [history])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (search) setSearch(false)
        else if (menu) setMenu(false)
        else if (measure) setMeasure(false)
        else if (tab) navigate(0)
        else if (focus) setFocus(undefined)
        else setPanel(false)
      }
      if (
        (e.key === 'k' && (e.metaKey || e.ctrlKey)) ||
        (e.key === '/' && document.activeElement?.tagName !== 'INPUT')
      ) {
        e.preventDefault()
        navigate(0)
        setTimeout(() => input.current?.focus())
      }
    }
    const fullscreen = () => setFull(!!document.fullscreenElement)
    document.addEventListener('keydown', key)
    document.addEventListener('fullscreenchange', fullscreen)
    return () => {
      document.removeEventListener('keydown', key)
      document.removeEventListener('fullscreenchange', fullscreen)
    }
  })
  function navigate(i: number) {
    setTab(i)
    setMenu(false)
    setSearch(false)
    setMeasure(false)
    setQ('')
    setNote(false)
    if (i !== 4) setDataset('')
    if (i === 3 || i === 2) {
      setFocus(undefined)
      setTheme(undefined)
      if (i === 3) {
        setWorld(false)
        setCompare([])
      }
    }
    if (i === 0) setPanel(!mobile() && !world)
  }
  function scope(w: boolean) {
    setWorld(w)
    setPanel(!mobile() && !w)
    setFocus(undefined)
    setCompare([])
    setYear(2024)
    setReset((x) => x + 1)
    setSearch(false)
  }
  function open(r?: Region) {
    if (history) return
    if (research) {
      if (r && a.stats[r.id] && !r.parent === world) toggle(r.id)
      return
    }
    if (tab !== 0) navigate(0)
    setFocus(r)
    setSearch(false)
    setQ('')
    setMeasure(false)
    if (r) {
      const w = r.description ? ['h14', 'h15', 'h16'].includes(r.id) : !r.parent && r.id !== 'CHN'
      if (w !== world) {
        setWorld(w)
        setPanel(!mobile() && !w)
        setYear(2024)
        setCompare([])
        setTheme(undefined)
      }
      if (r.description || r.kind === '地级' || r.kind === '县级') setTheme(undefined)
      setReset((x) => x + 1)
    }
  }
  function toggle(id: string) {
    if (included.includes(id)) {
      if (included.length > 1) setCompare(included.filter((k) => k !== id))
    } else if (included.length < 5) setCompare([...included, id])
    else setToast('最多同时对比五个区域，请先移除一项')
  }
  function source(k: string) {
    navigate(4)
    setDataset(k)
  }
  function topic(k?: Metric) {
    setTheme(k)
    if (k) setMetric(k)
    setYear(2024)
    setFocus(undefined)
    if (mobile()) setPanel(false)
  }
  function study(r?: Region) {
    if (!r) setCompare([])
    navigate(2)
    if (r) {
      const w = !r.parent
      setWorld(w)
      setCompare([
        r.id,
        ...ranking(a, w, metric, theme ? year : 2024)
          .filter((s) => s.r.id !== r.id)
          .slice(0, 2)
          .map((t) => t.r.id),
      ])
    }
    if (!theme) setYear(2024)
  }
  function changeMetric(k: Metric) {
    setMetric(k)
    if (!years(a, world, k).includes(year)) setYear(2024)
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(
        location.origin +
          location.pathname +
          '#world=' +
          Number(world) +
          (focus ? '&id=' + focus.id : ''),
      )
      setToast('已复制区域链接')
    } catch {
      setToast('当前浏览器未允许复制链接')
    }
  }
  const switcher = (
    <div className="scope surface">
      {[false, true].map((w, i) => (
        <button key={i} className={world === w ? 'selected' : ''} onClick={() => scope(w)}>
          {w ? <Globe2 /> : <MapIcon />}
          {w ? '世界' : '中国'}
        </button>
      ))}
    </div>
  )
  const searchBox = (
    <div
      className="searchwrap surface"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setSearch(false)
      }}
    >
      <div className="search">
        <Search />
        <input
          ref={input}
          placeholder="搜索地区、城市、山川…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setSearch(true)
          }}
          onFocus={() => setSearch(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && q && matches.length) open(matches[0])
            if (e.key === 'Escape') e.currentTarget.blur()
          }}
          aria-label="搜索地理实体"
        />
        {q ? (
          <Icon
            name="清空"
            click={() => {
              setQ('')
              input.current?.focus()
            }}
          >
            <X />
          </Icon>
        ) : (
          <kbd>/</kbd>
        )}
      </div>
      {search && (
        <div className="results">
          <small>{q ? '搜索结果' : '热门探索'}</small>
          {(q ? matches : ['110000', '510000', 'h0', 'h3', 'JPN'].map((k) => a.regions[k])).map((r) => (
            <button key={r.id} onClick={() => open(r)}>
              <MapPin />
              {r.name}
              <small>
                {a.regions[r.parent]?.name} · {r.kind}
              </small>
            </button>
          ))}
          {q && !matches.length && <p>没有匹配项，试试地区简称或区划代码。</p>}
        </div>
      )}
    </div>
  )
  const layerPanel = panel ? (
    <section className="surface layerpanel">
      <div className="panelhead">
        <Layers />
        <strong>地图图层</strong>
        <Icon name="收起图层" click={() => setPanel(false)}>
          <ChevronUp />
        </Icon>
      </div>
      <div className="styles">
        {levels.map((t, i) => (
          <button
            key={i}
            className={i === mode && !theme ? 'chosen' : ''}
            onClick={() => {
              setMode(i)
              topic()
            }}
          >
            <div className={'thumb t' + i}>{i === mode && !theme && <Check />}</div>
            {t}
          </button>
        ))}
      </div>
      <div className="options">
        {flags.map((key, i) => {
          const I = overlayIcons[i]
          return (
            <label key={key}>
              <I />
              {layerText[i]}
              <Switch
                checked={layers[key]}
                onCheckedChange={(v) => setLayers({ ...layers, [key]: v })}
              />
            </label>
          )
        })}
      </div>
      <button className="panelhead w-full" onClick={() => setFold(!fold)}>
        <ChartColumn />
        <strong>专题地图</strong>
        {fold ? <ChevronDown className="ml-auto" /> : <ChevronUp className="ml-auto" />}
      </button>
      {!fold && (
        <div className="topics">
          {metrics.slice(0, 2).map((k, i) => (
            <button
              key={k}
              className={theme === k ? 'selected' : ''}
              onClick={() => topic(theme === k ? undefined : k)}
            >
              <span>{i ? <ChartSpline /> : <UsersRound />}</span>
              {i ? '经济分布' : '人口分布'}
              {theme === k ? <Check /> : <ChevronRight />}
            </button>
          ))}
        </div>
      )}
    </section>
  ) : (
    <Button variant="ghost" className="surface reOpen" onClick={() => setPanel(true)}>
      <Layers />
      图层
      <ChevronDown />
    </Button>
  )
  return (
    <div className="app">
      <header>
        <button
          className="brand"
          onClick={() => {
            navigate(0)
            scope(false)
            setMode(0)
            setTheme(undefined)
          }}
        >
          <img src="/logo.svg" />
          观世<b>SeeWorld</b>
        </button>
        <nav className={menu ? 'expanded' : ''}>
          {tabs.map((label, i) => {
            const I = icons[i]
            return (
              <button
                className={tab === i ? 'active' : ''}
                key={label}
                onClick={() => (i === 2 ? study() : i === 4 ? source('') : navigate(i))}
              >
                <I />
                {label}
              </button>
            )
          })}
        </nav>
        <div className="actions">
          <Icon name={dark ? '浅色模式' : '深色模式'} click={() => setDark(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </Icon>
          <a
            className="github"
            aria-label="GitHub 仓库"
            title="GitHub 仓库"
            href={github}
            target="_blank"
            rel="noreferrer"
          >
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 .6a11.7 11.7 0 0 0-3.7 22.8c.6.1.8-.3.8-.6v-2.3c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.7-1.4-1.7-1-.8.1-.8.1-.8 1.2.1 1.9 1.2 1.9 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.8-1.6-2.6-.3-5.4-1.3-5.4-5.8 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.2-3.1 0 0 1-.4 3.3 1.2a11 11 0 0 1 6 0c2.3-1.6 3.3-1.2 3.3-1.2.7 1.6.3 2.8.2 3.1.8.8 1.2 1.9 1.2 3.2 0 4.5-2.8 5.5-5.4 5.8.4.4.8 1.1.8 2.2v3.4c0 .3.2.7.8.6A11.7 11.7 0 0 0 12 .6" />
            </svg>
          </a>
          <span className="mobileOnly">
            <Icon name="导航" click={() => setMenu(!menu)}>
              {menu ? <X /> : <Menu />}
            </Icon>
          </span>
        </div>
      </header>
      <main>
        <AtlasMap
          atlas={a}
          world={world}
          focus={focus}
          mode={mode}
          layers={layers}
          theme={activeTheme}
          year={year}
          dark={dark}
          phase={current}
          research={research}
          measure={measure}
          reset={reset}
          open={open}
          ready={(m) => (map.current = m)}
          onError={setToast}
        />
        {tab === 0 && (
          <>
            <aside className={'left ' + (focus ? 'detailOpen' : '')}>
              {searchBox}
              {!search &&
                (focus ? (
                  <Detail
                    year={theme ? year : 2024}
                    key={focus.id}
                    {...{ a, open, source, study, share, focus }}
                  />
                ) : (
                  layerPanel
                ))}
            </aside>
            {switcher}
          </>
        )}
        {tab !== 1 && tab !== 4 && (
          <>
            <div className="maptools">
              <button
                className="compass surface"
                title="回到初始视野"
                aria-label="回到初始视野"
                onClick={() => {
                  setFocus(undefined)
                  setReset((x) => x + 1)
                }}
              >
                <b>N</b>
                <svg viewBox="0 0 24 34">
                  <path fill="#f04444" d="M12 0 4 17h16z" />
                  <path fill="#344356" d="M12 34 4 17h16z" />
                </svg>
              </button>
              <div className="surface">
                <Icon name="放大" click={() => map.current?.zoomIn()}>
                  <Plus />
                </Icon>
                <Icon name="缩小" click={() => map.current?.zoomOut()}>
                  <Minus />
                </Icon>
                <Icon name="重置视野" click={() => setReset((x) => x + 1)}>
                  <Scan />
                </Icon>
              </div>
              <div className="surface">
                <Icon name="距离测量" active={measure} click={() => setMeasure(!measure)}>
                  <Ruler />
                </Icon>
                <Icon
                  name={full ? '退出全屏' : '全屏'}
                  click={() => {
                    ;(full
                      ? document.exitFullscreen()
                      : document.documentElement.requestFullscreen()
                    ).catch(() => setToast('浏览器不支持全屏'))
                  }}
                >
                  {full ? <Minimize /> : <Maximize />}
                </Icon>
                {!history && (
                  <Icon name="分享区域" click={share}>
                    <Share2 />
                  </Icon>
                )}
              </div>
            </div>
            {!history &&
              (activeTheme ? (
                <section className="legend surface thematic">
                  <div>
                    <strong>
                      {metricNames[activeTheme]} · {unit(world, activeTheme)}
                    </strong>
                    <select value={year} onChange={(e) => setYear(+e.target.value)}>
                      {years(a, world, activeTheme).map((y) => (
                        <option key={y}>{y}</option>
                      ))}
                    </select>
                    {!research && (
                      <button onClick={() => topic()}>
                        <X />
                      </button>
                    )}
                  </div>
                  <div className="ramp">
                    {colors.map((c) => (
                      <i style={{ background: c }} key={c} />
                    ))}
                  </div>
                  <div>
                    <small>低</small>
                    <small>等频分组 · 灰色为缺失</small>
                    <small>高</small>
                  </div>
                </section>
              ) : (
                mode === 0 && (
                  <section className="legend surface">
                    <strong>
                      海拔 <span>（米）</span>
                    </strong>
                    <div className="elevation" />
                    <div>
                      {['0', '500', '1,000', '2,000', '4,000', '6,000+'].map((n) => (
                        <small key={n}>{n}</small>
                      ))}
                    </div>
                  </section>
                )
              ))}
            <button
              className="attribution"
              onClick={() =>
                source(history ? 'history' : activeTheme ? (world ? activeTheme : 'cn') : 'admin')
              }
            >
              <Info />
              {history
                ? '江山时序 · 历史重建'
                : activeTheme
                  ? (world ? '世界银行 WDI' : '国家统计局') + ' · ' + year
                  : 'cnmaps · Natural Earth · Mapzen'}
              <span>数据来源</span>
            </button>
          </>
        )}
        {history && current && (
          <section className="timeline surface">
            <div className="flex gap-3 items-center">
              <History />
              <select
                aria-label="时期"
                value={current.dynasty}
                onChange={(e) => setDate(phases.findIndex((ph) => ph.dynasty === e.target.value))}
              >
                {[...new Set(phases.map((ph) => ph.dynasty))].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
              <strong>
                {era(current.from)} — {era(current.to)} 年
              </strong>
              <small>历史重建 · 边界示意</small>
              <Icon name="返回现代" click={() => navigate(0)}>
                <X />
              </Icon>
            </div>
            <div className="flex items-center gap-3">
              <Icon name="上一期" click={() => setDate(Math.max(0, date - 1))}>
                <ChevronLeft />
              </Icon>
              <input
                type="range"
                min="0"
                max={phases.length - 1}
                value={date}
                aria-label="历史分期"
                onChange={(e) => setDate(+e.target.value)}
              />
              <Icon name="下一期" click={() => setDate(Math.min(phases.length - 1, date + 1))}>
                <ChevronRight />
              </Icon>
            </div>
            <button className="caption" onClick={() => setNote(!note)}>
              {current.caption.replace(/^.*?[·｜]\s*/, '')}
              {current.note && (note ? <ChevronUp /> : <ChevronDown />)}
            </button>
            {note && current.note && <p>{current.note}</p>}
          </section>
        )}
        {research && (
          <section className="study surface">
            <div className="flex items-center justify-between">
              <h2>区域对比</h2>
              <Icon name="关闭研究" click={() => navigate(0)}>
                <X />
              </Icon>
            </div>
            {switcher}
            <div className="pills">
              {metrics.map((m) => (
                <button
                  key={m}
                  className={metric === m ? 'selected' : ''}
                  onClick={() => changeMetric(m)}
                >
                  {metricNames[m]}
                </button>
              ))}
            </div>
            <p>
              {metric === 'pop'
                ? world
                  ? '年中人口估计'
                  : '年末人口，不含现役军人'
                : world
                  ? '按现价美元计算，受汇率和通胀影响'
                  : '当年价格，初步核算数'}{' '}
              · {unit(world, metric)}
            </p>
            <Suspense fallback={<p>加载图表…</p>}>
              <Chart a={a} ids={included} world={world} metric={metric} year={year} dark={dark} />
            </Suspense>
            <div className="tags">
              {included.map((i, j) => (
                <button onClick={() => toggle(i)} key={i}>
                  <i style={{ background: lineColors[j] }} />
                  {a.regions[i].name}
                  <X />
                </button>
              ))}
            </div>
            <h3>
              {year} 年排行 <small>勾选 1–5 个区域 · {rows.length} 项</small>
            </h3>
            <button className="credit" onClick={() => source(world ? metric : 'cn')}>
              {world ? '世界银行 · WDI' : '国家统计局 · 中国统计年鉴 2025'}
              <ArrowUpRight />
            </button>
            {rows.map(({ r, n }, i) => (
              <div className="rank" key={r.id}>
                <input
                  aria-label={'对比' + r.name}
                  type="checkbox"
                  checked={included.includes(r.id)}
                  onChange={() => toggle(r.id)}
                />
                <small>{i + 1}</small>
                <button onClick={() => openFromStudy(r)}>{r.name}</button>
                <b>{fmt(n)}</b>
              </div>
            ))}
          </section>
        )}
        {tab === 1 && <Library {...{ a, open, q, setQ }} />}
        {tab === 4 && <DataCenter {...{ a, dataset, setDataset }} />}
        {toast && (
          <div role="status" className="toast">
            {toast}
          </div>
        )}
      </main>
    </div>
  )
  function openFromStudy(r: Region) {
    navigate(0)
    setFocus(r)
    setTheme(metric)
  }
}

const root = createRoot(document.getElementById('root')!)
root.render(
  <div className="starting">
    <img width="52" src="/logo.svg" />
    观世 · SeeWorld
  </div>,
)
getAtlas()
  .then((a) => root.render(<App a={a} />))
  .catch(() =>
    root.render(
      <div className="starting">
        数据未能加载 <Button onClick={() => location.reload()}>重新加载</Button>
      </div>,
    ),
  )
