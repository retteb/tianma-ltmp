import { useEffect, useRef } from "react";
import type { EnvironmentRecord } from "../../types";
import { BASE_OPTION, CHART_COLORS, echarts } from "../../lib/chartTheme";
export default function EnvironmentChart({ records, metric, unit }: { records: EnvironmentRecord[]; metric: string; unit: string }) {
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(!ref.current)return;const chart=echarts.init(ref.current);const data=records.filter(item=>item.metric===metric).sort((a,b)=>a.date.localeCompare(b.date));chart.setOption({...BASE_OPTION,color:CHART_COLORS,legend:{data:["日均值","日最小值","日最大值"]},xAxis:{type:"category",data:data.map(item=>item.date),axisLabel:{hideOverlap:true}},yAxis:{type:"value",name:`单位：${unit}`,scale:true},series:[{name:"日均值",type:"line",showSymbol:false,connectNulls:false,data:data.map(item=>item.mean)},{name:"日最小值",type:"line",showSymbol:false,connectNulls:false,data:data.map(item=>item.min)},{name:"日最大值",type:"line",showSymbol:false,connectNulls:false,data:data.map(item=>item.max)}]});const resize=()=>chart.resize();window.addEventListener("resize",resize);return()=>{window.removeEventListener("resize",resize);chart.dispose()}},[records,metric,unit]);
  return <div className="chart-canvas" ref={ref} role="img" aria-label="环境指标日汇总折线图，缺测区间不连线" />;
}
