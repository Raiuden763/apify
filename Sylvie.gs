// 私人独立 Apps Script 项目。请勿将密钥填进代码或共享此项目。
const BOOK='1xuRE42L-DPiN30D7ZrPs5vuSOi3jDbX87uyn2wXUjRk';
const FIELDS='koc账号名(唯一ID） koc名称 主页链接 WhatsApp WhatsApp链接 邮件 DM 垂类 平台 地区 粉丝数 备注'.split(' ');
const norm=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/[\s()（）_-]/g,'');
function plan(values, batches) {
  const hits=[];
  values.slice(0,30).forEach((row,index)=>{
    const labels=row.map(norm);
    const cols=FIELDS.map(f=>labels.indexOf(norm(f)));
    if(cols.every(c=>c>=0 && labels.lastIndexOf(labels[c])===c)) hits.push({index,cols});
  });
  if(hits.length!==1)throw Error('无法唯一确定12列表头，已停止');
  const {index,cols}=hits[0],seen=new Set(),rows=[];
  for(const row of values.slice(index+1)){
    for(const c of [cols[0],cols[2]]){
      const id=String(row[c]||'').trim().toLowerCase().replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//,'').replace(/^@/,'').split(/[/?#]/)[0];
      if(id)seen.add(id);
    }
  }
  for(const batch of batches)for(const row of batch.rows){
    const id=row[0].toLowerCase();
    if(row.length!==12||!/^[a-z0-9_.]{1,30}$/.test(id)||row[8]!=='Instagram'||!(+row[10]>=1000&&+row[10]<=30000))throw Error('候选格式异常');
    if(!seen.has(id)){seen.add(id);rows.push(row);}
  }
  return {rows,cols,index};
}
function setup(){
  const sheets=SpreadsheetApp.openById(BOOK).getSheets().filter(s=>/^sylvie的?候选名单$/.test(norm(s.getName())));
  if(sheets.length!==1)throw Error('找不到唯一的 Sylvie 候选名单，请核对标签名');
  const sheet=sheets[0];
  const {index,cols}=plan(sheet.getDataRange().getDisplayValues().slice(0,30),[]);
  console.log(sheet.getName()+'，表头第 '+(index+1)+' 行，匹配 '+cols.length+' 列，预计从第 '+(sheet.getLastRow()+1)+' 行追加。未写入。');
}
function doPost(e){
  const reply=data=>ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
  try{
    const {time,nonce,sig}=JSON.parse(e.postData.contents);
    const key=PropertiesService.getScriptProperties().getProperty('SYNC_SECRET');
    if(!key||key.length<32||!Number.isSafeInteger(time)||Math.abs(Date.now()-time)>300000||
       !/^[a-f0-9]{32}$/.test(nonce)||typeof sig!=='string')return reply({ok:false});
    const expected=Utilities.base64Encode(Utilities.computeHmacSha256Signature(
      'sylvie:'+time+':'+nonce,key,Utilities.Charset.UTF_8));
    if(expected.length!==sig.length)return reply({ok:false});
    let mismatch=0;
    for(let i=0;i<expected.length;i++)mismatch|=expected.charCodeAt(i)^sig.charCodeAt(i);
    if(mismatch)return reply({ok:false});
    return reply({ok:true,added:syncSylvie(nonce)});
  }catch(err){console.error(err.message);return reply({ok:false});}
}
function syncSylvie(nonce){
  if(typeof nonce!=='string'||!/^[a-f0-9]{32}$/.test(nonce))throw Error('需要签名请求');
  const lock=LockService.getScriptLock();
  lock.waitLock(30000);
  try{
    const props=PropertiesService.getScriptProperties();
    const used=JSON.parse(props.getProperty('RECENT_NONCES')||'{}');
    for(const n in used)if(Date.now()-used[n]>610000)delete used[n];
    if(used[nonce])throw Error('重复请求');
    used[nonce]=Date.now();
    props.setProperty('RECENT_NONCES',JSON.stringify(used));
    const token=props.getProperty('APIFY_READ');
    if(!token)throw Error('请在脚本属性添加 APIFY_READ');
    const response=UrlFetchApp.fetch('https://api.apify.com/v2/key-value-stores/IuohFO1Pvtb1Uy6hR/records/QUEUE',
      {headers:{Authorization:'Bearer '+token.trim()},followRedirects:false,muteHttpExceptions:true});
    if(response.getResponseCode()!==200)throw Error('读取候选失败 '+response.getResponseCode());
    const all=JSON.parse(response.getContentText()),last=props.getProperty('LAST_BATCH');
    const pos=last?all.findIndex(b=>b.id===last):-1;
    if(last&&pos<0)throw Error('批次不连续');
    const pending=all.slice(pos+1);
    if(!pending.length)return 0;
    const sheets=SpreadsheetApp.openById(BOOK).getSheets().filter(s=>/^sylvie的?候选名单$/.test(norm(s.getName())));
    if(sheets.length!==1)throw Error('找不到唯一的 Sylvie 候选名单，请核对标签名');
    const sheet=sheets[0],range=sheet.getDataRange(),values=range.getDisplayValues();
    const {rows,cols,index}=plan(values,pending);
    if(rows.length){
      let prev=values.length-1;
      while(prev>index&&!values[prev][cols[0]])prev--;
      const start=sheet.getLastRow()+1;
      if(start!==values.length+1)throw Error('行数已变化，稍后重试');
      const template=prev>index?sheet.getRange(prev+1,1,1,range.getNumColumns()).getDisplayValues()[0]:[];
      const styles=prev>index?(Sheets.Spreadsheets.get(BOOK,{
        ranges:["'"+sheet.getName().replace(/'/g,"''")+"'!"+(prev+1)+":"+(prev+1)],
        fields:'sheets(data(rowData(values(userEnteredFormat))))'
      }).sheets[0].data[0].rowData?.[0]?.values||[]):[];
      const formatted=rows.map(row=>{
        const r=row.slice();
        if(String(template[cols[0]]||'').startsWith('@'))r[0]='@'+r[0];
        if(/^ig$/i.test(template[cols[8]]||''))r[8]=template[cols[8]];
        if(!/^https?:\/\/(ig\.me|(?:www\.)?instagram\.com)\//i.test(template[cols[6]]||''))r[6]='';
        return {values:Array.from({length:Math.max(...cols)+1},(_,c)=>{
          const j=cols.indexOf(c);
          if(j<0||!r[j])return {};
          return {userEnteredFormat:styles[c]?.userEnteredFormat||{},userEnteredValue:j===10?{numberValue:Number(r[j])}:{stringValue:String(r[j])}};
        })};
      });
      // Sheets 原子追加，其他人同时添加记录时也不覆盖原有行。
      Sheets.Spreadsheets.batchUpdate({requests:[{appendCells:{sheetId:sheet.getSheetId(),rows:formatted,fields:'userEnteredValue,userEnteredFormat'}}]},BOOK);
      SpreadsheetApp.flush();
      const saved=Sheets.Spreadsheets.Values.get(BOOK,"'"+sheet.getName().replace(/'/g,"''")+"'!"+start+":"+(start+rows.length-1),{valueRenderOption:'UNFORMATTED_VALUE'}).values||[];
      if(!formatted.every((row,i)=>row.values.every((v,c)=>!v.userEnteredValue||String(saved[i]?.[c])===String(Object.values(v.userEnteredValue)[0]))))throw Error('追加后核对未通过，请检查表格');
    }
    props.setProperty('LAST_BATCH',pending[pending.length-1].id);
    console.log('新增 '+rows.length+' 条，跳过重复 '+(pending.reduce((a,b)=>a+b.rows.length,0)-rows.length)+' 条');
    return rows.length;
  } finally {lock.releaseLock();}
}
