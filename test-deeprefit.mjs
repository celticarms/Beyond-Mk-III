import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import setup, {equipment,install} from './local.deeprefit/main.js'
const gameFile=process.argv.slice(2).find(arg=>!arg.startsWith('--'))
const b=fs.readFileSync(gameFile || 'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar')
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
assert(entries['boot-CrqmEBoS.js'],'This test runner targets Dropnauts build 27638004')
const bindings=['un as eX','vSe as eu','k5 as ev','WU as fd','ipa as f6','Fu as ex',
 'ksn as KW','_sn as KZ','ss as pi','KUn as Md',
 'Ree as ia','hmo as pA','dJe as pO']
const exportsByName=s.slice(s.lastIndexOf('export{')+7).split('}')[0].split(',')
for(const binding of bindings) assert(exportsByName.includes(binding),'Missing game export '+binding)
const view=source('loadout-view-')
assert(view.includes('E.map(')&&view.includes('Q.map('))
const get=r=>{const m=s.match(r);assert(m,"Missing native code "+r);return m[1]}
function assertMatch(m){assert(m,'Game code changed. Check the matching build before using this test.');return m[1]}
const ctx=vm.createContext({})
const core=vm.runInContext(`
const vSe=${get(/vSe=(\[.*?\]),Ree=/)},WU=${get(/const WU=(\[.*?\]),\$Fn=/)},
k5=${get(/const k5=(\[.*?\]),s5=/)},Fu=${get(/,Fu=(\[.*?\]);Fu.map/)},
rifle=${get(/MFn=\{rifle:(\{.*?\}),smg:/)},Lyn=new Map,yb={},
Fke=${get(/,Fke=(\(e,t,n\)=>Math.max\(t,Math.min\(n,e\)\)),Dk=/)},
Ree=${get(/,Ree=(e=>vSe\[.*?\]),TFn=/)}
${get(/(function ipa\(.*?\})const lpa/)}
${get(/(function dJe\(.*?\})const oW/)}
${get(/(const ss=\{on:!1,frame:0,fire:null,absorb:null,.*?\}),Xie=/)}
${get(/(const wwe=\[\],Jao=\.35;function KUn\(.*?\}function Qao\(.*?\})function U5/)}
;({eq:vSe,er:k5,f9:WU,f2:ipa,et:Fu,eT:{rifle},mY:Ree,SHe:dJe,
   oK:ss,K9:KUn,callbacks:wwe,sightModifier:Qao})`,ctx,{timeout:1000})
const T=await import('data:text/javascript;base64,'+Buffer.from(source('three-')).toString('base64'))
core.IV=Number(get(/_sn=(\d+),/))
core.IS=vm.runInNewContext('const '+get(/(pke=[.\d]+,wsn=[.\d]+,RFe=[.\d]+),Gao=/)+';'+
  get(/(function ksn\(.*?\})const x4r/)+';ksn',{ype:false,Qp:()=>1})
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
// Use the game's own functions with different export letters. Alias
// changes should be harmless. A missing optional function should stay off.
const namespace=values=>Object.assign(Object.create(null),values)
const handlers={}
const live={eq:core.eq,er:core.er,f2:core.f2,f9:core.f9,et:core.et,JF:core.IV,JG:.08,JH:.35,JC:core.IS,
  oT:core.oK,KV:core.K9,
  q4:vm.runInNewContext('('+get(/(function U5\(.*?\})function ero/)+')'),
  a0M:namespace({COMBAT:core.oK,ORDER_HANDLERS:handlers,WEAPONS:core.eT}),
  a18:namespace({takeGear(){},dropGear(){},orderTakeGear(){}}),
  oM:namespace({MK:core.eq,ARMOUR_ZONES:core.f9,zonesOf:core.SHe})}
assert(exportsByName.includes('Bp as ed') && exportsByName.includes('L$r as a2_'))
assert(s.includes('Bp.takeGear=(s,o,a)=>gjo(s,o,a)') && s.includes('takeGear:srs,'))
const selected=equipment(live,core.eT)
assert.equal(selected.orders,handlers)
assert.equal(selected.K9,core.K9)
assert.equal(selected.IS,core.IS)
assert.equal(selected.IV,44)
assert.equal(selected.f2,core.f2)
const previous=Object.fromEntries(Object.entries(live).map(([key,value])=>['moved_'+key,value]))
assert.deepEqual(equipment(previous,core.eT),selected)
assert.equal(equipment({...live,a18:null},core.eT).orders,null)
assert.equal(equipment({...live,JF:43},core.eT).IV,undefined)
assert.equal(equipment({...live,JF:null,KZ:44,K_:.08,K$:.35},core.eT).IV,44)
assert.equal(equipment({...live,decoy:44},core.eT).IV,undefined)
assert.equal(equipment({...live,oT:null,a0M:null},core.eT).oK,null)
assert.equal(equipment({...live,JC:()=>{throw Error('Do not call me')}},core.eT).IS,undefined)
assert.equal(equipment({...live,KV:()=>{throw Error('Do not call me')}},core.eT).K9,undefined)
assert.equal(equipment({...live,decoy:structuredClone(live.er)},core.eT).er,undefined)
console.log('Passed renamed exports, unrelated functions and ambiguity checks')
// Test the URL selection in the production setup function. Route its imports
// to an in-memory module map, so this test never reads a user profile or
// downloads anything. The file list comes from the installed build.
{
  const index=h.files.dist.files['index.html']
  const offset=8+b.readUInt32LE(4)+Number(index.offset)
  const html=b.toString('utf8',offset,offset+index.size)
  const listed=assertMatch(html.match(/id="lazy-parts">([\s\S]*?)<\/script>/))
  const url=name=>new URL('assets/'+name,'file:///dist/index.html').href
  const editorFile=Object.keys(entries).find(k=>k.startsWith('loadout-view-')&&k.endsWith('.js'))
  assert(JSON.parse(listed).includes('assets/'+editorFile))
  assert(view.includes('openLoadout:') && view.includes('loadoutOpen:') && view.includes('act:'))
  assert.match(view,/export\{\w+ as a,/)
  const editor={openLoadout(){},loadoutOpen(){},act(){}}
  const currentUrl=url('boot-CV1g4MUk.js'), bootUrl=url('boot-CrqmEBoS.js'), threeURL=url('three-DNGhLaq4.js')
  const editorURL=url(editorFile)
  const modules=new Map([[bootUrl,live],[threeURL,T],[editorURL,{a:editor}]])
  // First open via lazy-parts, previously loaded editor, and empty preload cache.
  for(const [cached,parts] of [[[bootUrl,threeURL],listed],[[bootUrl,threeURL,editorURL],'[]'],[[],'[]']]){
    let openEditor
    const loaded=[]
    const environment={
      document:{baseURI:'file:///dist/index.html',querySelectorAll:()=>[],
        getElementById:id=>id==='lazy-parts'?{textContent:parts}:null},
      performance:{getEntriesByType:()=>cached.map(name=>({name}))},
      URL,equipment,
      loadModule:async path=>{loaded.push(path);if(path===currentUrl)throw Error('Older installation');assert(modules.has(path),path);return modules.get(path)},
      install(api,bindings,three,loadEditor){
        assert.equal(bindings.oK,core.oK)
        assert.equal(three,T)
        openEditor=loadEditor
      }
    }
    const start=vm.runInNewContext('('+setup.toString().replaceAll('import(','loadModule(')+')',environment)
    await start({getTable:name=>name==='WEAPONS'?core.eT:null})
    assert.deepEqual(loaded,[...(cached.length?[]:[currentUrl]),bootUrl,threeURL])
    assert.equal(await openEditor(),editor)
    assert.deepEqual(loaded,[...(cached.length?[]:[currentUrl]),bootUrl,threeURL,editorURL])
  }
  console.log('Passed startup and editor module selection for first open, cached assets and empty cache')

  // Use a renamed game entry point with an empty performance cache.
  // The loader must ignore unrelated URLs and cope without Three.
  {
    const mainUrl=url('main-updated.js'), bootName='boot-repacked.js', missing='three-unavailable.js'
    const calls=[], fetches=[]
    let openEditor
    const environment={
      document:{baseURI:'file:///dist/index.html',
        querySelectorAll:()=>[{src:'https://example.invalid/assets/boot-wrong.js'},{src:mainUrl}],
        getElementById:()=>({textContent:listed})},
      performance:{getEntriesByType:()=>[]},URL,equipment,
      fetch:async path=>{fetches.push(path);return {text:async()=>'["./'+bootName+'","./'+missing+'","../boot-wrong.js"]'}},
      loadModule:async path=>{
        calls.push(path)
        if(path===url(bootName))return previous
        if(path===editorURL)return {renamed:editor}
        throw Error('Missing 3D module')
      },
      install(api,bindings,three,loadEditor){
        assert.equal(bindings.oK,core.oK);assert.equal(three,undefined)
        openEditor=loadEditor
      }
    }
    const start=vm.runInNewContext('('+setup.toString().replaceAll('import(','loadModule(')+')',environment)
    await start({getTable:()=>core.eT})
    assert.equal(await openEditor(),editor)
    assert.deepEqual(fetches,[mainUrl])
    assert.deepEqual(calls,[url(bootName),url(missing),editorURL])
    console.log('Passed renamed local entry script and editor with missing renderer and cold cache')
  }
  // Previous builds used a different combat layout. No build can
  // identify the editor from those exports alone. Simulate each file
  // list without actually importing an older copy of the game.
  const lastBoot=url('boot-edMHXMsK.js'), lastEditor=url('loadout-view-B4-iiLUR.js')
  const olderBoot=url('boot-Bz8EROwG.js'), olderEditor=url('loadout-view-UCFFAuNX.js')
  const firstBoot=url('boot-6XlmGVVQ.js'), firstEditor=url('loadout-view-BDkklfkG.js')
  for(const [cached,expected] of [
    [[bootUrl+'?rev=1'],[bootUrl+'?rev=1',threeURL,editorURL]],
    [[lastBoot],[lastBoot,threeURL,lastEditor]],
    [[olderBoot],[olderBoot,threeURL,olderEditor]],
    [[],[currentUrl,bootUrl,lastBoot,olderBoot,threeURL,olderEditor]],
    [[],[currentUrl,bootUrl,lastBoot,olderBoot,firstBoot,threeURL,firstEditor]]
  ]){
    const layout=expected.at(-1)===editorURL?live:previous
    const available=new Map([[expected.at(-3),layout],[threeURL,T],[expected.at(-1),{a:editor}]])
    const attempts=[]
    let open
    const context={
      document:{baseURI:'file:///dist/index.html',querySelectorAll:()=>cached.map(src=>({src})),
        getElementById:()=>({textContent:'[]'})},
      performance:{getEntriesByType:()=>[]}, URL, equipment,
      loadModule:async path=>{
        attempts.push(path)
        if (!available.has(path)) throw Error('Module missing on this build')
        return available.get(path)
      },
      install(api,bindings,three,loadEditor){open=loadEditor}
    }
    const start=vm.runInNewContext('('+setup.toString().replaceAll('import(','loadModule(')+')',context)
    await start({getTable:()=>core.eT})
    assert.equal(await open(),editor)
    assert.deepEqual(attempts,expected)
  }
  console.log('Passed editor fallback for current and previous boot files when the lazy module list is missing')

}
// Check that an unavailable optional feature doesn't take the rest of
// the script down. None of these disposable tables are used by the game.
{
  const isolated = (overrides={},models=T) => {
    const warnings=[]
    let system
    const definitions=JSON.parse(fs.readFileSync('local.deeprefit/data/weapons.json')).find(row=>row.table==='WDEF').add
    const scratchGuns={...core.eT,...definitions}
    const localAPI={...api,log(){},patchTable({patch}){
      for(const [key,values] of Object.entries(patch))Object.assign(scratchGuns[key],values)
    },warn:name=>warnings.push(name),registerSystem(h){system=h},
      registerCampaignField:name=>'mod:local.deeprefit:'+name, registerOrder:(_name,f)=>f}
    const tables={...selected,eT:scratchGuns,eq:structuredClone(selected.eq),er:structuredClone(selected.er),
      f9:structuredClone(selected.f9),et:structuredClone(selected.et),
      f2:(n,k)=>tables.f9[n], oK:{absorb:(_u,n)=>n},K9(){},...overrides}
    install(localAPI,tables,models)
    return {tables,warnings,system}
  }
  for (const key of ['eq','er','f9','et']){
    for (const corrupt of [arr=>arr.reverse(),arr=>{delete arr[1]},arr=>arr.splice(1,1)]){
      const bad=structuredClone(selected[key])
      corrupt(bad)
      assert.throws(()=>isolated({[key]:bad}),/original equipment slots/)
    }
  }
  for (const key of ['eq','er','f9'])assert.throws(()=>isolated({[key]:Object.freeze([...selected[key]])}),/original equipment slots/)
  assert.equal(selected.eq.length,3)
  assert.equal(selected.er.length,4)
  console.log('Passed invalid, missing, reordered, duplicate and read-only slot checks')

  const subject=()=>({id:3,side:'friendly',armour:6,hp:175,maxHp:175,bleed:0,suppressed:0,gunMk:4,
    weaponKey:'rifle',w:core.eT.rifle,body:{upper:new T.J()},pos:{x:0,z:0}})
  const room='local.deeprefit:augmentationBay',key='mod:local.deeprefit:forces'
  const ship={supply:500,hub:{slots:{a:{type:room,state:'built'}}}}
  const scratch=isolated({oK:null,orders:null,K9:null},{})
  const person=subject(), target={side:'hostile',pos:{x:2,z:0},mesh:new T.J()}
  const game={campaign:{[key]:{mode:'standard',roster:[3]},ship},time:1,squad:[person],enemies:[target],nav:{los:()=>true}}
  const {system,warnings,tables}=scratch
  assert.equal(tables.er.length,8);assert.equal(tables.eq.length,5)
  system.init(game);system.liveRestore(game);system.update(game,.1)
  assert.equal(person.zones.torso,10)
  assert.equal(person.body.upper.children.length,0)
  assert.equal(target.revealedUntil,1.5);assert.equal(target.mesh.children.length,0)
  assert(Math.abs(person.w.dmg*1.2-core.eT.rifle.dmg*1.4)<1e-6)
  assert.match(system.shipTabs(game)[0].html(),/Unavailable on this build/)
  assert.match(system.shipTabs(game)[0].html(),/Augmentation Bay/)
  assert.match(system.shipTabs(game)[0].html(),/Mk IV\/V ground pickups/)
  assert(warnings.length>0);assert.equal(new Set(warnings).size,warnings.length)
  console.log('Passed missing renderer, combat, pickup and sight checks with working refits, spotting and roster')

  // A broken sight callback must be disabled after one error, without
  // hiding the other checks or multiplying a soldier's damage twice.
  let calls=0,modifier
  const renamed=isolated({},Object.fromEntries(Object.entries(T).map(([k,v])=>['renamed_'+k,v])))
  assert(!renamed.warnings.some(m=>m.includes('lights')||m.includes('models')))
  const visual=isolated({IS(){calls++;throw Error('changed visibility')},K9(fn){modifier=fn}},
    Object.fromEntries(Object.entries(T).filter(([k])=>k!=='ac').map(([k,v])=>['renamed_'+k,v])))
  const atlas=subject()
  atlas.armour=7
  const scene={...game,squad:[atlas],atmos:{dark:1},enemies:[]}
  visual.system.init(scene);visual.system.update(scene,.1)
  assert(atlas.body.upper.children.length>0)
  assert.equal(modifier(scene,atlas),1)
  assert.equal(modifier(scene,atlas),1)
  assert.equal(calls,1)
  assert.equal(visual.tables.oK.absorb(atlas,50,null,scene,{zone:'torso'}),0)
  assert.equal(atlas['mod:local.deeprefit:vanguard'].charge,270)
  assert(visual.warnings.some(m=>m.includes('Suit lights')))
  assert(!visual.warnings.some(m=>m.includes('armor models')))
  console.log('Passed missing shaders, renamed 3D tools, shield protection and single-failure isolation')
}

assert.throws(()=>install(api,{...selected,er:[...selected.er,{}]},T),/original equipment slots/)
assert.equal(hooks,undefined)
assert.equal(core.callbacks.length,0)
const lightRecipes=['plasmaRifle','railgun','minigun','heavySniper'].map(key=>JSON.parse(fs.readFileSync('local.deeprefit/props/'+key+'.json')))
install(api,selected,T,undefined,lightRecipes)
assert.throws(()=>install(api,core,T))
assert.equal(core.callbacks.length,1)
const sightMultiplier=core.sightModifier
console.log('Passed 27638004 equipment bindings, duplicate install and missing component checks')
{
  const scene=new T.aC()
  const add=key=>{
    const batch=new T.a5(new T.B(1,1,1),new T.K(),4)
    batch.name='hands:local.deeprefit:'+key+'Model'
    scene.add(batch)
    return batch
  }
  const plasma=add('plasmaRifle')
  const game={scene,squad:[]}
  hooks.siteLoaded(game)
  // The game also listens to these events. A nested add or remove
  // used to clear the shared event before the renderer could read it.
  const changes=[]
  for(const type of ['childadded','childremoved']){
    scene.addEventListener(type,event=>changes.push(event.child))
  }
  const rail=add('railgun')
  assert(changes[0]===rail,'Renderer lost the added weapon batch')
  hooks.liveRestore(game)
  const tempest=add('minigun'), longwatch=add('heavySniper')
  await Promise.resolve()
  for (const [mesh,tint] of [[plasma,0x2affe2],[rail,0x57baff],[tempest,0xf8a52b],[longwatch,0xf09954]]) {
    assert.equal(mesh.children.length,1)
    const light=mesh.children[0]
    assert.equal(light.material.uniforms.tint.value.getHex(),tint)
    assert(light.isInstancedMesh && light.instanceMatrix===mesh.instanceMatrix)
    assert(light.material.depthTest && !light.material.depthWrite)
    assert.equal(light.material.blending,2)
    const {position,edge,lamp,span,accent}=light.geometry.attributes
    assert(position.count>100 && position.count===edge.count && edge.count===lamp.count)
    for(const a of [position,edge,lamp,span,accent]) {
      assert.equal(a.count,position.count)
      assert(a.array.every(Number.isFinite))
    }
    const recipe=lightRecipes.find(r=>mesh.name==='hands:'+r.id)
    const sources=recipe.parts.filter(p=>p.tile==='charge')
    const litVertices=sources.reduce((sum,p)=>sum+(p.op==='box'?36:12*p.seg),0)
    let surfaces=0
    for(let i=0;i<lamp.count;i++) if(lamp.getY(i)===0) surfaces++
    assert.equal(surfaces,litVertices)
    for(const count of [3,0,1]) {mesh.count=count;assert.equal(light.count,count)}
  }
  for(const key of ['rifle','sidearm','sniper'])assert.equal(add(key).children.length,0)
  scene.remove(plasma)
  assert(changes.at(-1)===plasma,'Renderer lost the removed weapon batch')
  await Promise.resolve()
  assert.equal(plasma.children.length,0)
  scene.add(plasma)
  scene.remove(plasma)
  scene.add(plasma)
  await Promise.resolve()
  assert.equal(plasma.children.length,1)
  const late=add('railgun')
  hooks.aboard(game)
  await Promise.resolve()
  assert.equal(late.children.length,0)
  assert.equal(rail.children.length+plasma.children.length+tempest.children.length+longwatch.children.length,0)
  assert.equal(add('railgun').children.length,0)
  console.log('Passed all weapon light surfaces, shared poses, holstering, exclusions and cleanup')
}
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
// Run the game's own ground pickup, including its work timer, swap and
// ammo refill. The test replaces only graphics, messages and pathfinding.
{
  const native=vm.runInNewContext(
    get(/(function zpe\(.*?\})const zSr=/)+'\n'+
    get(/(function gjo\(.*?function srs\(.*?\})function yjo/)+
    ';gjo',{un:core.eT,jEt(){},h(){},sPt(){},T_(){},nPt(){}})
  for(const mk of [0,1,2,3,4]){
    const item={key:'rifle',mk,x:0,z:0}
    const pick={side:'friendly',pos:{x:0,z:0},weaponKey:'old',gunMk:1,fireMode:'single',
      ensureAmmo(){this.ammo={mags:4}},order:{type:'takeGear',q:item,work:0}}
    const scene={squad:[pick],__gear:[item],alert(){}}
    handlers.takeGear=native
    hooks.siteLoaded(scene)
    const handler=handlers.takeGear
    hooks.update(scene,0)
    assert.equal(handler,handlers.takeGear)
    handler(pick,.5,scene)
    assert.equal(pick.weaponKey,'old')
    assert.equal(pick.gunMk,1)
    handler(pick,.45,scene)
    assert.equal(scene.__gear.length,0)
    assert.equal(pick.gunMk,mk)
    assert.equal(pick.ammo.mags,4)
    assert(Math.abs(pick.w.dmg*core.mY(pick).dmg-rifle.dmg*core.eq[mk].dmg)<1e-7)
    pick.order={type:'takeGear',q:{...item,mk:4},work:0}
    handler(pick,1,scene)
    assert.equal(pick.gunMk,mk,'missing item must not upgrade the gun')
    pick.side='hostile'
    scene.__gear.push(item)
    pick.order={type:'takeGear',q:item,work:0}
    handler(pick,1,scene)
    assert.equal(pick.gunMk,Math.min(2,mk))
  }
  console.log('Passed native Mk I to V pickup, missing items, ammo and enemy isolation')
}
assert(!Object.keys(u).includes('zones'))
const restored={...u,w:rifle,sidearm:false}
hooks.siteLoaded({squad:[restored]})
assert.equal(core.SHe(restored).torso,7)
restored.armour=1
hooks.update({squad:[restored]})
assert.equal(restored.zones,undefined)
const combat=source('combat-system-')
const refitSource=assertMatch(combat.match(/(function H\(e,t,s\)\{if\(!e\?\.ship.*?function I\(e,t,s\).*?\})Ce\("combat.refit"/))
const purchase=vm.runInNewContext(refitSource+';I',{
  h:core.eq,R:hub=>hub.ready,v:(_,row)=>row.cost,C:()=>null,L:null,i:key=>key
})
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
assert.deepEqual([...core.er].slice(4).map(x=>[x.id,x.cost]),[
  ['local.deeprefit:bastion',52],['local.deeprefit:citadel',80],
  ['local.deeprefit:specter',200],['local.deeprefit:atlas',3000]
])
assert.deepEqual({...core.SHe(jumper)},{head:9,torso:10,arm:7,leg:8})
assert.equal(upper.children.length,1)
assert.equal(upper.children[0].name,'RX-4 Specter upper')
// Specter now draws all its plates together and its visor separately.
const specterMeshes=upper.children[0].children
assert.equal(specterMeshes.length,2)
for (const piece of specterMeshes) {
  assert.equal(piece.geometry.type,'BufferGeometry')
  const {position,normal,color}=piece.geometry.attributes
  assert(position.count>36 && position.count===color.count)
  assert(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite))
}
assert(specterMeshes[0].material.isMeshStandardMaterial && specterMeshes[1].material.isMeshBasicMaterial)
jumper.body={upper:new T.J()}
hooks.update(team)
assert.equal(upper.children.length,0)
assert.equal(jumper.body.upper.children.length,1)
jumper.armour=3
hooks.update(team)
assert.equal(jumper.body.upper.children.length,0)
assert.equal(jumper.zones,undefined)
console.log('Passed Specter stats, mesh creation, body replacement and removal')
{
  const subject={side:'friendly',armour:4,body:{upper:new T.J()},maxHp:100,hp:100}
  for(const [id,tint] of [[4,0xff9c32],[5,0x58d8ff],[6,0xb5e6ff],[7,0xff9018],[3,null]]) {
    subject.armour=id
    hooks.update({squad:[subject]})
    const lights=[]
    subject.body.upper.traverse(part=>{if(part.name==='Beyond Mk III upper glow')lights.push(part)})
    assert.equal(lights.length,tint?1:0)
    if(!tint)continue
    const mat=lights[0].material
    const {lamp,span,accent}=lights[0].geometry.attributes
    // Include the visor, both ear lights, rear ID strip and pack.
    assert.equal(lamp.count,({4:12,5:12,6:10,7:13})[id]*6)
    assert.equal(lamp.getX(0),1)
    for(let i=6;i<lamp.count;i++){
      assert.equal(lamp.getX(i),0)
      assert(lamp.getZ(i)<lamp.getZ(0))
      assert(accent.getX(i)>0 && accent.getY(i)>0)
    }
    assert(span.array.every(Number.isFinite))
    assert.equal(mat.uniforms.tint.value.getHex(),tint)
    assert(mat.depthTest && !mat.depthWrite && mat.transparent)
  }
  console.log('Passed visor colors, gear swaps and removal')
}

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
const nightRange=44*.92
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

// A shared view should cost one sight check per enemy. If the first
// wearer is behind a wall the rest must still get a chance.
{
  let calls=0, firstClear=0
  const squad=Array.from({length:40},(_,x)=>({side:'friendly',id:x+1,armour:7,pos:{x,z:0}}))
  const enemies=Array.from({length:100},(_,z)=>({side:'hostile',pos:{x:40,z:z%50},mesh:new T.J()}))
  const mission={squad,enemies,time:0,nav:{los(x){calls++;return x>=firstClear}}}
  for (const [time,clear,expected] of [[0,0,100],[.1,0,0],[.25,1,200],[.5,39,4000],[1.25,40,4000]]){
    calls=0
    firstClear=clear
    mission.time=time
    hooks.update(mission)
    assert.equal(calls,expected)
    for(const enemy of enemies)assert.equal(enemy.mesh.children.length,clear===40?0:1)
  }
  console.log('Passed 40 wearers and 100 targets, shared scans, alternate angles, scan interval and blocked views')
}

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
  mission.pr={w:1280,worldToScreen:()=>null}
  const readLabel=()=>{
    const lines=[]
    let depth=0
    hooks.hud({save(){depth++},restore(){depth--},fillRect(){},
      measureText:()=>({width:300}),fillText(text){lines.push(text)}},mission)
    assert.equal(depth,0)
    return lines
  }
  tick(0)
  assert.deepEqual(see(),[true,true,true,true,true,true,false,false])
  assert.deepEqual(readLabel(),['AX-7 ATLAS · RADAR 150 m · 6 ONLINE'])
  assert.equal(suit.target,undefined)
  assert.equal(car.target,undefined)
  car.crew=[]
  radar.online=false
  tick(.6)
  assert.deepEqual(see(),[true,true,false,true,false,true,false,false])
  mission.atmos={dark:1}
  assert.deepEqual(readLabel(),['AX-7 ATLAS · RADAR 150 m · 4 ONLINE · NIGHT VISION 100%'])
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
  assert.deepEqual(readLabel(),[])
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
const leftGreave=legs.legL.children[0], rightGreave=legs.legR.children[0]
assert.equal(leftGreave.children.length,2)
assert.equal(leftGreave.getObjectByName('Beyond Mk III leg glow').geometry.attributes.lamp.count,6)
assert.equal(leftGreave.children[0].geometry,rightGreave.children[0].geometry)
assert(leftGreave.children[0].geometry.attributes.position.count>11*36)
legs.legL.rotation.x=.4
const toe=new T.V(0,-.76,.15)
assert(leftGreave.localToWorld(toe.clone()).distanceTo(rightGreave.localToWorld(toe.clone()))>.2)
jumper.armour=1
hooks.update(team)
for(const limb of Object.values(legs)) assert.equal(limb.children.length,0)
const parts=source('loadout-parts-')
assert(parts.includes('[o.weapon,o.mk,o.armour,'))
const draw=vm.runInNewContext(parts.slice(parts.indexOf('function H(o,t,d='),parts.indexOf('const X=(o,t,d)'))+';H',{$:{w:64,h:100},O:()=>null,L:{},U:{}})
const pixels=Array.from({length:100},()=>Array(64).fill('#11181c'))
const canvasCtx={save(){},restore(){},resetTransform(){},clearRect(){},fillRect(x,y,w,h){
  for(let i=y;i<y+h;i++)pixels[i].fill(this.fillStyle.startsWith('#')?this.fillStyle:'#0d1216',x,x+w)
}}
draw({getContext:()=>canvasCtx},{armour:6,weapon:'rifle',frag:2,smoke:2,sidearm:1},{role:'leader'})
const {paintSpecter}=await import('./local.deeprefit/main.js')
paintSpecter(canvasCtx)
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

assert(combat.includes('pi as f,') && combat.includes('pA as ce,') && combat.includes('absorb:ce'))
assert.equal(core.er[6].hp,175)
const vanilla=vm.runInContext(`
const mc=class {},AFn=e=>e.side==="friendly"&&!e.civilian,
_Fn=${get(/_Fn=(\{head:4,.*?\}),vFn=/)}
Math.random=()=>.999
${get(/(const nmo=\.6,smo=.*?),lmo=/)};
${get(/(const uJe=3.5;function hmo.*?const EFn=\{body:.6\})/)}
;hmo`,ctx)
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
  for(const glove of [guards.children[1],guards.children[3]]) {
    const halo=glove.getObjectByName('Beyond Mk III gauntlet glow')
    assert.equal(halo.geometry.attributes.lamp.count,12)
    assert.equal(halo.parent.parent,glove)
  }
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
  const script=['main.js','forces.js','augmentation.js','compatibility.js'].map(file=>fs.readFileSync(new URL('./local.deeprefit/'+file,import.meta.url),'utf8')).join('\n')
  assert.doesNotMatch(script,/Math\.random\s*\(|Date\.now\s*\(|performance\.now\s*\(/)
  Object.assign(catalog,tables.GUNS)
  Object.assign(cards,tables.WINFO)
  {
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
      assert(manifest.requires.caps.includes('hook:'+key) || ['minimap','sight','hud'].includes(key),key)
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
// Compare the mod's campaign initializer and first simulation steps while
// preventing any draws from the shared random stream. Full galaxy generation
// belongs to the separate in-game test.
{
  const forces='mod:local.deeprefit:forces'
  function run(seed){
    const campaign={seed,ship:{hub:{slots:{}},supply:7000}}
    campaign[forces]=fields[forces](campaign)
    const key='local.deeprefit:railgun'
    const unit={id:1,side:'friendly',armour:7,hp:100,maxHp:100,speed:4,gunMk:4,
      pos:{x:0,z:0},weaponKey:key,w:core.eT[key]}
    const enemy={side:'hostile',pos:{x:125,z:0}}
    const mission={squad:[unit],enemies:[enemy],campaign,time:0,nav:{los:()=>true}}
    hooks.init(mission)
    hooks.siteLoaded(mission)
    for(let t=1;t<=50;t++){
      mission.time=t/20
      hooks.update(mission,.05)
      hooks.campaignUpdate(campaign,.05,mission)
    }
    assert.equal(campaign.seed,seed)
    assert.equal(campaign[forces].mode,'standard')
    assert(enemy.revealedUntil>mission.time)
    assert(Math.abs(unit.w.dmg*core.mY(unit).dmg-210)<1e-8)
    return JSON.stringify([campaign,unit,enemy])
  }
  const original=Math.random
  try{
    Math.random=()=>{throw Error('Mod drew from the shared random stream')}
    for(const seed of [0,27638004,4294967295]) assert.equal(run(seed),run(seed))
  }finally{Math.random=original}
  console.log('Passed repeated initialization and squad simulation for three seeds with no shared random draws')
}
// Run the installed build's lobby comparisons offline. A guest who skipped the
// script can have identical files while missing the Mk IV/V and armor rules.
{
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


// A trait follows the soldier, even in standard armor. Atlas takes over
// from Servo legs. Neither speed multiplier should ever use the other one.
{
  const key='mod:local.deeprefit:forces'
  const people={1:{gene:'clotting',implant:'servo',rank:2},2:{gene:'composure',implant:'stabilizer',rank:0}}
  const roster=[1,2],campaign={[key]:{mode:'standard',roster,augments:{people,revision:1,job:null}}}
  const primary=core.eT['local.deeprefit:plasmaRifle']
  const squad=[1,2,3].map(id=>({id,side:'friendly',weaponKey:'local.deeprefit:plasmaRifle',w:primary,
    gunMk:4,speed:4,hp:100,maxHp:100,armour:1,bleed:0,suppressed:0,startReload(){this.reloading=5;return true}}))
  const [one,two,plain]=squad,game={squad,campaign,medbay:[]}
  const tick=()=>hooks.update(game,.25)
  const near=(n,expected)=>assert(Math.abs(n-expected)<1e-6,n+' vs '+expected)
  hooks.init(game);tick();tick()
  for(const u of squad){u.bleed=10;u.suppressed=10}
  near(one.bleed,6);near(one.suppressed,10);near(two.bleed,10);near(two.suppressed,7)
  near(plain.bleed,10);near(plain.suppressed,10)
  near(one.speed,4*1.12);near(two.speed,4)
  near(two.w.recoil,plain.w.recoil*.85);near(one.w.recoil,plain.w.recoil)
  one.armour=7;two.armour=6;tick();tick()
  near(one.speed,4*1.4)
  one.bleed+=10;two.suppressed+=10
  near(one.bleed,7.5);near(two.suppressed,10.5)
  one.bleed=0;two.suppressed=0
  near(one.bleed,0);near(two.suppressed,0)
  one.armour=6;people[2].implant='loader';tick();tick()
  near(one.speed,4*1.12);near(two.w.recoil,plain.w.recoil)
  assert(two.startReload());near(two.reloading,4.25)
  people[2].implant='servo';tick()
  assert(two.startReload());near(two.reloading,5)
  one.dead=true;tick()
  assert(!people[1]);assert.deepEqual(campaign[key].roster,[2]);assert(people[2])
  console.log('Passed genetic effects, implant replacement, armor changes, death and unaffected squadmates')
}
