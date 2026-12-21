import assert from 'node:assert/strict'
import fs from 'node:fs'
import {bay,book,advance,record,surplus,lost,quote} from './local.deeprefit/augmentation.js'
const spec=JSON.parse(fs.readFileSync(new URL('./local.deeprefit/data/augmentation.json',import.meta.url)))
assert.equal(spec.table,'MODULES')
const room=spec.add[bay]
assert.deepEqual([room.kind,room.tech,room.max,room.cost,room.crew,room.draw,room.time],['deck','medicine',1,300,12,18,120])
const topics={training:{},medicine:{},energy:{}}
function setup(){
  const u={id:1,side:'friendly',hp:80,maxHp:100,hpBonus:0,extracted:true}
  const g={squad:[u,{...u,id:2}],medbay:[],party:new Set([1,2]),time:30,campaign:{
    ship:{supply:4000,hub:{slots:[bay,'medbay','training','workshop'].map(type=>({type,state:'built'})),
      tech:{done:Object.keys(topics),relic:200,alloc:'supply',stash:{food:200,supply:5000,credits:500}}}}}}
  const state={mode:'enhanced',roster:[1,2]}
  const buy=(choice,rev=state.augments?.revision||0,unit=u)=>book(g,state,unit,choice,rev,topics)
  return {state,u,g,buy,tech:g.campaign.ship.hub.tech,ship:g.campaign.ship}
}
{
 const {state,u,g,buy,tech,ship}=setup()
 for(const slot of ship.hub.slots){
  slot.state='damaged';assert(buy('vitality'));slot.state='built'
 }
 for(const flag of ['dead','downed','inbound','transit','away','boarded']){
  u[flag]=true;assert(buy('vitality'));delete u[flag]
 }
 tech.done=['medicine'];assert(buy('clotting'));tech.done.push('training')
 assert(buy('conditioning'));assert(buy('invalid'));assert(buy('constructor'));assert.equal(ship.supply,4000)
 assert.equal(buy('vitality'),null);assert.equal(ship.supply,3700)
 assert(buy('loader',1,g.squad[1]));assert.equal(g.medbay[0],u)
 advance(g,state,179.9);assert.equal(u.maxHp,100);advance(g,state,.1)
 assert.equal(g.medbay.length,0);assert.equal(u.maxHp,130);assert.equal(u.hp,104)
 assert.equal(u.hpBonus,30);assert(buy('vitality'));assert(buy('composure'))
 assert(buy('conditioning'));tech.done.push('energy');tech.current='energy';assert(buy('conditioning'));tech.current=null
 assert(buy('conditioning',0));assert.equal(surplus(tech),5900)
 assert.equal(buy('conditioning'),null);assert.equal(surplus(tech),5400)
 assert.deepEqual(tech.stash,{food:0,supply:4900,credits:500});assert.equal(tech.alloc,'supply')
 assert.equal(ship.supply,3700);assert.deepEqual([...g.party],[1,2])
 advance(g,state,10)
 const restored=structuredClone({g,state})
 advance(restored.g,restored.state,19);assert.equal(record(restored.state,1).rank,0)
 advance(restored.g,restored.state,1);advance(restored.g,restored.state,100)
 assert.equal(record(restored.state,1).rank,1);assert.equal(restored.g.squad[0].maxHp,140)
 assert.equal(restored.g.squad[0].hp,112);assert.equal(restored.g.medbay.length,0)
 console.log('Passed room requirements, medical eligibility, single booking, surplus RP and interrupted recovery')
}
{
 const {state,u,g,buy,tech,ship}=setup()
 assert.equal(buy('clotting'),null);advance(g,state,180)
 // Try the first twenty purchases on one soldier and keep the second at zero.
 for(let i=0;i<20;i++){
   const plan=quote('conditioning',record(state,u.id))
   assert.equal(plan.price,500*2**i);assert.equal(plan.seconds,30*2**i)
   tech.stash={};tech.relic=plan.price-.25
   assert(buy('conditioning'));assert.equal(tech.relic,plan.price-.25)
   tech.relic+=.25
   assert.equal(buy('conditioning'),null);assert.equal(tech.relic,0)
   advance(g,state,plan.seconds)
   assert.equal(u.maxHp,110+i*10);assert.equal(record(state,u.id).rank,i+1)
 }
 assert.equal(record(state,2).rank,0)
 assert.equal(buy('loader'),null);advance(g,state,120);assert(buy('loader'))
 assert.equal(buy('servo'),null);advance(g,state,120)
 assert.equal(ship.supply,2800);assert.equal(record(state,1).implant,'servo')
 assert.equal(buy('stabilizer'),null);const total=ship.supply
 u.dead=true;lost(g,state,u);assert.equal(ship.supply,total)
 assert.equal(state.augments.job,null);assert.equal(record(state,1).rank,0)
 assert.deepEqual(state.roster,[2]);assert(!g.medbay.includes(u))
 console.log('Passed 20 uncapped ranks, insufficient RP, implant replacement, death and per-soldier isolation')
}
