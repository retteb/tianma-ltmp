# 物种名录与植物功能性状 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 提取附录1、2、3、7，建立五类物种名录和植物功能性状分析页面。

**Architecture:** Python数据管线负责DOCX提取、分类信息溯源、PCA预计算与JSON校验；Astro/React负责独立物种名录和首页功能性状展示。现有未提交修改全部保留，新功能以独立模块接入。

**Tech Stack:** Python 3、python-docx、pandas、NumPy、Astro、React、TypeScript、ECharts、Playwright、pytest。

**Spec:** `docs/superpowers/specs/2026-12-09-species-and-traits-design.md`

## Global Constraints

不修改原始DOCX；不纳入草本丰富度；不虚构分类信息或海拔关联；所有改动只在本地，不提交、不推送。

---

### Task 1: 附录提取与PCA数据

**Files:**
- Create: `data-pipeline/tianma_pipeline/report_appendices.py`
- Create: `data-pipeline/tests/test_report_appendices.py`
- Create: `public/data/plant-catalogs.json`
- Create: `public/data/functional-traits.json`

**Interfaces:**
- Produces: `extract_appendices(document: Document) -> dict`、`trait_pca(traits: list[dict]) -> dict`。

- [ ] **Step 1: 写失败测试**

```python
def test_appendix_counts_and_trait_alignment(extracted):
    assert len(extracted["catalogs"]["woody"]) == 111
    assert len(extracted["catalogs"]["herbaceous"]) == 109
    assert len(extracted["catalogs"]["bryophytes"]) == 171
    assert len(extracted["traits"]) == 39
    assert all(len(item["values"]) == 6 for item in extracted["traits"])

def test_pca_contract(extracted):
    pca = trait_pca(extracted["traits"])
    assert len(pca["scores"]) == 39
    assert len(pca["loadings"]) == 6
    assert pca["explained_variance"] == sorted(pca["explained_variance"], reverse=True)
    assert abs(sum(pca["explained_variance"]) - 1) < 1e-9
```

- [ ] **Step 2: 运行测试确认因函数缺失而失败**

Run: `python -m pytest data-pipeline/tests/test_report_appendices.py -q`

- [ ] **Step 3: 实现表格、段落和单元格多行拆分**

附录1/2按6列读取并对完整行去重；附录3读取附录3至附录4之间171个非空段落；附录7将第三行8个单元格分别按换行拆分，强制每列39项且数值有限。PCA使用样本标准差和NumPy SVD，并固定载荷符号方向。

- [ ] **Step 4: 运行提取与PCA测试**

Run: `python -m pytest data-pipeline/tests/test_report_appendices.py -q`

---

### Task 2: 动物分类信息补充与溯源

**Files:**
- Create: `data-pipeline/tianma_pipeline/animal_taxonomy.py`
- Create: `data-pipeline/tests/test_animal_taxonomy.py`
- Create: `config/animal-taxonomy-overrides.csv`
- Modify: `data-pipeline/tianma_pipeline/species.py`
- Modify: `public/data/species.json`

**Interfaces:**
- Produces: `enrich_animal_taxonomy(catalog: SpeciesCatalog, records: list[dict]) -> SpeciesCatalog`。

- [ ] **Step 1: 写精确匹配、异名和未匹配测试**

```python
def test_taxonomy_enrichment_preserves_original_and_adds_source():
    enriched = enrich_animal_taxonomy(catalog, [accepted_record])
    taxon = enriched.taxa[0]
    assert taxon.family_latin == "Corvidae"
    assert taxon.genus_latin == "Corvus"
    assert taxon.taxonomy_source_url
    assert taxon.latin_name == taxon.original_latin_name
```

- [ ] **Step 2: 运行测试确认失败**

Run: `python -m pytest data-pipeline/tests/test_animal_taxonomy.py -q`

- [ ] **Step 3: 实现离线溯源合并**

仅接受精确拉丁名或人工确认的异名映射。公开记录包含`family_latin`、`genus_zh`、`genus_latin`、`accepted_latin_name`、`taxonomy_source`、`taxonomy_source_url`、`taxonomy_match_status`；未识别的小型啮齿类不自动补全。

- [ ] **Step 4: 核对36个已鉴定动物并运行测试**

Run: `python -m pytest data-pipeline/tests/test_animal_taxonomy.py data-pipeline/tests/test_species.py -q`

---

### Task 3: 五类物种名录页面

**Files:**
- Create: `src/components/species/SpeciesCatalog.tsx`
- Modify: `src/components/species/SpeciesFilter.tsx`
- Modify: `src/pages/species/index.astro`
- Modify: `src/pages/species/[id].astro`
- Modify: `src/components/ui/SiteHeader.astro`
- Modify: `src/types.ts`
- Modify: `tests/species.spec.ts`

**Interfaces:**
- Consumes: `plant-catalogs.json`和补充后的`species.json`。

- [ ] **Step 1: 写五类名录、植物检索和动物科属显示测试**

```ts
for (const tab of ["木本植物", "草本植物", "苔藓植物", "鸟类", "兽类"]) {
  await page.getByRole("tab", { name: tab, exact: true }).click();
  await expect(page.getByRole("tab", { name: tab, exact: true })).toHaveAttribute("aria-selected", "true");
}
await expect(page.locator("main h1")).toHaveText("物种名录");
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx playwright test tests/species.spec.ts`

- [ ] **Step 3: 实现统一页面**

植物使用共享六项分类字段和检索；鸟类、兽类复用现有照片与筛选组件；导航文案更名但路由保持`/species/`。

- [ ] **Step 4: 构建并运行物种页面测试**

Run: `npm run build && npx playwright test tests/species.spec.ts`

---

### Task 4: 植物功能性状展示

**Files:**
- Create: `src/components/plots/FunctionalTraitExplorer.tsx`
- Modify: `src/components/plots/GradientExplorer.tsx`
- Modify: `src/pages/index.astro`
- Modify: `src/types.ts`
- Modify: `tests/plots.spec.ts`

**Interfaces:**
- Consumes: `functional-traits.json`中的39种性状和PCA结果。

- [ ] **Step 1: 写标签顺序、PCA、指标切换和完整表测试**

```ts
const tabs = await page.locator(".gradient-tabs").getByRole("tab").allTextContents();
expect(tabs.indexOf("植物功能性状")).toBe(tabs.indexOf("生长速率与物候") + 1);
await page.getByRole("tab", { name: "植物功能性状", exact: true }).click();
await expect(page.locator(".trait-pca")).toBeVisible();
await expect(page.locator(".trait-table tbody tr")).toHaveCount(39);
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx playwright test tests/plots.spec.ts -g "functional traits"`

- [ ] **Step 3: 实现PCA双标图、单指标条形图和39行表**

物种点悬停显示名称和得分；载荷箭头显示六项性状；坐标轴带解释率。表格保留原始单位并统一两位小数。

- [ ] **Step 4: 构建并运行功能性状测试**

Run: `npm run build && npx playwright test tests/plots.spec.ts -g "functional traits"`

---

### Task 5: 全量验证与本地审核

**Files:**
- Create: `artifacts/appendix-extraction-report.json`
- Modify: `schemas/species.schema.json`

- [ ] **Step 1: 校验公开数据结构和溯源字段**

Run: `python -m pytest data-pipeline/tests -q`

- [ ] **Step 2: 运行完整前端测试和公开文件检查**

Run: `npm run test:all`

- [ ] **Step 3: 检查桌面、手机和五类名录、PCA图**

Run: 本地Playwright截图与交互检查，确认无控制台错误、无页面横向溢出。

- [ ] **Step 4: 刷新本地审核页面**

保留本地服务器和浏览器标签；不提交、不推送。
