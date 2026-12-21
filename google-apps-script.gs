/* AMAZ Restaurant — Google Apps Script sync server  ·  v2.8 (secure · Cloud ID for license lock · support tickets)
   NEW SETUP
   1) script.google.com → New project → delete everything → paste this whole file
   2) Change KEY below to your own secret: min 10 characters, letters + numbers (e.g. Rest-9xK2-Dhaka-77)
      The script refuses to work with the old default "amaz1234".
   3) Deploy → New deployment → ⚙ Web app → Execute as: Me · Who has access: Anyone → Deploy → Allow access
   4) Software → Settings → Cloud & Sync → paste the Web App URL + the same KEY on EVERY device → Save & Sync Now
   UPDATING AN OLD (v2.6) SCRIPT — the URL stays the same:
   paste this file → set your KEY → Save → Deploy → Manage deployments → ✎ Edit → Version: New version → Deploy
   Security in this version: key only inside POST body (not in the URL) · wrong key = slow reply · default key blocked ·
   daily snapshot kept 30 days (Drive folder AMAZ_Restaurant_Data/snapshots) · QR order rate-limit + table token check
   Powered by AMAZ ERP Solution */
const KEY='CHANGE-ME';
const VER=28;
const COLLS=['users','categories','items','tables','orders','kotSt','ingredients','suppliers','purchases','supPay','stockAdj','customers','custPay','expenses','expHeads','dayClose','audit','roles','accounts','funds','parties','staff','attend','advances','salaries','loginHist','reserv','devices','tickets'];
function out(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
function folder(){const it=DriveApp.getFoldersByName('AMAZ_Restaurant_Data');return it.hasNext()?it.next():DriveApp.createFolder('AMAZ_Restaurant_Data')}
function cl(s){return String(s||'main').replace(/[^a-zA-Z0-9_-]/g,'')}
function fname(s){return 'amaz_restaurant_'+cl(s)+'.json'}
function rf(n,s){const it=folder().getFilesByName(n+'_'+cl(s)+'.json');return it.hasNext()?JSON.parse(it.next().getBlob().getDataAsString()):null}
function wf(n,s,d){const f=folder(),nm=n+'_'+cl(s)+'.json',it=f.getFilesByName(nm),t=JSON.stringify(d);if(it.hasNext())it.next().setContent(t);else f.createFile(nm,t,'application/json')}
function readD(s){const it=folder().getFilesByName(fname(s));return it.hasNext()?JSON.parse(it.next().getBlob().getDataAsString()):null}
function writeD(s,d){const f=folder(),it=f.getFilesByName(fname(s)),txt=JSON.stringify(d);if(it.hasNext())it.next().setContent(txt);else f.createFile(fname(s),txt,'application/json')}
function cid(){const pp=PropertiesService.getScriptProperties();let c=pp.getProperty('CID');if(!c){c='C-'+Utilities.getUuid().replace(/-/g,'').slice(0,10).toUpperCase();pp.setProperty('CID',c)}return c}
function weak(){return !KEY||KEY==='amaz1234'||KEY==='CHANGE-ME'||String(KEY).length<10}
function auth(k){if(weak())return out({error:'Server KEY is weak/default — open the Google Script, set a new KEY (min 10 characters) and deploy a New version',weak:1,v:VER});if(k!==KEY){Utilities.sleep(1500);return out({error:'Wrong key',v:VER})}return null}
function tok(v){return Utilities.computeHmacSha256Signature(v,KEY).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2)}).join('').slice(0,16)}
function snapDir(){const f=folder(),it=f.getFoldersByName('snapshots');return it.hasNext()?it.next():f.createFolder('snapshots')}
/* once a day: keep a copy of the shop data (30 days) */
function snapshot(s){const day=Utilities.formatDate(new Date(),'GMT','yyyy-MM-dd'),pp=PropertiesService.getScriptProperties(),k='snap_'+cl(s);if(pp.getProperty(k)===day)return;
 const it=folder().getFilesByName(fname(s));if(it.hasNext()){const sd=snapDir();sd.createFile('snap_'+cl(s)+'_'+day+'.json',it.next().getBlob().getDataAsString(),'application/json');
  const lim=Date.now()-31*864e5,all=sd.getFiles();while(all.hasNext()){const x=all.next();if(x.getDateCreated().getTime()<lim)x.setTrashed(true)}
  pp.setProperty(k,day)}}
function snaps(s){const pre='snap_'+cl(s)+'_',all=snapDir().getFiles(),r=[];while(all.hasNext()){const x=all.next(),n=x.getName();if(n.indexOf(pre)===0)r.push({day:n.slice(pre.length,-5),at:x.getDateCreated().toISOString(),size:x.getSize()})}return r}
function snap(s,day){const it=snapDir().getFilesByName('snap_'+cl(s)+'_'+String(day).replace(/[^0-9-]/g,'')+'.json');return it.hasNext()?JSON.parse(it.next().getBlob().getDataAsString()):null}
function merge(A,R,now){A=A||{meta:{epoch:now}};A.meta=A.meta||{};if(!A.meta.epoch)A.meta.epoch=now;if(!R)return A;
 COLLS.forEach(function(c){const m={};(A[c]||[]).forEach(function(r){m[r.id]=r});(R[c]||[]).forEach(function(r){if(!r||!r.id)return;const x=m[r.id];if(!x||(r.u||0)>(x.u||0)){r._s=now;m[r.id]=r}});A[c]=Object.keys(m).map(function(k){return m[k]})});
 if(R.settings&&(R.settings.u||0)>((A.settings||{}).u||-1)){A.settings=Object.assign(A.settings||{},R.settings);A.settings._s=now}
 A.counters=A.counters||{};const rc=R.counters||{};Object.keys(rc).forEach(function(k){if(typeof rc[k]==='number'&&rc[k]>(A.counters[k]||0))A.counters[k]=rc[k]});
 if(A.audit&&A.audit.length>3000){A.audit.sort(function(a,b){return a.u-b.u});A.audit.splice(0,A.audit.length-3000)}return A}
function since(A,s){if(!A)return null;s=+s||0;if(!s)return A;const o={meta:A.meta,counters:A.counters};COLLS.forEach(function(c){o[c]=(A[c]||[]).filter(function(r){return (r._s||0)>=s})});if(A.settings&&(A.settings._s||0)>=s)o.settings=A.settings;return o}
function pull(s,sn){const now=Date.now(),D=readD(s);return out({data:since(D,sn),now:now,epoch:D&&D.meta&&D.meta.epoch||0,v:VER,cid:cid()})}
/* public: customer QR order page (no key) — rate-limited, size-limited, table token checked */
function order(j){const o=j.order||{},sh=cl(j.shop);
 if(!o.id||!/^[\w-]{1,40}$/.test(String(o.id))||!Array.isArray(o.lines)||!o.lines.length||o.lines.length>60||JSON.stringify(o).length>20000)return out({error:'Invalid order'});
 const menu=rf('menu',j.shop);if(!menu)return out({error:'Shop not found'});if(menu.open===false)return out({error:'Online ordering is closed now'});
 const t=String(o.t||'').slice(0,40),ok=!weak()&&!!o.k&&String(o.k)===tok(sh+'|'+t);if(menu.strict&&!ok)return out({error:'Please scan the QR code on your table again'});
 const c=CacheService.getScriptCache(),tk='o_'+sh+'_'+t,gk='og_'+sh,g=+(c.get(gk)||0);
 if(t&&c.get(tk))return out({error:'Please wait a few seconds and try again.'});if(g>=60)return out({error:'Too many orders right now — please call the waiter'});
 c.put(gk,String(g+1),600);if(t)c.put(tk,'1',20);
 const lk=LockService.getScriptLock();lk.waitLock(20000);try{const ib=rf('inbox',j.shop)||[];if(ib.length>=300)return out({error:'Too many pending orders'});
  if(!ib.some(function(x){return x.id===o.id})){o.t=t;o.vk=ok?1:0;delete o.k;o.rcv=new Date().toISOString();ib.push(o)}wf('inbox',j.shop,ib);return out({ok:true})}finally{lk.releaseLock()}}
function doGet(e){const p=e.parameter;if(p.action==='menu')return out({data:rf('menu',p.shop)});
 /* old app versions (v2.6) still send the key in the URL — accepted, but please update the software */
 const a=auth(p.key);if(a)return a;if(p.action==='inbox')return out({data:rf('inbox',p.shop)||[],v:VER});if(p.action==='pull')return pull(p.shop,p.since);return out({ok:true,app:'AMAZ Restaurant Sync',shop:p.shop||'main',v:VER,cid:cid()})}
function doPost(e){let j;try{j=JSON.parse(e.postData.contents)}catch(x){return out({error:'Bad request'})}
 if(j.action==='order')return order(j);
 const a=auth(j.key);if(a)return a;
 if(j.action==='ping')return out({ok:true,app:'AMAZ Restaurant Sync',shop:j.shop||'main',v:VER,cid:cid()});
 if(j.action==='pull')return pull(j.shop,j.since);
 if(j.action==='inbox')return out({data:rf('inbox',j.shop)||[],v:VER});
 if(j.action==='snaps')return out({data:snaps(j.shop),v:VER});
 if(j.action==='snap')return out({data:snap(j.shop,j.day),v:VER});
 if(j.action==='menu'){wf('menu',j.shop,j.menu);return out({ok:true,v:VER})}
 if(j.action==='ack'){const lk=LockService.getScriptLock();lk.waitLock(20000);try{const ids=j.ids||[];wf('inbox',j.shop,(rf('inbox',j.shop)||[]).filter(function(x){return ids.indexOf(x.id)<0}));return out({ok:true,v:VER})}finally{lk.releaseLock()}}
 const lock=LockService.getScriptLock();lock.waitLock(20000);try{const now=Date.now();snapshot(j.shop);const m=merge(readD(j.shop),j.data,now);writeD(j.shop,m);return out(j.delta?{ok:true,now:now,epoch:m.meta.epoch,v:VER}:{ok:true,data:m,now:now,epoch:m.meta.epoch,v:VER})}finally{lock.releaseLock()}}
