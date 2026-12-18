import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {install} from './local.deeprefit/main.js'
if (!process.argv[2]) throw Error('Pass the path to your Dropnauts resources/app.asar file. See README.md for an example.')
const b=fs.readFileSync(process.argv[2])
const h=JSON.parse(b.toString('utf8',16,16+b.readUInt32LE(12)))
const entries=h.files.dist.files.assets.files
function source(prefix){
  const k=Object.keys(entries).find(k=>k.startsWith(prefix)&&k.endsWith('.js'))
  const v=entries[k], i=8+b.readUInt32LE(4)+Number(v.offset)
  return b.toString('utf8',i,i+v.size)
}
const s=source('boot-')
// The game renamed internal variables in build 27492408. The mod uses
// the public exports, but these isolated tests also need the original names.
const latest=!!entries['boot-BvNZvVKJ.js']
const current=!!entries['boot-Ic72MHNm.js']
const bindings=latest
  ? ['on as eT','k5e as eq','K_ as er','VE as f9','LUo as f2','Yd as et','nHt as IS','eHt as IV']
  : current
  ? ['on as eT','w5e as eq','K_ as er','KE as f9','SUo as f2','Vd as et','JFt as IS','XFt as IV']
  : ['on as eT','l5e as eq','j_ as er','WE as f9','JCo as f2','Kd as et','IFt as IS','CFt as IV']
for(const binding of bindings) assert(s.includes(binding),'Missing game export '+binding)
const view=source('loadout-view-')
assert(view.includes('E.map(')&&view.includes('Q.map('))
const get=r=>assertMatch(s.match(r))
function assertMatch(m){assert(m);return m[1]}
const ctx=vm.createContext({})
const core=vm.runInContext(latest ? `
const k5e=${get(/k5e=(\[.*?\]),xY=/)},VE=${get(/const VE=(\[.*?\]),b4n=/)},
K_=${get(/const K_=(\[.*?\]),A_=/)},Yd=${get(/,Yd=(\[.*?\]);Yd.map/)},
rifle=${get(/p4n=\{rifle:(\{.*?\}),smg:/)},Htn=new Map,Qg={},aye=(x,a,b)=>Math.max(a,Math.min(x,b)),
xY=${get(/,xY=(e=>k5e\[.*?\]),g4n=/)}
${get(/(function LUo\(.*?\})const CUo/)}
${get(/(function HHe\(.*?\})const CN/)}
;({eq:k5e,er:K_,f9:VE,f2:LUo,et:Yd,eT:{rifle},mY:xY,SHe:HHe})
` : current ? `
const w5e=${get(/w5e=(\[.*?\]),kY=/)},KE=${get(/const KE=(\[.*?\]),f4n=/)},
K_=${get(/const K_=(\[.*?\]),A_=/)},Vd=${get(/,Vd=(\[.*?\]);Vd.map/)},
rifle=${get(/l4n=\{rifle:(\{.*?\}),smg:/)},Utn=new Map,Qg={},oye=(x,a,b)=>Math.max(a,Math.min(x,b)),
kY=${get(/,kY=(e=>w5e\[.*?\]),d4n=/)}
${get(/(function SUo\(.*?\})const TUo/)}
${get(/(function PHe\(.*?\})const LN/)}
;({eq:w5e,er:K_,f9:KE,f2:SUo,et:Vd,eT:{rifle},mY:kY,SHe:PHe})
` : `
const l5e=${get(/l5e=(\[.*?\]),mY=/)},WE=${get(/const WE=(\[.*?\]),Z6n=/)},
j_=${get(/const j_=(\[.*?\]),T_=/)},Kd=${get(/,Kd=(\[.*?\]);Kd.map/)},
rifle=${get(/q6n=\{rifle:(\{.*?\}),smg:/)},btn=new Map,Yg={},Vge=(x,a,b)=>Math.max(a,Math.min(x,b)),
mY=${get(/,mY=(e=>l5e\[.*?\]),V6n=/)}
${get(/(function JCo\(.*?\})const eUo/)}
${get(/(function SHe\(.*?\})const \$N/)}
;({eq:l5e,er:j_,f9:WE,f2:JCo,et:Kd,eT:{rifle},mY,SHe})
`,ctx,{timeout:1000})
const T=await import('data:text/javascript;base64,'+Buffer.from(source('three-')).toString('base64'))
core.IV=Number(get(latest ? /eHt=(\d+),/ : current ? /XFt=(\d+),/ : /CFt=(\d+),/))
core.IS=latest ? vm.runInNewContext(get(/(function nHt\(.*?\})const nYa/)+';nHt',
  {Bie:false,JFt:.2,Uge:.6,Yp:()=>1,pEe:.1})
  : current ? vm.runInNewContext(get(/(function JFt\(.*?\})const qVa/)+';JFt',
  {Fie:false,ZFt:.2,Cge:.6,Yp:()=>1,uEe:.1})
  : vm.runInNewContext(get(/(function IFt\(.*?\})const wVa/ )+';IFt',
  {Lie:false,LFt:.2,Mge:.6,Kp:()=>1,XRe:.1})
core.oK={}
let sightMultiplier
core.K9=fn=>{sightMultiplier=fn}
let hooks
const api={registerSystem(h){hooks=h},log:console.log}
install(api,core,T)
assert.throws(()=>install(api,core,T))
const rifle=core.eT.rifle
const u={side:'friendly',weaponKey:'rifle',w:rifle,gunMk:3,armour:4}
const enemy={...u,side:'hostile'}
const game={squad:[u,enemy]}
for(const [mk,armour,damage,recoil,torso] of [[3,4,1.3,.6,6],[4,5,1.4,.5,7],[2,3,1.2,.7,5]]){
  Object.assign(u,{gunMk:mk,armour})
  hooks.siteLoaded(game)
  for(let i=0;i<50;i++)hooks.update(game)
  const m=core.mY(u)
  assert(Math.abs(u.w.dmg*m.dmg-rifle.dmg*damage)<1e-8)
  assert(Math.abs(u.w.recoil*m.recoil-rifle.recoil*recoil)<1e-8)
  assert.equal(core.SHe(u).torso,torso)
  assert.equal(enemy.w,rifle)
  assert.equal(enemy.zones,undefined)
}
assert.equal(u.w,rifle)
Object.assign(u,{plateKit:3,armour:5,gunMk:4,sidearm:true,w:{dmg:5}})
hooks.update(game)
assert.equal(u.w.dmg,5)
assert.equal(core.SHe(u).leg,4)
console.log('Passed damage, recoil, zone protection, plates, downgrade, sidearm and enemy isolation')
assert(!Object.keys(u).includes('zones'))
const restored={...u,w:rifle,sidearm:false}
hooks.siteLoaded({squad:[restored]})
assert.equal(core.SHe(restored).torso,7)
restored.armour=1
hooks.update({squad:[restored]})
assert.equal(restored.zones,undefined)
const combat=source('combat-system-')
const purchase=vm.runInNewContext(getFromCombat()+';H',{
  h:core.eq,R:hub=>hub.ready,v:(_,row)=>row.cost,C:()=>null,I:null,i:key=>key
})
function getFromCombat(){
  return assertMatch(combat.match(/(function P\(e,t,s\).*?function H\(e,t,s\).*?\})He\("combat.refit"/))
}
const campaign={ship:{supply:150,hub:{ready:false}}}
const recruit={gunMk:2}
assert(purchase(campaign,recruit,2))
campaign.ship.hub.ready=true
assert.equal(purchase(campaign,recruit,2),null)
assert.equal(campaign.ship.supply,90)
assert.equal(purchase(campaign,recruit,3),null)
assert.equal(campaign.ship.supply,0)
assert.equal(recruit.gunMk,4)
assert(purchase(campaign,recruit,4))
console.log('Passed simulated reload and native refit purchase checks with mocked hub and prices')

const upper=new T.J()
const jumper={...restored,armour:6,plateKit:0,body:{upper}}
const team={squad:[jumper]}
hooks.siteLoaded(team)
hooks.update(team)
assert.deepEqual([...core.er].slice(4).map(x=>x.name),['Bastion','Citadel','Nightfall','Vanguard'])
assert.deepEqual({...core.SHe(jumper)},{head:9,torso:10,arm:7,leg:8})
assert.equal(upper.children.length,1)
assert.equal(upper.children[0].name,'')
assert.equal(upper.children[0].children[0].geometry.type,'BoxGeometry')
jumper.body={upper:new T.J()}
hooks.update(team)
assert.equal(upper.children.length,0)
assert.equal(jumper.body.upper.children.length,1)
jumper.armour=3
hooks.update(team)
assert.equal(jumper.body.upper.children.length,0)
assert.equal(jumper.zones,undefined)
console.log('Passed Nightfall stats, mesh creation, body replacement and removal')

// Changing outfits can reuse a soldier's body. Check that each change
// replaces all three pieces, even when the game rebuilds just one leg.
{
  const body=()=>({upper:new T.J(),legL:new T.J(),legR:new T.J(),hunch:.13})
  const recruit=armour=>({side:'friendly',armour,body:body(),nvg:false,maxHp:100,hp:100})
  const one=recruit(4),two=recruit(4)
  const squad={squad:[one,two]}
  const parts=u=>[u.body.upper,u.body.legL,u.body.legR].map(p=>p.children[0])
  const widths=[]
  hooks.siteLoaded(squad)
  const initial=parts(one)
  assert.notEqual(initial[0],parts(two)[0])
  assert.equal(initial[0].children[0].geometry,parts(two)[0].children[0].geometry)
  for(const [id,name,plate,light] of [[4,'Bastion',0x53594b,0xedac5c],[5,'Citadel',0x374960,0x7bd1ee]]){
    one.armour=id
    hooks.update(squad)
    const [torso,left,right]=parts(one)
    assert.equal(torso.name,name+' upper')
    assert.equal(torso.rotation.x,one.body.hunch)
    assert.notEqual(left,right)
    assert.equal(left.children[0].geometry,right.children[0].geometry)
    assert.equal(one.nvg,false)
    assert.equal(one.maxHp,100)
    assert.deepEqual({...one.zones},{...core.f9[id]})
    for(const piece of [torso,left,right]){
      assert.equal(piece.children.length,2)
      const [armor,lights]=piece.children.map(mesh=>mesh.geometry)
      for(const g of [armor,lights]){
        g.computeBoundingBox()
        assert(g.attributes.position.array.every(Number.isFinite))
        assert(g.attributes.normal.array.every(Number.isFinite))
        assert.equal(g.attributes.position.count,g.attributes.color.count)
      }
      const colors=armor.attributes.color
      const palette=new Set()
      const sample=new T.C()
      for(let i=0;i<colors.count;i++) palette.add(sample.fromBufferAttribute(colors,i).getHex())
      assert(palette.has(plate) && palette.has(0x1b252b))
      assert.equal(new T.C().fromBufferAttribute(lights.attributes.color,0).getHex(),light)
    }
    widths.push(torso.children[0].geometry.boundingBox.max.x)
    one.body.legL.rotation.x=.6
    const knee=new T.V(0,-.4,.17)
    assert(left.localToWorld(knee.clone()).distanceTo(right.localToWorld(knee.clone()))>.2)
    hooks.update(squad)
    assert.equal(parts(one)[0],torso)
    one.body.legL=new T.J()
    hooks.liveRestore(squad)
    assert.equal(left.parent,null)
    assert.equal(parts(one)[1].parent,one.body.legL)
    assert.equal(parts(two)[0].name,'Bastion upper')
  }
  assert(widths[1]>widths[0])
  for(const id of [6,5,4,3]){
    const old=parts(one)
    one.armour=id
    hooks.update(squad)
    assert(old.every(part=>part.parent===null))
    for(const limb of [one.body.upper,one.body.legL,one.body.legR]){
      assert.equal(limb.children.length,id===3?0:1)
    }
  }
}
console.log('Passed Bastion and Citadel models, colors, fit, swaps, reload and removal')

assert.equal(core.er[6].cost,200)
assert.equal(jumper.nvg,undefined)
Object.assign(jumper,{armour:6,pos:{x:0,z:0},nvg:false})
const targets=[55,56,-20,15,12].map(x=>({pos:{x,z:0},side:'hostile'}))
targets[3].dead=true
targets[4].structure=true
Object.assign(team,{time:10,enemies:targets,nav:{los:(x,z,tx)=>tx>0},atmos:{dark:1}})
hooks.update(team)
assert.equal(jumper.nvg,true)
assert(!Object.keys(jumper).includes('nvg'))
assert.deepEqual(hooks.sight(team),[[0,0,44*.8,true,'nvg']])
assert.deepEqual(targets.map(t=>t.revealedUntil),[10.5,undefined,undefined,undefined,undefined])
jumper.boarded=true
team.time=11
hooks.update(team)
assert.deepEqual(hooks.sight(team),[])
assert.equal(targets[0].revealedUntil,10.5)
jumper.boarded=false
jumper.armour=5
team.time=12
hooks.update(team)
assert.equal(jumper.nvg,false)
assert.deepEqual(hooks.sight(team),[])
assert.equal(targets[0].revealedUntil,10.5)
console.log('Passed price, night sight, thermal range, obstructions, boarding and unequip')

// Two wearers spotting the same enemy should still produce just one glow.
{
  const scout=()=>({side:'friendly',armour:6,pos:{x:0,z:0}})
  const unit=(x,extra={})=>({side:'hostile',pos:{x,z:0},mesh:new T.J(),...extra})
  const atLimit=unit(55,{revealedUntil:30}), nearby=unit(8)
  const others=[unit(56),unit(-10,{revealedUntil:30}),unit(6,{side:'friendly'}),
    unit(7,{civilian:true}),unit(9,{neutral:true}),unit(10,{indoors:true}),
    unit(11,{calm:true}),unit(12,{mounted:true}),unit(13,{structure:true})]
  const mission={squad:[scout(),scout()],time:0,nav:{los:(x,z,tx)=>tx>0},
    enemies:[atLimit,nearby,...others]}
  const glow=t=>t.mesh.getObjectByName('Nightfall thermal')
  hooks.update(mission)
  const first=glow(atLimit)
  assert(first && glow(nearby))
  assert(others.every(t=>!glow(t)))
  assert.equal(atLimit.mesh.children.length,1)
  assert.equal(first.material,glow(nearby).material)
  assert.equal(first.material.depthTest,true)
  assert.equal(first.material.depthWrite,false)
  const hits=[]
  first.raycast(null,hits)
  assert.equal(hits.length,0)
  mission.time=.25
  hooks.update(mission)
  assert.equal(glow(atLimit),first)
  assert.equal(atLimit.mesh.children.length,1)
  // A longer reveal from another source must not extend the heat signature.
  mission.nav.los=()=>false
  nearby.dead=true
  mission.time=.26
  hooks.update(mission)
  assert(!glow(nearby))
  mission.time=.65
  hooks.update(mission)
  first.onBeforeRender()
  assert(Math.abs(first.material.uniforms.strength.value-.5)<1e-6)
  mission.time=.75
  hooks.update(mission)
  assert(!glow(atLimit))
  assert.equal(atLimit.revealedUntil,30)
  mission.nav.los=()=>true
  for(const reset of [hooks.siteLoaded,hooks.liveRestore,hooks.aboard]){
    mission.time+=.25
    hooks.update(mission)
    assert(glow(atLimit))
    reset(mission)
    assert(!glow(atLimit))
  }
}
console.log('Passed thermal glow filtering, shared spotting, fading, cleanup and targeting checks')

// Check the three tables together. Each gun needs a matching piece of
// gear, an information card and a model with a muzzle and two handholds.
{
  const read=path=>JSON.parse(fs.readFileSync(new URL('./local.deeprefit/'+path,import.meta.url)))
  const tables=Object.fromEntries(read('data/weapons.json').map(t=>[t.table,t.add]))
  const registry=read('registry.json')
  for(const [name,mag] of Object.entries({plasmaRifle:30,railgun:4,minigun:180,heavySniper:6})){
    const key='local.deeprefit:'+name
    const gun=core.eT[key]=tables.WDEF[key]
    const recipe=read('props/'+name+'.json')
    assert.equal(recipe.id,gun.prop)
    assert(registry.some(row=>row.id===recipe.id && !row.placeholder))
    assert.equal(recipe.hand.muzzle.length,3)
    assert(recipe.hand.grip[0]<recipe.hand.fore[0] && recipe.hand.fore[0]<recipe.hand.muzzle[0])
    assert(recipe.parts.every(p=>recipe.tiles[p.tile]))
    assert(tables.GUNS[key].roles.length && tables.GUNS[key].cost>0 && tables.WINFO[key].model)
    assert.equal(gun.mag,mag)
    assert(gun.modes.includes(gun.mode) && gun.mags>0 && gun.reload>0)
    const holder={side:'friendly',weaponKey:key,w:gun,gunMk:4,armour:2}
    hooks.update({squad:[holder]})
    assert(Math.abs(holder.w.dmg*core.mY(holder).dmg - gun.dmg*1.4)<1e-8)
    assert.equal(holder.w.mag,mag)
  }
}
console.log('Passed all four weapon definitions, models, magazines and Mk V refits')
