import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {equipment,install} from './local.deeprefit/main.js'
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
// The game changes its private names between builds. Extract the functions
// from the installed game so changes to the actual math fail these tests.
const build27524100=!!entries['boot-C3iwc6_q.js']
const latest=!!entries['boot-BvNZvVKJ.js']
const current=!!entries['boot-Ic72MHNm.js']
const bindings=build27524100
  ? ['ln as eT','Txe as eq','T5 as er','xC as f9','rVo as f2','pu as et','eKt as Jk','Qqt as Jn',
    'Qn as oM','k8n as KD','$l as fr','s1r as Jm','AX as hR','UQs as p2']
  : latest
  ? ['on as eT','k5e as eq','K_ as er','VE as f9','LUo as f2','Yd as et','nHt as IS','eHt as IV']
  : current
  ? ['on as eT','w5e as eq','K_ as er','KE as f9','SUo as f2','Vd as et','JFt as IS','XFt as IV']
  : ['on as eT','l5e as eq','j_ as er','WE as f9','JCo as f2','Kd as et','IFt as IS','CFt as IV']
for(const binding of bindings) assert(s.includes(binding),'Missing game export '+binding)
const view=source('loadout-view-')
assert(view.includes('E.map(')&&view.includes('Q.map('))
const get=r=>assertMatch(s.match(r))
function assertMatch(m){assert(m,'Game code changed. Check the matching build before using this test.');return m[1]}
const ctx=vm.createContext({})
const core=vm.runInContext(build27524100 ? `
const Txe=${get(/Txe=(\[.*?\]),AX=/)},xC=${get(/const xC=(\[.*?\]),KAn=/)},
T5=${get(/const T5=(\[.*?\]),a5=/)},pu=${get(/,pu=(\[.*?\]);pu.map/)},
rifle=${get(/WAn=\{rifle:(\{.*?\}),smg:/)},wln=new Map,My={},swe=(x,a,b)=>Math.max(a,Math.min(x,b)),
AX=${get(/,AX=(e=>Txe\[.*?\]),GAn=/)}
${get(/(function rVo\(.*?\})const iVo/)}
${get(/(function jGe\(.*?\})const xF/)}
;({eq:Txe,er:T5,f9:xC,f2:rVo,et:pu,eT:{rifle},mY:AX,SHe:jGe})
` : latest ? `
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
core.IV=Number(get(build27524100 ? /Qqt=(\d+),/ : latest ? /eHt=(\d+),/ : current ? /XFt=(\d+),/ : /CFt=(\d+),/))
core.IS=build27524100 ? vm.runInNewContext('const '+get(/(E2e=[.\d]+,Xqt=[.\d]+,P9e=[.\d]+),RBs=/)+';'+
  get(/(function eKt\(.*?\})const Elr/)+';eKt',{cde:false,Sp:()=>1})
  : latest ? vm.runInNewContext(get(/(function nHt\(.*?\})const nYa/)+';nHt',
  {Bie:false,JFt:.2,Uge:.6,Yp:()=>1,pEe:.1})
  : current ? vm.runInNewContext(get(/(function JFt\(.*?\})const qVa/)+';JFt',
  {Fie:false,ZFt:.2,Cge:.6,Yp:()=>1,uEe:.1})
  : vm.runInNewContext(get(/(function IFt\(.*?\})const wVa/ )+';IFt',
  {Lie:false,LFt:.2,Mge:.6,Kp:()=>1,XRe:.1})
core.oK={absorb:null}
let sightMultiplier
core.K9=fn=>{sightMultiplier=fn}
let hooks
const orders={},fields={},catalog={},cards={}
const api={registerSystem(h){hooks=h},log:console.log,
  getTable:name=>name==='GUNS'?catalog:cards,
  registerOrder(name,fn){return orders[name]=fn},
  registerCampaignField(name,init){
    const key='mod:local.deeprefit:'+name
    fields[key]=init
    return key
  },
  patchTable({table,patch}){
    assert.equal(table,'WDEF')
    for(const [key,values] of Object.entries(patch)){
      assert(key.startsWith('local.deeprefit:'))
      assert.deepEqual(Object.keys(values),['dmg'])
      Object.assign(core.eT[key],values)
    }
  }}
const live=build27524100
  ? {eq:core.eq,er:core.er,f2:core.f2,f9:core.f9,et:core.et,Jn:core.IV,Jk:core.IS,
    oM:core.oK,KD:core.K9,fr:()=>{},Jm:()=>0}
  : {...core,fq:()=>{},IU:()=>0}
assert.throws(()=>equipment({...live,oK:null,oM:null},core.eT),/combat and sight/)
const selected=equipment(live,core.eT)
assert.throws(()=>install(api,selected,{}),/model and thermal/)
assert.equal(hooks,undefined)
assert.equal(sightMultiplier,undefined)
install(api,selected,T)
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
const purchase=vm.runInNewContext(getFromCombat()+(build27524100?';P':';H'),{
  h:core.eq,R:hub=>hub.ready,v:(_,row)=>row.cost,C:()=>null,I:null,i:key=>key
})
function getFromCombat(){
  if(build27524100)return assertMatch(combat.match(/(function H\(e,t,s\)\{if\(!e\?\.ship.*?function P\(e,t,s\).*?\})Pe\("combat.refit"/))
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
assert.deepEqual([...core.er].slice(4).map(x=>x.name),['Bastion','Citadel','RX-4 Specter','AX-7 Atlas'])
assert.deepEqual({...core.SHe(jumper)},{head:9,torso:10,arm:7,leg:8})
assert.equal(upper.children.length,1)
assert.equal(upper.children[0].name,'RX-4 Specter upper')
assert.equal(upper.children[0].children[0].geometry.type,'BoxGeometry')
jumper.body={upper:new T.J()}
hooks.update(team)
assert.equal(upper.children.length,0)
assert.equal(jumper.body.upper.children.length,1)
jumper.armour=3
hooks.update(team)
assert.equal(jumper.body.upper.children.length,0)
assert.equal(jumper.zones,undefined)
console.log('Passed Specter stats, mesh creation, body replacement and removal')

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
const nightRange=44*(build27524100 ? .92 : .8)
assert.deepEqual(hooks.sight(team),[[0,0,nightRange,true,'nvg']])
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
  const glow=t=>t.mesh.getObjectByName('Thermal signature')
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

// Compare the two suits in the same night mission. The blue sweep should
// run once per wearer but an overlapping target only gets one amber dot.
{
  const scout=armour=>({side:'friendly',armour,pos:{x:0,z:0}})
  const unit=(x,other={})=>({side:'hostile',pos:{x,z:0},mesh:new T.J(),...other})
  const first=scout(7),second=scout(7),older=scout(6)
  const edge=unit(100),far=unit(101),covered=unit(-42),limit=unit(150)
  const ignored=[unit(151),unit(20,{side:'friendly'}),unit(10,{dead:true}),
    unit(11,{neutral:true}),unit(7,{civilian:true}),unit(9,{calm:true}),unit(12,{boarded:true}),
    unit(20,{mounted:true}),unit(8,{structure:true}),unit(9,{indoors:true})]
  const mission={squad:[first,second,older],time:0,atmos:{dark:1},
    nav:{los:(x,z,tx)=>tx>=0},fog:{seen:()=>false},enemies:[edge,far,covered,limit,...ignored]}
  const dots=[],rings=[]
  const ctx={save(){},restore(){},beginPath(){},stroke(){},fill(){},
    arc(x,z,r){(r===2.1?dots:rings).push([x,z,r])}}
  const read=()=>{
    dots.length=rings.length=0
    hooks.minimap(ctx,(x,z)=>[x,z],mission)
    return dots.map(d=>d[0])
  }
  hooks.update(mission,0)
  assert.deepEqual(hooks.sight(mission).map(row=>row[2]),[44,44,nightRange])
  assert.equal(sightMultiplier(mission,first)*core.IS(mission,true),1)
  assert.equal(sightMultiplier(mission,older),1)
  assert.equal(sightMultiplier(mission,unit(12,{armour:7})),1)
  mission.atmos.stormCut=.2
  assert.equal(hooks.sight(mission)[0][2],44*.8)
  assert(Math.abs(sightMultiplier(mission,first)*core.IS(mission,true)-.8)<1e-7)
  mission.atmos.stormCut=0
  assert.equal(edge.revealedUntil,.5)
  assert(edge.mesh.getObjectByName('Thermal signature'))
  assert([far,covered,limit].every(u=>u.revealedUntil>0&&!u.mesh.children.length))
  assert(ignored.every(u=>u.revealedUntil==null&&!u.mesh.children.length))
  assert.deepEqual(read(),[100,101,-42,150])
  assert.equal(rings.length,2)
  covered.pos.x=-49
  limit.pos.x=160
  mission.time=1
  hooks.update(mission,1)
  assert.deepEqual(read(),[100,101,-49,160])
  assert.equal(rings[0][2],75)
  mission.time=2
  hooks.update(mission,1)
  assert.deepEqual(read(),[100,101,-49])
  mission.fog.seen=x=>x===100
  assert.deepEqual(read(),[101,-49])
  covered.dead=true
  assert.deepEqual(read(),[101])
  hooks.liveRestore(mission)
  assert.deepEqual(read(),[])
  hooks.update(mission,0)
  assert.deepEqual(read(),[101])
  first.armour=6
  second.boarded=true
  hooks.update(mission,0)
  assert.deepEqual(read(),[])
  assert.equal(sightMultiplier(mission,second),1)
  first.armour=7
  hooks.update(mission,0)
  hooks.aboard(mission)
  assert.deepEqual(read(),[])
}
console.log('Passed full night sight, 100 m thermal, 150 m radar, shared pings, tracking and cleanup')

// Separate the sensors by more than two scan radii. Each contact can
// only come from its own sensor. Losing a mast should leave the rest on.
{
  const mk=(x,more={})=>({side:'friendly',pos:{x,z:0},...more})
  const suit=mk(0,{armour:7}),scout=mk(500,{armour:7})
  const car=mk(1000,{isVehicle:true,crew:[{}]})
  const drone=mk(1500,{isDrone:true})
  const radar={kind:'radar',x:2000,z:0,built:true,online:true}
  const tether={...radar,kind:'droneMast',x:2500}
  const enemies=Array.from({length:8},(_,i)=>mk(i*500+149,{side:'hostile'}))
  const mission={squad:[suit,scout],time:0,nav:{los:()=>false},enemies,
    vehicles:[car,mk(3000,{crewed:true,side:'hostile'})],
    drones:[drone,mk(3500,{side:'hostile'})],
    fob:{powered:true,structures:[radar,tether],isOn:m=>m.online}}
  const see=()=>enemies.map(t=>t.revealedUntil>mission.time)
  const tick=dt=>{mission.time+=dt;hooks.update(mission,dt)}
  tick(0)
  assert.deepEqual(see(),[true,true,true,true,true,true,false,false])
  assert.equal(suit.target,undefined)
  assert.equal(car.target,undefined)
  car.crew=[]
  radar.online=false
  tick(.6)
  assert.deepEqual(see(),[true,true,false,true,false,true,false,false])
  car.crewed=true
  drone.dead=true
  mission.fob.powered=false
  scout.downed=true
  tick(.6)
  assert.deepEqual(see(),[true,false,true,false,false,false,false,false])
  enemies[2].revealedUntil=300
  car.wrecked=true
  drone.dead=false
  drone.removed=true
  mission.fob.powered=true
  tether.wrecked=true
  tick(.6)
  assert.deepEqual(see(),[true,false,true,false,false,false,false,false])
  suit.extracted=true
  tick(.6)
  assert.deepEqual(see(),[false,false,true,false,false,false,false,false])
  assert.equal(enemies[2].revealedUntil,300)
}
console.log('Passed linked radar coverage, crew changes, power loss, sensor removal and independent sightings')

const legs={upper:new T.J(),legL:new T.J(),legR:new T.J()}
jumper.body=legs
jumper.armour=6
hooks.update(team)
hooks.update(team)
for(const limb of Object.values(legs)) assert.equal(limb.children.length,1)
assert.notEqual(legs.legL.children[0],legs.legR.children[0])
assert.equal(legs.legL.children[0].children.length,11)
jumper.armour=1
hooks.update(team)
for(const limb of Object.values(legs)) assert.equal(limb.children.length,0)
const parts=source('loadout-parts-')
assert(parts.includes('[o.weapon,o.mk,o.armour,'))
const draw=build27524100
  ? vm.runInNewContext(parts.slice(parts.indexOf('function H(o,t,s='),parts.indexOf('const X=(o,t,s)'))+';H',{S:{w:64,h:100},O:()=>null,L:{},U:{}})
  : vm.runInNewContext(parts.slice(parts.indexOf('function U('),parts.indexOf('const K=(o,t,s)'))+';U',{S:{w:64,h:100},O:{},F:{}})
const pixels=Array.from({length:100},()=>Array(64).fill('#11181c'))
const canvasCtx={save(){},restore(){},resetTransform(){},clearRect(){},fillRect(x,y,w,h){
  for(let i=y;i<y+h;i++)pixels[i].fill(this.fillStyle.startsWith('#')?this.fillStyle:'#0d1216',x,x+w)
}}
draw({getContext:()=>canvasCtx},{armour:6,weapon:'rifle',frag:2,smoke:2,sidearm:1},{role:'leader'})
const {paintSpecter}=await import('./local.deeprefit/main.js')
paintSpecter(canvasCtx)
for(let y=58;y<95;y++)for(const x of [25,38])assert(!['#4d5848','#2e3830','#11181c'].includes(pixels[y][x]))
if(process.argv.includes('--preview'))fs.writeFileSync('nightfall-pixels.json',JSON.stringify(pixels))
console.log('Passed both leg attachments, removal and full preview coverage')

// Apply can replace just the four ratings while keeping the same portrait.
// Simulate that redraw and check that a normal suit stays untouched.
{
  const labels={head:{},torso:{},arms:{},legs:{}}
  const observers=new Map()
  const well={
    querySelector(selector){
      if(selector.startsWith('canvas')) return portrait
      return labels[selector.match(/lo-zone--(\w+)/)[1]]
    }
  }
  const portrait={
    width:64,height:100,dataset:{loDoll:'rifle:0:6:none:q1'},
    matches:()=>true,closest:()=>well,getContext:()=>canvasCtx
  }
  const page={documentElement:{},querySelectorAll:()=>[portrait]}
  class Observer {
    constructor(callback){this.callback=callback}
    observe(target){observers.set(target,this.callback)}
  }
  const script=fs.readFileSync(new URL('./local.deeprefit/main.js',import.meta.url),'utf8')
  const start=script.indexOf('function watchLoadout(')
  assert(start>=0)
  const watch=vm.runInNewContext(script.slice(start,script.indexOf('export function paintSpecter'))+'\nwatchLoadout',
    {document:page,MutationObserver:Observer,paintSpecter})
  watch(core.f2,core.et)
  const original=['4','5','2','2']
  for(const [armor,visor] of [[6,'#edf6fc'],[7,'#ffaf36'],[4,'#edac5c'],[5,'#7bd1ee'],[3,'#9fc0c6']]){
    const resetLabels=()=>Object.values(labels).forEach((node,i)=>node.textContent=original[i])
    resetLabels()
    draw(portrait,{armour:armor,weapon:'rifle',plate:1},{role:'rifleman'})
    portrait.dataset.loDoll=(armor===7?'local.deeprefit:plasmaRifle':'rifle')+':0:'+armor+':none:q1'
    observers.get(page.documentElement)([{type:'attributes',target:portrait,addedNodes:[]}])
    const values=()=>Object.values(labels).map(node=>node.textContent)
    const expected=Object.values(core.f2(armor,1)).map(String)
    assert.deepEqual(values(),expected)
    assert.equal(pixels[11][28],visor)
    resetLabels()
    observers.get(well)()
    assert.deepEqual(values(),expected)
  }
}
console.log('Passed armor preview changes, Apply, and switching back to Hardshell')

assert(s.includes(build27524100?'Qn as oM,':'Xn as oK,') && combat.includes('absorb:le'))
assert.equal(core.er[6].hp,175)
const vanilla=vm.runInContext(build27524100 ? `
const Wl=class {},VAn=e=>e.side==="friendly"&&!e.civilian,
PAn=${get(/PAn=(\{head:4,.*?\}),FAn/)}
Math.random=()=>.999
${get(/(const MQs=\.6,SQs=.*?),OQs=/)};
${get(/(const GGe=3.5;function UQs.*?const XAn=\{body:.6\})/)}
;UQs` : latest ? `
const tc=class {}, w4n=e=>e.side==="friendly"&&!e.civilian
Math.random=()=>.999
${get(/(const DBs=.*?),XBs=/)};
${get(/(const BHe=3.5;function tWs.*?const k4n=\{body:.6\})/)}
;tWs` : current ? `
const tc=class {}, h4n=e=>e.side==="friendly"&&!e.civilian,
o4n=${get(/o4n=(\{head:4,.*?\}),a4n/)}
Math.random=()=>.999
${get(/(const DBs=.*?),WBs=/)};
${get(/(const FHe=3.5;function VBs.*?const g4n=\{body:.6\})/)}
;VBs` : `
const tc=class {}, X6n=e=>e.side==="friendly"&&!e.civilian,
B6n=${get(/B6n=(\{head:4,.*?\}),W6n/)}
Math.random=()=>.999
${get(/(const uBs=.*?),yBs=/)};
${get(/(const THe=3.5;function kBs.*?const e4n=\{body:.6\})/)}
;kBs`,ctx)
core.oK.absorb=vanilla
const wearer={side:'friendly',armour:6,bleed:0,suppressed:0,hp:55,maxHp:110}
const sim={squad:[wearer]}
hooks.liveRestore(sim)
hooks.update(sim)
assert.equal(wearer.maxHp,185)
assert.equal(wearer.hp,92.5)
for(const [zone,mult] of [['torso',.6],['blast',.4],['head',.6],['bleed',1]]) {
  const hit={zone,ap:3}
  const before=vanilla(wearer,50,null,sim,{...hit})
  assert.equal(core.oK.absorb(wearer,50,null,sim,hit),before*mult)
}
wearer.bleed+=2
wearer.suppressed+=.8
assert.equal(wearer.bleed,.5)
assert.equal(wearer.suppressed,.4)
wearer.bleed=wearer.suppressed=0
assert.equal(wearer.bleed,0)
assert.equal(wearer.suppressed,0)
wearer.armour=2
hooks.update(sim)
wearer.bleed+=1
assert.equal(wearer.bleed,1)
assert.equal(core.oK.absorb(wearer,50,null,sim,{zone:'torso'}),vanilla(wearer,50,null,sim,{zone:'torso'}))
console.log('Passed native damage, blast, bleed, suppression, HP and removal checks')

// Use a high AP hit to take random deflections out of the shield test.
// The same hit should damage health only after all 300 points run out.
{
  const key='mod:local.deeprefit:vanguard'
  const pilot={side:'friendly',speed:3.8,armour:7,hp:50,maxHp:100,
    body:{upper:new T.J(),legL:new T.J(),legR:new T.J()},pos:{x:0,z:0}}
  const mission={squad:[pilot]}
  const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b)
  const hit=(unit,n)=>core.oK.absorb(unit,n,null,mission,{zone:'torso',ap:25})
  hooks.siteLoaded(mission)
  assert.equal(core.er[7].cost,3000)
  assert.equal(pilot.hp,250)
  assert.equal(pilot.maxHp,500)
  assert.equal(pilot.nvg,true)
  assert.equal(pilot.body.upper.children[0].name,'AX-7 Atlas upper')
  assert.equal(pilot.body.legL.children[0].name,'AX-7 Atlas leg')
  for(const limb of Object.values(pilot.body))if(limb?.isGroup)limb.traverse(mesh=>{
    if(!mesh.isMesh)return
    assert(mesh.geometry.attributes.position.array.every(Number.isFinite))
    assert(mesh.geometry.attributes.normal.array.every(Number.isFinite))
  })
  // Move the elbow and the hand separately, as the game does while aiming.
  const guards=pilot.body.upper.getObjectByName('AX-7 Atlas sleeves')
  assert.equal(guards.children.length,4)
  assert(guards.children.every(g=>!g.visible))
  pilot.anim={al:guards.children.map((_,i)=>{
    const pose=new T.J()
    pose.position.set(i<2?-.25:.25,i%2?.18:.45,.02)
    pose.rotation.x=-i*.26
    pose.updateMatrix()
    return new Float64Array(pose.matrix.elements)
  })}
  pilot.body.upper.updateMatrixWorld(true)
  for(const [i,guard] of guards.children.entries()){
    assert(guard.visible)
    assert.deepEqual(guard.matrix.elements,[...pilot.anim.al[i]])
  }
  pilot.anim.al[3][14]=.35
  pilot.armGone={L:true}
  pilot.body.upper.updateMatrixWorld(true)
  assert.deepEqual(guards.children.map(g=>g.visible),[false,false,true,true])
  assert.equal(guards.children[3].matrix.elements[14],.35)
  assert.equal(guards.children[1].matrix.elements[14],.02)
  pilot.armGone=null
  const previous=pilot.body
  const original=new T.C('#935a3b')
  pilot.body={upper:new T.J(),legL:new T.J(),legR:new T.J(),hunch:.18,foreCol:original}
  hooks.update(mission,0)
  assert.equal(previous.upper.children.length,0)
  assert.equal(previous.foreCol,undefined)
  assert.notEqual(pilot.body.foreCol,original)
  const right=pilot.body.upper.getObjectByName('AX-7 Atlas gauntlet R')
  pilot.body.upper.updateMatrixWorld(true)
  close(right.matrixWorld.elements[14],.35)
  for(let i=0;i<100;i++)hooks.update(mission,.05)
  close(pilot.speed,5.32)
  assert.equal(hit(pilot,500),0)
  close(pilot[key].charge,120)
  hooks.update(mission,2)
  // A second hit would deal 180. The remaining 120 must leave 60 damage.
  close(hit(pilot,500),60)
  hooks.update(mission,2)
  close(pilot[key].charge,0)
  close(hit(pilot,100),36)
  hooks.update(mission,1)
  close(pilot[key].wait,4)
  const restored={...pilot,body:null,[key]:{...pilot[key]}}
  mission.squad=[restored]
  hooks.liveRestore(mission)
  close(restored.speed,5.32)
  hooks.update(mission,4.5)
  close(restored[key].charge,30)
  hooks.update(mission,8)
  close(restored[key].charge,300)
  const rectangles=[]
  restored.selected=true
  mission.pr={worldToScreen:()=>({x:72,y:100})}
  hooks.hud({save(){},restore(){},fillRect(...r){rectangles.push(r)}},mission)
  assert.equal(rectangles[2][2],36)
  pilot.armour=5
  hooks.update({squad:[pilot]},0)
  assert.equal(pilot.body.foreCol,original)
  assert.equal(pilot.body.upper.getObjectByName('AX-7 Atlas sleeves'),undefined)
  // The game's equipment purchase sets max HP and the new suit together.
  Object.assign(restored,{armour:3,maxHp:100,hp:100})
  hooks.update(mission,.1)
  close(restored.speed,3.8)
  assert.equal(restored[key],undefined)
  assert.equal(restored.zones,undefined)
  assert.equal(hit(restored,100),60)
}
console.log('Passed Atlas fit, speed, protection, shield spillover, cooldown, meter and removal')

// Check the three tables together. Each gun needs a matching piece of
// gear, an information card and a model with a muzzle and two handholds.
{
  const read=path=>JSON.parse(fs.readFileSync(new URL('./local.deeprefit/'+path,import.meta.url)))
  const tables=Object.fromEntries(read('data/weapons.json').map(t=>[t.table,t.add]))
  const registry=read('registry.json')
  const manifest=read('mod.json')
  assert.equal(manifest.id,'local.deeprefit')
  assert.equal(manifest.seedMode,'pool')
  assert.deepEqual(Object.keys(tables).sort(),['GUNS','WDEF','WINFO'])
  const script=['main.js','forces.js'].map(file=>fs.readFileSync(new URL('./local.deeprefit/'+file,import.meta.url),'utf8')).join('\n')
  assert.doesNotMatch(script,/Math\.random\s*\(|Date\.now\s*\(|performance\.now\s*\(/)
  Object.assign(catalog,tables.GUNS)
  Object.assign(cards,tables.WINFO)
  if(build27524100){
    const hooksList=assertMatch(source('caps-').match(/new Set\("([^"]+)"\.split/)).split(' ')
    const tablesSource=source('live-tables-'), apiSource=source('api-')
    assert.equal(manifest.api,2)
    assert.equal(manifest.requires.api,2)
    for(const cap of manifest.requires.caps){
      const [kind,key]=cap.split(':')
      if(kind==='hook') assert(hooksList.includes(key) && typeof hooks[key]==='function',cap)
      else if(kind==='table') assert(tablesSource.includes('i("'+key+'",'),cap)
      else assert(kind==='api' && apiSource.includes(key) && script.includes('api.'+key+'('),cap)
    }
    for(const key of Object.keys(hooks).filter(k=>typeof hooks[k]==='function')){
      assert(manifest.requires.caps.includes('hook:'+key),key)
    }
    console.log('Passed API 2 requirements, game hooks and seed safety checks')
  }
  const weapons = {
    plasmaRifle: {mag:30, cost:200, damage:[70,77,84,91,98]},
    railgun: {mag:4, cost:350, damage:[250,275,300,325,350]},
    minigun: {mag:180, cost:300, damage:[45,49.5,54,58.5,63]},
    heavySniper: {mag:6, cost:250, damage:[200,220,240,260,280]}
  }
  const keys=Object.keys(weapons).map(name=>manifest.id+':'+name).sort()
  for(const rows of Object.values(tables)) assert.deepEqual(Object.keys(rows).sort(),keys)
  assert.equal(registry.length,keys.length)
  for(const [name,{mag,cost,damage}] of Object.entries(weapons)){
    const key='local.deeprefit:'+name
    const gun=core.eT[key]=tables.WDEF[key]
    const recipe=read('props/'+name+'.json')
    assert.equal(recipe.id,gun.prop)
    assert(recipe.id.startsWith(manifest.id+':'))
    assert(Object.keys(recipe.tiles).length<=16 && recipe.parts.length<=400)
    assert.deepEqual(recipe.origin,[0,0])
    for(const point of [recipe.hand.grip,recipe.hand.fore,recipe.hand.muzzle]){
      assert(point.length===3 && point.every(n=>Number.isFinite(n)&&Math.abs(n)<=200))
    }
    for(const p of recipe.parts){
      assert(Object.values(p).every(n=>typeof n!=='number'||Math.abs(n)<=200))
      if(p.seg!==undefined) assert(Number.isInteger(p.seg)&&p.seg>=3&&p.seg<=48)
    }
    assert(registry.some(row=>row.id===recipe.id && !row.placeholder))
    assert.equal(recipe.hand.muzzle.length,3)
    assert(recipe.hand.grip[0]<recipe.hand.fore[0] && recipe.hand.fore[0]<recipe.hand.muzzle[0])
    assert(recipe.parts.every(p=>recipe.tiles[p.tile]))
    assert(tables.GUNS[key].roles.length && tables.WINFO[key].model)
    assert.equal(tables.GUNS[key].cost,cost,name+' supply price')
    assert.equal(gun.dmg,damage[0],name+' base damage')
    assert.equal(gun.mag,mag)
    assert(gun.modes.includes(gun.mode) && gun.mags>0 && gun.reload>0)
    const holder={side:'friendly',weaponKey:key,w:gun,armour:2}
    // Check each mark, then go back to Mk I to catch a bonus that sticks.
    for(const mk of [0,1,2,3,4,0]){
      holder.gunMk=mk
      hooks.update({squad:[holder]})
      const hit=holder.w.dmg*core.mY(holder).dmg
      assert(Math.abs(hit-damage[mk])<1e-8,name+' damage at mark '+(mk+1))
      assert.equal(holder.w.mag,mag)
    }
    assert.equal(holder.w,gun)
  }
}
console.log('Passed all four weapon prices, models, magazines and Mk I through V damage checks')
{
  const key='mod:local.deeprefit:forces'
  const fresh=()=>{
    const c={ship:{supply:3000,hub:{slots:{}}}}
    c[key]=fields[key](c)
    return c
  }
  const names=['plasmaRifle','railgun','minigun','heavySniper']
  const squad=names.map((name,i)=>{
    const weaponKey='local.deeprefit:'+name
    return {id:i+1,side:'friendly',name:'A < B & "test"',role:'recon',weaponKey,w:core.eT[weaponKey],
      gunMk:4,extracted:true,armour:1,ammo:{rounds:3,mags:2}}
  })
  const campaign=fresh(), game={campaign,squad,medbay:[]}
  const check=(mode,damage)=>{
    assert.equal(game.campaign[key].mode,mode)
    for(const mark of [4,3,0,4]){
      for(const u of squad) u.gunMk=mark
      hooks.update(game,.2)
      squad.forEach((u,i)=>{
        assert.equal(core.eT[u.weaponKey].dmg,damage[i])
        const expected=damage[i]*[1,1.1,1.2,1.3,1.4][mark]
        assert(Math.abs(u.w.dmg*core.mY(u).dmg-expected)<1e-6)
        assert.deepEqual(u.ammo,{rounds:3,mags:2})
      })
    }
    assert.equal(game.campaign.ship.supply,3000)
  }
  const standard=[50,150,24,145],enhanced=[70,250,45,200]
  hooks.init(game)
  check('standard',standard)
  for(let i=0;i<3;i++){
    assert.equal(orders.forces(game,'balance','enhanced'),null)
    check('enhanced',enhanced)
    assert.equal(orders.forces(game,'balance','standard'),null)
    check('standard',standard)
  }
  assert(orders.forces(game,'balance','invalid'))
  assert.equal(campaign[key].mode,'standard')
  assert(orders.forces(game,'train',1))
  campaign.ship.hub.slots.test={state:'built',type:'training'}
  game.medbay.push(squad[0])
  assert(orders.forces(game,'train',1))
  game.medbay.length=0
  for(const flag of ['dead','away','civilian','isVehicle','downed','transit']){
    squad[0][flag]=true
    assert(orders.forces(game,'train',1))
    delete squad[0][flag]
  }
  squad[0].extracted=false
  assert(orders.forces(game,'train',1))
  squad[0].extracted=true
  assert(orders.forces(game,'train',777))
  for(let i=0;i<2;i++) assert.equal(orders.forces(game,'train',1),null)
  assert.deepEqual(campaign[key].roster,[1])
  const tab=hooks.shipTabs(game)[0]
  assert.equal(tab.group,'personnel')
  assert(tab.html().includes('A &lt; B &amp; &quot;test&quot;'))
  assert(tab.html().includes('data-bm-kit="railgun"'))
  assert(!tab.html().includes('data-bm-kit="minigun"'))
  const saved=JSON.parse(JSON.stringify(campaign))
  game.campaign=fresh()
  hooks.campaignLoaded(game.campaign)
  check('enhanced',enhanced)
  assert.deepEqual(game.campaign[key].roster,[])
  game.campaign=saved
  hooks.campaignLoaded(saved)
  check('standard',standard)
  assert.deepEqual(saved[key].roster,[1])
  assert.equal(orders.forces(game,'return',1),null)
  assert.deepEqual(saved[key].roster,[])
  assert.equal(squad[0].weaponKey,'local.deeprefit:plasmaRifle')
  orders.forces(game,'balance','enhanced')
  check('enhanced',enhanced)
  console.log('Passed new and old campaigns, damage toggles, roster eligibility, kit roles and save isolation')
}
// Run the installed build's lobby comparisons offline. A guest who skipped the
// script can have identical files while missing the Mk IV/V and armor rules.
if(build27524100){
  const net=source('session-')
  const start=net.indexOf('const Rr=s=>!!(s&&s.clientside&&s.assetsOnly)')
  const end=net.indexOf('function ln(s,t){',start)
  assert(start>=0 && end>start,'Check the game’s co-op comparison functions')
  const lobby=vm.runInNewContext(net.slice(start,end)+';({match:Mf,describe:Fr,check:Of})')
  const {id,version}=JSON.parse(fs.readFileSync(new URL('./local.deeprefit/mod.json',import.meta.url)))
  const host=[{id,version,ran:true,hash:'same'},{id:'example.other',version:'1.0.0',ran:true}]
  const guest=change=>[{...host[0],...change},host[1]]
  assert(lobby.match(host,guest({})).ok && lobby.check(host,lobby.describe(guest({}))).ok)
  assert(!lobby.match(host,guest({version:'0.7.6'})).ok)
  assert(!lobby.match(host,guest({hash:'different'})).ok)
  assert(!lobby.check(host,lobby.describe(guest({ran:false}))).ok)
  assert(!lobby.check(host,lobby.describe(guest({}).reverse())).ok)
  console.log('Passed offline co-op version, file hash, script status and load order checks')
}
