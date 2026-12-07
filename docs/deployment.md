# 部署说明

## GitHub Pages正式发布

代码推送到`main`后，GitHub Actions执行完整测试、公开文件校验并部署到`https://retteb.github.io/tianma-ltmp/`。仓库Pages来源必须设为GitHub Actions。公开版本以Git提交和GitHub Release为回滚锚点。GitHub Pages在中国大陆的访问体验需在正式使用前实测。

## 国内静态托管

同一`dist`可上传对象存储或Nginx。正式部署时设置`SITE_URL`为站点源站、`BASE_URL=/`，配置HTTPS、访问日志、备份和合规地图内容策略。首页海拔样地板块的公开地图请求OpenStreetMap标准瓦片并显示署名；公开前需复核样地位置发布边界及底图在目标访问区域的可用性。底图不可用时自动显示本地备用地形图，其他页面不依赖在线地图。

## 版本与回滚

Actions只有测试和公开检查通过才部署。保留每次成功构建的Git提交；回滚使用上一提交重新构建，不手工编辑线上HTML。公开目录不含原始小时CSV、DOCX报告、LAS点云或本地绝对路径。
