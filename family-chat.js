import {projectUrl,publishableKey} from './family-config.js'
const section=document.createElement('section');section.id='familyChat';section.hidden=true
section.innerHTML='<h1>Family chat</h1><p>Private text messages. Internet is needed to deliver messages.</p><details id="commsPanel"><summary>Communications status <span id="commsSummary" class="comms-badge">Checking</span></summary><div class="row comms-actions"><small>Device and chat connectivity</small><button type="button" id="checkComms">Check now</button></div><div class="comms-row"><div><strong>Internet / data</strong><small id="internetDetail">Checking reachability…</small></div><span id="internetState" class="comms-badge">Checking</span></div><div class="comms-row"><div><strong>Network connection</strong><small id="networkDetail">Browser-reported network</small></div><span id="networkState" class="comms-badge">Unknown</span></div><div class="comms-row"><div><strong>Family chat</strong><small id="chatDetail">Checking service</small></div><span id="chatService" class="comms-badge">Checking</span></div><div class="comms-row"><div><strong>Voice calls</strong><small id="callsChecked">Not tested on this device</small></div><select id="callsStatus" aria-label="Voice calls status"><option value="unknown">Not tested</option><option value="ok">Working</option><option value="down">Not working</option></select></div><div class="comms-row"><div><strong>SMS text messages</strong><small id="smsChecked">Not tested on this device</small></div><select id="smsStatus" aria-label="SMS text messages status"><option value="unknown">Not tested</option><option value="ok">Working</option><option value="down">Not working</option></select></div><small>Internet and chat are checked automatically. Calls and SMS cannot be tested by this website; update those statuses only after checking on your device. Never test by calling an emergency number.</small><small id="commsLast" aria-live="polite"></small><div class="row carrier-heading"><h3>Mobile network outages · NZ</h3><button type="button" id="checkCarriers">Check providers</button></div><small id="carrierSnapshotStatus" aria-live="polite">Open this panel to check the latest provider notices.</small><div id="carrierList"></div><small>Automatic notices cover New Zealand nationwide, may include planned work, and can be delayed. Check the official provider page for your area. Manual results stay on this device.</small></details><article><label>Your display name<input id="chatName" maxlength="40" placeholder="Your name"></label><p id="chatStatus" role="status"></p><div id="chatMessages" aria-live="polite"></div><form id="chatForm"><label>Message<textarea id="chatText" required maxlength="500" rows="3"></textarea></label><button>Send text</button></form><div id="quickStatus"></div></article>'
document.querySelector('nav').before(section)
const style=document.createElement('style');style.textContent="#commsPanel h2{margin:0;font-size:19px}#commsPanel .row{margin-bottom:8px}#commsPanel .row button{font-size:13px;min-height:36px;flex:none}#commsPanel .comms-row{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid #e1eae7;padding:11px 0}#commsPanel .comms-row strong{display:block;font-size:15px}#commsPanel .comms-row small{font-size:12px;line-height:1.3;margin-top:3px}#commsPanel .comms-badge{font-size:12px;line-height:1.2;max-width:125px;text-align:center;flex:none;font-weight:750;border-radius:12px;padding:7px 9px;color:#53676a;background:#edf2f2}#commsPanel .comms-badge[data-state=\"ok\"]{background:#d5f3e2;color:#126044}#commsPanel .comms-badge[data-state=\"warn\"]{background:#fff0d2;color:#744007}#commsPanel .comms-badge[data-state=\"down\"]{background:#ffe6e3;color:#a52833}#commsPanel select{font:600 13px system-ui;color:#102f39;max-width:135px;background:#f6f9f8;border:1px solid #bccfcb;border-radius:9px;padding:9px 6px}#commsPanel>small{margin-top:8px;line-height:1.4}#commsLast{font-variant-numeric:tabular-nums}#commsPanel .carrier-heading{font-size:16px;margin:16px 0 6px}#commsPanel .carrier-row{border-top:1px solid #e1eae7;padding:12px 0}#commsPanel .carrier-main{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px}#commsPanel .carrier-row select{max-width:190px;width:100%;margin:6px 0}#commsPanel .carrier-row a{font-size:12px;min-height:32px;padding:6px 9px;flex:none}#commsPanel .carrier-row strong{font-size:15px}#commsPanel .carrier-row small{font-size:12px}";style.textContent+="#commsPanel>summary{display:flex;align-items:center;justify-content:space-between;gap:10px;list-style:none}#commsPanel>summary::-webkit-details-marker{display:none}#commsPanel>summary::before{content:'▸';font-size:18px;color:#106153}#commsPanel[open]>summary::before{content:'▾'}#commsSummary{margin-left:auto}#commsPanel .comms-actions{margin-top:12px}#commsPanel .carrier-heading h3{font-size:15px;margin:0}#commsPanel .carrier-auto{padding:8px;background:#f1f5f4;border-radius:8px;margin:6px 0}#commsPanel .carrier-auto ul{padding-left:20px;margin:5px 0}#commsPanel .carrier-auto li{font-size:12px;margin:5px 0}#commsPanel>summary:focus-visible{outline:2px solid #106153;outline-offset:3px}";document.head.append(style)
const nav=document.createElement('button');nav.textContent='Chat';nav.onclick=()=>show(5);document.querySelector('nav').append(nav)
const el=id=>document.getElementById(id)
let queue=[],history=[],busy=false,last=0
try{queue=JSON.parse(localStorage.harbourChatQueue||'[]');history=JSON.parse(localStorage.harbourChatHistory||'[]');el('chatName').value=localStorage.harbourChatName||''}catch{}
function save(){try{localStorage.harbourChatQueue=JSON.stringify(queue);localStorage.harbourChatHistory=JSON.stringify(history.slice(-100));localStorage.harbourChatName=el('chatName').value}catch{}}
function render(){let box=el('chatMessages');box.replaceChildren()
 let signedIn=!!session()
 el('chatText').disabled=!signedIn
 for(let button of section.querySelectorAll('#chatForm button,#quickStatus button'))button.disabled=!signedIn
 if(!signedIn){box.textContent='Sign in under My People to view the private chat.';el('chatStatus').textContent='Sign in required.';return}
 for(let m of [...history,...queue.map(q=>({...q,pending:true}))]){
 let p=document.createElement('p');p.style.cssText='padding:10px 0;border-bottom:1px solid #dae5e2;white-space:pre-wrap;overflow-wrap:anywhere'
 let b=document.createElement('b');b.textContent=m.sender+' · '+(m.pending?'Pending':new Date(m.created_at).toLocaleString('en-NZ'));p.append(b,document.createElement('br'),m.message);box.append(p)
 }}
function session(){try{return JSON.parse(localStorage.harbourSession||sessionStorage.harbourSession||'null')}catch{return null}}
let probeBusy=false,probeTime=0,internetResult='unknown',serviceResult='unknown',serviceAt=0,manualStatus={}
try{manualStatus=JSON.parse(localStorage.harbourCommsManual||'{}')||{}}catch{}
const timeText=t=>new Date(t).toLocaleString('en-NZ',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})
function badge(id,label,state){let e=el(id);e.textContent=label;e.dataset.state=state}
function renderComms(){
 let online=navigator.onLine!==false,conn=navigator.connection||navigator.mozConnection||navigator.webkitConnection
 badge('commsSummary',!online?'Device offline':probeBusy?'Checking':internetResult==='ok'?'Internet reachable':internetResult==='failed'?'Not verified':'Not checked',!online?'down':internetResult==='ok'&&!probeBusy?'ok':'warn')
 let type=conn?.type,types={wifi:'Wi-Fi',cellular:'Mobile data',ethernet:'Ethernet',bluetooth:'Bluetooth',wimax:'Wireless network',other:'Other network'}
 badge('networkState',online?(types[type]||'Network reported'):'Offline',online?'ok':'down')
 el('networkDetail').textContent=online?(types[type]?'Connection type reported by device':'Connection type not reported by browser'):'Device reports no network connection'
 if(!online){badge('internetState','Offline','down');el('internetDetail').textContent='Device reports no network connection'}
 else if(probeBusy){badge('internetState','Checking','warn');el('internetDetail').textContent='Testing live access to Harbour'}
 else if(internetResult==='ok'){badge('internetState','Reachable','ok');el('internetDetail').textContent='Live website connection verified'}
 else if(internetResult==='failed'){badge('internetState','Not verified','warn');el('internetDetail').textContent='Could not reach Harbour; internet or site may be unavailable'}
 else{badge('internetState','Not checked','warn');el('internetDetail').textContent='Check live internet availability'}
 if(!projectUrl||!publishableKey){badge('chatService','Not configured','warn');el('chatDetail').textContent='Family chat setup required'}
 else if(!session()){badge('chatService','Sign in required','warn');el('chatDetail').textContent='Sign in under My People to use chat'}
 else if(!online){badge('chatService','Offline','down');el('chatDetail').textContent=queue.length?queue.length+' pending message(s) on this device':'Messages cannot be delivered now'}
 else if(serviceResult==='ok'){badge('chatService','Connected','ok');el('chatDetail').textContent='Last verified '+timeText(serviceAt)+(queue.length?' · '+queue.length+' pending':'')}
 else if(serviceResult==='failed'){badge('chatService','Not verified','warn');el('chatDetail').textContent='Chat connection failed; pending messages stay on this device'}
 else{badge('chatService',busy?'Checking':'Not checked','warn');el('chatDetail').textContent='Waiting for a live chat connection check'}
 el('commsLast').textContent=probeTime?'Internet check: '+timeText(probeTime):'';for(let fn of carrierRefreshers)fn()
}
async function probeInternet(){
 if(probeBusy)return
 if(navigator.onLine===false){internetResult='unknown';probeTime=Date.now();renderComms();return}
 probeBusy=true;renderComms()
 try{
  let url=new URL('./index.html',location.href);url.searchParams.set('reachability',String(Date.now()))
  // HEAD bypasses the offline service worker and avoids downloading page contents.
  let r=await fetch(url,{method:'HEAD',cache:'no-store',signal:AbortSignal.timeout(7000)})
  internetResult=r.ok?'ok':'failed'
 }catch{internetResult='failed'}finally{probeTime=Date.now();probeBusy=false;renderComms()}
}
for(let [kind,id,checkedId] of [['calls','callsStatus','callsChecked'],['sms','smsStatus','smsChecked']]){
 let select=el(id),renderManual=()=>{let entry=manualStatus[kind]||{};select.value=['ok','down'].includes(entry.value)?entry.value:'unknown';el(checkedId).textContent=entry.at&&select.value!=='unknown'?'Manually checked '+timeText(entry.at):'Not tested on this device'}
 select.onchange=()=>{manualStatus[kind]={value:select.value,at:Date.now()};try{localStorage.harbourCommsManual=JSON.stringify(manualStatus)}catch{};renderManual()};renderManual()
}
const providers=[{id:'one-nz',name:'One NZ (Vodafone)',url:'https://one.nz/help/network-status/'},{id:'2degrees',name:'2degrees',url:'https://www.2degrees.nz/network-status'}]
let carrierStatus={},carrierRefreshers=[]
try{carrierStatus=JSON.parse(localStorage.harbourCarrierChecks||'{}')||{}}catch{}
for(let provider of providers){
 let row=document.createElement('div');row.className='carrier-row';let main=document.createElement('div');main.className='carrier-main'
 let name=document.createElement('strong');name.textContent=provider.name
 let link=document.createElement('a');link.href=provider.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Check local area ↗'
 main.append(name,link);row.append(main)
 let select=document.createElement('select');select.setAttribute('aria-label',provider.name+' provider-reported outage status')
 for(let [value,label] of [['unknown','Not checked'],['outage','Outage reported'],['clear','No outage reported'],['unavailable','Unable to check']]){let opt=document.createElement('option');opt.value=value;opt.textContent=label;select.append(opt)}
 let auto=document.createElement('div');auto.className='carrier-auto';auto.textContent='Automatic check not loaded';auto.id='provider-auto-'+provider.id;row.append(auto)
 let manualLabel=document.createElement('small');manualLabel.textContent='Record local status manually';row.append(manualLabel)
 let checked=document.createElement('small')
 function renderCarrier(){let entry=carrierStatus[provider.id]||{};select.value=['outage','clear','unavailable'].includes(entry.value)?entry.value:'unknown';let stale=entry.at&&Date.now()-entry.at>3600000;select.style.color=stale?'#53676a':select.value==='outage'?'#a52833':select.value==='clear'?'#126044':'#744007';checked.textContent=entry.at&&select.value!=='unknown'?(stale?'Stale check: ':'Checked ')+timeText(entry.at)+' · Recheck for current status':'Not checked — current outage status unknown'}
 select.onchange=()=>{carrierStatus[provider.id]={value:select.value,at:Date.now()};try{localStorage.harbourCarrierChecks=JSON.stringify(carrierStatus)}catch{};renderCarrier()}
 row.append(select,checked);el('carrierList').append(row);carrierRefreshers.push(renderCarrier);renderCarrier()
}

let carrierCache=null,carrierBusy=false
function renderProviderNotices(){
 let d=carrierCache,stamp=Date.parse(d?.time||''),stale=!Number.isFinite(stamp)||Date.now()-stamp>3600000
 for(let provider of providers){
  let elAuto=el('provider-auto-'+provider.id),p=d?.carriers?.find(c=>c.id===provider.id)
  elAuto.replaceChildren()
  let info=document.createElement('strong')
  let age=Date.parse(p?.checkedAt||''),old=stale||!Number.isFinite(age)||Date.now()-age>3600000
  info.textContent=!p?.ok?'Automatic status unavailable':old?'Older published notices · '+p.count:p.count+' published notice'+(p.count===1?'':'s')+' nationwide'
  elAuto.append(info)
  if(p?.ok){
   let note=document.createElement('small');note.textContent='Provider checked '+timeText(age)+(old?' · Delayed; verify directly':'')+(p.count===0?' · Does not confirm that your service works.':'');elAuto.append(note)
   if(Array.isArray(p.summaries)&&p.summaries.length){let list=document.createElement('ul');for(let item of p.summaries.slice(0,6)){let li=document.createElement('li');li.textContent=[item.area,item.status,item.description].filter(Boolean).join(' · ');list.append(li)}elAuto.append(list)}
  }else{let note=document.createElement('small');note.textContent='Open the official status checker for your area.';elAuto.append(note)}
 }
}
async function checkProviders(){
 if(carrierBusy)return
 carrierBusy=true;el('checkCarriers').disabled=true;el('carrierSnapshotStatus').textContent='Checking latest published notices…'
 try{
  let r=await fetch('https://raw.githubusercontent.com/Madkeewee/disaster-planner/main/bulletins.json',{cache:'no-store',signal:AbortSignal.timeout(10000)})
  if(!r.ok)throw Error()
  let d=await r.json();if(!Array.isArray(d.carriers))throw Error()
  carrierCache=d;renderProviderNotices();el('carrierSnapshotStatus').textContent='Latest monitoring results loaded. Provider checks are scheduled, not instant.'
 }catch{renderProviderNotices();el('carrierSnapshotStatus').textContent='Could not refresh provider notices. Check the official pages directly.'}
 finally{carrierBusy=false;el('checkCarriers').disabled=false}
}
el('checkCarriers').onclick=checkProviders
el('commsPanel').addEventListener('toggle',()=>{if(el('commsPanel').open){probeInternet();sync();checkProviders()}})
el('checkComms').onclick=()=>{probeInternet();sync();renderComms();checkProviders()}
navigator.connection?.addEventListener?.('change',()=>{if(!section.hidden){renderComms();probeInternet()}})
window.addEventListener('offline',()=>{internetResult='unknown';serviceResult='unknown';el('chatStatus').textContent='Offline · Messages will queue.';renderComms()})
window.addEventListener('online',()=>{if(!section.hidden){probeInternet();sync();renderComms()}})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!section.hidden){probeInternet();sync()}})

async function request(path,method,body,token){let r=await fetch(projectUrl.replace(/\/$/,'')+path,{method,cache:'no-store',headers:{apikey:publishableKey,'Content-Type':'application/json',Authorization:'Bearer '+token},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(r.status);let text=await r.text();return text?JSON.parse(text):null}
async function sync(){if(busy||!projectUrl||!publishableKey||!navigator.onLine){renderComms();return}
 let s=session();if(!s){serviceResult='unknown';render();renderComms();return}busy=true;renderComms()
 try{
 if(Date.now()>s.expires_at*1000-60000){
 let r=await fetch(projectUrl+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:s.refresh_token})});if(!r.ok)throw Error()
 let next=await r.json();if(!session())return;let store=localStorage.harbourSession?localStorage:sessionStorage;store.setItem('harbourSession',JSON.stringify(next));s=next
 }
 if(queue.length){
 let u=await request('/auth/v1/user','GET',null,s.access_token)
 while(queue.length&&session()){
 let q=queue[0]
 // Idempotent retry if the previous response was lost.
 try{await request('/rest/v1/family_messages','POST',{...q,owner_id:u.id},s.access_token)}
 catch(e){if(String(e)!=='Error: 409')throw e}
 queue.shift();save()
 }
 }
 let rows=await request('/rest/v1/family_messages?select=id,sender,message,created_at&order=created_at.desc&limit=100','GET',null,s.access_token)
 history=rows.reverse();last=Date.now();serviceResult='ok';serviceAt=last;save();render();el('chatStatus').textContent='Connected · Last checked '+new Date(last).toLocaleTimeString('en-NZ')
 }catch{serviceResult='failed';serviceAt=Date.now();el('chatStatus').textContent='Connection failed. Pending messages remain on this device.'}finally{busy=false;renderComms()}
}
function send(message){let sender=el('chatName').value.trim();if(!sender)return alert('Enter your name first.');if(!session())return alert('Sign in under My People first.')
 if(!message.trim())return
 queue.push({id:crypto.randomUUID(),sender:sender.slice(0,40),message:message.trim().slice(0,500)});save();render();el('chatStatus').textContent='Pending delivery';sync()
}
el('chatForm').onsubmit=e=>{e.preventDefault();let t=el('chatText');if(!el('chatName').value.trim()||!session())return send(t.value);send(t.value);t.value=''}
for(let msg of ['I am safe','Need help','At home']){let b=document.createElement('button');b.textContent=msg;b.onclick=()=>send(msg);el('quickStatus').append(b)}
function tick(){if(!section.hidden){probeInternet();sync();renderComms()}}
setInterval(tick,30000)
nav.addEventListener('click',()=>{render();el('chatStatus').textContent=!navigator.onLine?'Offline · Messages will queue.':!session()?'Sign in under My People to send messages.':'Checking connection…';probeInternet();sync();renderComms()})
function refreshChatPrivacy(){if(!session())serviceResult='unknown';render();renderComms()}
document.getElementById('logout')?.addEventListener('click',refreshChatPrivacy)
window.addEventListener('storage',e=>{if(e.key==='harbourSession'||e.key===null)refreshChatPrivacy()})
render();renderComms()
