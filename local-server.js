/* AMAZ Restaurant — Local Server (LAN)
   Run on the office server PC:   node local-server.js
   Requires Node.js 18+ (no extra packages). Data is saved in ./amaz-data/
   Open from any phone/PC on the same Wi-Fi:  http://SERVER-IP:8090
   Powered by AMAZ ERP Solution */
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const PORT=process.env.PORT||8090;
const KEY=process.env.AMAZ_KEY||'amaz1234';           // change this, then use the same Key in Settings → Sync
const DIR=path.join(__dirname,'amaz-data');if(!fs.existsSync(DIR))fs.mkdirSync(DIR);
const COLLS=['users','categories','items','tables','orders','kotSt','ingredients','suppliers','purchases','supPay','stockAdj','customers','custPay','expenses','expHeads','dayClose','audit','roles','accounts','funds','parties','staff','attend','advances','salaries','loginHist','reserv','devices'];
function merge(A,R){if(!A)return R;if(!R)return A;
 for(const c of COLLS){const m=new Map();(A[c]||[]).forEach(r=>m.set(r.id,r));(R[c]||[]).forEach(r=>{const x=m.get(r.id);if(!x||(r.u||0)>(x.u||0))m.set(r.id,r)});A[c]=[...m.values()]}
 if(R.settings&&(R.settings.u||0)>((A.settings||{}).u||0))A.settings=Object.assign(A.settings||{},R.settings);
 A.counters=A.counters||{};const rc=R.counters||{};for(const k in rc)if(typeof rc[k]==='number')A.counters[k]=Math.max(A.counters[k]||0,rc[k]);
 if(A.audit&&A.audit.length>3000){A.audit.sort((a,b)=>a.u-b.u);A.audit.splice(0,A.audit.length-3000)}return A}
const file=s=>path.join(DIR,String(s||'main').replace(/[^a-zA-Z0-9_-]/g,'')+'.json');
const read=s=>{try{return JSON.parse(fs.readFileSync(file(s),'utf8'))}catch(e){return null}};
function write(s,d){const f=file(s);fs.writeFileSync(f+'.tmp',JSON.stringify(d));fs.renameSync(f+'.tmp',f);
 const day=new Date().toISOString().slice(0,10),bk=path.join(DIR,'backup');if(!fs.existsSync(bk))fs.mkdirSync(bk);const bf=path.join(bk,path.basename(f,'.json')+'_'+day+'.json');if(!fs.existsSync(bf))fs.copyFileSync(f,bf)}
const send=(res,code,obj,type='application/json')=>{res.writeHead(code,{'Content-Type':type,'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type,x-key','Access-Control-Allow-Methods':'GET,POST,OPTIONS'});res.end(typeof obj==='string'||Buffer.isBuffer(obj)?obj:JSON.stringify(obj))};
http.createServer((req,res)=>{const u=new URL(req.url,'http://x');
 if(req.method==='OPTIONS')return send(res,204,'');
 const ST={'/':'index.html','/index.html':'index.html','/manifest.json':'manifest.json','/sw.js':'sw.js','/icon-192.png':'icon-192.png','/icon-512.png':'icon-512.png','/version.json':'version.json'},MT={html:'text/html; charset=utf-8',json:'application/manifest+json',js:'text/javascript',png:'image/png'};
 if(ST[u.pathname]){const h=path.join(__dirname,ST[u.pathname]);return fs.existsSync(h)?send(res,200,fs.readFileSync(h),MT[h.split('.').pop()]):send(res,404,'Not found','text/plain')}
 if(u.pathname.startsWith('/api/')){if(req.headers['x-key']!==KEY)return send(res,401,{error:'Wrong key'});
  if(u.pathname==='/api/pull')return send(res,200,{data:read(u.searchParams.get('shop'))});
  if(u.pathname==='/api/push'&&req.method==='POST'){let b='';req.on('data',c=>b+=c);req.on('end',()=>{try{const j=JSON.parse(b);const m=merge(read(j.shop),j.data);write(j.shop,m);send(res,200,{ok:true,data:m})}catch(e){send(res,400,{error:e.message})}});return}}
 send(res,404,{error:'Not found'})}).listen(PORT,'0.0.0.0',()=>{
 const ips=Object.values(os.networkInterfaces()).flat().filter(i=>i&&i.family==='IPv4'&&!i.internal).map(i=>i.address);
 console.log('\n AMAZ Restaurant Local Server is running');ips.forEach(ip=>console.log('   Open / Sync URL : http://'+ip+':'+PORT));console.log('   Key            : '+KEY+'\n   Data folder    : '+DIR+'\n   Keep this window open. Powered by AMAZ ERP Solution\n')});
