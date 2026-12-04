from __future__ import annotations
from dataclasses import dataclass, asdict
from pathlib import Path
from docx import Document

CURATED = [
    ("vegetation", "植被沿海拔梯度发生更替", 107, "2019年固定样地调查及2023年补充调查"),
    ("bryophytes", "苔藓调查补充保护区本底记录", 118, "2021年调查"),
    ("bryophyte-records", "新增苔藓与安徽省新记录", 125, "2021年调查"),
    ("growth", "树木生长与个体大小、海拔和物种有关", 270, "报告所涉胸径监测期"),
    ("traits", "木本植物功能性状呈种间差异", 300, "报告所涉功能性状调查期"),
]
@dataclass(frozen=True)
class Finding:
    id: str
    title: str
    summary: str
    source_anchor: str
    survey_period: str
    citation: str

def extract_report_findings(document: Path) -> list[Finding]:
    paragraphs = Document(document).paragraphs
    citation = "华东师范大学、安徽天马国家级自然保护区管理局，2023，《安徽天马国家级自然保护区海拔梯度长期观测平台生物多样性与树木生长监测研究报告》。"
    results = []
    for identifier, title, index, period in CURATED:
        summary = paragraphs[index].text.strip()
        if not summary:
            raise ValueError(f"Missing reviewed report paragraph P{index}")
        results.append(Finding(identifier, title, summary, f"P{index}", period, citation))
    return [asdict(result) for result in results]
