import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {act,create,practice,relics} from '../public/ascent/game.js'
import {captureBattle} from '../public/ascent/combat-events.js'
import {lootInfo,newLoot,relicPicture,relicRibbon,ownedLoot,inventoryPanel,openingReport} from '../public/ascent/relic-view.js'
import {relicArtIds} from '../public/ascent/relic-art.js'

const opening=create(42,'gambler')
Object.assign(opening.route[0][0],{kind:'fight',id:0})
opening.items=[0,6,9,10,16,18,30,58,87]
const standalone=structuredClone(opening)
const tape=captureBattle(opening,()=>act(opening,'enter',0))
act(standalone,'enter',0)
assert.deepEqual(opening,standalone,'showing startup effects does not change the replay or save')
const effects=tape.events.filter(event=>event.type==='openingEffect').map(event=>event.detail)
assert.deepEqual(effects.filter(e=>e.kind==='relic').map(e=>e.id).sort((a,b)=>a-b),[0,6,9,10,16,18,30,58,87])
for(const [id,label] of [[0,'必胜 +1'],[9,'能量 +1'],[10,'护甲 +10'],[30,'抽牌 +2'],[58,'敌方中毒 +4']])assert.equal(effects.find(e=>e.id===id)?.text,label)
assert.match(openingReport(effects),/磨平的硬币.*必胜 \+1/s)
assert.ok(relicRibbon(opening,effects).includes(`开局效果 ${effects.length}`))
const later=captureBattle(opening,()=>act(opening,'end'))
assert.ok(later.events.every(event=>event.type!=='openingEffect'),'later turns never get startup labels')
let tracked
const trial=practice(opening,0,(run,enter)=>{tracked=captureBattle(run,enter)})
assert.ok(trial.practice&&tracked.events.some(event=>event.type==='openingEffect'))

const event=create(1,'gambler');Object.assign(event,{phase:'event',room:{kind:'event',id:0}})
const before=ownedLoot(event)
act(event,'event',0)
const acquired=newLoot(before,ownedLoot(event))
assert.equal(acquired.length,1)
assert.equal(acquired[0].kind,'relic')
assert.match(inventoryPanel(event,ownedLoot(event),1),new RegExp(acquired[0].name))
assert.equal(newLoot(before,[...before,...before]).length,before.length,'duplicate copies are accounted for')
assert.equal(newLoot(before,[...before,lootInfo('token',0)])[0].kind,'token','token IDs do not collide with relic IDs')

if(process.argv.includes('--art')){
  assert.deepEqual(new Set(relicArtIds),new Set([...relics.keys()].map(String).concat('token')))
  const fingerprints=new Set()
  for(const key of relicArtIds){
    const png=readFileSync(new URL(`../public/ascent/pixel-relics/${key}.png`,import.meta.url))
    assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a')
    assert.equal(png.readUInt32BE(16),56)
    assert.equal(png.readUInt32BE(20),56)
    fingerprints.add(createHash('sha256').update(png).digest('hex'))
  }
  assert.equal(fingerprints.size,relics.length+1)
  assert.match(relicPicture('relic',0),/pixel-relics\/0\.png/)
}
console.log('Opening sources, receipt generation, relic IDs and deterministic saves verified.')
