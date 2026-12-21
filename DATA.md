# 观世数据与授权

代码按 GPL-3.0 发布。各数据保留原作者权利、使用条件与署名。数据中心和 data/manifest.json 列出文件实测覆盖、体积、摘要与时间。未知时间保持为空。数据包发布指 GitHub Release 公开时刻，网站上线取决于托管商。下游若再发布地图，应独立核对地理信息、地图审核、底层数据许可与适用地区要求。当前成果未取得审图号。

| 图层 | 出处及使用说明 |
| --- | --- |
| 行政区域 | [cnmaps-data 1.1.2](https://github.com/cnmetlab/cnmaps-data) © 2026 Clarmy，包标注 MIT，见 public/cnmaps-LICENSE.txt。中国为高德来源，邻国与世界为世界银行边界派生。包许可不能代替底层数据的许可。经纬度按包内原值读取，投影至 Web Mercator 显示，未对坐标转换作独立确认。边界分级简化，接缝可能有误差。 |
| 年鉴 | 国家统计局《中国统计年鉴 2025》[表 2-5](https://www.stats.gov.cn/sj/ndsj/2025/html/C02-05.jpg) 与 [表 3-9](https://www.stats.gov.cn/sj/ndsj/2025/html/C03-09.jpg)。仅摘录数值，人口万人、GDP 亿元、人均元。驻地名为单独编辑字段。核对图片摘要及人均量级，原表修订须人工复核。 |
| 全球指标 | [World Development Indicators](https://databank.worldbank.org/source/world-development-indicators)，World Bank，CC BY 4.0，原始提供机构见各指标元数据。SP.POP.TOTL 人口估计、NY.GDP.MKTP.CD 现价美元、NY.GDP.PCAP.CD 人均现价美元。按经济体代码匹配，不以世界边界反推统计口径。 |
| 地形 | [Mapzen Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) via [AWS Open Data](https://registry.opendata.aws/terrain-tiles/)，来源含 NASA SRTM、GMTED2010、ETOPO1 等，具体地区以原图层署名与许可为准。Terrarium 高程合成、三尺度阴影及插色。全球原始 z4，东亚部分原始 z7，放大不增加精度。 |
| 河湖及驻点 | Made with [Natural Earth](https://www.naturalearthdata.com/)，1:10m 公共领域。河段、湖泊按等级裁剪至 z0–6 矢量瓦片。城市仅部分点位。 |
| 历史 | [江山时序](https://github.com/DeanChensj/jiangshan-map/tree/caa141d7db87c0c22d9e99191c0292a8595cb0cf) © 2026 DeanChensj，部分参考 [historical-basemaps](https://github.com/aourednik/historical-basemaps)，GPL-3.0。以固定摘要核对脚本与数据，默认导出后分离注记和几何，重绘样式。仅 polity 与 region，不含 CHGIS 府州。年代以分期索引为准，图题可能描述跨度更大的事件。现代地形和水系仅作参照。 |
| 自然条目 | 代码中的中文短文与大致定位为编辑整理，附 Britannica 延伸阅读。长河、山系定位为示例点。地图上的区域名采用面内点与少量人工避让。 |

## 构建和维护

- 常规构建通过 python scripts/assets.py restore 下载并核验清单锁定的两个 ZIP，已校验的文件可直接复用。verify 子命令会重新下载。在仓库根目录执行 python scripts/check.py 检查层级、覆盖、历史许可白名单及大小。
- 从上游再生成时使用 Python 3.12 虚拟环境、Node 22+，安装 requirements.txt 后执行 python scripts/build.py。使用空的 .cache 与 public/data 目录。构建中会下载固定版 cnmaps-data、分期导出所需脚本、Natural Earth、年鉴图表、WDI 与高程瓦片。只分发处理结果。镜像修订及依赖版本可能改变二进制结果，精确还原应采用 Release。
- python scripts/assets.py pack 仅试打包。维护者在检查完成、源码提交可访问后可运行 publish，按内容摘要创建版本化 Release，成功后再提交清单。增量更新只重发发生变化的数据组。若改变行政索引，需要重新检查指标匹配。上游区划变更当前不自动跨年合并。
- update 从最近发布版本起步，分别更新三项 WDI。校验失败保留对应旧文件并写入 .cache/failed.txt。实际值未变化的检查只刷新检查元数据，不新增处理记录，最近保留 12 条内容变更。每月 1 日 04:17 UTC 为计划时间，GitHub 可能延迟。其余来源固定版本，需复核许可、口径、几何与摘要后再升级。

## 异常处理与回滚

如果 WDI 某项下载、表头、覆盖或解析异常，该项回退到已核验的上一个文件，其他项继续执行。总体验收或 Release 验证失败时不提交新清单。检查 Actions 日志后可在工作流界面重跑。需要回滚时以新提交恢复上一个有效版本的 data/manifest.json，重新构建，保留旧 Release 以支持重现。运行 python scripts/test_update.py 可用隔离目录模拟一次中断并校验其他两项的内容与时间语义。
