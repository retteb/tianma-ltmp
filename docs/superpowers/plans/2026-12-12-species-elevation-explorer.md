# 物种海拔分布与物种间比较 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在数据探索中新增同类群1—10个物种的真实海拔记录与范围比较，覆盖木本、苔藓、鸟类和兽类。

**Architecture:** Python数据管线从现有群落、苔藓矩阵和动物海拔列表生成统一的只含真实记录的JSON；Astro将静态数据传入独立React组件。DataExplorer只负责主题切换，物种选择和URL状态由SpeciesElevationExplorer管理，ECharts分别绘制记录点和最低—最高范围线。

**Tech Stack:** Python 3、pandas、jsonschema、Astro、React、TypeScript、ECharts、Vitest、Playwright、pytest。

**Spec:** `docs/superpowers/specs/2026-12-12-species-elevation-explorer-design.md`

## Global Constraints

- 仅包含木本植物110种、苔藓植物171种、鸟类23种、兽类13种；不包含草本植物。
- 只允许同一类群内比较，单次选择1—10个物种；切换类群必须清空选择。
- 只保存真实存在记录，不插值、不推断连续分布或真实地理分布边界。
- 最低—最高线只是记录范围提示；单点物种不绘制范围线。
- 不引入新图表库，不改变现有环境监测和树木生长行为。

---

### Task 1: 统一物种海拔数据构建器

**Files:**
- Create: `data-pipeline/tianma_pipeline/species_elevations.py`
- Create: `data-pipeline/tests/test_species_elevations.py`

**Interfaces:**
- Consumes: `community(source)`输出、现有`Plot`列表、`gradient.json`的`bryophytes`、`species.json`的`taxa`和植物名录。
- Produces: `build_species_elevations(community, plots, bryophytes, taxa, plant_catalogs) -> dict`，返回`{"groups": {"woody": ..., "bryophytes": ..., "birds": ..., "mammals": ...}}`。

- [ ] **Step 1: 写木本、苔藓和动物转换的失败测试**

```python
def test_builds_only_real_records_and_preserves_single_record_species():
    result = build_species_elevations(
        community=[{"plot_id": "TTZ-1", "species": [{"name": "Pinus taiwanensis"}]}],
        plots=plots,
        bryophytes={
            "elevations": [{"plot_id": "TTZ-10", "elevation": 630.22}],
            "species": [{"name": "测试苔", "latin_name": "Testia example Author", "presence": [1]}],
        },
        taxa=[{"id": "sp-001", "name": "东北刺猬", "latin_name": "Erinaceus amurensis", "group": "兽类", "identified": True, "recorded_elevations_m": [1587]}],
        plant_catalogs={"woody": [{"name": "台湾松", "latin_name": "Pinus taiwanensis Hayata"}]},
    )
    assert result["groups"]["woody"]["species"][0]["name"] == "台湾松"
    assert result["groups"]["woody"]["species"][0]["records"] == [{"plot_id": "TTZ-1", "elevation": 1586.55}]
    assert result["groups"]["bryophytes"]["species"][0]["records"] == [{"plot_id": "TTZ-10", "elevation": 630.22}]
    assert result["groups"]["mammals"]["species"][0]["id"] == "mammals:sp-001"
    assert result["groups"]["birds"]["species"] == []
```

- [ ] **Step 2: 运行测试确认模块缺失**

Run: `python -m pytest data-pipeline/tests/test_species_elevations.py -q`

- [ ] **Step 3: 实现稳定ID、植物中文名关联和真实记录提取**

```python
def species_id(group: str, name: str) -> str:
    return f"{group}:{canonical_scientific_name(name)}"

def build_species_elevations(community, plots, bryophytes, taxa, plant_catalogs):
    # 建立plot_id -> 标准海拔、植物规范名 -> 中文名录的索引。
    # 木本仅对community中实际出现的物种生成记录；同名跨样地合并。
    # 苔藓仅转换presence == 1的位置，并保持XLSX名称。
    # 动物仅接受identified记录，按已有整数海拔匹配round(plot.standard_elevation_m)。
    # 所有records按elevation升序排序；空记录物种不发布。
    return {"groups": groups}
```

- [ ] **Step 4: 增加重复记录、未知样地和空记录测试**

```python
with pytest.raises(ValueError, match="Unknown plot"):
    build_species_elevations([{"plot_id": "BAD", "species": [{"name": "Pinus taiwanensis"}]}], plots, empty_bryophytes, [], {"woody": []})
```

- [ ] **Step 5: 运行数据构建器测试**

Run: `python -m pytest data-pipeline/tests/test_species_elevations.py -q`

---

### Task 2: JSON Schema与发布管线接入

**Files:**
- Create: `schemas/species-elevations.schema.json`
- Create: `public/data/species-elevations.json`
- Modify: `data-pipeline/tianma_pipeline/publish.py`
- Modify: `data-pipeline/tests/test_public_contracts.py`

**Interfaces:**
- Consumes: Task 1的`build_species_elevations(...)`。
- Produces: 经过Schema校验的`species-elevations.json`，组ID固定为`woody`、`bryophytes`、`birds`、`mammals`。

- [ ] **Step 1: 写公共数据契约失败测试**

```python
def test_species_elevation_contract():
    validate(data("species-elevations.json"), schema("species-elevations.schema.json"))

def test_species_elevation_counts_and_records():
    groups = data("species-elevations.json")["groups"]
    assert {key: len(value["species"]) for key, value in groups.items()} == {
        "woody": 110, "bryophytes": 171, "birds": 23, "mammals": 13,
    }
    assert all(item["records"] for group in groups.values() for item in group["species"])
```

- [ ] **Step 2: 运行测试确认文件缺失**

Run: `python -m pytest data-pipeline/tests/test_public_contracts.py -q`

- [ ] **Step 3: 定义严格Schema**

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["groups"],
  "properties": {
    "groups": {
      "type": "object",
      "additionalProperties": false,
      "required": ["woody", "bryophytes", "birds", "mammals"]
    }
  }
}
```

为每个组定义`label`、`period`和`species`；物种对象使用`additionalProperties: false`，必填`id`、`name`、`latin_name`、`records`。`records`至少1项，海拔必须大于0，样地ID匹配`^TTZ-(10|[1-9])$`。

- [ ] **Step 4: 在publish中复用已生成的数据**

```python
community_data = community(source)
write_json(output / "community.json", community_data)
# gradient_data和appendix_output生成后：
elevation_data = build_species_elevations(
    community_data, plots, gradient_data["bryophytes"],
    catalog.public_dict()["taxa"], appendix_output["catalogs"],
)
write_json(output / "species-elevations.json", elevation_data)
```

- [ ] **Step 5: 从现有数据生成JSON并运行契约测试**

Run: 调用`build_species_elevations`生成本地JSON，再运行`python -m pytest data-pipeline/tests/test_public_contracts.py data-pipeline/tests/test_species_elevations.py -q`。

---

### Task 3: 前端类型与范围计算

**Files:**
- Modify: `src/types.ts`
- Create: `src/lib/speciesElevation.ts`
- Create: `src/lib/speciesElevation.test.ts`

**Interfaces:**
- Produces: `SpeciesElevationData`、`SpeciesElevationGroupId`、`SpeciesElevationRecord`、`summarizeSpecies(records)`和`speciesRange(records)`。

- [ ] **Step 1: 写单点、多点和空记录失败测试**

```ts
expect(summarizeSpecies([{plot_id: "TTZ-8", elevation: 917.89}])).toEqual({
  min: 917.89, max: 917.89, span: 0, count: 1,
});
expect(summarizeSpecies([{plot_id: "TTZ-10", elevation: 630.22}, {plot_id: "TTZ-1", elevation: 1586.55}])).toEqual({
  min: 630.22, max: 1586.55, span: 956.33, count: 2,
});
expect(speciesRange([{plot_id: "TTZ-8", elevation: 917.89}])).toBeNull();
expect(speciesRange([{plot_id: "TTZ-10", elevation: 630.22}, {plot_id: "TTZ-1", elevation: 1586.55}])).toEqual({min: 630.22, max: 1586.55});
expect(() => summarizeSpecies([])).toThrow("Species has no elevation records");
```

- [ ] **Step 2: 运行Vitest确认失败**

Run: `npm run test:unit -- src/lib/speciesElevation.test.ts`

- [ ] **Step 3: 实现类型和计算函数**

```ts
export function summarizeSpecies(records: SpeciesElevationPlotRecord[]) {
  if (records.length === 0) throw new Error("Species has no elevation records");
  const elevations = records.map(item => item.elevation);
  const min = Math.min(...elevations);
  const max = Math.max(...elevations);
  return { min, max, span: Math.round((max - min) * 100) / 100, count: records.length };
}

export function speciesRange(records: SpeciesElevationPlotRecord[]) {
  const summary = summarizeSpecies(records);
  return summary.count === 1 ? null : {min: summary.min, max: summary.max};
}
```

- [ ] **Step 4: 运行单元测试和TypeScript检查**

Run: `npm run test:unit -- src/lib/speciesElevation.test.ts && npm run typecheck`

---

### Task 4: 物种选择、图表和摘要组件

**Files:**
- Create: `src/components/data/SpeciesElevationExplorer.tsx`
- Modify: `src/styles/data.css`
- Modify: `src/lib/queryState.ts`
- Test: `tests/data-explorer.spec.ts`

**Interfaces:**
- Consumes: `SpeciesElevationData`和`plots`。
- Produces: `SpeciesElevationExplorer({data}: {data: SpeciesElevationData})`；URL参数为`group`和`taxa`。

- [ ] **Step 1: 写空态、单点和多点展示的浏览器失败测试**

```ts
await page.goto("./data/?topic=species&group=bryophytes");
await expect(page.getByText("请选择1—10个物种", {exact: true})).toBeVisible();
await page.getByLabel("搜索物种").fill("卷叶丛本藓");
await page.getByRole("option", {name: /卷叶丛本藓/}).click();
await expect(page.locator(".species-elevation-chart")).toHaveAttribute("aria-label", /卷叶丛本藓/);
await expect(page.locator(".species-elevation-summary tbody tr").first()).toContainText("917.89");
await expect(page.locator(".species-elevation-summary tbody tr").first()).toContainText("1 / 10");
```

范围线使用ECharts custom系列，单点不绘制范围线由`speciesRange`单元测试验证；浏览器测试以摘要表和图表可访问名称为主要行为断言，避免测试Canvas内部实现。

- [ ] **Step 2: 运行测试确认主题不存在**

Run: `npx playwright test tests/data-explorer.spec.ts -g "species elevation"`

- [ ] **Step 3: 实现同类群选择和上限**

```tsx
const MAX_SPECIES = 10;
function addSpecies(id: string) {
  if (selected.includes(id) || selected.length >= MAX_SPECIES) return;
  setSelected([...selected, id]);
}
function changeGroup(next: SpeciesElevationGroupId) {
  setGroup(next);
  setSelected([]);
  setQuery("");
}
```

使用可键盘操作的搜索下拉列表；已选物种显示删除按钮。无效URL物种ID被过滤，合法ID保持原顺序。

- [ ] **Step 4: 实现ECharts范围和记录点**

```ts
const rangeSeries = {
  type: "custom",
  renderItem: (params, api) => {
    const species = selectedSpecies[params.dataIndex];
    const range = speciesRange(species.records);
    if (!range) return null;
    return {type: "line", shape: {x1: api.coord([range.min, params.dataIndex])[0], y1: api.coord([0, params.dataIndex])[1], x2: api.coord([range.max, params.dataIndex])[0], y2: api.coord([0, params.dataIndex])[1]}, style: {stroke: "#9fb4a5", lineWidth: 4}};
  },
  data: selectedSpecies,
};
const pointSeries = {type: "scatter", data: selectedSpecies.flatMap((item, index) => item.records.map(record => [record.elevation, index, item.id, record.plot_id]))};
```

纵轴显示中文名；悬停显示物种、样地和海拔。图下摘要表使用`summarizeSpecies`输出，避免从图形反推数值。图表容器高度使用`Math.min(520, 180 + selectedSpecies.length * 34)`，10个物种时为520px。

- [ ] **Step 5: 实现10物种上限和同类群约束测试**

```ts
for (let index = 0; index < 10; index += 1) await addFirstSearchResult();
await expect(page.getByText("最多选择10个物种", {exact: true})).toBeVisible();
await expect(page.locator(".selected-species-chip")).toHaveCount(10);
await page.getByRole("tab", {name: "鸟类", exact: true}).click();
await expect(page.locator(".selected-species-chip")).toHaveCount(0);
```

- [ ] **Step 6: 构建并运行组件测试**

Run: `npm run build && npx playwright test tests/data-explorer.spec.ts -g "species elevation"`

---

### Task 5: DataExplorer集成、手机布局与最终验证

**Files:**
- Modify: `src/components/data/DataExplorer.tsx`
- Modify: `src/pages/data.astro`
- Modify: `src/types.ts`
- Test: `tests/data-explorer.spec.ts`
- Test: `tests/accessibility.spec.ts`

**Interfaces:**
- Consumes: Task 4组件和`public/data/species-elevations.json`。
- Produces: 数据探索第三主题`species`，不请求环境或生长数据。

- [ ] **Step 1: 写URL恢复、移动端和懒加载失败测试**

```ts
const requests: string[] = [];
page.on("request", request => requests.push(request.url()));
await page.setViewportSize({width: 390, height: 844});
await page.goto("./data/?topic=species&group=bryophytes&taxa=" + encodeURIComponent("bryophytes:Anoectangium thomsonii"));
await expect(page.locator(".species-elevation-summary tbody tr")).toHaveCount(1);
expect(requests.some(url => url.includes("/env-weekly/") || url.includes("growth-annual"))).toBe(false);
expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
```

- [ ] **Step 2: 集成主题并跳过无关请求**

```ts
type Topic = "environment" | "growth" | "species";
// 初始化主题白名单加入species。
// 数据请求effect在topic === "species"时直接返回。
// 主题选择之外的原筛选器在species主题隐藏。
// species内容渲染<SpeciesElevationExplorer data={speciesElevations} />。
```

URL同步不得删除子组件维护的`group`和`taxa`；species主题不写入`plot`、`year`、`metric`、`month`、`mode`或`compare`。

- [ ] **Step 3: 更新data页面数据传递和说明**

```astro
import speciesElevations from "../../public/data/species-elevations.json";
<DataExplorer plots={plots} speciesElevations={speciesElevations} client:load />
```

页面说明增加“物种海拔分布”，但不声称跨类群或连续分布分析。

- [ ] **Step 4: 增加无障碍和移动端断言**

在`accessibility.spec.ts`加入`./data/?topic=species&group=bryophytes`扫描。选择一个单点物种后再次检查摘要表可访问名称和390px无整页溢出。

- [ ] **Step 5: 运行全量验证**

Run: `python -m pytest data-pipeline/tests -q`

Run: `npm run build && npm run test:all`

- [ ] **Step 6: 本地视觉核验**

使用本地Playwright分别截取1440px和390px视口：空态、单点物种、两个物种和10个物种。确认点与范围含义、长拉丁名、选择标签、摘要表及内部滚动，无控制台脚本错误。
