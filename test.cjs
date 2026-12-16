const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx={console};
vm.runInNewContext(fs.readFileSync('Sylvie.gs','utf8')+';this.fields=FIELDS;',ctx);
const labels=[...ctx.fields].reverse();labels.splice(2,0,'其他');
const row=['abc','A','https://www.instagram.com/abc/','','','','','汽车咨询','Instagram','迪拜','1500','=1+1'];
const queue=[{id:'one',rows:[row,row]}];
const old=[];old[labels.indexOf(ctx.fields[0])]='@ABC';
assert.equal(ctx.plan([labels,old],queue).rows.length,0);
const url=[];url[labels.indexOf('主页链接')]='https://instagram.com/abc/?igsh=1';
assert.equal(ctx.plan([labels,url],queue).rows.length,0);
assert.throws(()=>ctx.plan([labels.concat('备注')],queue));
assert.throws(()=>ctx.plan([['备注']],queue));
const grid=[labels,[],['旧内容']],props={APIFY_READ:'mock'};
let writes=0;
const sheet={getName:()=>'Sylvie的候选名单',getSheetId:()=>1,getLastRow:()=>grid.length,
getDataRange:()=>({getDisplayValues:()=>grid})};
Object.assign(ctx,{LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v})},
UrlFetchApp:{fetch:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(queue)})},
SpreadsheetApp:{openById:()=>({getSheets:()=>[sheet]}),flush(){}},
Sheets:{Spreadsheets:{batchUpdate:({requests})=>{
 writes++;const rows=requests[0].appendCells.rows;
 assert.equal(rows.length,1);
 assert.equal(rows[0].values[0].userEnteredValue.stringValue,'=1+1');
 assert.equal(rows[0].values[2].userEnteredValue,undefined);
 grid.push(rows[0].values.map(v=>Object.values(v.userEnteredValue||{})[0]));
},Values:{get:()=>({values:grid.slice(3)})}}}});
const crypto=require('node:crypto');
props.SYNC_SECRET=crypto.randomBytes(32).toString('hex');
let reads=0;
ctx.UrlFetchApp.fetch=()=>{reads++;return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(queue)}};
ctx.ContentService={MimeType:{JSON:1},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})};
ctx.Utilities={Charset:{UTF_8:1},base64Encode:b=>b.toString('base64'),computeHmacSha256Signature:(s,k)=>crypto.createHmac('sha256',k).update(s).digest()};
ctx.setup();assert.equal(writes,0);assert.equal(reads,0);
const post=o=>ctx.doPost({postData:{contents:JSON.stringify(o)}});
function signed(){
 const time=Date.now(),nonce=crypto.randomBytes(16).toString('hex');
 return {time,nonce,sig:ctx.Utilities.computeHmacSha256Signature('sylvie:'+time+':'+nonce,props.SYNC_SECRET).toString('base64')};
}
const req=signed();
assert.equal(post({...req,sig:'bad'}).ok,false);
assert.equal(post({...req,time:1}).ok,false);
assert.throws(()=>ctx.syncSylvie({}));
assert.equal(reads,0);
assert.equal(post(req).added,1);
assert.equal(post(req).ok,false);
assert.equal(reads,1);
assert.equal(post(signed()).added,0);
assert.equal(writes,1);assert.equal(grid[2][0],'旧内容');
console.log('PASS');
