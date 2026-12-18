import {relics} from './game.js'
import {keepers} from './keepers.js'
import {relicTier} from './expansion.js'
import {relicArtIds,relicArtRevision} from './relic-art.js'

const safe=val=>String(val??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))
const artIds=new Set(relicArtIds)
export function relicPicture(kind,id){
  const key=kind==='token'?'token':kind==='relic'&&Number.isInteger(id)&&relics[id]?id:null
  if(key==null||!artIds.has(String(key)))return '<span class="relic-icon relic-symbol" aria-hidden="true">✦</span>'
  const url=new URL(`./pixel-relics/${key}.png`,import.meta.url)
  url.searchParams.set('v',relicArtRevision)
  return `<img class="relic-icon" src="${url.href}" alt="" width="56" height="56" draggable="false">`
}
export function lootInfo(kind,id){
  if(kind==='token'&&keepers[id])return {kind,id,name:keepers[id].item,text:keepers[id].boon,label:'守关信物'}
  if(kind==='relic'&&relics[id])return {kind,id,name:relics[id][0],text:relics[id][1],label:relicTier(id)+'遗物'}
  return null
}
export function ownedLoot(run){
  return [...run.items.map(id=>lootInfo('relic',id)),...run.trophies.map(id=>lootInfo('token',id))].filter(Boolean)
}
export function newLoot(before,after){
  const left=new Map()
  for(const {kind,id} of before){const key=`${kind}:${id}`;left.set(key,(left.get(key)||0)+1)}
  return after.filter(({kind,id})=>{
    const key=`${kind}:${id}`,n=left.get(key)||0
    if(n)left.set(key,n-1)
    return !n
  })
}
const inspect=(i,label,content,cls='')=>`<button type="button" class="${cls}" data-act="inspectLoot" data-i="${i}" aria-label="查看${safe(label)}">${content}</button>`
export function relicRibbon(run,opening=[]){
  const items=ownedLoot(run)
  return `<section class="relic-ribbon" aria-label="本局遗物和信物">
    <button type="button" data-act="relicBag" aria-haspopup="dialog">遗物 ${run.items.length}${run.trophies.length?' · 信物 '+run.trophies.length:''}</button>
    <div class="relic-ribbon-icons">${items.map(({kind,id,name},i)=>inspect(i,name,relicPicture(kind,id),kind==='relic'&&id===run.fight?.sealed?'relic-sealed':'')).join('')}</div>
    ${opening.length?`<button type="button" data-act="openingReport" aria-haspopup="dialog">开局效果 ${opening.length}</button>`:''}
  </section>`
}
export function lootCard(entry,extra=''){
  const {kind,id,name,text,label}=entry
  return `<section class="relic-info">${relicPicture(kind,id)}<div><small>${safe(label)}${extra?' · '+safe(extra):''}</small><h3>${safe(name)}</h3><p>${safe(text)}</p></div></section>`
}
export function receivedLoot(items){
  return items.length?`<section class="received-loot" aria-label="本次获得"><h3>本次获得 · 已收入随身物品</h3>${items.map(item=>lootCard(item)).join('')}</section>`:''
}
export function inventoryPanel(run,items,selected){
  const item=items[selected]
  return items.length?`<div class="relic-bag-grid">${items.map(({kind,id,name},i)=>
    `<button type="button" data-act="inventoryItem" data-i="${i}" aria-label="${safe(name)}" aria-pressed="${i===selected}">${relicPicture(kind,id)}<span>${safe(name)}</span></button>`).join('')}</div>
    <div class="relic-bag-detail" aria-live="polite">${item?lootCard(item,item.kind==='relic'&&item.id===run.fight?.sealed?'暂被封印':''):'<p>点一个物品查看效果。</p>'}</div>`:'<p>本局还没有遗物或信物。</p>'
}
export const openingReport=effects=>`<ul class="opening-report">${effects.map(({kind,id,name,text})=>
  `<li>${relicPicture(kind,id)}<span><b>${safe(name)}</b><small>${safe(text)}</small></span></li>`).join('')}</ul>`
