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
const current=!!entries['boot-Ic72MHNm.js']
const bindings=current
  ? ['on as eT','w5e as eq','K_ as er','KE as f9','SUo as f2','Vd as et','JFt as IS','XFt as IV']
  : ['on as eT','l5e as eq','j_ as er','WE as f9','JCo as f2','Kd as et','IFt as IS','CFt as IV']
for(const binding of bindings) assert(s.includes(binding),'Missing game export '+binding)
const view=source('loadout-view-')
assert(view.includes('E.map(')&&view.includes('Q.map('))
const get=r=>assertMatch(s.match(r))
function assertMatch(m){assert(m);return m[1]}
const ctx=vm.createContext({})
const core=vm.runInContext(current ? `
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
core.IV=Number(get(current ? /XFt=(\d+),/ : /CFt=(\d+),/))
core.IS=current ? vm.runInNewContext(get(/(function JFt\(.*?\})const qVa/)+';JFt',
  {Fie:false,ZFt:.2,Cge:.6,Yp:()=>1,uEe:.1})
  : vm.runInNewContext(get(/(function IFt\(.*?\})const wVa/ )+';IFt',
  {Lie:false,LFt:.2,Mge:.6,Kp:()=>1,XRe:.1})
core.oK={}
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
assert.deepEqual([...core.er].slice(4).map(x=>x.name),['Bastion','Citadel','Nightfall'])
assert.deepEqual({...core.SHe(jumper)},{head:9,torso:10,arm:7,leg:8})
assert.equal(upper.children.length,1)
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
const draw=vm.runInNewContext(parts.slice(parts.indexOf('function U('),parts.indexOf('const K=(o,t,s)'))+';U',{S:{w:64,h:100},O:{},F:{}})
const pixels=Array.from({length:100},()=>Array(64).fill('#11181c'))
const canvasCtx={save(){},restore(){},resetTransform(){},clearRect(){},fillRect(x,y,w,h){
  for(let i=y;i<y+h;i++)pixels[i].fill(this.fillStyle.startsWith('#')?this.fillStyle:'#0d1216',x,x+w)
}}
draw({getContext:()=>canvasCtx},{armour:6,weapon:'rifle',frag:2,smoke:2,sidearm:1},{role:'leader'})
const {paintNightfall}=await import('./local.deeprefit/main.js')
paintNightfall(canvasCtx)
for(let y=58;y<95;y++)for(const x of [25,38])assert(!['#4d5848','#2e3830','#11181c'].includes(pixels[y][x]))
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
  const watch=vm.runInNewContext(script.slice(start,script.indexOf('export function paintNightfall'))+'\nwatchLoadout',
    {document:page,MutationObserver:Observer,paintNightfall})
  watch(core.f2,core.et)
  const original=['4','5','2','2']
  for(const [armor,visor] of [[6,'#edf6fc'],[4,'#edac5c'],[5,'#7bd1ee'],[3,'#9fc0c6']]){
    const resetLabels=()=>Object.values(labels).forEach((node,i)=>node.textContent=original[i])
    resetLabels()
    draw(portrait,{armour:armor,weapon:'rifle',plate:1},{role:'rifleman'})
    portrait.dataset.loDoll='rifle:0:'+armor+':none:q1'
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

assert(s.includes('Xn as oK,') && combat.includes('absorb:le'))
assert.equal(core.er[6].hp,175)
const vanilla=vm.runInContext(current ? `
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
