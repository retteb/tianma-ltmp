from __future__ import annotations
import json
from pathlib import Path
import pandas as pd

def normalize_growth(frame: pd.DataFrame, plots: dict) -> pd.DataFrame:
    frame = frame.rename(columns={column: column.strip() for column in frame.columns})
    required = {"Date", "Species", "样地", "海拔", "Tree_ID", "DBH"}
    if required - set(frame.columns):
        raise ValueError(f"Missing growth fields: {sorted(required - set(frame.columns))}")
    unknown = sorted(set(frame["样地"]) - set(plots))
    if unknown:
        raise ValueError(f"Unmapped growth plot IDs: {unknown}")
    dates = pd.to_datetime(frame["Date"], errors="raise")
    dbh = pd.to_numeric(frame["DBH"], errors="raise")
    if (dbh <= 0).any():
        raise ValueError("DBH must be positive")
    return pd.DataFrame({
        "plot_id": frame["样地"].map(lambda value: plots[value].id),
        "date": dates.dt.strftime("%Y-%m-%d"),
        "species": frame["Species"].fillna("未鉴定").astype(str).str.strip(),
        "tree_id": frame["Tree_ID"].astype(str).str.strip(),
        "dbh_cm": dbh,
        "standard_elevation_m": frame["样地"].map(lambda value: plots[value].standard_elevation_m),
        "recorded_elevation_m": pd.to_numeric(frame["海拔"], errors="raise"),
    })

def growth_chunks(frame: pd.DataFrame, output: Path) -> list[Path]:
    paths = []
    for (plot, year), group in frame.groupby([frame["plot_id"], frame["date"].str[:4]]):
        path = output / "growth" / plot / f"{year}.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(group.to_dict(orient="records"), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        paths.append(path)
    return paths
