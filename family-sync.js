import {projectUrl,publishableKey} from './family-config.js'
const root=document.createElement('article')
document.querySelector('#contacts').prepend(root)
root.innerHTML='<h2>Private family sync</h2><p id="syncStatus"></p><form id="familyLogin"><label>Shared email or username<input autocomplete="username" required></label><label>Password<input type="password" autocomplete="current-password" required></label><label class="task"><input type="checkbox" checked>Remember this device</label><button>Sign in</button></form><button id="pull">Load family copy</button> <button id="push">Save family copy</button> <button id="logout">Sign out</button>'
const el=id=>document.getElementById(id),status=t=>el('syncStatus').textContent=t
let session=null,revision=null,privateCheck=null,expiryTimer=null,authGeneration=0
try{session=JSON.parse(localStorage.harbourSession||sessionStorage.harbourSession||'null');revision=localStorage.harbourRevision||null}catch{}
const configured=!!(projectUrl&&publishableKey)
function display(){el('familyLogin').hidden=!!session;for(let id of ['pull','push','logout'])el(id).hidden=!session
 status(!configured?'Family sync is not configured yet. Your local plan remains available.':session?'Signed in on this device. Offline copies remain available.':'Sign in to share family contacts.')}
function persist(remember){localStorage.removeItem('harbourSession');sessionStorage.removeItem('harbourSession');if(session)(remember?localStorage:sessionStorage).setItem('harbourSession',JSON.stringify(session))}
async function api(path,method,body,token){let r=await fetch(projectUrl.replace(/\/$/,'')+path,{method,cache:'no-store',headers:{...(path.startsWith('/rest/v1/')&&(method==='PATCH'||method==='POST')?{Prefer:'return=representation'}:{}),apikey:publishableKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Request failed ('+r.status+')');let t=await r.text();return t?JSON.parse(t):null}
async function token(){if(!session)throw Error('Sign in first');if(Date.now()>session.expires_at*1000-60000){let remember=!!localStorage.harbourSession;session=await api('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token});persist(remember)}return session.access_token}
function lockPrivate(){
 authGeneration++;clearTimeout(expiryTimer);privateCheck=null;window.harbourBirth?.lock()
}
function verifyPrivate(){
 if(!window.harbourBirth)return Promise.resolve(true)
 if(!session||!configured){lockPrivate();return Promise.resolve(false)}
 if(privateCheck)return privateCheck
 let generation=authGeneration
 privateCheck=(async()=>{
  try{
   let t=await token(),u=await api('/auth/v1/user','GET',undefined,t)
   let members=await api('/rest/v1/family_members?select=user_id&user_id=eq.'+encodeURIComponent(u.id),'GET',undefined,t)
   if(!members.length)throw Error('Not a family member')
   let rows=await api('/rest/v1/family_plans?select=birthdates&limit=1','GET',undefined,t)
   if(generation!==authGeneration||!session)return false
   window.harbourBirth.unlock(rows[0]?.birthdates||{})
   clearTimeout(expiryTimer);expiryTimer=setTimeout(()=>{lockPrivate();status('Private details locked. Sign in again or reconnect to verify access.')},Math.max(0,session.expires_at*1000-Date.now()))
   return true
  }catch{
   if(generation===authGeneration){window.harbourBirth.lock();status('Private birth dates locked. Connect and verify your family login.')}
   return false
  }finally{if(generation===authGeneration)privateCheck=null}
 })()
 return privateCheck
}
window.addEventListener('storage',e=>{if(e.key==='harbourSession'&&!e.newValue){session=null;lockPrivate();display()}})
el('familyLogin').onsubmit=async e=>{e.preventDefault();if(!configured)return status('Owner must configure Supabase first.')
 let f=e.target,[u,p,remember]=f.elements
 try{let email=u.value.trim();if(!email.includes('@'))return status('Enter the shared account email.');session=await api('/auth/v1/token?grant_type=password','POST',{email,password:p.value});persist(remember.checked);f.reset();display();await verifyPrivate()}catch{status('Sign-in failed. Check connection and credentials.')}}
el('pull').onclick=async()=>{try{if(!await verifyPrivate())return;let t=await token(),rows=await api('/rest/v1/family_plans?select=id,people,updated_at&limit=1','GET',undefined,t)
 if(!rows.length)return status('No family copy yet.')
 if(!confirm('Replace this device’s contact list with the shared copy? Unsaved private date-of-birth edits will be lost.'))return
 let d=JSON.parse(localStorage.harbourNZ||'{}');d.names=rows[0].people.map(row=>row.slice(0,9));localStorage.harbourNZ=JSON.stringify(d);revision=rows[0].updated_at;localStorage.harbourRevision=revision;lockPrivate();location.reload()
 }catch{status('Unable to load. Check connection and sign-in.')}}
el('push').onclick=async()=>{try{if(!await verifyPrivate())return;let t=await token(),rows=await api('/rest/v1/family_plans?select=id,updated_at','GET',undefined,t),d=JSON.parse(localStorage.harbourNZ||'{}')
 if(rows.length&&rows[0].updated_at!==revision)return status('Shared copy changed. Load it before saving to avoid overwriting it.')
 let updated_at=new Date().toISOString(),res,privateFields=window.harbourBirth?{birthdates:window.harbourBirth.export()}:{}
 if(rows.length)res=await api('/rest/v1/family_plans?id=eq.'+rows[0].id+'&updated_at=eq.'+encodeURIComponent(revision),'PATCH',{people:(d.names||[]).map(row=>row.slice(0,9)),...privateFields,updated_at},t)
 else {let u=await api('/auth/v1/user','GET',undefined,t);res=await api('/rest/v1/family_plans','POST',{owner_id:u.id,people:(d.names||[]).map(row=>row.slice(0,9)),...privateFields,updated_at},t)}
 if(!Array.isArray(res)||res.length!==1)return status('Conflict. Load the latest copy.')
 revision=updated_at;localStorage.harbourRevision=revision;window.harbourBirth?.saved();status('Family copy saved. Others can load it.')
 }catch{status('Save failed. Your local copy is still available.')}}
el('logout').onclick=()=>{if(window.harbourBirth?.dirty()&&!confirm('Unsaved birth dates will be lost. Sign out anyway?'))return;session=null;lockPrivate();persist(false);localStorage.removeItem('harbourRevision');revision=null;display();status('Signed out. Local contacts remain on this device; clear browser site data on a shared phone.')}
display();verifyPrivate()
