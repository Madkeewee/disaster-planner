import {projectUrl,publishableKey} from './family-config.js'
const section=document.createElement('section');section.id='familyChat';section.hidden=true
section.innerHTML='<h1>Family chat</h1><p>Private text messages. Internet is needed to deliver messages.</p><article><label>Your display name<input id="chatName" maxlength="40" placeholder="Your name"></label><p id="chatStatus" role="status"></p><div id="chatMessages" aria-live="polite"></div><form id="chatForm"><label>Message<textarea id="chatText" required maxlength="500" rows="3"></textarea></label><button>Send text</button></form><div id="quickStatus"></div></article>'
document.querySelector('nav').before(section)
const nav=document.createElement('button');nav.textContent='Chat';nav.onclick=()=>show(5);document.querySelector('nav').append(nav)
const el=id=>document.getElementById(id)
let queue=[],history=[],busy=false,last=0
try{queue=JSON.parse(localStorage.harbourChatQueue||'[]');history=JSON.parse(localStorage.harbourChatHistory||'[]');el('chatName').value=localStorage.harbourChatName||''}catch{}
function save(){try{localStorage.harbourChatQueue=JSON.stringify(queue);localStorage.harbourChatHistory=JSON.stringify(history.slice(-100));localStorage.harbourChatName=el('chatName').value}catch{}}
function render(){let box=el('chatMessages');box.replaceChildren()
 for(let m of [...history,...queue.map(q=>({...q,pending:true}))]){
 let p=document.createElement('p');p.style.cssText='padding:10px 0;border-bottom:1px solid #dae5e2;white-space:pre-wrap;overflow-wrap:anywhere'
 let b=document.createElement('b');b.textContent=m.sender+' · '+(m.pending?'Pending':new Date(m.created_at).toLocaleString('en-NZ'));p.append(b,document.createElement('br'),m.message);box.append(p)
 }}
function session(){try{return JSON.parse(localStorage.harbourSession||sessionStorage.harbourSession||'null')}catch{return null}}
async function request(path,method,body,token){let r=await fetch(projectUrl.replace(/\/$/,'')+path,{method,headers:{apikey:publishableKey,'Content-Type':'application/json',Authorization:'Bearer '+token},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(r.status);return r.json()}
async function sync(){if(busy||!projectUrl||!publishableKey||!navigator.onLine)return
 let s=session();if(!s)return;busy=true
 try{
 if(Date.now()>s.expires_at*1000-60000){
 let r=await fetch(projectUrl+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:s.refresh_token})});if(!r.ok)throw Error()
 let next=await r.json(),store=localStorage.harbourSession?localStorage:sessionStorage;store.setItem('harbourSession',JSON.stringify(next));s=next
 }
 if(queue.length){
 let u=await request('/auth/v1/user','GET',null,s.access_token)
 while(queue.length){
 let q=queue[0]
 // Idempotent retry if the previous response was lost.
 try{await request('/rest/v1/family_messages','POST',{...q,owner_id:u.id},s.access_token)}
 catch(e){if(String(e)!=='Error: 409')throw e}
 queue.shift();save()
 }
 }
 let rows=await request('/rest/v1/family_messages?select=id,sender,message,created_at&order=created_at.desc&limit=100','GET',null,s.access_token)
 history=rows.reverse();last=Date.now();save();render();el('chatStatus').textContent='Connected · Last checked '+new Date(last).toLocaleTimeString('en-NZ')
 }catch{el('chatStatus').textContent='Connection failed. Pending messages remain on this device.'}finally{busy=false}
}
function send(message){let sender=el('chatName').value.trim();if(!sender)return alert('Enter your name first.');if(!session())return alert('Sign in under My People first.')
 if(!message.trim())return
 queue.push({id:crypto.randomUUID(),sender:sender.slice(0,40),message:message.trim().slice(0,500)});save();render();el('chatStatus').textContent='Pending delivery';sync()
}
el('chatForm').onsubmit=e=>{e.preventDefault();let t=el('chatText');if(!el('chatName').value.trim()||!session())return send(t.value);send(t.value);t.value=''}
for(let msg of ['I am safe','Need help','At home']){let b=document.createElement('button');b.textContent=msg;b.onclick=()=>send(msg);el('quickStatus').append(b)}
function tick(){if(!section.hidden)sync()}
setInterval(tick,30000);window.addEventListener('online',sync)
nav.addEventListener('click',()=>{el('chatStatus').textContent=!navigator.onLine?'Offline · Messages will queue.':!session()?'Sign in under My People to send messages.':'Checking connection…';sync()})
render()
