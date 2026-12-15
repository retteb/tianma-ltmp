import {useState,useEffect} from 'react';
import plots from '../../content/forest.json';
import {clientUrl,assetUrl} from '../../config/site';
import Scene from './Scene';

export type PlotInfo=(typeof plots)[number];
export type Grid={pointsH:number;pointsU:number;occupancy:string[];elev:number[][];slope:number[][];residual:number[][];north:number;hist:number[][]};
const tabs=['三维森林','地形特征','垂直结构','海拔梯度'];
const classes=[
  {label:'冠层高度',key:'h95',unit:'m',title:'无人机回波高度 H95',info:'每块样地无人机回波离地高度的第 95 百分位。TTZ-6 用框外 5 米缓冲带估算，TTZ-5 和 TTZ-7 受地形差异影响，待核验。'},
  {label:'高度异质性',key:'cv',unit:'',title:'回波高度变异系数',info:'手持回波高度标准差除以平均高度。数值越大，记录到的相对高度差异越明显。'},
  {label:'垂直结构',key:'entropy',unit:'',title:'垂直分布熵',info:'手持回波按 1 米分层计算香农熵。较高值表示回波在更多高度层分布或分布更均匀。'},
  {label:'空间结构',key:'space',unit:'%',title:'三维空间占用率',info:'将样地按水平 1 米、垂直 0.5 米划格，在 0 至 42 米范围统计有手持回波的空间格比例。该指标受扫描覆盖和遮挡影响。'}
] as const;
const hints:Record<string,string>={
  'TTZ-6':'框内无人机覆盖仅 9.5%。冠层高度取框外 5 米缓冲带的 6,560 个有效回波估算，缓冲带内也仅部分区域有回波。图中只绘制框内数据。',
  'TTZ-5':'两源地形存在较大高差，冠层高度待核验。',
  'TTZ-7':'两源地形存在较大高差，冠层高度待核验。'
};
function Gradient({select}:{select:(id:string)=>void}){
  const [metric,setMetric]=useState(0),[src,setSrc]=useState('both');
  const m=classes[metric];const max=Math.max(...plots.map(p=>p[m.key]));
  return <div className="gradient-panel">
    <div className="forest-line"><h2>十块样地的连续垂直剖面</h2>
      <select aria-label="剖面来源" value={src} onChange={e=>setSrc(e.target.value)}><option value="both">双源叠加</option><option value="hand">手持雷达</option><option value="air">无人机</option></select></div>
    <p>从低海拔到高海拔，沿各自样地的第一边展开。每幅宽 20 米，统一以当地地面为零点。<span className="slide-hint">左右滑动查看全部样地。</span></p>
    <div className="forest-scroll"><div className="profile-figure">
      <div className="profile-picture">
        <img src={assetUrl('/forest/sections-'+src+'.png',import.meta.env.BASE_URL)} alt="十块样地离地高度剖面，左起为630米的TTZ-10，右端为1587米的TTZ-1" width="2400" height="384"/>
        {[0,5,10,15,20,25,30].map(y=><div className="height-rule" key={y} style={{bottom:y*100/32+'%'}}><span>{y} m</span></div>)}
      </div>
      <div className="forest-grid">{plots.map(p=><button key={p.id} onClick={()=>select(p.id)}>{p.id}<br/><b>{p.alt} m</b></button>)}</div>
    </div></div>
    <div className="forest-key"><span>青绿 · 手持体素</span><span>金色 · 无人机回波</span><span>横向按海拔排序，间距不代表实际距离。选择编号查看单块样地。</span></div>
    <p className="forest-caution">剖面沿样地纵深投影，显示实际观测到的结构，亮度受采样密度影响。TTZ-6 的无人机空缺未用周边数据补绘。</p>
    <h2>森林结构沿海拔梯度的变化</h2>
    <div className="forest-switch">{classes.map((x,i)=><button key={x.key} aria-pressed={metric===i} onClick={()=>setMetric(i)}>{x.label}</button>)}</div>
    <h3>{m.title}{m.unit?'（'+m.unit+'）':''}</h3>
    <div className="forest-scroll"><div className="forest-grid metric-bars">{plots.map(p=>{
      const flag=metric===0&&p.note;
      return <div key={p.id}><b>{flag==='周边估算'?'≈':''}{metric===0||metric===3?(Math.round(p[m.key]*10)/10).toFixed(1):p[m.key].toFixed(2)}</b>
        <span className={flag?'flag':''} style={{height:145*p[m.key]/max}}></span>
        <small>{p.alt} m</small><small>{flag||'　'}</small></div>
    })}</div></div>
    <p>{m.info}</p>
  </div>
}

function Vertical({plot,grid}:{plot:PlotInfo;grid:Grid}){
  const peak=Math.max(...grid.hist.flat());
  return <div className="forest-distribution">
    <h2>回波沿高度的分布</h2><p>各来源单独归一化，每层厚 1 米。柱长表示该层占对应来源有效回波的百分比。</p>
    <div className="hist-keys"><span>手持</span><span>无人机</span></div>
    {grid.hist[0].map((_,i)=>{
      const j=31-i,a=grid.hist[0][j],b=grid.hist[1][j];
      return <div className="hist-row" key={j} title={j+'–'+(j+1)+' m  手持 '+a+'%  无人机 '+b+'%'}>
        <span><i style={{width:a*100/peak+'%'}}/></span><small>{j%5===0?j+' m':''}</small><span><i style={{width:b*100/peak+'%'}}/></span></div>
    })}
    <p>两侧共用 0–{peak.toFixed(1)}% 刻度。{plot.id==='TTZ-6'?'无人机回波仅反映局部覆盖区域。':'悬停查看各层占比。'}</p>
  </div>
}

function Facts({tab,p}:{tab:number;p:PlotInfo}){
  const facts=tab===1?
    [['雷达平均高程',p.mean.toFixed(2)+' m'],['样地内高差',p.relief.toFixed(2)+' m'],['整体坡度',p.slope.toFixed(1)+'°'],['下坡方向',p.direction+'坡 · '+p.aspect.toFixed(1)+'°'],['去趋势起伏 RMS',p.rough.toFixed(2)+' m']]:
    tab===2?['0–0.5 m','0.5–2 m','2–5 m','5–10 m','10–15 m','15 m 及以上'].map((v,i)=>[v,p.layers[i].toFixed(2)+'%']):
    [['冠层高度 H95',(p.id==='TTZ-6'?'约 ':'')+(Math.round(p.h95*10)/10).toFixed(1)+' m '+p.note],['手持高度标准差',p.sd.toFixed(2)+' m'],['垂直分布熵',p.entropy.toFixed(2)],['空间占用率',(Math.round(p.space*10)/10).toFixed(1)+'%']];
  return <aside className="forest-facts"><span className="kicker">{p.id}　 /　{p.alt} m</span><h2>{p.vegetation}</h2>
    {tab===2&&<b>手持回波分层占比</b>}
    <dl>{facts.map(([name,v])=><div key={name}><dt>{name}</dt><dd>{v}</dd></div>)}</dl>
    <p>{tab===0?'拖动旋转，双击复位。调整高度上限，逐层查看林下和树冠。图中显示有回波的 25 厘米网格中心。':tab===1?'坡向从真北顺时针计量。地形起伏为扣除整体坡面后的高程残差。档案海拔与雷达均高分别保留。':'上层林冠可能被遮挡。回波比例不能直接换算为植物盖度或生物量。'}</p>
    {hints[p.id]&&<p className="forest-caution">{hints[p.id]}</p>}
    {p.id==='TTZ-8'&&tab===1&&<p className="forest-caution">整体坡面平缓，中心 10 米范围内的下坡方向接近正北。</p>}
  </aside>
}
export default function ForestExplorer(){
  const [tab,setTab]=useState(0),[id,setId]=useState('TTZ-4');
  const [grids,setGrids]=useState<Record<string,Grid>>({});
  const [err,setErr]=useState(false);
  useEffect(()=>{
    function restore(){
      const q=new URLSearchParams(location.search);
      setTab(Math.max(0,['cloud','terrain','vertical','gradient'].indexOf(q.get('view')||'')));
      setId(plots.find(p=>p.id===q.get('plot'))?.id||'TTZ-4');
    }
    restore();window.addEventListener('popstate',restore);return ()=>window.removeEventListener('popstate',restore);
  },[]);
  function go(index:number,key=id){
    setTab(index);setId(key);const u=new URL(location.href);
    u.searchParams.set('view',['cloud','terrain','vertical','gradient'][index]);u.searchParams.set('plot',key);
    history.pushState(null,'',u);
  }
  const plot=plots.find(x=>x.id===id)!;
  const grid=grids[id];
  useEffect(()=>{
    if(tab===3||grid)return;
    const ctrl=new AbortController();setErr(false);
    fetch(clientUrl('/forest/'+id+'.json',import.meta.env.BASE_URL),{signal:ctrl.signal}).then(r=>{if(!r.ok)throw Error();return r.json()})
      .then(g=>{if(!ctrl.signal.aborted)setGrids(prev=>({...prev,[id]:g}))})
      .catch(()=>{if(!ctrl.signal.aborted)setErr(true)});
    return ()=>ctrl.abort();
  },[id,grid,tab]);
  return <div className="container forest-panel">
    <div className="forest-tabs">{tabs.map((name,i)=><button key={name} onClick={()=>go(i)} aria-pressed={tab===i}>{name}</button>)}</div>
    {tab===3?<Gradient select={key=>go(0,key)}/>:<>
      <div className="forest-grid forest-plots">{plots.map(p=><button key={p.id} aria-pressed={id===p.id} onClick={()=>go(tab,p.id)}>{p.alt} m<small>{p.id}</small></button>)}</div>
      <div className="forest-main">
        {!grid?<p role="status">{err?'无法读取样地数据，请刷新。':'正在读取观测数据…'}</p>:tab===2?<Vertical plot={plot} grid={grid}/>:<Scene key={id+tab} plot={plot} grid={grid} terrain={tab===1}/>}
        <Facts tab={tab} p={plot}/>
      </div>
    </>}
    <details><summary>数据来源与计算方法</summary>
      <p>使用 2023 年手持与无人机激光雷达数据。水平样地为 20 m × 20 m，以手持地面点为主修正地形，按 0.5 米格网拟合整体坡面，局部坡度用 7 × 7 格邻域计算。档案海拔沿用原调查记录。地形着色中局部坡度和起伏超出图例范围时沿用端点颜色。</p>
      <p>冠层高度用无人机回波离地高度第 95 百分位表示。TTZ-6 以样地外侧 5 米内有回波区域代估，约覆盖缓冲带的 38%。其余结构统计以框内手持回波计算，保留 0 至 42 米的非负离地高度。各图用于比较结构形态，未调用单木分割结果。</p>
    </details>
  </div>
}
