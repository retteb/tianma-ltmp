import { useState } from "react";
import GradientChart from "./GradientChart";
import metrics from "../../content/microclimate.json";
import "./microclimate.css";

const colors = ["#bd541f","#21649b","#9c4736","#087767"];
const palettes = [
  ["#355e87","#91c3d7","#fff4d5","#f2a458","#a53617"],
  ["#f7f5dd","#c9e7df","#79bdd0","#327aa9","#143c65"],
  ["#486583","#accad8","#f9ebcc","#d88c66","#822e20"],
  ["#faf0d0","#c3e1be","#72bfa6","#248579","#004d49"],
];
const options = metrics.map(({rows,rate,intercept,unit},i) => ({
  grid:{left:38, right:20, top:14, bottom:52, containLabel:false},
  xAxis:{type:"value", name:"海拔（m）", nameLocation:"middle",nameGap:31, min:600,max:1600,interval:200,axisLabel:{hideOverlap:true,formatter:(v:number)=>String(v)}},
  yAxis:{type:"value",scale:true,splitNumber:4,min:(v:{min:number})=>Math.floor(v.min-0.25),max:(v:{max:number})=>Math.ceil(v.max+0.25)},
  tooltip:{trigger:"item",confine:true,formatter:({dataIndex:j}:{dataIndex:number})=>{
    const r=rows[j];
    const n=r.months.map(m=>m.years.length);
    return r.plot+" · "+r.elev+" m<br/>多年均值　"+r.annual.toFixed(2)+" "+unit+"<br/>各月有效年份　"+Array.from(new Set([Math.min(...n),Math.max(...n)])).join("–")+" 年";
  }},
  series:[
    {type:"scatter",symbolSize:11,itemStyle:{color:colors[i],borderColor:"#fff",borderWidth:1.5,opacity:1},z:4,data:rows.map(r=>[r.elev,r.annual])},
    {type:"line",silent:true,smooth:false,symbol:"none",areaStyle:null,lineStyle:{type:"dashed",color:colors[i],width:1.8},data:[630,1587].map(x=>[x,intercept+x*rate/100])}
  ]
}));

function SeasonalGrid(){
  const [idx,select]=useState(0);
  const [cell,pick]=useState([0,0]);
  const {label,unit,rows}=metrics[idx];
  const plots=[...rows].reverse();
  const values=rows.flatMap(r=>r.months.map(m=>m.value));
  const min=Math.min(...values),max=Math.max(...values);
  const palette=palettes[idx];
  const row=plots[Math.min(cell[0],plots.length-1)], month=row.months[cell[1]];
  return <section className="mc-season">
    <h3>季节变化热图</h3>
    <div className="mc-choices">{metrics.map((s,i)=><button key={s.label} aria-pressed={i===idx} onClick={()=>{select(i);pick([0,0])}}>{s.label}</button>)}</div>
    <div className="mc-key"><span>{label}（{unit}）</span>{min.toFixed(1)}<i style={{background:"linear-gradient(90deg,"+palette.join(",")+")"}}/>{max.toFixed(1)}</div>
    <div className="mc-grid">
      <span>海拔 m</span>{row.months.map((_,j)=><span key={j}>{j+1}月</span>)}
      {plots.map((r,i)=><div key={r.plot} className="mc-row"><strong>{r.elev}</strong>{r.months.map((m,j)=>{
        const t=(m.value-min)/(max-min)*4;
        const k=Math.min(3,Math.floor(t));
        const desc=r.plot+"，"+r.elev+" 米，"+(j+1)+"月，"+label+m.value.toFixed(2)+unit+"，"+m.years.length+"年";
        const activate=()=>pick([i,j]);
        return <button key={j} aria-label={desc} aria-pressed={cell[0]===i&&cell[1]===j}
          onPointerEnter={activate} onFocus={activate} onClick={activate}
          style={{background:"color-mix(in srgb, "+palette[k]+" "+((1-t+k)*100)+"%, "+palette[k+1]+")",color:t>2.96||(idx%2===0&&t<.55)?"white":"#102c2c"}}>
          <span>{m.value.toFixed(1)}</span></button>
      })}</div>)}
    </div>
    <div className="mc-read"><b>{row.plot} · {row.elev} m　{cell[1]+1}月　{month.value.toFixed(2)} {unit}</b><span>有效年份　{month.years.join("、")}</span></div>
  </section>
}

export default function Microclimate(){
  return <div className="mc">
    <div className="gradient-heading"><h3>森林微气候随海拔的变化</h3>
    <p>2021—2025 年 · 空气 10 块样地 · 土壤 9 块样地 · 土壤观测深度 6 cm</p></div>
    <p className="mc-guide">TTZ-4 的 2023—2025 年土壤数据暂未公开，已从土壤梯度和热图中排除。圆点为各样地多年平均值，虚线为线性拟合。变化率按海拔每升高 100 m 计算。两项湿度的 R² 较低，海拔对样地间湿度差异的解释有限。</p>
    <div className="mc-cards">{metrics.map((s,i)=><article key={s.label}>
      <h4>{s.label}（{s.unit}）</h4>
      <div className="mc-stat"><b style={{color:colors[i]}}>{s.rate>0?"+":"−"}{Math.abs(s.rate).toFixed(2)} {s.unit==="%"?"个百分点":"℃"}</b> / 100 m <span>R² = {s.r2.toFixed(3)}</span></div>
      <GradientChart option={options[i]} label={s.label+"多年均值随海拔变化"}/>
    </article>)}</div>
    <SeasonalGrid/>
    <details className="gradient-data"><summary>查看样地多年平均值与统计方法</summary>
    <div className="table-scroll"><table className="data-table"><thead><tr><th>样地</th><th>海拔（m）</th>{metrics.map(s=><th key={s.label}>{s.label}（{s.unit}）</th>)}</tr></thead>
    <tbody>{metrics[0].rows.map((r,j)=><tr key={r.plot}><td>{r.plot}</td><td>{r.elev}</td>{metrics.map(s=><td key={s.label}>{s.rows.find(x=>x.plot===r.plot)?.annual.toFixed(2) ?? "—"}</td>)}</tr>)}</tbody></table></div>
    <p>数据来自大别山森林微气候综合监测数据库。气温取独立空气仪，湿度使用初筛值。土壤湿度按库内比例换算为百分数。各指标独立统计，缺测不插补。</p>
    <p>每天至少 18 个有效小时，每月有效小时和有效日占比均不低于 80%。逐日均值等权汇总到月，同一自然月至少 3 年有效，各年等权。12 个月按五年日历天数加权得到多年平均值。点选色块可查有效年份。</p>
    <p>以各指标达标样地的多年平均值对海拔做等权线性回归。R² 表示线性模型解释的样地间变异比例。变化率描述本次监测期间的空间差异。</p>
    </details>
  </div>
}
