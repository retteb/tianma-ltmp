# 天马海拔梯度长期观测平台

中文静态网站，展示固定样地的历史调查与监测资料，数据非实时更新。

| 主栏目 | 内容 |
| --- | --- |
| 首页 `/` | 依次展示自然地理、海拔样地、监测内容、监测结果、联系方式 |
| 数据探索 `/data/` | 查看 2023—2025 年环境监测与树木生长数据，或在同一类群内选择 1—10 个物种比较海拔记录 |
| 森林结构 `/forest/` | 浏览三维森林、地形、垂直结构和十样地海拔梯度剖面 |
| 物种名录 `/species/` | 按中文名、拉丁名、科或属检索五个类群，点击“查看海拔记录”进入已选中该物种的图表 |
| 影音记录 `/media/` | 浏览野外视频、样地照片和红外相机物种快照 |

森林结构页面使用相对地形、分层占比、25 厘米网格占用掩码和渲染后的剖面图。浏览器根据有无回波重建网格中心。不得将逐点文件、树位、轨迹、原始调查表或精确样地坐标放入公开资源。TTZ-6 冠层高度为周边估算，未填补框内剖面。构建网站无需本地调查数据。

物种海拔图按类群标注调查期。木本植物来自 2019 年固定样地清查，苔藓植物来自 2021 年专项调查，鸟类和兽类来自 2024 年 6 月—2026 年 6 月红外相机记录。草本植物本期仅提供名录。名录按记录条数计数，只有能唯一匹配海拔资料的记录才显示链接。

样地与物种详情页分别位于 `/plots/[id]/` 和 `/species/[id]/`。

## 本地评审

使用 Node.js 24。在网站根目录打开 PowerShell，首次运行 `npm ci` 安装依赖。用以下命令启动仅限本机访问的预览。

```powershell
npx astro dev --host 127.0.0.1
```

打开 [本地名录](http://127.0.0.1:4321/species/) 并搜索“台湾松”。点击“查看海拔记录”，应看到 2019 年清查的 6 个样地记录点。若端口被占用，以终端显示的地址为准。

日常预览无需原始资料。仅在更新数据时运行 `npm run data:preview`，它会读取本地原始资料，重写 `public/data/` 下的汇总数据并重新生成媒体文件，包含标记为 `local_preview` 的相机照片。详见[年度更新手册](docs/update-manual.md)。

## 测试与构建

首次测试需准备 Python 3.11 及以上版本，运行 `python -m pip install -e "./data-pipeline[test]"` 和 `npx playwright install chromium`。停止预览，确认 4321 端口空闲，在未设置 `BASE_URL` 的 PowerShell 窗口依次执行以下命令。

```powershell
New-Item -ItemType Directory -Force artifacts | Out-Null
python -m pytest data-pipeline/tests
npm run build
npm run test:all
```

`test:all` 包含类型检查、单元测试、端到端测试和 `verify:public`。后者检查构建文件中的部分路径、外部依赖、坐标键、图片替代文本、站内链接和首页脚本体积，并检查 `public/media/` 下的 WebP 定位等元数据。

## 公开部署

**本地测试通过不代表可以公开发布。** 推送至 `main` 或手动触发 [GitHub Actions 工作流](.github/workflows/deploy.yml) 会启动 GitHub Pages 发布流程。工作流根据仓库所有者和仓库名设置 `SITE_URL` 与 `BASE_URL`，直接使用已提交的 `public/` 内容构建并在检查通过后部署 `dist/`。

工作流不会按 `config/media-rights.csv` 重新筛选照片，`local_preview` 文件也可能进入成品。发布前按[更新手册](docs/update-manual.md)人工复核媒体权属、样地位置精度及保护动物与样地的关联范围，核对实际文件并取得发布决定。在此之前仅作本地评审。
