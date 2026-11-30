/* AMAZ Restaurant — Google Apps Script sync server
   1) script.google.com → New project → paste this file → change KEY below
   2) Deploy → New deployment → Web app → Execute as: Me · Who has access: Anyone → Deploy
   3) Copy the Web App URL → Software: Settings → Device & Sync → Google Apps Script
   Powered by AMAZ ERP Solution */
const KEY='amaz1234';
const COLLS=['users','categories','items','tables','orders','kotSt','ingredients','suppliers','purchases','supPay','stockAdj','customers','custPay','expenses','expHeads','dayClose','audit','roles','accounts','funds','parties','staff','attend','advances','salaries','loginHist','reserv','devices'];
function out(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
function folder(){const it=DriveApp.getFoldersByName('AMAZ_Restaurant_Data');return it.hasNext()?it.next():DriveApp.createFolder('AMAZ_Restaurant_Data')}
function fname(s){return 'amaz_restaurant_'+String(s||'main').replace(/[^a-zA-Z0-9_-]/g,'')+'.json'}
function readD(s){const it=folder().getFilesByName(fname(s));return it.hasNext()?JSON.parse(it.next().getBlob().getDataAsString()):null}
function writeD(s,d){const f=folder(),it=f.getFilesByName(fname(s)),txt=JSON.stringify(d);if(it.hasNext())it.next().setContent(txt);else f.createFile(fname(s),txt,'application/json')}
function merge(A,R){if(!A)return R;if(!R)return A;
 COLLS.forEach(function(c){const m={};(A[c]||[]).forEach(function(r){m[r.id]=r});(R[c]||[]).forEach(function(r){const x=m[r.id];if(!x||(r.u||0)>(x.u||0))m[r.id]=r});A[c]=Object.keys(m).map(function(k){return m[k]})});
 if(R.settings&&(R.settings.u||0)>((A.settings||{}).u||0))A.settings=Object.assign(A.settings||{},R.settings);
 A.counters=A.counters||{};const rc=R.counters||{};Object.keys(rc).forEach(function(k){if(typeof rc[k]==='number')A.counters[k]=Math.max(A.counters[k]||0,rc[k])});return A}
function doGet(e){const p=e.parameter;if(p.key!==KEY)return out({error:'Wrong key'});if(p.action==='pull')return out({data:readD(p.shop)});return out({ok:true,app:'AMAZ Restaurant Sync'})}
function doPost(e){const j=JSON.parse(e.postData.contents);if(j.key!==KEY)return out({error:'Wrong key'});
 const lock=LockService.getScriptLock();lock.waitLock(20000);try{const m=merge(readD(j.shop),j.data);writeD(j.shop,m);return out({ok:true,data:m})}finally{lock.releaseLock()}}
