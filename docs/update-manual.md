# 更新网站展示数据

## 文件流向

每次更新先在本地科研工作区处理原始观测并复核。仅将获准发布的结果复制到独立的发布工作区。

| 发布位置 | 对应内容 |
| --- | --- |
| `public/data/env-manifest.json`、`public/data/env-weekly/` | 同步更新索引和分样地、分 ISO 年的周均值 |
| `public/data/growth-annual.json` | 分物种年度统计 |
| `src/content/data/` | community、functional-traits、gradient、media、plant-catalogs、plots、species、species-elevations 八个 JSON 文件 |
| `src/content/microclimate.json` | 4 项水热指标、月均值、有效年份及海拔梯度 |
| `src/content/forest*.json`、`public/forest/` | 地形与林分摘要、相对网格和剖面 |
| `public/media/` | 经授权、已清理元数据的展示媒体 |

`public/` 内的文件会直接进入部署产物。构建数据在源码中公开并可嵌入网页。请按表逐项更新，避免整目录覆盖、复制本地预览或上传未使用的报告摘录。

## 数据核对

- 每项环境指标分别计算日均和周均，日需至少 18 个有效小时，ISO 周需至少 6 个有效日。跨年时核对上一年最后一周。保留缺测。
- 森林微气候现覆盖 2021—2025 年全部十块样地，包括 TTZ-4。月内有效小时和有效日占比均须达到 80%，每个自然月至少 3 年有效。按五年日历天数对月均值加权计算多年平均值，再用十块样地拟合海拔梯度。
- 核对图表、各类群名称、样地海拔和来源说明。调整年份时同步检查页面选项、统计时段、说明与测试。
- 地图坐标保留到小数点后三位。不得上传精确定位、树位、点云、轨迹、逐小时记录、个体编号表或现场原片。核对物种保护、媒体授权和位置元数据。
- 运行[部署检查](deployment.md)，复核 `git diff --cached --stat` 和新文件内容，只提交审核过的路径。忽略规则只作辅助，不能代替人工核对。
