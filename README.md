# 观世 · SeeWorld

**观天地，知世界。**　See the world. Understand it.

以中国为起点的中文交互地理图集。前端用 React、TypeScript、Vite、Tailwind CSS 和按项目调整的 shadcn/ui 组件。MapLibre GL JS 负责地图，Turf 计算距离与范围，ECharts 按需加载。无后端、商业地图服务或密钥。目标域名为 `ditu.xingaofei.com`。

## 在地图上探索

- 搜索「四川」或按 `/` 聚焦搜索，进入成都市，再选择锦江区。也可搜索行政代码或国家代码。右侧可重置视野、测量折线球面距离及复制区域链接。
- 选「人口分布」查看同一年份内的相对位置。进入「数据研究」勾选最多五个区域，切换人口、生产总值或人均值。选年份会更新地图和排名，折线展示完整可用序列。单年指标用柱形图。
- 从百科进入青藏高原，沿关联条目查看河流与省区。历史时空可以切换 17 个时期、230 幅分期图。历史边界为重建示意，地形和水系是现代参照。
- 在数据中心查看上游出处、口径、实际年份、检查与处理记录。无可比数据时保持缺失。覆盖范围见 [数据说明](DATA.md) 与 [版本清单](data/manifest.json)。

## 本地运行

需要 Node.js 22.12+、npm、Python 3.12 和支持 WebGL 2 的浏览器。常规构建只使用 Python 标准库。

```sh
npm ci
npm run dev
```

第一次运行从 [GitHub Releases](https://github.com/aofly/SeeWorld/releases) 下载两个固定版本包，约 25 MiB。预构建会校验并解压到 public/data。之后可复用校验通过的本地文件。浏览器只读取同源的静态文件。

```sh
npm run build
npm run preview
npx playwright install chromium
npm test
```

已有 Chromium 时可省去安装，使用 `CHROMIUM=/usr/bin/chromium npm test`。测试自动启动 dist 预览。地理数据从头处理、更新和回滚见 [DATA.md](DATA.md)。贡献前请读 [AGENTS.md](AGENTS.md) 和 [变更记录](CHANGELOG.md)。

## 部署

| 平台 | 设置 |
| --- | --- |
| Cloudflare Pages | 连接 aofly/SeeWorld，生产分支 main，根目录为仓库根，构建命令 npm run build，输出 dist。构建环境设 Node 22、Python 3.12。 |
| Vercel | 导入同一仓库，选 Vite，沿用 vercel.json。构建环境需有 python3。 |
| 直接上传 | 解压已构建的静态包，将包含 index.html 的目录作为站点根。无需在服务器上安装 Node 或 Python。 |

在托管商预览域名验证所有图层后，进入自定义域名，添加 ditu.xingaofei.com 并按控制台完成 DNS 和 HTTPS 校验。使用 Git 集成才能随清单提交自动构建。静态包可通过 HTTP 或 HTTPS 访问，直接打开本地 HTML 无法加载数据。河湖优先使用 HTTP Range，也支持整包响应。

**公开发布前请核对地图审核与数据授权要求。** 目前为简化学习用图，未取得审图号。代码使用 [GPL-3.0](LICENSE)。数据分别遵循各自的许可及署名条件，详见 [DATA.md](DATA.md)。
