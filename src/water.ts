import { PMTiles, Protocol, type Source } from 'pmtiles'

// Some static hosts ignore Range. A single cached archive also works for this small layer.
class StaticArchive implements Source {
  private whole?: ArrayBuffer
  constructor(private readonly url: string) {}
  getKey() {
    return this.url
  }
  async getBytes(offset: number, length: number, signal?: AbortSignal) {
    if (this.whole) return { data: this.whole.slice(offset, offset + length) }
    const response = await fetch(this.url, {
      signal,
      headers: { Range: 'bytes=' + offset + '-' + (offset + length - 1) },
    })
    if (response.status === 206) return { data: await response.arrayBuffer() }
    if (response.status !== 200) throw new Error('河湖数据请求失败 ' + response.status)
    this.whole = await response.arrayBuffer()
    return { data: this.whole.slice(offset, offset + length) }
  }
}
export const protocol = new Protocol()
protocol.add(new PMTiles(new StaticArchive(location.origin + '/data/water.pmtiles')))
