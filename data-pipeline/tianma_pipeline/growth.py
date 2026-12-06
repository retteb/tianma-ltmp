from __future__ import annotations
import json
import uuid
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
    plot_ids = frame["样地"].map(lambda value: plots[value].id)
    anonymous = {}
    for plot, tree in zip(plot_ids, frame["Tree_ID"].astype(str).str.strip()):
        anonymous.setdefault((plot, tree), uuid.uuid4().hex[:16])
    tree_keys = [anonymous[(plot, tree)] for plot, tree in zip(plot_ids, frame["Tree_ID"].astype(str).str.strip())]
    return pd.DataFrame({
        "plot_id": plot_ids,
        "date": dates.dt.strftime("%Y-%m-%d"),
        "species": frame["Species"].fillna("未鉴定").astype(str).str.strip(),
        "tree_key": tree_keys,
        "dbh_cm": dbh,
        "standard_elevation_m": frame["样地"].map(lambda value: plots[value].standard_elevation_m),
        "recorded_elevation_m": pd.to_numeric(frame["海拔"], errors="raise"),
    })
