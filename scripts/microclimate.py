"""Generate screened monthly normals and descriptive gradients. Run locally, Python 3.11+."""
import calendar, csv, json, statistics, collections
from pathlib import Path

import sys
root=Path(sys.argv[1])
source = root/'02_重要最终数据/大别山森林微气候综合监测数据库_2021-2025/02_逐日统计.csv'
out = root/'02_重要最终数据/森林微气候梯度_2021-2025'

fields = [('air_temp_C','空气温度','℃'),('rh_screened_pct','空气相对湿度','%'),
          ('soil_temp_6cm_C','土壤温度','℃'),('soil_moisture_screened','土壤湿度','%')]
groups = collections.defaultdict(list)
with source.open(encoding='utf-8-sig') as f:
    for row in csv.DictReader(f):
        groups[(int(row['elevation_m']),row['plot_id'],int(row['month']),int(row['year']))].append(row)
assert len(groups)==600
plots = sorted({(e,p) for e,p,m,y in groups})
weights = [sum(calendar.monthrange(y,m)[1] for y in range(2021,2026)) for m in range(1,13)]
def calculate(threshold):
    results=[]
    for key,label,unit in fields:
        rows=[]
        for elev,plot in plots:
            months=[]
            for m in range(1,13):
                values=[]
                for y in range(2021,2026):
                    if plot=='TTZ-4' and key.startswith('soil_') and y>=2023: continue
                    days=groups[elev,plot,m,y]
                    assert len(days)==calendar.monthrange(y,m)[1]
                    good=[float(d[key+'_mean']) for d in days if int(d[key+'_hours'])>=18]
                    if sum(int(d[key+'_hours']) for d in days)>=threshold*24*len(days) and len(good)>=threshold*len(days):
                        values.append((y,statistics.mean(good)*(100 if key=='soil_moisture_screened' else 1)))
                months.append(dict(value=statistics.mean(v for y,v in values) if len(values)>=3 else None,
                                   years=[y for y,v in values]))
            if any(x['value'] is None for x in months):
                continue
            annual=statistics.fmean([x['value'] for x in months],weights)
            rows.append(dict(plot=plot,elev=elev,annual=annual,months=months))
        x=[r['elev'] for r in rows]
        y=[r['annual'] for r in rows]
        slope,intercept=statistics.linear_regression(x,y)
        results.append(dict(label=label,unit=unit,rate=100*slope,intercept=intercept,
                            r2=statistics.correlation(x,y)**2,rows=rows))
    return results

data=calculate(.8)
for threshold,series in [(.8,data),(.9,calculate(.9))]:
    print(threshold,[(s['label'],len(s['rows']),round(s['rate'],4),round(s['r2'],4)) for s in series])
assert all(len(s['rows'])==n for s,n in zip(data,[10,10,9,9]))
target=Path(__file__).resolve().parents[1]/'src/content/microclimate.json'
target.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
