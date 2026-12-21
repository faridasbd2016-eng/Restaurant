/* AMAZ Restaurant — Local Server (LAN)  ·  v2.7 (secure)
   Run on the office server PC:   node local-server.js
   Requires Node.js 18+ (no extra packages). Data is saved in ./amaz-data/
   Open from any phone/PC on the same Wi-Fi:  http://SERVER-IP:8090
   KEY: first run creates a strong random key in amaz-data/key.txt (shown in this window).
        To use your own: edit amaz-data/key.txt (min 10 characters) or start with  AMAZ_KEY=yourkey node local-server.js
   Security: wrong key 10× from one PC → that PC blocked 15 min · QR order rate-limit + table token ·
             daily backup in amaz-data/backup (kept 30 days)
   Powered by AMAZ ERP Solution */
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto');
const PORT=process.env.PORT||8090,VER=28,MAXB=3e7;
const DIR=path.join(__dirname,'amaz-data');if(!fs.existsSync(DIR))fs.mkdirSync(DIR);
const KF=path.join(DIR,'key.txt');
function loadKey(){if(process.env.AMAZ_KEY)return process.env.AMAZ_KEY.trim();try{const k=fs.readFileSync(KF,'utf8').trim();if(k)return k}catch(e){}
 /* existing v2.6 installation (data already here, no key file): keep the old key so devices keep syncing — but warn */
 if(fs.readdirSync(DIR).some(f=>/^(?!menu_|inbox_)[\w-]+\.json$/.test(f))){fs.writeFileSync(KF,'amaz1234');return 'amaz1234'}
 const k='AMZ-'+crypto.randomBytes(9).toString('base64').replace(/[+/=]/g,'').slice(0,12);fs.writeFileSync(KF,k);return k}
/* Machine ID of this server PC (for the license lock) — 16 letters/numbers, same style as AMAZ Diagnostic: XXXX-XXXX-XXXX-XXXX */
const MID=(()=>{const h=crypto.createHash('sha256').update('AMAZ-MID|'+os.hostname()+'|'+Object.values(os.networkInterfaces()).flat().filter(i=>i&&!i.internal&&i.mac&&i.mac!=='00:00:00:00:00:00').map(i=>i.mac).sort().join(',')+'|'+os.platform()).digest('hex'),A='0123456789ABCDEFGHJKMNPQRSTVWXYZ';let b=0,a=0,o='';for(let i=0;i+1<h.length&&o.length<16;i+=2){a=((a<<8)|parseInt(h.substr(i,2),16))&0xffffff;b+=8;while(b>=5&&o.length<16){o+=A[(a>>(b-5))&31];b-=5}}return o.match(/.{4}/g).join('-')})();
try{fs.writeFileSync(path.join(__dirname,'MACHINE_ID.txt'),'AMAZ Restaurant Local Server — Machine ID: '+MID+'\r\nPut this in the License Generator → "Server Machine ID" to lock the license to this computer.\r\n')}catch(e){}
const KEY=loadKey(),WEAK=!KEY||KEY==='amaz1234'||KEY.length<10;
const RL={},FAIL={},OG={};
const COLLS=['users','categories','items','tables','orders','kotSt','ingredients','suppliers','purchases','supPay','stockAdj','customers','custPay','expenses','expHeads','dayClose','audit','roles','accounts','funds','parties','staff','attend','advances','salaries','loginHist','reserv','devices','tickets'];
function merge(A,R,now){A=A||{meta:{epoch:now}};A.meta=A.meta||{};if(!A.meta.epoch)A.meta.epoch=now;if(!R)return A;
 for(const c of COLLS){const m=new Map();(A[c]||[]).forEach(r=>m.set(r.id,r));(R[c]||[]).forEach(r=>{if(!r||!r.id)return;const x=m.get(r.id);if(!x||(r.u||0)>(x.u||0)){r._s=now;m.set(r.id,r)}});A[c]=[...m.values()]}
 if(R.settings&&(R.settings.u||0)>((A.settings||{}).u||-1)){A.settings=Object.assign(A.settings||{},R.settings);A.settings._s=now}
 A.counters=A.counters||{};const rc=R.counters||{};for(const k in rc)if(typeof rc[k]==='number'&&rc[k]>(A.counters[k]||0))A.counters[k]=rc[k];
 if(A.audit&&A.audit.length>3000){A.audit.sort((a,b)=>a.u-b.u);A.audit.splice(0,A.audit.length-3000)}return A}
function since(A,s){if(!A)return null;s=+s||0;if(!s)return A;const o={meta:A.meta,counters:A.counters};COLLS.forEach(c=>o[c]=(A[c]||[]).filter(r=>(r._s||0)>=s));if(A.settings&&(A.settings._s||0)>=s)o.settings=A.settings;return o}
const cl=s=>String(s||'main').replace(/[^a-zA-Z0-9_-]/g,'');
const file=s=>path.join(DIR,cl(s)+'.json');
const read=s=>{try{return JSON.parse(fs.readFileSync(file(s),'utf8'))}catch(e){return null}};
const BK=path.join(DIR,'backup');
function write(s,d){if(!fs.existsSync(DIR))fs.mkdirSync(DIR,{recursive:true});const f=file(s);fs.writeFileSync(f+'.tmp',JSON.stringify(d));fs.renameSync(f+'.tmp',f);
 const day=new Date().toISOString().slice(0,10);if(!fs.existsSync(BK))fs.mkdirSync(BK);const bf=path.join(BK,cl(s)+'_'+day+'.json');
 if(!fs.existsSync(bf)){fs.copyFileSync(f,bf);const lim=Date.now()-31*864e5;for(const x of fs.readdirSync(BK)){try{const p=path.join(BK,x);if(fs.statSync(p).mtimeMs<lim)fs.unlinkSync(p)}catch(e){}}}}
function snaps(s){if(!fs.existsSync(BK))return[];const pre=cl(s)+'_';return fs.readdirSync(BK).filter(x=>x.startsWith(pre)&&/_\d{4}-\d\d-\d\d\.json$/.test(x)).map(x=>{const st=fs.statSync(path.join(BK,x));return{day:x.slice(pre.length,-5),at:st.mtime.toISOString(),size:st.size}})}
const tok=v=>crypto.createHmac('sha256',KEY).update(v).digest('hex').slice(0,16);
const send=(res,code,obj,type='application/json')=>{res.writeHead(code,{'Content-Type':type,'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type,x-key','Access-Control-Allow-Methods':'GET,POST,OPTIONS'});res.end(typeof obj==='string'||Buffer.isBuffer(obj)?obj:JSON.stringify(obj))};
http.createServer((req,res)=>{const u=new URL(req.url,'http://x'),ip=req.socket.remoteAddress||'',now=Date.now();
 if(req.method==='OPTIONS')return send(res,204,'');
 const ST={'/':'index.html','/index.html':'index.html','/manifest.json':'manifest.json','/sw.js':'sw.js','/icon-192.png':'icon-192.png','/icon-512.png':'icon-512.png','/icon-maskable-192.png':'icon-maskable-192.png','/icon-maskable-512.png':'icon-maskable-512.png','/version.json':'version.json','/order.html':'order.html'},MT={html:'text/html; charset=utf-8',json:'application/manifest+json',js:'text/javascript',png:'image/png'};
 if(ST[u.pathname]){const h=path.join(__dirname,ST[u.pathname]);return fs.existsSync(h)?send(res,200,fs.readFileSync(h),MT[h.split('.').pop()]):send(res,404,'Not found','text/plain')}
 const lim=u.pathname==='/api/order'?20000:MAXB;
 if(+req.headers['content-length']>lim){send(res,413,{error:'Too large'});return req.destroy()}
 const body=cb=>{const ch=[];let n=0;req.on('data',c=>{n+=c.length;if(n>lim){send(res,413,{error:'Too large'});req.destroy()}else ch.push(c)});req.on('end',()=>{if(n>lim)return;let j;try{j=JSON.parse(Buffer.concat(ch).toString('utf8')||'{}')}catch(e){return send(res,400,{error:'Bad JSON'})}try{cb(j)}catch(e){send(res,500,{error:e.message})}})};
 const jf=(n,s)=>(fs.existsSync(DIR)||fs.mkdirSync(DIR,{recursive:true}),0)||path.join(DIR,n+'_'+cl(s)+'.json'),rj=f=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch(e){return null}},wj=(f,d)=>{fs.writeFileSync(f+'.tmp',JSON.stringify(d));fs.renameSync(f+'.tmp',f)};
 /* public: customer QR order page */
 if(u.pathname==='/api/menu'&&req.method==='GET')return send(res,200,{data:rj(jf('menu',u.searchParams.get('shop')))});
 if(u.pathname==='/api/order'&&req.method==='POST'){if(RL[ip]&&now-RL[ip]<15000)return send(res,429,{error:'Please wait a few seconds'});
  return body(j=>{const o=j.order||{};if(!o.id||!/^[\w-]{1,40}$/.test(String(o.id))||!Array.isArray(o.lines)||!o.lines.length||o.lines.length>60)return send(res,400,{error:'Invalid order'});
   const sh=cl(j.shop),menu=rj(jf('menu',j.shop));if(!menu)return send(res,404,{error:'Shop not found'});if(menu.open===false)return send(res,403,{error:'Online ordering is closed now'});
   const t=String(o.t||'').slice(0,40),ok=!!o.k&&String(o.k)===tok(sh+'|'+t);if(menu.strict&&!ok)return send(res,403,{error:'Please scan the QR code on your table again'});
   const g=(OG[sh]||[]).filter(x=>now-x<600e3);if(g.length>=60)return send(res,429,{error:'Too many orders right now — please call the waiter'});g.push(now);OG[sh]=g;
   RL[ip]=now;if(Object.keys(RL).length>2000)for(const k in RL)if(now-RL[k]>60000)delete RL[k];
   const f=jf('inbox',j.shop),ib=rj(f)||[];if(ib.length>=300)return send(res,503,{error:'Too many pending orders'});if(!ib.some(x=>x.id===o.id)){o.t=t;o.vk=ok?1:0;delete o.k;ib.push(Object.assign(o,{ip,rcv:new Date().toISOString()}))}wj(f,ib);console.log(' New online order',o.id,t||'takeaway',ok?'':'(unverified)');send(res,200,{ok:true})})}
 if(u.pathname.startsWith('/api/')){
  const fl=FAIL[ip];if(fl&&fl.until>now)return send(res,429,{error:'Too many wrong keys from this device — try again after '+Math.ceil((fl.until-now)/60000)+' min'});
  if(req.headers['x-key']!==KEY){const r=FAIL[ip]=fl&&now-fl.t<900e3?fl:{n:0,t:now,until:0};r.n++;if(r.n>=10){r.until=now+900e3;r.n=0;console.log(' ⚠ Blocked',ip,'for 15 min (wrong key 10 times)')}return setTimeout(()=>send(res,401,{error:'Wrong key'}),800)}
  delete FAIL[ip];
  if(u.pathname==='/api/menu'&&req.method==='POST')return body(j=>{wj(jf('menu',j.shop),j.menu);send(res,200,{ok:true})});
  if(u.pathname==='/api/inbox')return send(res,200,{data:rj(jf('inbox',u.searchParams.get('shop')))||[]});
  if(u.pathname==='/api/ack'&&req.method==='POST')return body(j=>{const f=jf('inbox',j.shop),ids=j.ids||[];wj(f,(rj(f)||[]).filter(x=>!ids.includes(x.id)));send(res,200,{ok:true})});
  if(u.pathname==='/api/snaps')return send(res,200,{data:snaps(u.searchParams.get('shop'))});
  if(u.pathname==='/api/snap'){const d=String(u.searchParams.get('day')||'').replace(/[^0-9-]/g,'');return send(res,200,{data:rj(path.join(BK,cl(u.searchParams.get('shop'))+'_'+d+'.json'))})}
  if(u.pathname==='/api/pull'){const D=read(u.searchParams.get('shop'));return send(res,200,{data:since(D,u.searchParams.get('since')),now,epoch:D&&D.meta&&D.meta.epoch||0,v:VER,weak:WEAK?1:0,mid:MID})}
  if(u.pathname==='/api/push'&&req.method==='POST')return body(j=>{const m=merge(read(j.shop),j.data,now);write(j.shop,m);send(res,200,j.delta?{ok:true,now,epoch:m.meta.epoch,v:VER}:{ok:true,data:m,now,epoch:m.meta.epoch,v:VER})})}
 send(res,404,{error:'Not found'})}).listen(PORT,'0.0.0.0',()=>{
 const ips=Object.values(os.networkInterfaces()).flat().filter(i=>i&&i.family==='IPv4'&&!i.internal).map(i=>i.address);
 console.log('\n AMAZ Restaurant Local Server v2.8 is running');ips.forEach(ip=>console.log('   Open / Sync URL : http://'+ip+':'+PORT));ips.forEach(ip=>console.log('   QR order page   : http://'+ip+':'+PORT+'/order.html'));
 console.log('   Key            : '+KEY+'   (saved in '+KF+')\n   Machine ID     : '+MID+'   (for the license)\n   Data folder    : '+DIR+'\n   Keep this window open. Powered by AMAZ ERP Solution\n');
 if(WEAK)console.log(' ⚠⚠ WARNING: the key is the old default / too short. Anyone on your Wi-Fi can read your data.\n    Put a new key (min 10 characters) in '+KF+', restart this server, then enter the same key on every device.\n')});
