import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {installCards} from './local.deeprefit/cards.js'

// Load the current card calculations independently of the mod. The game's
// own module still stops at mark index 2. The reference runs in its own
// context with the limit lifted to compare the same formula at 3 and 4.
if (!process.argv[2]) throw Error('Pass the path to Dropnauts resources/app.asar as shown in README.md')
const asar=fs.readFileSync(process.argv[2])
const header=JSON.parse(asar.toString('utf8',16,16+asar.readUInt32LE(12)))
const mod=header.files.dist.files.assets.files['boot-edMHXMsK.js']
assert(mod,"This test targets Dropnauts build 27560714")
const start=8+asar.readUInt32LE(4)+Number(mod.offset)
const boot=asar.toString('utf8',start,start+mod.size)
const math=boot.slice(boot.indexOf('function BZ('),boot.indexOf('const CEt=[',boot.indexOf('function BZ(')))
assert(math.includes('H3e[Mwt(t||0,0,2)]'))
assert(boot.includes('class="dz-wrow__mk"') && boot.includes('class="dz-fweap"') && boot.includes('class="wi-tip__grid"'))
const patches=JSON.parse(fs.readFileSync(new URL('./local.deeprefit/data/weapons.json',import.meta.url)))
const {WDEF:guns,WINFO:info}=Object.fromEntries(patches.map(p=>[p.table,p.add]))
const keys=Object.keys(guns)
Object.assign(guns,{
  shotgun:{cls:'shotgun',dmg:10,recoil:.15,mag:9,pellets:6},
  blast:{cls:'energy',dmg:60,mag:4,blast:1,blastR:2},
  skip:{cls:'energy',dmg:100,special:true}
})
for(const key of ['shotgun','blast','skip']) info[key]={model:key,kg:4}
const marks=['I','II','III','IV','V'].map((s,i)=>({name:'Mk '+s,dmg:[1,1.1,1.2,1.3,1.4][i],
  recoil:[1,.85,.7,.6,.5][i]}))
const context={H3e:marks,cn:guns,kZe:key=>info[key],LB:{},Mwt:(x,a,b)=>Math.max(a,Math.min(b,x))}
const native=vm.runInNewContext(math+';BZ',context)
const reference=vm.runInNewContext(math.replace('Mwt(t||0,0,2)','Mwt(t||0,0,4)')+';BZ',{...context})

// Only these elements of the game panel are used. Simulate them in memory
// so the checks can run without a game window or a user profile.
const node=selectors=>({querySelector:s=>selectors[s] || null})
const text=textContent=>({textContent})
const cell=value=>({firstChild:{nodeType:3,data:value},querySelector:()=>null,
  get textContent(){return this.firstChild.data},set textContent(v){this.firstChild.data=v}})
const tooltip=(name,mark,dd)=>'<h4>'+name+' <small>'+mark+'</small></h4><dl class="wi-tip__grid">'+
  dd.map(x=>'<dd>'+x+'</dd>').join('')+'</dl>'
function template(){
  return {
    set innerHTML(html){
      const [,model,mark]=html.match(/<h4>(.+) <small>(.+)<\/small>/)
      this.model=model
      this.mark=text(mark)
      this.dd=[...html.matchAll(/<dd>(.*?)<\/dd>/g)].map(m=>cell(m[1]))
      this.content=node({'.wi-tip h4':{...text(model),...node({small:this.mark})}})
      this.content.querySelectorAll=()=>this.dd
    },
    get innerHTML(){return tooltip(this.model,this.mark.textContent,this.dd.map(c=>c.textContent))}
  }
}
let notify
globalThis.MutationObserver=class {constructor(fn){notify=fn} observe(){}}
globalThis.document={querySelectorAll:()=>[],createElement:template}
const u={id:404,weaponKey:'',gunMk:0},game={squad:[u]}
installCards(guns,marks,info,()=>game,soldier=>soldier.implant)
function draw(key,tier,editor=false,uid='404'){
  const base=native(key,{mk:tier})
  const tip=tooltip(base.model,base.mk,[base.dmg.torso,1,2,3,4,5,base.handling,8,base.dmg.head+' / '+base.dmg.limb,'auto'])
  const model={...text(base.model),dataset:{tipHtml:tip}}
  const label=text(base.mk),title=text('class · '+base.mk),zones=text('head 1 · torso 2 · limb 3')
  function meter(value){
    const firstChild=cell(String(value)),icon={...text('–'),className:'wi-eq',setAttribute(){}}
    let fill=''
    const style={getPropertyValue:()=>fill,setProperty:(k,v)=>fill=v}
    return {line:node({b:firstChild,'.ui-meter':{style},'b i':icon}),icon,
      value:()=>firstChild.textContent,fill:()=>fill}
  }
  const damage=meter(base.dmg.torso), handling=meter(base.handling)
  const panel=node({'.wi-head > b':model,'.wi-head > span':title,'.wi-dl > dd':zones,
    '.wi-bar[data-k="dmg"]':damage.line,'.wi-bar[data-k="handling"]':handling.line})
  const root={isConnected:true,nodeType:1,matches:s=>s==='.lo'?editor:true,...node({
    '.dz-inv':{dataset:{inv:uid}},'.lo-crew.is-on':{dataset:{loSoldier:uid}},
    '[data-lo-doll]':{dataset:{loDoll:key+':'+tier+':7:none:q0'}},
    '.lo-wstats .wi-panel':panel,'.dz-fweap .wi-panel':panel,'.dz-wrow__mk':label,'.dz-wrow .wi-name':model
  })}
  const paint=()=>notify([{target:{nodeType:1,closest:()=>null},addedNodes:[root]}])
  const before=JSON.stringify([game,guns,marks,info])
  paint()
  const first=model.dataset.tipHtml
  paint()
  assert.equal(model.dataset.tipHtml,first)
  assert.equal(JSON.stringify([game,guns,marks,info]),before)
  return {label,title,zones,damage,handling,tip:first,base}
}
for(const key of [...keys,'shotgun','blast']) for(const tier of [3,4]){
  Object.assign(u,{weaponKey:key,gunMk:tier})
  const expected=reference(key,{mk:tier})
  const out=draw(key,tier)
  assert.equal(out.base.mk,'Mk III')
  assert.equal(out.label.textContent,marks[tier].name)
  assert.equal(out.title.textContent,'class · '+marks[tier].name)
  assert.equal(out.zones.textContent,'head '+expected.dmg.head+' · torso '+expected.dmg.torso+' · limb '+expected.dmg.limb)
  const score=expected.blast?60+10*expected.blastR:expected.dmg.torso
  assert.equal(out.damage.fill(),Math.min(1,score/130).toFixed(3))
  assert.equal(out.handling.value(),String(expected.handling))
  assert.equal(out.handling.fill(),(expected.handling/100).toFixed(3))
  assert(out.tip.includes('<small>'+marks[tier].name+'</small>'))
  assert(out.tip.includes('<dd>'+expected.dmg.head+' / '+expected.dmg.limb+'</dd>'))
}
console.log('Passed Mk IV/V cards, native handling, tooltips, pellet totals, blast meters and repeat redraws')
const rail='local.deeprefit:railgun'
Object.assign(u,{weaponKey:rail,gunMk:3})
guns[rail].dmg=150
const preview=draw(rail,4,true)
assert.equal(preview.damage.value(),'210')
assert.equal(preview.damage.icon.className,'wi-up')
assert.equal(draw(rail,4,false,'900').label.textContent,'Mk III')
assert.equal(draw(rail,3).damage.value(),'195')
u.gunMk=4
assert.equal(draw(rail,3,true).damage.icon.className,'wi-dn')
assert.equal(draw(rail,4).damage.value(),'210')
// Previewing a lower tier with a Mk V equipped must preserve the base
// game's whole-number display. Only the comparison arrow changes.
guns[rail].dmg=34
const lower=draw(rail,2,true)
assert.equal(lower.damage.value(),'41')
assert.equal(lower.damage.icon.className,'wi-dn')
assert.equal(lower.damage.fill(),'')
assert.equal(draw('shotgun',4,true).damage.value(),'14×6')
Object.assign(u,{weaponKey:'skip',gunMk:4})
assert.equal(draw('skip',4).label.textContent,'Mk III')
Object.assign(u,{weaponKey:rail,gunMk:2})
assert.equal(draw(rail,2).damage.fill(),'')
console.log('Passed preview vs equipped values, comparisons, base game marks, excluded cases and no gameplay changes')

// Compare the implant readout against the native formula with the
// corresponding recoil. Damage and other soldiers' cards stay unchanged.
u.implant='stabilizer'
for(const tier of [0,2,4]){
  u.gunMk=tier
  const original=guns[rail].recoil
  guns[rail].recoil=original*.85
  const expected=reference(rail,{mk:tier})
  guns[rail].recoil=original
  for(const editor of [true,false]){
    const out=draw(rail,tier,editor)
    assert.equal(out.handling.value(),String(expected.handling))
    assert.equal(out.damage.value(),tier<3?String(out.base.dmg.torso):'47.6')
  }
}
console.log('Passed Stabilizer handling in the loadout preview and equipped weapon card')
