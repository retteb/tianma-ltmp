# 部署说明

## GitHub Pages预览

创建名为`tianma-ltmp`的GitHub仓库后，将代码推送到`main`，在Settings → Pages选择GitHub Actions。工作流生成`https://<账号>.github.io/tianma-ltmp/`。公开前必须完成科研内容、公开数据和素材授权审核。GitHub Pages在中国大陆的访问体验需在正式使用前实测。

## 国内静态托管

同一`dist`可上传对象存储或Nginx。正式部署时设置`SITE_URL`为站点源站、`BASE_URL=/`，配置HTTPS、访问日志、备份和合规地图内容策略。本版本不请求在线地图，不包含真实样地坐标。

## 版本与回滚

Actions只有测试和公开检查通过才部署。保留每次成功构建的Git提交；回滚使用上一提交重新构建，不手工编辑线上HTML。公开目录不含原始小时CSV、DOCX报告、LAS点云或本地绝对路径。
