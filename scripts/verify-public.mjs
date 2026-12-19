import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
const root=path.resolve("dist");
const base=process.env.BASE_URL||"/";
const files=[];
function walk(directory){for(const entry of fs.readdirSync(directory,{withFileTypes:true})){const full=path.join(directory,entry.name);if(entry.isDirectory())walk(full);else files.push(full)}}
walk(root);const errors=[];
// Forest assets are a fixed set of derived grids and rendered profiles.
// Ignored local files in public/ would otherwise be copied by Astro too.
const forest=path.join(root,"forest");
const allowed=new Set(["index.html","sections-hand.png","sections-air.png","sections-both.png"]);
for(let i=1;i<=10;i++)allowed.add('TTZ-'+i+'.json');
for(const name of fs.readdirSync(forest)){
  if(!allowed.delete(name))errors.push('Unexpected forest asset: '+name);
  if(!name.endsWith('.json'))continue;
  const grid=JSON.parse(fs.readFileSync(path.join(forest,name),"utf8"));
  if(Object.keys(grid).sort().join()!=="elev,hist,north,occupancy,pointsH,pointsU,residual,slope")errors.push(name+': unexpected grid fields');
  for(const key of ["elev","residual","slope","hist"]){
    const profile=key==="hist";
    if(grid[key].length!==(profile?2:40)||grid[key].some(row=>row.length!==(profile?32:40)||row.some(x=>!Number.isFinite(x)||Math.abs(x)>3000)))errors.push(name+': invalid relative grid');
  }
  if(grid.occupancy.length!==2)errors.push(name+': expected two occupancy masks');
  for(const [i,text] of grid.occupancy.entries()){
    const mask=Buffer.from(text,'base64');
    let count=0;
    for(let byte of mask)while(byte){byte&=byte-1;count++}
    if(mask.length!==102400||mask.toString('base64')!==text||count!==(i?grid.pointsU:grid.pointsH))errors.push(name+': invalid occupancy mask');
  }
}
if(allowed.size)errors.push('Missing forest assets: '+Array.from(allowed).join());
for(const file of files)if(/\.(las|laz|e57|pcd|ply|gpkg|shp|tiff?|npy|npz|xlsx?|bin|csv|zip|sqlite3?|db|parquet|docx?|pdf|tsv|gpx|geojson|7z|rar|log|sql|jsonl)$/i.test(file))errors.push(file+': unapproved survey or archive format');
for(const file of files){if(!/\.(html|json|js|css|xml)$/.test(file))continue;const text=fs.readFileSync(file,"utf8");if(/[A-Z]:[\\/](?:Users|DBS)/i.test(text))errors.push(`${file}: local absolute path`);if(/fonts\.googleapis\.com|unpkg\.com|cdn\.jsdelivr\.net|maptiler/i.test(text))errors.push(`${file}: prohibited external dependency`);if(file.endsWith(".json")&&/"(?:long|lat|longitude|latitude)"\s*:/i.test(text))errors.push(`${file}: coordinate key`);
 if(file.endsWith(".html")){for(const match of text.matchAll(/<img\b[^>]*>/g)){if(!/\salt="[^"]+"/.test(match[0]))errors.push(`${file}: image missing alt`)}for(const match of text.matchAll(/href="(\/[^"]*)"/g)){const href=match[1];if(href.startsWith("//")||!href.startsWith(base))continue;const route=href.slice(base.length).split(/[?#]/)[0];if(!route)continue;const target=path.join(root,route);if(!fs.existsSync(target)&&!fs.existsSync(path.join(target,"index.html")))errors.push(`${file}: broken ${href}`)}}}
const home=fs.readFileSync(path.join(root,"index.html"),"utf8");let initialBytes=0;for(const match of home.matchAll(/<script[^>]+src="([^"]+)"/g)){const source=match[1];const relativeSource=source.startsWith(base)?source.slice(base.length):source.replace(/^\//,"");const local=path.join(root,relativeSource);if(fs.existsSync(local))initialBytes+=zlib.gzipSync(fs.readFileSync(local)).length}if(initialBytes>150*1024)errors.push(`Home initial JS ${initialBytes} bytes exceeds 150KB gzip`);
if(errors.length){console.error(errors.join("\n"));process.exit(1)}console.log(`Public verification passed: ${files.length} files; home initial JS ${Math.round(initialBytes/1024)}KB gzip.`);
