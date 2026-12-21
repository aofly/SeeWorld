import { useEffect, useRef, useState } from 'react'
import maplibregl, {
  type Map as GL,
  type GeoJSONSource,
  type ExpressionSpecification,
} from 'maplibre-gl'
import { protocol } from './water'
import { bbox } from '@turf/bbox'
import { distance } from '@turf/distance'
import { type FeatureCollection, type Feature } from 'geojson'
import {
  colors,
  fmt,
  nature,
  ranking,
  read,
  short,
  unit,
  value,
  type Region,
  type Point,
  type Atlas,
  type Metric,
  type Layers,
  type Phase,
} from './model'
import 'maplibre-gl/dist/maplibre-gl.css'

maplibregl.addProtocol('pmtiles', protocol.tile)
const blank: FeatureCollection = { type: 'FeatureCollection', features: [] }
const palette = ['#f4d1ab', '#b7e2cb', '#eece91', '#c4daf1', '#f3c6ba', '#dfd2f3', '#d8e8ae']
type Props = {
  atlas: Atlas
  world: boolean
  focus?: Region
  theme?: Metric
  year: number
  mode: number
  layers: Layers
  dark: boolean
  phase?: Phase
  research: boolean
  measure: boolean
  reset: number
  open: (r?: Region) => void
  ready: (m: GL) => void
  onError: (s: string) => void
}
const base = location.origin + '/data/'
function init(el: HTMLDivElement) {
  const m = new maplibregl.Map({
    container: el,
    center: [103, 36],
    zoom: 3.5,
    minZoom: 0,
    maxZoom: 13,
    attributionControl: false,
    renderWorldCopies: false,
    dragRotate: false,
    pitchWithRotate: false,
    style: {
      version: 8,
      sources: {
        earth: {
          type: 'raster',
          tiles: [base + 'terrain/{z}-{x}-{y}.webp'],
          tileSize: 256,
          minzoom: 0,
          maxzoom: 4,
        },
        asia: {
          type: 'raster',
          tiles: [base + 'terrain/{z}-{x}-{y}.webp'],
          tileSize: 128,
          bounds: [67.501, 11.18, 146.249, 55.776],
          minzoom: 5,
          maxzoom: 5,
        },
        water: { type: 'vector', url: 'pmtiles://' + base + 'water.pmtiles' },
        world: { type: 'geojson', data: base + 'admin/world.json' },
        province: { type: 'geojson', data: base + 'admin/CHN.json' },
        sea: { type: 'geojson', data: base + 'admin/sea.json' },
        local: { type: 'geojson', data: blank },
        history: { type: 'geojson', data: blank },
        selection: { type: 'geojson', data: blank },
        measure: { type: 'geojson', data: blank },
      },
      layers: [
        { id: 'background', type: 'background', paint: { 'background-color': '#badff3' } },
        ...['earth', 'asia'].map((id) => ({
          id,
          type: 'raster' as const,
          source: id,
          paint: { 'raster-fade-duration': 0, 'raster-saturation': 0.08 },
        })),
        ...['world', 'province', 'local', 'history'].map((id) => ({
          id,
          type: 'fill' as const,
          source: id,
          paint: { 'fill-opacity': 0 },
        })),
        {
          id: 'lakes',
          source: 'water',
          'source-layer': 'water',
          type: 'fill',
          filter: ['==', 'kind', 'lakes'],
          paint: { 'fill-color': '#80c5ef' },
        },
        {
          id: 'rivers',
          source: 'water',
          'source-layer': 'water',
          type: 'line',
          filter: ['==', 'kind', 'rivers'],
          paint: {
            'line-color': '#358cd9',
            'line-opacity': 0.85,
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              2,
              0.75,
              4,
              ['interpolate', ['linear'], ['get', 'rank'], 0, 2.4, 3, 1.55, 6, 0.55],
              8,
              1.9,
            ],
          },
        },
        ...['world', 'province', 'local', 'history', 'sea'].flatMap((id) =>
          [1, 0].map((casing) => ({
            id: id + (casing ? 'Edge' : 'Line'),
            source: id,
            type: 'line' as const,
            paint: {
              'line-color': casing
                ? '#fff'
                : id === 'history'
                  ? '#785038'
                  : id === 'province'
                    ? '#778182'
                    : '#526173',
              'line-width': (id === 'world' ? 1.25 : 0.85) + (casing ? 1.45 : 0),
              'line-opacity': casing ? 0.78 : 0.9,
            },
          })),
        ),
        {
          id: 'chosen',
          type: 'fill',
          source: 'selection',
          paint: { 'fill-color': '#196cff', 'fill-opacity': 0.11 },
        },
        {
          id: 'outline',
          type: 'line',
          source: 'selection',
          paint: { 'line-color': '#1467ec', 'line-width': 2.3 },
        },
        {
          id: 'path',
          type: 'line',
          source: 'measure',
          paint: { 'line-color': '#1056f3', 'line-width': 3, 'line-dasharray': [2, 1] },
        },
        {
          id: 'dots',
          type: 'circle',
          source: 'measure',
          filter: ['==', '$type', 'Point'],
          paint: {
            'circle-radius': 5,
            'circle-color': '#1056f3',
            'circle-stroke-width': 2,
            'circle-stroke-color': 'white',
          },
        },
      ],
    },
  })
  m.touchZoomRotate.disableRotation()
  return m
}
function go(m: GL, p: Props, first: boolean) {
  const { focus: r, world, phase } = p
  const w = m.getContainer().clientWidth,
    h = m.getContainer().clientHeight
  const mobile = w < 760
  const left = mobile ? 12 : r ? 366 : phase ? 28 : 308
  const pad = {
    left: Math.min(w * 0.45, left),
    right: mobile ? 14 : 60,
    top: mobile ? (p.research ? 85 : 75) : 30,
    bottom: p.research && mobile ? h * 0.54 : phase ? 175 : mobile && r ? Math.min(h * 0.44, 330) : 42,
  }
  const duration = first || matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 650
  if (r?.description) {
    m.easeTo({
      center: r.point,
      zoom: r.kind === '山峰' || r.kind === '湖泊' ? 7 : 5,
      offset: [(pad.left - pad.right) / 2, (pad.top - pad.bottom) / 2],
      duration,
    })
    return
  }
  const b = r?.id === 'CHN' ? undefined : r?.bounds
  m.fitBounds(
    b || (world ? [-178, -55, 179, 78] : phase ? [74, 15, 135, 54] : [73.1, 17.3, 135.2, 53.9]),
    { padding: pad, linear: true, duration, maxZoom: 10.5 },
  )
}
function style(m: GL, p: Props) {
  const { atlas: a, mode, theme, year, world, phase, layers, dark } = p
  const relief = !!phase || (mode === 0 && !theme)
  const active = world ? 'world' : 'province'
  const rows = theme ? ranking(a, world, theme, year) : []
  const shade: unknown[] = ['match', ['get', 'id']]
  rows.forEach(({ r }, i) => shade.push(r.id, colors[5 - Math.floor((6 * i) / rows.length)]))
  shade.push('#d7dddf')
  m.setPaintProperty('background', 'background-color', dark ? '#213548' : '#b8dff6')
  const visible = (id: string, v: boolean) =>
    m.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none')
  for (const id of ['earth', 'asia']) {
    visible(id, relief)
    m.setPaintProperty(id, 'raster-brightness-max', dark ? 0.48 : 1)
    m.setPaintProperty(id, 'raster-contrast', dark ? -0.15 : phase ? -0.15 : 0)
    m.setPaintProperty(id, 'raster-saturation', phase ? -0.6 : 0.08)
  }
  for (const id of ['lakes', 'rivers']) visible(id, layers.water)
  for (const id of ['world', 'province', 'local', 'history', 'sea']) {
    const isHistory = id === 'history'
    const enabled = phase ? isHistory : id === 'world' || (!world && !isHistory)
    visible(id + 'Edge', enabled && (layers.boundary || isHistory) && !dark)
    visible(id + 'Line', enabled && (layers.boundary || isHistory))
    if (id === 'sea') continue
    visible(id, enabled)
    if (isHistory) {
      m.setPaintProperty(id, 'fill-color', ['coalesce', ['get', 'tint'], '#ecce93'])
      m.setPaintProperty(id, 'fill-opacity', 0.46)
      continue
    }
    let fill: string | ExpressionSpecification = dark ? '#35465a' : '#f8faf7'
    if (theme && active === id) fill = shade as ExpressionSpecification
    if (mode === 1 && !theme && (id === active || id === 'local')) {
      const paint: unknown[] = ['match', ['get', 'id']]
      const group = id === 'world' ? 'world' : id === 'province' ? 'CHN' : ''
      const areas = group
        ? a.children[group]
        : Object.values(a.regions).filter((r) => r.parent && r.parent !== 'CHN')
      areas.forEach((r, i) => paint.push(r.id, palette[(i * 5 + Math.floor(i / 7)) % palette.length]))
      paint.push('#eee6ce')
      fill = paint as ExpressionSpecification
    }
    m.setPaintProperty(id, 'fill-color', fill)
    m.setPaintProperty(
      id,
      'fill-opacity',
      id === active
        ? relief
          ? 0
          : dark
            ? 0.75
            : 1
        : id === 'world'
          ? relief
            ? ['case', ['==', ['get', 'id'], 'CHN'], 0, 0.52]
            : 1
          : mode === 1 && !theme
            ? 0.9
            : 0,
    )
    m.setPaintProperty(
      id + 'Line',
      'line-color',
      dark ? '#a8c0d6' : id === 'world' ? '#526173' : '#748185',
    )
  }
}
const positions: Record<string, Point> = {
  '15': [112, 42.55],
  '61': [109.15, 35.75],
  '62': [101.4, 38.85],
  '63': [95.8, 35.65],
  '51': [102.6, 30.9],
  '54': [87.7, 31.9],
  '65': [85, 40.7],
  '50': [107.9, 30.1],
  '21': [122.4, 41.7],
  '13': [115.4, 38.3],
  '64': [106.1, 37.4],
}
const neighbors: Record<string, Point> = {
  RUS: [115, 53],
  MNG: [104.5, 46.9],
  KAZ: [73, 47],
  IND: [78, 23.6],
  PAK: [69, 29],
  NPL: [83.7, 28.45],
  BTN: [90.5, 27.45],
  MMR: [96.5, 20.9],
  THA: [101, 15.6],
  LAO: [102.6, 19.6],
  VNM: [106.75, 16.1],
  PRK: [126.9, 40],
  KOR: [128.2, 36.4],
  JPN: [138, 36],
  PHL: [122, 16.1],
  BGD: [90, 24],
}
type Label = { pt: Point; text: string; cls: string; id?: string }
function renderLabels(m: GL, el: HTMLDivElement, p: Props, hist: FeatureCollection, local: string) {
  const { atlas: a, world, layers, focus, phase, theme } = p,
    z = m.getZoom()
  const ls: Label[] = []
  if (phase) {
    for (const f of [...hist.features].sort((a, b) =>
      a.properties?.layer === 'polity' ? -1 : b.properties?.layer === 'polity' ? 1 : 0,
    )) {
      const v = f.properties!
      if (v.layer === 'region' && z < 4.6) continue
      const [x, y, x2, y2] = v.anchor ? [0, 0, 0, 0] : bbox(f)
      ls.push({
        pt: v.anchor || [(x + x2) / 2, (y + y2) / 2],
        text: v.title,
        cls: v.layer === 'region' ? 'small' : 'dynasty',
      })
    }
  } else {
    if (focus?.description) ls.push({ pt: focus.point, text: focus.name, cls: 'pin', id: focus.id })
    for (const r of a.children[local] || [])
      ls.push({ pt: r.point, text: r.name, cls: 'small', id: r.id })
    if (!world) {
      const cities = [...a.cities]
        .sort(([n], [m]) => Number(['北京', '香港'].includes(m)) - Number(['北京', '香港'].includes(n)))
        .filter((c) => ['CHN', 'TWN', 'HKG', 'MAC'].includes(c[2]))
      const big = ['北京', '上海', '天津', '重庆', '香港', '澳门']
      for (const [n, pt] of cities)
        if (big.includes(n) && (!local || z < 7))
          ls.push({
            pt,
            text: n,
            cls: n === '北京' ? 'capital' : 'metro',
            id: a.children.CHN.find((r) => short(r.name) === n)?.id,
          })
      for (const r of a.children.CHN) {
        if (big.includes(short(r.name)) || local === r.id) continue
        ls.push({
          pt: positions[r.id.slice(0, 2)] || r.point,
          text: short(r.name),
          cls: 'province',
          id: r.id,
        })
      }
      if (layers.mountain || focus?.description)
        for (const r of nature) ls.push({ pt: r.point, text: r.name, cls: 'peak', id: r.id })
      if (layers.city && !theme)
        for (const [n, pt] of cities)
          if (!big.includes(n)) ls.push({ pt, text: n, cls: 'city', id: a.cityIds[n] })
    }
    const size = (r: Region) =>
      r.bounds ? (r.bounds[2] - r.bounds[0]) * (r.bounds[3] - r.bounds[1]) : 0
    for (const r of [...a.children.world].sort((a, b) => size(b) - size(a))) {
      if (!world && r.id === 'CHN') continue
      if (z < 3 && r.name.length > 8) continue
      if (size(r) * 4 ** z < 220 && !(!world && neighbors[r.id])) continue
      ls.push({
        pt: (!world && neighbors[r.id]) || r.point,
        text: r.name,
        cls: world ? 'province' : 'country',
        id: r.id,
      })
    }
    if (world && layers.city && z > 3)
      for (const [n, pt, id] of a.cities) ls.push({ pt, text: n, cls: 'city', id: a.cityIds[n] || id })
    if (!world)
      for (const [text, x, y] of [
        ['黄 海', 123.8, 34.7],
        ['东 海', 125.35, 28.5],
        ['南 海', 114.5, 16.7],
        ['太 平 洋', 136, 22.5],
        ['日 本 海', 134.7, 40.2],
        ['孟 加 拉 湾', 88, 15.4],
      ] as const)
        ls.push({ pt: [x, y], text, cls: 'ocean' })
  }
  const boxes: number[][] = [],
    frag = document.createDocumentFragment()
  const w = el.clientWidth,
    h = el.clientHeight
  for (const l of ls) {
    const pixel = m.project(l.pt)
    const x =
        pixel.x +
        (l.cls === 'city' ? l.text.length * 5.5 + 5 : l.cls === 'metro' || l.cls === 'capital' ? 22 : 0),
      y = pixel.y + (l.text === '天津' && z < 5 ? 10 : l.text === '北京' && z < 5 ? -8 : 0)
    if (x < 0 || y < 0 || x > w || y > h) continue
    const width = l.text.length * (l.cls === 'city' ? 11 : 14) + 8
    const rect = [x - width / 2, y - 9, x + width / 2, y + 9]
    if (boxes.some((b) => rect[0] < b[2] && rect[2] > b[0] && rect[1] < b[3] && rect[3] > b[1])) continue
    boxes.push(rect)
    const node = document.createElement('span')
    node.className = l.cls
    node.style.transform =
      'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%)'
    node.textContent = l.text
    if (l.id && !p.measure && a.regions[l.id]) {
      node.dataset.place = l.id
    }
    frag.append(node)
  }
  el.replaceChildren(frag)
}
export default function AtlasMap(p: Props) {
  const container = useRef<HTMLDivElement>(null),
    labels = useRef<HTMLDivElement>(null),
    cursor = useRef<HTMLDivElement>(null),
    info = useRef<HTMLDivElement>(null)
  const live = useRef(p)
  live.current = p
  const [unavailable, setUnavailable] = useState(false),
    [map, setMap] = useState<GL>(),
    [points, setPoints] = useState<Point[]>([])
  const current = useRef({ hist: blank, local: '' })
  const redraw = (m: GL) =>
    renderLabels(m, labels.current!, live.current, current.current.hist, current.current.local)
  useEffect(() => {
    let m: GL
    try {
      m = init(container.current!)
    } catch {
      setUnavailable(true)
      return
    }
    m.on('style.load', () => {
      go(m, live.current, true)
      setMap(m)
      p.ready(m)
    })
    m.on('error', (e) => {
      console.error(e.error)
      p.onError('部分地图数据加载失败，请刷新重试')
    })
    function move() {
      redraw(m)
      const c = m.getCenter()
      info.current!.textContent = coords(c.lng, c.lat) + '   ·   ' + m.getZoom().toFixed(1) + ' 级'
    }
    m.on('move', move)
    const query = (pt: maplibregl.Point) =>
      m.queryRenderedFeatures(pt, { layers: ['history', 'local', 'province', 'world'] })[0]
    m.on('mousemove', (e) => {
      const { atlas, measure, theme, year, world } = live.current
      const f = query(e.point),
        id = f?.properties.id,
        r = atlas.regions[id]
      m.getCanvas().style.cursor = measure ? 'crosshair' : f ? 'pointer' : 'grab'
      info.current!.textContent =
        coords(e.lngLat.lng, e.lngLat.lat) + '   ·   ' + m.getZoom().toFixed(1) + ' 级'
      const div = cursor.current!
      div.hidden = !f || measure || !!m.isMoving()
      div.textContent =
        (r?.name || f?.properties.title || '') +
        (theme && r
          ? '  ' +
            fmt(value(atlas, id, theme, year)) +
            (value(atlas, id, theme, year) != null ? ' ' + unit(world, theme) : '')
          : '')
      div.style.left =
        Math.min(e.point.x + 14, m.getContainer().clientWidth - div.offsetWidth - 8) + 'px'
      div.style.top = Math.max(6, e.point.y - 42) + 'px'
    })
    m.on('mouseout', () => (cursor.current!.hidden = true))
    m.on('movestart', () => (cursor.current!.hidden = true))
    m.on('click', (e) => {
      if (live.current.measure) {
        setPoints((v) => [...v, [e.lngLat.lng, e.lngLat.lat]])
        return
      }
      const f = query(e.point)
      if (!live.current.phase) live.current.open(live.current.atlas.regions[f?.properties.id])
      else if (f) {
        const b = bbox(f as Feature)
        m.fitBounds([b[0], b[1], b[2], b[3]], { padding: 72, maxZoom: 7 })
      }
    })
    m.addControl(new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 110 }), 'bottom-left')
    const obs = new ResizeObserver(() => m.resize())
    obs.observe(container.current!)
    return () => {
      obs.disconnect()
      m.remove()
    }
  }, [])
  useEffect(() => {
    if (map) go(map, p, false)
  }, [map, p.world, p.focus, p.reset, !!p.phase, p.research])
  useEffect(() => {
    if (map) {
      style(map, p)
      redraw(map)
    }
  }, [map, p.world, p.layers, p.dark, p.mode, p.theme, p.year, p.phase, p.measure])
  useEffect(() => {
    if (!map) return
    let stale = false
    const set = (k: string, d: FeatureCollection) => (map.getSource(k) as GeoJSONSource).setData(d)
    const r = p.focus
    current.current = { hist: blank, local: '' }
    for (const k of ['history', 'local', 'selection']) set(k, blank)
    redraw(map)
    async function load() {
      if (p.phase) {
        const hist = await read<FeatureCollection>('history/' + p.phase.file)
        if (stale) return
        current.current.hist = hist
        set('history', hist)
      } else if (r && !r.description) {
        const fc = await read<FeatureCollection>('admin/' + (r.parent || 'world') + '.json')
        if (stale) return
        set('selection', { ...blank, features: fc.features.filter((f) => f.properties?.id === r.id) })
        const id = p.atlas.children[r.id] ? r.id : r.parent
        if (id && id !== 'CHN' && !p.theme) {
          const group = await read<FeatureCollection>('admin/' + id + '.json')
          if (stale) return
          current.current.local = id
          set('local', group)
        }
      }
      redraw(map!)
    }
    load().catch(() => p.onError('区域数据加载失败，请重试'))
    return () => {
      stale = true
    }
  }, [map, p.focus, p.phase, p.theme])
  useEffect(() => {
    if (!p.measure) setPoints([])
  }, [p.measure])
  useEffect(() => {
    if (!map) return
    const features: Feature[] = points.map((coordinates) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates },
      properties: {},
    }))
    if (points.length > 1)
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: points },
        properties: {},
      })
    ;(map.getSource('measure') as GeoJSONSource).setData({ ...blank, features })
  }, [map, points])
  return (
    <>
      <div className="absolute inset-0" ref={container} />
      {unavailable && (
        <div className="mapError surface">
          浏览器未能启动 WebGL 地图。请开启硬件加速后重试，仍可使用搜索、百科与数据研究。
        </div>
      )}
      <div
        className="labels absolute inset-0"
        ref={labels}
        onClick={(e) => {
          const id = (e.target as HTMLElement).dataset.place
          if (id) p.open(p.atlas.regions[id])
        }}
      />
      <div ref={cursor} className="hoverLabel" hidden />
      <div className="coords" ref={info} />
      {p.measure && (
        <div className="ruler surface">
          点击地图测距 ·{' '}
          {fmt(points.reduce((km, pt, i) => (i ? km + distance(points[i - 1], pt) : 0), 0))} km{' '}
          <button onClick={() => setPoints([])}>清除</button>
        </div>
      )}
    </>
  )
}
function coords(lng: number, lat: number) {
  return (
    Math.abs(lng).toFixed(3) +
    '° ' +
    (lng < 0 ? 'W' : 'E') +
    '　' +
    Math.abs(lat).toFixed(3) +
    '° ' +
    (lat < 0 ? 'S' : 'N')
  )
}
