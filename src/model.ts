export type Point = [number, number]
export type Region = {
  id: string
  name: string
  parent: string
  kind: string
  point: Point
  bounds?: [number, number, number, number]
  description?: string
  link?: string
  related?: string[]
}
export type Metric = 'pop' | 'gdp' | 'per'
export type Series = Record<string, number>
export type Stats = Record<Metric, Series> & { seat?: string }
export type Phase = {
  dynasty: string
  caption: string
  note?: string
  from: number
  to: number
  file: string
}
export type Source = {
  name: string
  source: string
  period: string
  url: string
  coverage: string
  limit: string
  kind: string
  files: number
  size: number
  hash: string
  log: { time: string; hash: string; coverage: string }[]
} & Partial<
  Record<'released' | 'updated' | 'acquired' | 'processed' | 'published' | 'checked' | 'next', string>
>
export type Atlas = {
  cityIds: Record<string, string>
  regions: Record<string, Region>
  children: Record<string, Region[]>
  cities: [string, Point, string][]
  stats: Record<string, Stats>
  sources: Record<string, Source>
}
export const metricNames = { pop: '人口总量', gdp: '经济总量', per: '人均 GDP' }
export const metrics = Object.keys(metricNames) as Metric[]
export const levels = ['自然地形', '行政区划', '简约地图']
export const initialLayers = { boundary: true, city: true, water: true, mountain: false }
export type Layers = typeof initialLayers
export const url = (file: string) => '/data/' + file
export async function read<T>(path: string): Promise<T> {
  const r = await fetch(url(path))
  if (!r.ok) throw Error(path)
  return r.json()
}
const notes: [string, string, number, number, string, string, string[]][] = [
  [
    '珠穆朗玛峰',
    '山峰',
    86.925,
    27.988,
    '位于中国与尼泊尔交界的喜马拉雅山脉，海拔约 8,849 米。南北两侧冰川分属不同河谷，山体仍受板块碰撞影响。',
    'Mount-Everest',
    ['540000', 'NPL', 'h1'],
  ],
  [
    '喜马拉雅山脉',
    '山脉',
    85.6,
    28.65,
    '呈弧形绵延于青藏高原南缘。印度洋季风沿南坡抬升，迎风坡降水丰沛，北侧则形成显著的雨影区。',
    'Himalayas',
    ['h0', 'h2', '540000'],
  ],
  [
    '青藏高原',
    '高原',
    90.9,
    33.2,
    '高原主体海拔超过 4,000 米。冰川、积雪和季节性降水共同补给长江、黄河等多条亚洲河流。',
    'Plateau-of-Tibet',
    ['630000', '540000', 'h3', 'h4'],
  ],
  [
    '长江',
    '河流',
    111.28,
    30.75,
    '发源于青藏高原，向东穿过四川盆地与三峡，流入东海。图中定位在三峡东端附近，沿蓝色河道可追踪上下游。',
    'Yangtze-River',
    ['h2', 'h5', '420000', '310000'],
  ],
  [
    '黄河',
    '河流',
    110.44,
    36.14,
    '黄河从青藏高原东北部流出，在河套地区形成大弯。中游流经黄土高原，携带大量泥沙，下游在山东注入渤海。定位为中游河段。',
    'Yellow-River',
    ['630000', '610000', '370000'],
  ],
  [
    '四川盆地',
    '盆地',
    105.2,
    30.5,
    '盆地四周山地环绕，西部为成都平原，东部多丘陵与平行岭谷。长江及其支流是盆地向东排水的通道。',
    'Sichuan-Basin',
    ['510000', '500000', 'h3'],
  ],
  [
    '塔里木盆地',
    '盆地',
    83,
    39.2,
    '天山与昆仑山之间的内流盆地。周围山地的冰雪融水滋养边缘绿洲，内部是广袤的塔克拉玛干沙漠。',
    'Tarim-Basin',
    ['650000', 'h7', 'h8'],
  ],
  [
    '天山山脉',
    '山脉',
    84.4,
    43.2,
    '横贯亚洲内陆，在新疆分隔准噶尔盆地与塔里木盆地。山地降水和冰川融水为两侧干旱地区提供水源。',
    'Tien-Shan',
    ['650000', 'h6'],
  ],
  [
    '昆仑山脉',
    '山脉',
    85,
    36.2,
    '山系沿青藏高原北缘延伸，与北侧塔里木盆地之间存在巨大的高差。多条河流从山地流向内陆干旱区。',
    'Kunlun-Mountains',
    ['h2', 'h6'],
  ],
  [
    '青海湖',
    '湖泊',
    100.18,
    36.89,
    '地处青藏高原东北缘的内陆咸水湖。湖水主要由降水和周围河流补给，没有通向海洋的出口。',
    'Koko-Nor',
    ['630000', 'h2'],
  ],
  [
    '秦岭',
    '山脉',
    108.75,
    33.9,
    '东西走向的山地，北侧为渭河谷地，南侧为汉江谷地。这里是黄河与长江两大流域的重要分水岭。',
    'Qin-Mountains',
    ['610000', 'h3', 'h4'],
  ],
  [
    '东北平原',
    '平原',
    124.2,
    45.1,
    '位于大兴安岭、小兴安岭与长白山地之间，由松嫩平原、三江平原和辽河平原等组成，是重要的农业区。',
    'Northeast-Plain',
    ['230000', '220000', '210000'],
  ],
  [
    '贝加尔湖',
    '湖泊',
    108,
    53.4,
    '位于西伯利亚南部的裂谷湖，湖盆狭长而深。安加拉河从湖泊西南部流出，汇入叶尼塞河。',
    'Lake-Baikal',
    ['RUS'],
  ],
  [
    '富士山',
    '山峰',
    138.727,
    35.361,
    '日本本州岛上的火山，由多期喷发形成近乎对称的山锥。从太平洋一侧平原可见显著的地形起伏。',
    'Mount-Fuji',
    ['JPN'],
  ],
  [
    '阿尔卑斯山脉',
    '山脉',
    9.4,
    46.8,
    '横跨欧洲中南部的弧形山系，山谷与湖盆保留了大量冰川侵蚀的痕迹。莱茵河、罗讷河均发源于此。',
    'Alps',
    ['CHE', 'ITA', 'AUT'],
  ],
  [
    '亚马孙河',
    '河流',
    -60.02,
    -3.16,
    '从安第斯山地向东流入大西洋。图中定位在马瑙斯附近，内格罗河与索利蒙伊斯河在此汇合。',
    'Amazon-River',
    ['BRA', 'PER'],
  ],
  [
    '尼罗河',
    '河流',
    32.5,
    15.6,
    '白尼罗河和青尼罗河在喀土穆附近汇合，干流向北穿越沙漠，在埃及形成三角洲并流入地中海。',
    'Nile-River',
    ['EGY', 'SDN'],
  ],
  [
    '海南岛',
    '岛屿',
    109.7,
    19.1,
    '北隔琼州海峡与雷州半岛相望。地势中南部高、沿海低，河流从中部山地向海岸呈放射状分布。',
    'Hainan',
    ['460000', '440000'],
  ],
]
export const nature: Region[] = notes.map(([name, kind, x, y, description, slug, related], i) => ({
  id: 'h' + i,
  name,
  kind,
  parent: '',
  point: [x, y],
  description,
  related,
  link: 'https://www.britannica.com/place/' + slug,
}))
export const short = (s: string) => s.replace(/(壮族|维吾尔|回族)?自治区$|特别行政区$|省$|市$/, '')
export async function getAtlas(): Promise<Atlas> {
  const [regions, stats, cities, sources] = await Promise.all([
    read<Atlas['regions']>('admin/index.json'),
    read<Atlas['stats']>('cn.json'),
    read<Atlas['cities']>('cities.json'),
    read<Atlas['sources']>('catalog.json'),
  ])
  const children: Atlas['children'] = {}
  for (const r of Object.values(regions)) (children[r.parent || 'world'] ??= []).push(r)
  for (const r of nature) regions[r.id] = r
  await Promise.all(
    metrics.map(async (m) => {
      const rows = await read<Record<string, Series>>(m + '.json')
      for (const [id, s] of Object.entries(rows)) {
        ;(stats[id] ??= {} as Stats)[m] = s
      }
    }),
  )
  const cityIds: Record<string, string> = {}
  for (const [n, , code] of cities) {
    if (!['CHN', 'TWN', 'HKG', 'MAC'].includes(code)) continue
    const id = Object.values(regions).find((r) => r.name === n + '市' || r.name === n + '特别行政区')?.id
    if (id) cityIds[n] = id
  }
  return { regions, children, stats, cities, sources, cityIds }
}
export function find(a: Atlas, q: string) {
  const term = q
    .toLowerCase()
    .trim()
    .replace(/中华人民共和国/, '中国')
    .replace(/^珠峰$/, '珠穆朗玛峰')
  const score = (r: Region) =>
    r.name === term || r.id.toLowerCase() === term
      ? 0
      : short(r.name) === term
        ? 1
        : r.name.startsWith(term)
          ? 2
          : 3
  return Object.values(a.regions)
    .filter(
      (r) =>
        r.name.includes(term) ||
        r.id.toLowerCase().startsWith(term) ||
        (a.regions[r.parent]?.name + r.name).includes(term),
    )
    .sort((r, s) => score(r) - score(s) || r.name.length - s.name.length)
    .slice(0, 40)
}
export function unit(world: boolean, m: Metric) {
  return (world ? { pop: '万人', gdp: '亿美元', per: '美元' } : { pop: '万人', gdp: '亿元', per: '元' })[
    m
  ]
}
export function value(a: Atlas, id: string, m: Metric, y: number) {
  const n = a.stats[id]?.[m]?.[y]
  if (n == null) return
  return n / (a.regions[id]?.kind === '国家和地区' ? { pop: 1e4, gdp: 1e8, per: 1 }[m] : 1)
}
export function fmt(n?: number) {
  return n == null
    ? '暂无数据'
    : n > 0 && n < 0.01
      ? '<0.01'
      : n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}
export function ranking(a: Atlas, world: boolean, m: Metric, y: number) {
  return a.children[world ? 'world' : 'CHN']
    .map((r) => ({ r, n: value(a, r.id, m, y) }))
    .filter((p): p is { r: Region; n: number } => p.n != null)
    .sort((p, q) => q.n - p.n)
}
export function years(a: Atlas, world: boolean, m: Metric) {
  const set = new Set<number>()
  for (const r of a.children[world ? 'world' : 'CHN'])
    Object.keys(a.stats[r.id]?.[m] || {}).forEach((y) => set.add(+y))
  return [...set].sort((a, b) => a - b)
}
export const lineColors = ['#2563eb', '#0da58b', '#f28d32', '#9860cf', '#dd5175']
export const colors = ['#e0eff9', '#a9d6f3', '#70b7f0', '#388de2', '#2864cc', '#183e9c']
export const era = (y: number) => (y < 0 ? '前 ' + -y : String(y))
export const github = 'https://github.com/aofly/SeeWorld'
