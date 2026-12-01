/* AMAZ Restaurant — Local Server (LAN)
   Run on the office server PC:   node local-server.js
   Requires Node.js 18+ (no extra packages). Data is saved in ./amaz-data/
   Open from any phone/PC on the same Wi-Fi:  http://SERVER-IP:8090
   Powered by AMAZ ERP Solution */
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const PORT=process.env.PORT||8090;
const KEY=process.env.AMAZ_KEY||'amaz1234';           // change this, then use the same Key in Settings → Sync
const RL={};
const DIR=path.join(__dirname,'amaz-data');if(!fs.existsSync(DIR))fs.mkdirSync(DIR);
const COLLS=['users','categories','items','tables','orders','kotSt','ingredients','suppliers','purchases','supPay','stockAdj','customers','custPay','expenses','expHeads','dayClose','audit','roles','accounts','funds','parties','staff','attend','advances','salaries','loginHist','reserv','devices'];
function merge(A,R,now){A=A||{meta:{epoch:now}};A.meta=A.meta||{};if(!A.meta.epoch)A.meta.epoch=now;if(!R)return A;
 for(const c of COLLS){const m=new Map();(A[c]||[]).forEach(r=>m.set(r.id,r));(R[c]||[]).forEach(r=>{const x=m.get(r.id);if(!x||(r.u||0)>(x.u||0)){r._s=now;m.set(r.id,r)}});A[c]=[...m.values()]}
 if(R.settings&&(R.settings.u||0)>((A.settings||{}).u||-1)){A.settings=Object.assign(A.settings||{},R.settings);A.settings._s=now}
 A.counters=A.counters||{};const rc=R.counters||{};for(const k in rc)if(typeof rc[k]==='number'&&rc[k]>(A.counters[k]||0))A.counters[k]=rc[k];
 if(A.audit&&A.audit.length>3000){A.audit.sort((a,b)=>a.u-b.u);A.audit.splice(0,A.audit.length-3000)}return A}
function since(A,s){if(!A)return null;s=+s||0;if(!s)return A;const o={meta:A.meta,counters:A.counters};COLLS.forEach(c=>o[c]=(A[c]||[]).filter(r=>(r._s||0)>=s));if(A.settings&&(A.settings._s||0)>=s)o.settings=A.settings;return o}
const file=s=>path.join(DIR,String(s||'main').replace(/[^a-zA-Z0-9_-]/g,'')+'.json');
const read=s=>{try{return JSON.parse(fs.readFileSync(file(s),'utf8'))}catch(e){return null}};
function write(s,d){if(!fs.existsSync(DIR))fs.mkdirSync(DIR,{recursive:true});const f=file(s);fs.writeFileSync(f+'.tmp',JSON.stringify(d));fs.renameSync(f+'.tmp',f);
 const day=new Date().toISOString().slice(0,10),bk=path.join(DIR,'backup');if(!fs.existsSync(bk))fs.mkdirSync(bk);const bf=path.join(bk,path.basename(f,'.json')+'_'+day+'.json');if(!fs.existsSync(bf))fs.copyFileSync(f,bf)}
const send=(res,code,obj,type='application/json')=>{res.writeHead(code,{'Content-Type':type,'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type,x-key','Access-Control-Allow-Methods':'GET,POST,OPTIONS'});res.end(typeof obj==='string'||Buffer.isBuffer(obj)?obj:JSON.stringify(obj))};
http.createServer((req,res)=>{const u=new URL(req.url,'http://x');
 if(req.method==='OPTIONS')return send(res,204,'');
 const ST={'/':'index.html','/index.html':'index.html','/manifest.json':'manifest.json','/sw.js':'sw.js','/icon-192.png':'icon-192.png','/icon-512.png':'icon-512.png','/version.json':'version.json','/order.html':'order.html'},MT={html:'text/html; charset=utf-8',json:'application/manifest+json',js:'text/javascript',png:'image/png'};
 if(ST[u.pathname]){const h=path.join(__dirname,ST[u.pathname]);return fs.existsSync(h)?send(res,200,fs.readFileSync(h),MT[h.split('.').pop()]):send(res,404,'Not found','text/plain')}
 const body=cb=>{let b='';req.on('data',c=>{b+=c;if(b.length>3e7)req.destroy()});req.on('end',()=>{try{cb(JSON.parse(b||'{}'))}catch(e){send(res,400,{error:e.message})}})};
 const jf=(n,s)=>(fs.existsSync(DIR)||fs.mkdirSync(DIR,{recursive:true}),0)||path.join(DIR,n+'_'+String(s||'main').replace(/[^a-zA-Z0-9_-]/g,'')+'.json'),rj=f=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch(e){return null}},wj=(f,d)=>{fs.writeFileSync(f+'.tmp',JSON.stringify(d));fs.renameSync(f+'.tmp',f)};
 /* public: customer QR order page */
 if(u.pathname==='/api/menu'&&req.method==='GET')return send(res,200,{data:rj(jf('menu',u.searchParams.get('shop')))});
 if(u.pathname==='/api/order'&&req.method==='POST'){const ip=req.socket.remoteAddress||'';const now=Date.now();if(RL[ip]&&now-RL[ip]<15000)return send(res,429,{error:'Please wait a few seconds'});
  return body(j=>{const o=j.order||{};if(!o.id||!Array.isArray(o.lines)||!o.lines.length||JSON.stringify(o).length>20000)return send(res,400,{error:'Invalid order'});RL[ip]=now;if(Object.keys(RL).length>2000)for(const k in RL)if(now-RL[k]>60000)delete RL[k];
   const f=jf('inbox',j.shop),ib=rj(f)||[];if(ib.length>=300)return send(res,503,{error:'Too many pending orders'});if(!ib.some(x=>x.id===o.id))ib.push(Object.assign(o,{ip,rcv:new Date().toISOString()}));wj(f,ib);console.log(' New online order',o.id,o.t||'takeaway');send(res,200,{ok:true})})}
 if(u.pathname.startsWith('/api/')){if(req.headers['x-key']!==KEY)return send(res,401,{error:'Wrong key'});
  if(u.pathname==='/api/menu'&&req.method==='POST')return body(j=>{wj(jf('menu',j.shop),j.menu);send(res,200,{ok:true})});
  if(u.pathname==='/api/inbox')return send(res,200,{data:rj(jf('inbox',u.searchParams.get('shop')))||[]});
  if(u.pathname==='/api/ack'&&req.method==='POST')return body(j=>{const f=jf('inbox',j.shop),ids=j.ids||[];wj(f,(rj(f)||[]).filter(x=>!ids.includes(x.id)));send(res,200,{ok:true})});
  if(u.pathname==='/api/pull'){const now=Date.now(),D=read(u.searchParams.get('shop'));return send(res,200,{data:since(D,u.searchParams.get('since')),now,epoch:D&&D.meta&&D.meta.epoch||0})}
  if(u.pathname==='/api/push'&&req.method==='POST'){let b='';req.on('data',c=>b+=c);req.on('end',()=>{try{const j=JSON.parse(b),now=Date.now();const m=merge(read(j.shop),j.data,now);write(j.shop,m);send(res,200,j.delta?{ok:true,now,epoch:m.meta.epoch}:{ok:true,data:m,now,epoch:m.meta.epoch})}catch(e){send(res,400,{error:e.message})}});return}}
 send(res,404,{error:'Not found'})}).listen(PORT,'0.0.0.0',()=>{
 const ips=Object.values(os.networkInterfaces()).flat().filter(i=>i&&i.family==='IPv4'&&!i.internal).map(i=>i.address);
 console.log('\n AMAZ Restaurant Local Server is running');ips.forEach(ip=>console.log('   Open / Sync URL : http://'+ip+':'+PORT));ips.forEach(ip=>console.log('   QR order page   : http://'+ip+':'+PORT+'/order.html'));console.log('   Key            : '+KEY+'\n   Data folder    : '+DIR+'\n   Keep this window open. Powered by AMAZ ERP Solution\n')});
