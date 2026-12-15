import {useEffect,useRef,useState} from 'react';
import type {PlotInfo,Grid} from './ForestExplorer';

const rad=Math.PI/180;
const palettes=[
  ['#358485','#65ae80','#c0cc75','#ecc26d','#fff0cb'],
  ['#327879','#7aaf85','#cab568','#da8242','#ad4539'],
  ['#36699b','#74b5c9','#fff6df','#db985b','#993f28']
];
function color(scale:string[],v:number){
  const n=Math.min(3.999,Math.max(0,v*4)),k=Math.floor(n);
  return 'rgb('+[1,3,5].map(i=>{
    const a=parseInt(scale[k].slice(i,i+2),16),b=parseInt(scale[k+1].slice(i,i+2),16);
    return Math.round(a+(b-a)*(n-k));
  }).join(',')+')';
}
type Camera={yaw:number, tilt:number, zoom:number};
function gridCenters(grid:Grid){
  const out=new Int16Array(4*(grid.pointsH+grid.pointsU));
  let offset=0;
  for(const [source,encoded] of grid.occupancy.entries()){
    const mask=atob(encoded);
    if(mask.length!==80*80*16)throw Error('Invalid voxel grid');
    for(let i=0;i<mask.length;i++){
      const bits=mask.charCodeAt(i);
      if(!bits)continue;
      const x=Math.floor(i/1280),y=(i>>4)%80;
      const z=grid.elev[39-(y>>1)][x>>1];
      for(let b=0;b<8;b++){
        if(!(bits&(128>>b)))continue;
        const h=25*((i%16)*8+b)+13;
        out[offset++]=25*x-987;out[offset++]=25*y-987;
        out[offset++]=z+h;out[offset++]=h;
      }
    }
    if(offset!==4*(grid.pointsH+(source?grid.pointsU:0)))throw Error('Invalid cell count');
  }
  return out;
}
function render(canvas:HTMLCanvasElement, plot:PlotInfo, grid:Grid, data:Int16Array|null,cam:Camera,layer:number,source:number,cut:number){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=w*dpr;canvas.height=h*dpr;
  const ctx=canvas.getContext('2d')!;ctx.scale(dpr,dpr);
  const c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),t=Math.sin(cam.tilt),v=Math.cos(cam.tilt);
  const terrain=data===null;
  let zmin=Infinity,zmax=-Infinity;
  const z=grid.elev;
  if(data)for(let i=2;i<data.length;i+=4){zmin=Math.min(zmin,data[i]/100);zmax=Math.max(zmax,data[i]/100)}
  else {zmin=Math.min(...z.flat())/100;zmax=Math.max(...z.flat())/100}
  const center=(zmax+zmin)/2, span=20*(Math.abs(c)+Math.abs(s));
  const size=cam.zoom*Math.min((w-38)/span,(h-46)/(span*t+v*(zmax-zmin)));
  function pr(x:number,y:number,z:number){
    return [w/2+size*(x*c+y*s),h/2-size*((-x*s+y*c)*t+(z-center)*v)] as const;
  }
  function line(points:ReadonlyArray<readonly [number,number]>,stroke:string,width=1){
    ctx.beginPath();for(const xy of points)ctx.lineTo(...xy);
    ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
  }
  if(data){
    const width=canvas.width,height=canvas.height;
    const im=ctx.createImageData(width,height),depth=new Float32Array(width*height).fill(-1000);
    const pixels=new Uint32Array(im.data.buffer);
    for(let i=0;i<data.length;i+=4){
      const air=i>=grid.pointsH*4;
      if((source===1&&air)||(source===2&&!air))continue;
      const x=data[i]/100,y=data[i+1]/100,Z=data[i+2]/100,H=data[i+3]/100;
      if(H>cut)continue;
      const a=Math.round((w/2+size*(x*c+y*s))*dpr);
      const b=Math.round((h/2-size*((-x*s+y*c)*t+(Z-center)*v))*dpr);
      const r=Math.round(dpr*(air?2.35:1.8));
      if(a<0||b<0||a>=width-r||b>=height-r)continue;
      const D=(Z-center)*t-(-x*s+y*c)*v;
      const k=Math.min(1,H/25);
      const rgba=layer===1?(air?0xff76c9ff:0xffcdd777):0xff000000|((135-35*k)<<16)|((182+39*k)<<8)|(50+204*k);
      for(let dy=0;dy<r;dy++)for(let dx=0;dx<r;dx++){
        const idx=(b+dy)*width+a+dx;if(D<depth[idx])continue;
        depth[idx]=D;pixels[idx]=rgba;
      }
    }
    ctx.putImageData(im,0,0);
  }else{
    const vals=[grid.elev,grid.slope,grid.residual][layer];
    const pts=z.map((row,i)=>row.map((a,j)=>pr(j*.5-9.75,9.75-i*.5,a/100)));
    const cells=Array.from({length:39*39},(_,i)=>[Math.floor(i/39),i%39]);
    cells.sort(([i,j],[a,b])=>(i-a)*c+(j-b)*s);
    for(const [i,j] of cells){
      const q=(vals[i][j]+vals[i+1][j]+vals[i][j+1]+vals[i+1][j+1])/4;
      const fill=color(palettes[layer],layer===0?(q/100-zmin)/(zmax-zmin):layer===1?q/500:(q+200)/400);
      const p=[pts[i][j],pts[i][j+1],pts[i+1][j+1],pts[i+1][j],pts[i][j]];
      line(p,fill,1);ctx.fillStyle=fill;ctx.fill();line(p,'#19322c44',.5);
    }
  }
  const nx=cam.yaw-rad*grid.north;
  const length=Math.max(5,Math.min(size*5,w/4));
  ctx.font='12px system-ui';ctx.fillStyle='#ecf5ee';
  line([[20,h-22],[20+length,h-22]],'#e4f5ec',2);
  ctx.fillText((length/size).toFixed(1)+' m',20,h-30);
  const N=[w-42+20*Math.sin(nx),h-33-20*Math.cos(nx)*t] as const;
  line([[w-42,h-33],N],'#e1efe8',2);ctx.fillText('N',N[0]-4,N[1]-5);
  if(terrain){
    ctx.fillText(['低 → 高','0° → 50°','−2 m → +2 m'][layer],18,26);
    for(let i=0;i<112;i++){ctx.fillStyle=color(palettes[layer],i/111);ctx.fillRect(18+i,36,1.5,6)}
    ctx.fillStyle='#f9e5b4';ctx.fillText('下坡 · '+plot.direction+' '+plot.aspect.toFixed(1)+'°',w-131,26);
  }
}

export default function Scene({plot,grid,terrain}:{plot:PlotInfo;grid:Grid;terrain:boolean}){
  const ref=useRef<HTMLCanvasElement>(null);
  const camera=useRef<Camera>({yaw:-.6,tilt:terrain?.67:.28,zoom:1});
  const [cloud,setCloud]=useState<Int16Array|null>(null);
  const [err,setErr]=useState(false);
  const [layer,setLayer]=useState(0),[source,setSource]=useState(0),[cut,setCut]=useState(32);
  useEffect(()=>{
    if(terrain)return;
    try{setCloud(gridCenters(grid))}catch{setErr(true)}
  },[plot.id,terrain,grid]);
  const refresh=useRef(()=>{});
  useEffect(()=>{
    const el=ref.current!;let frame=0;
    function draw(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(terrain||cloud)render(el,plot,grid,cloud,camera.current,layer,source,cut)})}
    refresh.current=draw;const obs=new ResizeObserver(draw);obs.observe(el);draw();
    return ()=>{obs.disconnect();cancelAnimationFrame(frame)};
  },[terrain,plot,grid,layer,source,cut,cloud]);
  const drag=useRef<number[]|null>(null);
  function view(i:number){
    camera.current={yaw:i===1?rad*grid.north:i===2?0:-.6,tilt:i===1?Math.PI/2:i===2?0:terrain?.67:.28,zoom:1};
    refresh.current();
  }
  function zoom(n:number){camera.current.zoom=Math.min(4,Math.max(.6,camera.current.zoom*n));refresh.current()}
  return <div className="forest-scene">
    <div className="forest-tools">{['立体','北向俯视','侧视'].map((x,i)=><button key={x} onClick={()=>view(i)}>{x}</button>)}
      <button aria-label="放大" onClick={()=>zoom(1.2)}>＋</button><button aria-label="缩小" onClick={()=>zoom(1/1.2)}>−</button>
      <select aria-label="着色指标" value={layer} onChange={e=>setLayer(+e.target.value)}>
      {(terrain?['地面高程','局部坡度','去趋势起伏']:['离地高度','数据来源']).map((x,i)=><option value={i} key={x}>{x}</option>)}</select>
    </div>
    <canvas ref={ref} aria-label={plot.id+(terrain?' 立体地形':' 双源点云')} onDoubleClick={()=>view(0)}
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current=[e.clientX,e.clientY]}}
      onPointerMove={e=>{if(!drag.current)return;const c=camera.current;c.yaw-=(e.clientX-drag.current[0])*.01;c.tilt=Math.max(0,Math.min(Math.PI/2,c.tilt+(e.clientY-drag.current[1])*.009));drag.current=[e.clientX,e.clientY];refresh.current()}}
      onLostPointerCapture={()=>drag.current=null}/>
    {!terrain&&!cloud&&<p role="status">{err?'点云加载失败，请刷新重试。':'正在加载样地点云…'}</p>}
    {terrain?<div className="forest-tools">拖动旋转 · 双击复位　｜　水平边长 20 m，垂直比例 1∶1</div>:<div className="forest-tools">
      <select aria-label="点云来源" value={source} onChange={e=>setSource(+e.target.value)}><option value="0">双源叠加</option><option value="1">手持雷达</option><option value="2">无人机</option></select>
      <span>{layer?'青 · 手持　金 · 无人机':'青 · 低　金 · 高'}</span>
      <label>高度上限 {cut} m <input type="range" min="1" max="32" value={cut} onChange={e=>setCut(+e.target.value)}/></label>
    </div>}
  </div>
}
