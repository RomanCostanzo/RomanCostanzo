// Static server for local checks. Usage: node qa/tools/serve.js [root] [port]
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib');
const T={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json','.xml':'application/xml','.txt':'text/plain; charset=utf-8','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
function serve(root,port=0){root=path.resolve(root);
 // the rules for every page (/*) in _headers are sent here too, so the tests run under them
 const H={},hf=path.join(root,'_headers');if(fs.existsSync(hf)&&!/INLINE_HASH/.test(fs.readFileSync(hf,'utf8')))for(const l of(fs.readFileSync(hf,'utf8').split(/^\/\*\n/m)[1]||'').split(/^\//m)[0].split('\n')){const m=/^\s+([\w-]+): (.+)$/.exec(l);if(m)H[m[1].toLowerCase()]=m[2]}
 const s=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';
  const f=path.join(root,p);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('404')}
  const ext=path.extname(f),b=fs.readFileSync(f),h={...H,'content-type':T[ext]||'application/octet-stream','cache-control':ext==='.html'?'no-cache':'public, max-age=31536000'};
  if(/\.(html|css|js|svg|json|xml|txt)$/.test(ext)&&/gzip/.test(q.headers['accept-encoding']||'')){h['content-encoding']='gzip';r.writeHead(200,h);return r.end(zlib.gzipSync(b,{level:9}))}
  const m=/bytes=(\d+)-(\d*)/.exec(q.headers.range||'');if(m){const a=+m[1],z=m[2]?+m[2]:b.length-1;h['content-range']=`bytes ${a}-${z}/${b.length}`;h['accept-ranges']='bytes';r.writeHead(206,h);return r.end(b.subarray(a,z+1))}
  r.writeHead(200,h);r.end(b)});
 return new Promise(k=>s.listen(port,'127.0.0.1',()=>k({url:`http://127.0.0.1:${s.address().port}/`,close:()=>s.close()})))}
module.exports={serve};
if(require.main===module)serve(process.argv[2]||'.',+(process.argv[3]||8080)).then(s=>console.log(s.url));
