/* AMAZ Restaurant — Google Apps Script sync server
   1) script.google.com → New project → paste this file → change KEY below
   2) Deploy → New deployment → Web app → Execute as: Me · Who has access: Anyone → Deploy
   3) Copy the Web App URL → Software: Settings → Device & Sync → Google Apps Script
   Version 2.6 — delta sync (only changed records travel), QR online orders.
   Powered by AMAZ ERP Solution */
const KEY='amaz1234';
const COLLS=['users','categories','items','tables','orders','kotSt','ingredients','suppliers','purchases','supPay','stockAdj','customers','custPay','expenses','expHeads','dayClose','audit','roles','accounts','funds','parties','staff','attend','advances','salaries','loginHist','reserv','devices'];
function out(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
function folder(){const it=DriveApp.getFoldersByName('AMAZ_Restaurant_Data');return it.hasNext()?it.next():DriveApp.createFolder('AMAZ_Restaurant_Data')}
function fname(s){return 'amaz_restaurant_'+String(s||'main').replace(/[^a-zA-Z0-9_-]/g,'')+'.json'}
function rf(n,s){const it=folder().getFilesByName(n+'_'+String(s||'main').replace(/[^a-zA-Z0-9_-]/g,'')+'.json');return it.hasNext()?JSON.parse(it.next().getBlob().getDataAsString()):null}
function wf(n,s,d){const f=folder(),nm=n+'_'+String(s||'main').replace(/[^a-zA-Z0-9_-]/g,'')+'.json',it=f.getFilesByName(nm),t=JSON.stringify(d);if(it.hasNext())it.next().setContent(t);else f.createFile(nm,t,'application/json')}
function readD(s){const it=folder().getFilesByName(fname(s));return it.hasNext()?JSON.parse(it.next().getBlob().getDataAsString()):null}
function writeD(s,d){const f=folder(),it=f.getFilesByName(fname(s)),txt=JSON.stringify(d);if(it.hasNext())it.next().setContent(txt);else f.createFile(fname(s),txt,'application/json')}
function merge(A,R,now){A=A||{meta:{epoch:now}};A.meta=A.meta||{};if(!A.meta.epoch)A.meta.epoch=now;if(!R)return A;
 COLLS.forEach(function(c){const m={};(A[c]||[]).forEach(function(r){m[r.id]=r});(R[c]||[]).forEach(function(r){const x=m[r.id];if(!x||(r.u||0)>(x.u||0)){r._s=now;m[r.id]=r}});A[c]=Object.keys(m).map(function(k){return m[k]})});
 if(R.settings&&(R.settings.u||0)>((A.settings||{}).u||-1)){A.settings=Object.assign(A.settings||{},R.settings);A.settings._s=now}
 A.counters=A.counters||{};const rc=R.counters||{};Object.keys(rc).forEach(function(k){if(typeof rc[k]==='number'&&rc[k]>(A.counters[k]||0))A.counters[k]=rc[k]});
 if(A.audit&&A.audit.length>3000){A.audit.sort(function(a,b){return a.u-b.u});A.audit.splice(0,A.audit.length-3000)}return A}
function since(A,s){if(!A)return null;s=+s||0;if(!s)return A;const o={meta:A.meta,counters:A.counters};COLLS.forEach(function(c){o[c]=(A[c]||[]).filter(function(r){return (r._s||0)>=s})});if(A.settings&&(A.settings._s||0)>=s)o.settings=A.settings;return o}
function doGet(e){const p=e.parameter;if(p.action==='menu')return out({data:rf('menu',p.shop)});if(p.key!==KEY)return out({error:'Wrong key'});if(p.action==='inbox')return out({data:rf('inbox',p.shop)||[]});if(p.action==='pull'){const now=Date.now(),D=readD(p.shop);return out({data:since(D,p.since),now:now,epoch:D&&D.meta&&D.meta.epoch||0})}if(p.action==='ping')return out({ok:true,app:'AMAZ Restaurant Sync',shop:p.shop||'main'});return out({ok:true,app:'AMAZ Restaurant Sync'})}
function doPost(e){const j=JSON.parse(e.postData.contents);
 if(j.action==='order'){const o=j.order||{};if(!o.id||!Array.isArray(o.lines)||!o.lines.length||JSON.stringify(o).length>20000)return out({error:'Invalid order'});const lk=LockService.getScriptLock();lk.waitLock(20000);try{const ib=rf('inbox',j.shop)||[];if(ib.length>=300)return out({error:'Too many pending orders'});if(!ib.some(function(x){return x.id===o.id})){o.rcv=new Date().toISOString();ib.push(o)}wf('inbox',j.shop,ib);return out({ok:true})}finally{lk.releaseLock()}}
 if(j.key!==KEY)return out({error:'Wrong key'});
 if(j.action==='menu'){wf('menu',j.shop,j.menu);return out({ok:true})}
 if(j.action==='ack'){const lk=LockService.getScriptLock();lk.waitLock(20000);try{const ids=j.ids||[];wf('inbox',j.shop,(rf('inbox',j.shop)||[]).filter(function(x){return ids.indexOf(x.id)<0}));return out({ok:true})}finally{lk.releaseLock()}}
 const lock=LockService.getScriptLock();lock.waitLock(20000);try{const now=Date.now();const m=merge(readD(j.shop),j.data,now);writeD(j.shop,m);return out(j.delta?{ok:true,now:now,epoch:m.meta.epoch}:{ok:true,data:m,now:now,epoch:m.meta.epoch})}finally{lock.releaseLock()}}
