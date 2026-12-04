# 天马海拔梯度长期观测平台

中文静态展示网站，介绍十个固定样地、六类监测工作、2023—2025年历史监测资料、红外相机名录与2023年研究成果。平台概况页包含OpenStreetMap公开底图、固定样地网络及加载失败时使用的本地备用地形图；海拔样地页集中展示植被、木本植物、地面活动动物、树木径向生长和环境指标随海拔变化的图表。

## 本地评审

要求：Node.js 24、Python 3.11及以上。Windows下运行：

```powershell
npm install
python -m pip install -e "./data-pipeline[test]"
npm run data:preview
npm run dev
```

打开 `http://localhost:4321`。本地评审使用项目提供的照片，所有照片副本均剥离定位元数据；`local_preview`不代表已获公开授权。

## 测试与构建

```powershell
python -m pytest data-pipeline/tests
npm run build
npm run test:all
```

`verify:public`检查公开路径、外部依赖、坐标字段、图片替代文本、内部链接和首页JavaScript预算；Python验证器逐张检查公开WebP的元数据。数据分片、质量阈值和物种口径见 `docs/update-manual.md`。

## 公开部署

`.github/workflows/deploy.yml`在`main`分支或手动触发时构建GitHub Pages。仓库设置Pages来源为GitHub Actions。公开工作流只使用仓库中的已审核汇总数据和授权媒体，不读取本地原始监测文件。`SITE_URL`和`BASE_URL`由仓库名自动设置。

公开照片前，将`config/media-rights.csv`对应记录改为`approved`，填写真实权利人与授权凭证，运行公开数据发布流程并审核差异。未获授权的照片不进入公开产物。
