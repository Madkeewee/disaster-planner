import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
const gh=(...args)=>execFileSync('gh',args,{encoding:'utf8'})
const path='repos/'+process.env.GITHUB_REPOSITORY+'/contents/bulletins.json'
let old={}
try{old=JSON.parse(readFileSync('bulletins.json','utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
const clean=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim().slice(0,220)
const sources=[
['Civil Defence','https://alerthub.civildefence.govt.nz/rss/pwp'],
['MetService','https://alerts.metservice.com/cap/rss'],
['NCSC','https://www.ncsc.govt.nz/'],
['GeoNet','https://api.geonet.org.nz/quake?MMI=3'],
['Queensland Emergency Alerts','https://publiccontent-qld-alerts.s3.ap-southeast-2.amazonaws.com/content/Feeds/QLDEmergencyAlerts/QLDEmergencyAlerts.xml','qld'],
['Queensland Fire Department','https://publiccontent-gis-psba-qld-gov-au.s3.amazonaws.com/content/Feeds/BushfireCurrentIncidents/bushfireAlert.xml','qld'],
['Bureau of Meteorology','https://www.bom.gov.au/fwo/IDZ00056.warnings_qld.xml','qld']]
const changes={nz:[],qld:[]}
const xmlText=s=>String(s||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&amp;/g,'&').replace(/&quot;/g,'"').trim()
function officialLink(raw){try{let u=new URL(xmlText(raw));if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return '';let host=u.hostname.toLowerCase();if(!/(^|\.)(bom\.gov\.au|qld\.gov\.au|govt\.nz|geonet\.org\.nz|metservice\.com)$/.test(host))return '';u.protocol='https:';return u.href}catch{return ''}}
const groups=await Promise.all(sources.map(async ([name,url,region='nz'])=>{
 const prev=old.groups?.find(g=>g.name===name)
 try{
 let res=await fetch(url,{headers:{"User-Agent":"Mozilla/5.0 (compatible; HarbourNZ/1.0; +https://github.com/Madkeewee/disaster-planner)"},signal:AbortSignal.timeout(18000)})
 if(!res.ok)throw Error(res.status)
 let s=await res.text(),items=[]
 if(name==='GeoNet'){
 for(let {properties:p,geometry:g} of JSON.parse(s).features){
 let [lon,lat]=g.coordinates
 if(Date.now()-Date.parse(p.time)<86400000 && (p.magnitude>=5||Math.hypot((lat+43.53)*111,(lon-172.63)*81)<150)){
 items.push({id:p.publicID,title:'M'+p.magnitude.toFixed(1)+' · '+p.locality,date:p.time,notify:p.magnitude>=5})
 }}
 }else if(name==='NCSC'){
 for(let m of s.matchAll(/<a\b[^>]*href=["'](?:https:\/\/www\.ncsc\.govt\.nz)?(\/alerts\/[a-z0-9-]+\/?)["'][^>]*>([\s\S]*?)<\/a>/gi)){
 if(!items.some(i=>i.id===m[1]))items.push({id:m[1],title:clean(m[2])||m[1].split('/')[2].replaceAll('-',' ')})
 }
 if(!items.length)throw Error('No alert links')
 items=items.slice(0,6)
 }else{
 if(!/<\/(rss|feed)>/i.test(s))throw Error('Feed format')
 for(let m of s.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)){
 let field=k=>clean(m[2].match(new RegExp('<'+k+'[^>]*>([\\s\\S]*?)</'+k+'>','i'))?.[1]||'')
 let title=field('title'),date=field('pubDate')||field('updated')||field('published')
 if(!title)throw Error('Missing title')
 let rawLink=m[2].match(/<link\b[^>]*>([\s\S]*?)<\/link>/i)?.[1]||m[2].match(/<link\b[^>]*href=["']([^"']+)["']/i)?.[1]||''
 let article=officialLink(rawLink)
 if(name==='Bureau of Meteorology'&&!article)throw Error('Missing official Bureau article link')
 items.push({title,date,id:field('guid')||field('id')||title+date,...(article?{url:article}:{}),notify:!/\b(test|exercise|no current|no active)\b/i.test(title)})
 }}
 console.log(name,items.length)
 const seen=new Set(prev?.seen||[])
 if(prev?.seen?.length||prev?.ok)for(let i of items)if(!seen.has(i.id)&&i.notify!==false)changes[region].push(name)
 return {name,region,items,ok:true,seen:[...new Set([...items.map(i=>i.id),...seen])].slice(0,300)}
 }catch(e){console.log(name,String(e));return {name,region,ok:false,reason:String(e).slice(0,80),items:[],seen:prev?.seen||[]}}
}))

// Public carrier-published notices; only report successful, validated responses.
// These endpoints are used by provider public status pages, but may change without notice.
async function carrierFetch(url,options={}){
 let r=await fetch(url,{...options,signal:AbortSignal.timeout(12000),headers:{accept:'application/json',...(options.headers||{})}})
 if(!r.ok)throw Error('HTTP '+r.status)
 return r.json()
}
function publishedItems(items){
 if(!Array.isArray(items)||items.some(v=>!v||typeof v!=='object'||Array.isArray(v)))throw Error('Unexpected notice format')
 let publicText=v=>typeof v==='string'?clean(v):''
 let summaries=items.slice(0,12).map(v=>{
  let area=publicText(v.location)||publicText(v.area)||publicText(v.suburb)||publicText(v.region)||publicText(v.title)||publicText(v.name)
  if(!area&&Array.isArray(v.locations))area=v.locations.map(p=>publicText(p)||publicText(p?.name)||publicText(p?.location)).filter(Boolean).slice(0,4).join(', ')
  let status=publicText(v.status)||publicText(v.outageType)||publicText(v.type)
  let description=publicText(v.description)||publicText(v.summary)||publicText(v.message)
  return {area,status,description}
 }).filter(v=>v.area||v.status||v.description)
 return {count:items.length,summaries}
}
async function checkCarrier(id){
 try{
  let items
  if(id==='one-nz'){
   let config=await carrierFetch('https://one.nz/getconfigvalues/outage-config.json')
   let entry=Object.entries(config||{}).find(([k,v])=>/mobile/i.test(k)&&typeof v==='string'&&/^[0-9a-f-]{30,}$/i.test(v))
   // Public mobile category ID used by the carrier's customer status page; verify the returned category.
   let mobileId=entry?.[1]||'00000193-8aa3-de85-a3d7-cfffbf4d0000'
   const query='{ outage:vodafonenz_networkoutage_NetworkOutageView(id:"'+mobileId+'") { name outageType items { ... on vodafonenz_networkoutage_NetworkOutageItemView { description location locations status } } } }'
   let data=await carrierFetch('https://api.public.one.nz/vf/public/brightspot-delivery-graphql-rest/delivery/graphql',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query})})
   if(data.errors?.length||!Array.isArray(data.data?.outage?.items)||!/(mobile|wireless)/i.test(String(data.data.outage.name||'')+' '+String(data.data.outage.outageType||'')))throw Error('Mobile notices not available or category unverified')
   items=data.data.outage.items
  }else{
   items=await carrierFetch('https://api.2degrees.nz/outages/publishedOutages')
  }
  let result=publishedItems(items)
  console.log(id,'published notices',result.count,'format keys:',Object.keys(items[0]||{}).join(', '))
  return {id,ok:true,checkedAt:new Date().toISOString(),...result}
 }catch(e){console.log(id,'unavailable:',String(e));return {id,ok:false,checkedAt:new Date().toISOString()}}
}
const carriers=await Promise.all(['one-nz','2degrees'].map(checkCarrier))

const data=JSON.stringify({time:new Date(),groups,carriers})
const args=old.time?['-f','sha='+gh('api',path,'--jq','.sha').trim()]:[]
gh('api',path,'-X','PUT','-f','message=Refresh public NZ and Queensland bulletins','-f','content='+Buffer.from(data).toString('base64'),...args)
for(let [region,issue,label] of [['nz','1','New Zealand'],['qld','2','Queensland']])if(changes[region].length)gh('issue','comment',issue,'--body',label+' bulletin activity from '+[...new Set(changes[region])].join(', ')+'. [Check the planner and official sources](https://madkeewee.github.io/disaster-planner/). Updates can include cancellations. This is an automated notice.')
