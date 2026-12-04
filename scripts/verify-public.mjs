import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
const root=path.resolve("dist");
const base=process.env.BASE_URL||"/";
const files=[];
function walk(directory){for(const entry of fs.readdirSync(directory,{withFileTypes:true})){const full=path.join(directory,entry.name);if(entry.isDirectory())walk(full);else files.push(full)}}
walk(root);const errors=[];
for(const file of files){if(!/\.(html|json|js|css|xml)$/.test(file))continue;const text=fs.readFileSync(file,"utf8");if(/[A-Z]:[\\/](?:Users|DBS)/i.test(text))errors.push(`${file}: local absolute path`);if(/fonts\.googleapis\.com|unpkg\.com|cdn\.jsdelivr\.net|maptiler/i.test(text))errors.push(`${file}: prohibited external dependency`);if(file.endsWith(".json")&&/"(?:long|lat|longitude|latitude)"\s*:/i.test(text))errors.push(`${file}: coordinate key`);
 if(file.endsWith(".html")){for(const match of text.matchAll(/<img\b[^>]*>/g)){if(!/\salt="[^"]+"/.test(match[0]))errors.push(`${file}: image missing alt`)}for(const match of text.matchAll(/href="(\/[^"]*)"/g)){const href=match[1];if(href.startsWith("//")||!href.startsWith(base))continue;const route=href.slice(base.length).split(/[?#]/)[0];if(!route)continue;const target=path.join(root,route);if(!fs.existsSync(target)&&!fs.existsSync(path.join(target,"index.html")))errors.push(`${file}: broken ${href}`)}}}
const home=fs.readFileSync(path.join(root,"index.html"),"utf8");let initialBytes=0;for(const match of home.matchAll(/<script[^>]+src="([^"]+)"/g)){const source=match[1];const relativeSource=source.startsWith(base)?source.slice(base.length):source.replace(/^\//,"");const local=path.join(root,relativeSource);if(fs.existsSync(local))initialBytes+=zlib.gzipSync(fs.readFileSync(local)).length}if(initialBytes>150*1024)errors.push(`Home initial JS ${initialBytes} bytes exceeds 150KB gzip`);
if(errors.length){console.error(errors.join("\n"));process.exit(1)}console.log(`Public verification passed: ${files.length} files; home initial JS ${Math.round(initialBytes/1024)}KB gzip.`);
