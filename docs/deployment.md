# 构建与发布

## 本地检查

在干净的发布工作区中使用 Node.js 24 和 Python 3.12。首次运行时安装依赖，确保 4321 端口空闲，并使用根路径构建。

```sh
npm ci
python -m pip install "pytest>=8,<10" "jsonschema>=4.20,<5" "Pillow>=11,<14"
npx playwright install chromium
npm run build
npm run test:all
```

测试包含类型检查、单元测试、浏览器交互、数据格式及图片元数据验证。公开文件检查会读取构建后的 dist。科研脚本的复算测试在本地数据工作区单独运行。

## GitHub Pages

推送到 main 或手动触发 Build and publish GitHub Pages。工作流按仓库设置 SITE_URL 和 BASE_URL，在项目子路径测试网页，通过后部署 dist。可在 [Actions](https://github.com/retteb/tianma-ltmp/actions) 查看结果。

部署后检查首页、森林微气候热图、环境跨年查询、森林结构、物种名录与影音页面。需要回滚时对目标提交使用 git revert 并重新验证，保留历史。
