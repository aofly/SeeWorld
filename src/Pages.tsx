import { useState } from 'react'
import {
  ArrowUpRight,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Search,
  Share2,
  X,
  Info,
} from 'lucide-react'
import { guide } from './guide'
import { Button } from './components/ui/button'
import { Icon } from './components/Icon'
import {
  github,
  find,
  nature,
  fmt,
  value,
  metricNames,
  unit,
  metrics,
  type Atlas,
  type Region,
  type Metric,
} from './model'
export function Detail({
  a,
  focus: r,
  year,
  open,
  source,
  study,
  share,
}: {
  a: Atlas
  focus: Region
  year: number
  open: (r?: Region) => void
  source: (key: string) => void
  study: (r: Region) => void
  share: () => void
}) {
  const parent = a.regions[r.parent],
    children = a.children[r.id],
    stat = a.stats[r.id],
    world = !r.parent
  const related = r.related?.map((i) => a.regions[i]) || nature.filter((n) => n.related?.includes(r.id))
  const [filter, setFilter] = useState('')
  return (
    <section className="surface detail">
      <div className="flex justify-between items-center">
        <button className="back" onClick={() => open(parent)}>
          <ChevronLeft />
          {parent?.name || '地图探索'}
        </button>
        <Icon name="关闭详情" click={() => open()}>
          <X />
        </Icon>
      </div>
      <h2>
        {r.name}
        <small>{r.kind}</small>
      </h2>
      <p>
        {!r.description && r.id + ' · '}
        {Math.abs(r.point[0])}°{r.point[0] < 0 ? 'W' : 'E'}　{Math.abs(r.point[1])}°
        {r.point[1] < 0 ? 'S' : 'N'}
      </p>
      {r.description ? (
        <>
          <article>{r.description}</article>
          <a className="credit" href={r.link} target="_blank" rel="noreferrer">
            参考阅读 · Britannica <ArrowUpRight />
          </a>
          <small>观世编辑整理 · 示意点位 · 资料日期未知</small>
        </>
      ) : (
        <>
          <button className="credit" onClick={() => source('admin')}>
            cnmaps-data · 日期未知 · 区域内点 <Info />
          </button>
          {guide[r.id] && (
            <>
              <article>{guide[r.id]}</article>
              <button className="credit" onClick={() => source('terrain')}>
                观世读图 · 地形与水系 · 多期合成
                <Info />
              </button>
            </>
          )}
          {stat && (
            <>
              <div className="figures">
                {stat.seat && (
                  <div>
                    行政中心<b>{stat.seat}</b>
                  </div>
                )}
                {metrics.map((k) => (
                  <button key={k} onClick={() => source(world ? k : 'cn')}>
                    {metricNames[k]} · {unit(world, k)}
                    <b>{fmt(value(a, r.id, k, k !== 'pop' && !world ? 2024 : year))}</b>
                  </button>
                ))}
              </div>
              <p>
                {world ? '世界银行 · 现价美元' : '国家统计局 · 当年价格'} · {year} 年
                {!world && year !== 2024 ? '人口，经济为 2024 年' : ''}
              </p>
              <Button className="w-full mt-3" onClick={() => study(r)}>
                <ChartNoAxesCombined /> 区域对比与排行
              </Button>
            </>
          )}
        </>
      )}
      {!!related.length && (
        <>
          <h3>关联地理</h3>
          <div className="tags">
            {related.filter(Boolean).map((n) => (
              <button key={n.id} onClick={() => open(n)}>
                {n.name}
                <ArrowUpRight />
              </button>
            ))}
          </div>
        </>
      )}
      {children && (
        <>
          <h3>
            下辖区域 <small>{children.length} 个</small>
          </h3>
          {children.length > 10 && (
            <input
              className="filter"
              placeholder="筛选下辖区域"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          )}
          {children
            .filter((n) => n.name.includes(filter))
            .map((n) => (
              <button key={n.id} className="child" onClick={() => open(n)}>
                {n.name}
                <ChevronRight />
              </button>
            ))}
        </>
      )}
      <Button className="mt-3 w-full" variant="ghost" onClick={share}>
        <Share2 />
        分享位置
      </Button>
    </section>
  )
}
export function Library({
  a,
  open,
  q,
  setQ,
}: {
  a: Atlas
  open: (r: Region) => void
  q: string
  setQ: (q: string) => void
}) {
  const [category, set] = useState(0)
  const list = q
    ? find(a, q)
    : category === 0
      ? nature
      : category === 1
        ? a.children.CHN
        : a.children.world
  return (
    <div className="page">
      <div className="wrap">
        <small className="eyebrow">SEEWORLD　 /　 地理百科</small>
        <h1>观天地，知世界。</h1>
        <div className="search">
          <Search />
          <input placeholder="搜索地名或区划代码" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="pills">
          {['自然地理', '中国区划', '世界国家与地区'].map((s, i) => (
            <button
              key={i}
              className={category === i && !q ? 'selected' : ''}
              onClick={() => {
                set(i)
                setQ('')
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="library">
          {list.map((r) => (
            <button key={r.id} onClick={() => open(r)}>
              <small>
                {r.kind}　/　{a.regions[r.parent]?.name || 'SeeWorld'}
              </small>
              <h2>
                {r.name}
                <ArrowUpRight />
              </h2>
              <p>
                {r.description ||
                  guide[r.id] ||
                  [
                    a.stats[r.id]?.seat && '驻地 ' + a.stats[r.id]?.seat,
                    a.children[r.id] && a.children[r.id].length + ' 个下级区域',
                    r.id,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
              </p>
            </button>
          ))}
        </div>
        {!list.length && <p>暂无匹配的地理实体。</p>}
      </div>
    </div>
  )
}
export function DataCenter({
  a,
  dataset,
  setDataset,
}: {
  a: Atlas
  dataset: string
  setDataset: (k: string) => void
}) {
  const sources = Object.entries(a.sources),
    [q, set] = useState('')
  const fields = {
    released: '上游发布',
    updated: '上游更新',
    acquired: '本站获取',
    processed: '处理完成',
    published: '数据包发布',
    checked: '上次检查',
    next: '计划检查',
  } as const
  const date = (s?: string) =>
    s ? (s.includes('T') ? s.slice(0, 16).replace('T', ' ') + ' UTC' : s) : '未知'
  return (
    <div className="page" key={dataset}>
      <div className="wrap">
        <small className="eyebrow">SEEWORLD　 /　 数据中心</small>
        <h1>数据目录与来源</h1>
        <p>
          {sources.length} 个数据集　·　{sources.reduce((t, [, s]) => t + s.files, 0).toLocaleString()}{' '}
          个文件　·　{(sources.reduce((t, [, s]) => t + s.size, 0) / 1048576).toFixed(1)} MiB
        </p>
        <div className="search">
          <Search />
          <input placeholder="筛选数据集或来源" value={q} onChange={(e) => set(e.target.value)} />
        </div>
        {sources
          .sort(([x], [y]) => (x === dataset ? -1 : y === dataset ? 1 : 0))
          .filter(([, s]) => (s.name + s.source + s.kind).toLowerCase().includes(q.toLowerCase()))
          .map(([k, s]) => (
            <section className="sourceRow" key={k}>
              <button onClick={() => setDataset(k === dataset ? '' : k)}>
                <span>
                  <strong>{s.name}</strong>
                  <small>
                    {s.source} · {s.kind}
                  </small>
                </span>
                <span>
                  {s.period}
                  <small>{s.coverage}</small>
                </span>
                {k === dataset ? <ChevronUp /> : <ChevronDown />}
              </button>
              {k === dataset && (
                <article>
                  <p>{s.limit}</p>
                  <a className="credit" href={s.url} target="_blank" rel="noreferrer">
                    查看原始来源
                    <ArrowUpRight />
                  </a>
                  <div className="dates">
                    {Object.entries(fields).map(([key, label]) => (
                      <div key={key}>
                        <small>{label}</small>
                        {date(s[key as keyof typeof fields])}
                      </div>
                    ))}
                    <div>
                      <small>检查方式</small>
                      {metrics.includes(k as Metric) ? '每月自动检查' : '固定版本 · 人工复核'}
                    </div>
                  </div>
                  <h3>处理记录</h3>
                  {s.log.map((v) => (
                    <p key={v.time}>
                      {date(v.time)}　{v.hash}　{v.coverage}
                    </p>
                  ))}
                  <small>
                    当前版本 · {s.files} 个文件 · {(s.size / 1024).toFixed(1)} KiB
                  </small>
                </article>
              )}
            </section>
          ))}
        <section className="footnote">
          <h3>阅读说明</h3>
          <p>
            年份随指标而异，空缺保留为空。自动检查时间与上游更新日期分开记录。专题色阶按当年有效值的名次等分，跨年比较请查看数值。自然地理短文由观世编辑整理，各条目附参考阅读。地图为简化示意，边界与点位不用于勘测和权属认定。
          </p>
          <a href={github} target="_blank" rel="noreferrer">
            观世 · SeeWorld　 /　 开源代码与处理方法 ↗
          </a>
        </section>
      </div>
    </div>
  )
}
