import {projectUrl,publishableKey} from './family-config.js'
const root=document.createElement('article')
document.querySelector('#contacts').prepend(root)
root.innerHTML='<h2>Private family sync</h2><p id="syncStatus"></p><form id="familyLogin"><label>Shared email or username<input autocomplete="username" required></label><label>Password<input type="password" autocomplete="current-password" required></label><label class="task"><input type="checkbox" checked>Remember this device</label><button>Sign in</button></form><p id="syncHelp">Load merges shared contacts into this device. Save merges and shares your contacts with the family. Neither replaces your list.</p><button id="pull">Load family copy</button> <button id="push">Save family copy</button> <button id="recover">Restore device backup</button> <button id="logout">Sign out</button>'
const el=id=>document.getElementById(id),status=t=>el('syncStatus').textContent=t
let session=null,revision=null,privateCheck=null,expiryTimer=null,authGeneration=0
try{session=JSON.parse(localStorage.harbourSession||sessionStorage.harbourSession||'null');revision=localStorage.harbourRevision||null}catch{}
const configured=!!(projectUrl&&publishableKey)
function display(){el('familyLogin').hidden=!!session;for(let id of ['pull','push','recover','logout'])el(id).hidden=!session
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
const normalizeRow=row=>Array.from({length:9},(_,i)=>String(row?.[i]??'').trim())
const keyOf=row=>JSON.stringify(normalizeRow(row))
const dateFor=(dates,row)=>dates?.[keyOf(row)]||''
const nameOf=row=>row[0].trim().toLowerCase().replace(/\s+/g,' ')
const phoneOf=row=>row[1].replace(/[\s()-]/g,'')
function sameField(i,a,b){if(i===0)return nameOf([a])===nameOf([b]);if(i===1)return phoneOf(['',a])===phoneOf(['',b]);return a.toLowerCase()===b.toLowerCase()}
function contactsOnDevice(){let d=JSON.parse(localStorage.harbourNZ||'{}');if(d.names!==undefined&&!Array.isArray(d.names))throw Error('Invalid local contacts');return (d.names||[]).filter(r=>Array.isArray(r)&&String(r[0]||'').trim()).map(normalizeRow)}
// Match only compatible records; retain both copies when nonempty details disagree.
function mergePeople(local,remote,localDates={},remoteDates={},resolveBirth=null){
 let entries=[],conflicts=0
 function add(row,sourceDates){
  let r=normalizeRow(row);if(!r[0])return
  let birth=dateFor(sourceDates,r),exact=entries.find(e=>keyOf(e.row)===keyOf(r))
  if(exact){if(birth&&exact.birth&&birth!==exact.birth){if(!resolveBirth)throw Error('A contact has different private birth dates. Nothing was changed.');exact.birth=resolveBirth(r,exact.birth,birth)}else if(birth)exact.birth=birth;return}
  let named=entries.filter(e=>nameOf(e.row)===nameOf(r))
  let compatible=named.filter(e=>e.row.every((v,i)=>!v||!r[i]||sameField(i,v,r[i]))&&(!birth||!e.birth||birth===e.birth))
  if(compatible.length===1&&named.length===1){let e=compatible[0];e.row=e.row.map((v,i)=>v||r[i]);e.birth=e.birth||birth;return}
  if(named.length)conflicts++
  entries.push({row:r,birth})
 }
 local.forEach(r=>add(r,localDates));remote.forEach(r=>add(r,remoteDates))
 let people=entries.map(e=>e.row),birthdates=Object.create(null)
 for(let e of entries)if(e.birth)birthdates[keyOf(e.row)]=e.birth
 return {people,birthdates,conflicts}
}
function backupContacts(rows){
 if(!rows.length)return
 let backups=[]
 try{backups=JSON.parse(localStorage.harbourContactBackups||'[]')}catch{}
 if(!Array.isArray(backups))backups=[]
 if(JSON.stringify(backups[0]?.people)===JSON.stringify(rows))return
 backups.unshift({time:new Date().toISOString(),people:rows})
 localStorage.harbourContactBackups=JSON.stringify(backups.slice(0,5))
}
let syncing=false
function setBusy(value){syncing=value;for(let id of ['pull','push','recover','logout'])el(id).disabled=value}
const conflictNote=n=>n?' Conflicting contact details were kept as separate entries; review them rather than losing information.':''
async function syncFamily(upload){
 if(syncing)return
 setBusy(true);status(upload?'Merging and saving family copy…':'Loading and merging family copy…')
 try{
  if(!window.harbourBirth?.applyMerged)throw Error('The app is updating. Refresh once before syncing.')
  if(!await verifyPrivate())return
  let t=await token(),rows=await api('/rest/v1/family_plans?select=id,people,birthdates,updated_at&limit=1','GET',undefined,t)
  if(!Array.isArray(rows)||rows.length>1)throw Error('Unexpected family copy')
  let remote=rows[0],local=contactsOnDevice(),localDates=window.harbourBirth.export()
  if(remote&&!Array.isArray(remote.people))throw Error('Invalid family copy')
  let merged=mergePeople(local,remote?.people||[],localDates,remote?.birthdates||{},(r,deviceDate,sharedDate)=>{let keep=prompt('Different birth dates for '+r[0]+'. Type DEVICE to keep the date on this device, or SHARED to keep the family copy. Cancel leaves everything unchanged.','');if(keep?.trim().toUpperCase()==='DEVICE')return deviceDate;if(keep?.trim().toUpperCase()==='SHARED')return sharedDate;throw Error('Sync cancelled; birth dates were not changed')})
  backupContacts(local)
  if(upload){
   // Refetch/merge against latest data and use its revision as an optimistic concurrency check.
   let updated_at=new Date().toISOString(),payload={people:merged.people,birthdates:merged.birthdates,updated_at},res
   if(remote)res=await api('/rest/v1/family_plans?id=eq.'+encodeURIComponent(remote.id)+'&updated_at=eq.'+encodeURIComponent(remote.updated_at),'PATCH',payload,t)
   else {let u=await api('/auth/v1/user','GET',undefined,t);res=await api('/rest/v1/family_plans','POST',{owner_id:u.id,...payload},t)}
   if(!Array.isArray(res)||res.length!==1)throw Error('Shared copy changed during sync. Try again; local contacts are safe.')
   revision=res[0].updated_at||updated_at;localStorage.harbourRevision=revision
   if(JSON.stringify(contactsOnDevice())!==JSON.stringify(local)||JSON.stringify(window.harbourBirth.export())!==JSON.stringify(localDates))return status('Family copy saved, but newer edits on this device were kept. Save again to share them.')
   window.harbourBirth.applyMerged(merged.people,merged.birthdates,false);window.harbourBirth.saved()
   status('Family copy saved · '+merged.people.length+' contacts shared.'+conflictNote(merged.conflicts))
  }else{
   revision=remote?.updated_at||null;if(revision)localStorage.harbourRevision=revision;else localStorage.removeItem('harbourRevision')
   let dirty=window.harbourBirth.dirty()||Object.entries(merged.birthdates).some(([k,v])=>remote?.birthdates?.[k]!==v)
   window.harbourBirth.applyMerged(merged.people,merged.birthdates,dirty)
   status((remote?'Family copy merged · ':'No shared copy yet. Kept all ') +merged.people.length+' contacts on this device. Choose Save family copy to share them.'+conflictNote(merged.conflicts))
  }
 }catch(e){status((e?.message||'Sync failed')+'. Your local contacts have not been replaced.')}
 finally{setBusy(false)}
}
el('pull').onclick=()=>syncFamily(false)
el('push').onclick=()=>syncFamily(true)
el('recover').onclick=async()=>{
 if(syncing)return
 setBusy(true)
 try{
  if(!await verifyPrivate())return
  if(!window.harbourBirth?.applyMerged)throw Error('Refresh once before restoring.')
  let backups=JSON.parse(localStorage.harbourContactBackups||'[]')
  if(!backups.length)return status('No contact backups on this device. Check any other device that still has the original contacts.')
  let current=contactsOnDevice()
  if(!confirm('Merge the last '+backups.length+' device backup(s) with current contacts? Current contacts will be kept. Date of birth is not stored in these backups.'))return
  let merged=mergePeople(current,backups.flatMap(b=>b.people||[]),window.harbourBirth.export(),{})
  backupContacts(current);window.harbourBirth.applyMerged(merged.people,merged.birthdates,window.harbourBirth.dirty())
  status('Device contacts restored and merged · '+merged.people.length+' contacts. Save family copy to share them.'+conflictNote(merged.conflicts))
 }catch(e){status('Unable to restore device backup. Current contacts remain available.')}
 finally{setBusy(false)}
}
el('logout').onclick=()=>{if(window.harbourBirth?.dirty()&&!confirm('Unsaved birth dates will be lost. Sign out anyway?'))return;session=null;lockPrivate();persist(false);localStorage.removeItem('harbourRevision');revision=null;display();status('Signed out. Local contacts remain on this device; clear browser site data on a shared phone.')}
display();verifyPrivate()
