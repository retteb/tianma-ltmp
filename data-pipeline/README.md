# 数据管线

Python依赖由`pyproject.toml`管理。`models.py`统一样地映射，`environment.py`实施有效率汇总和分片，`growth.py`保留胸径实测，`species.py`读取DOCX名录，`media.py`压缩并强制剥离元数据，`publish.py`生成发布文件和质量清单，`gradient.py`生成公开地图所需样地点位、无元数据备用地形图，以及海拔梯度多样性、环境、动物和胸径生长汇总。

公开JSON契约位于`schemas`，测试同时验证真实发布样例。原始资料只读；来源哈希和质量报告写入不入库的`artifacts`。生产发布仅接受`approved`媒体，本地评审使用`local_preview`媒体。
