// Augmentation Bay
// The roster uses the game's own soldiers. Only the record of what we bought
// and the single procedure in progress go in the Special Forces save field.
// Being stood down changes the roster, never the operator's medical history.
export const bay = 'local.deeprefit:augmentationBay'
const procedures = [
  ['vitality','Vitality','+30 maximum HP'],
  ['clotting','Clotting','40% less new bleeding'],
  ['composure','Composure','30% less new suppression'],
  ['stabilizer','Stabilizer','15% less primary recoil after refits'],
  ['loader','Loader','15% shorter primary reloads'],
  ['servo','Servo legs','+12% movement speed. Atlas already reaches the +40% limit.'],
  ['conditioning','Conditioning','+10 permanent maximum HP per rank']
]
const empty = Object.freeze({gene:null,implant:null,rank:0})
const label = id => procedures.find(row=>row[0]===id)?.[1] || 'None'
const number = n => Math.floor(n).toLocaleString('en-US')
const duration = seconds => {
  const t=Math.ceil(seconds), h=Math.floor(t/3600), m=Math.floor(t/60)%60
  return [h && number(h)+' h',m && m+' min',t%60 && t%60+' s'].filter(Boolean).join(' ') || '0 s'
}
const amount = n => Number.isFinite(n) && n>0 ? n : 0
export const patient = (state,uid) => state?.augments?.job?.uid===uid && uid!=null
export const record = (state,uid) => state?.augments?.people?.[uid] || empty

// Nothing is added to the tech tree. A new, unfinished topic would lock
// surplus research again on ships that have already finished every topic.
// On builds 27554675 and 27560714 unallocated research is held in relic. After choosing
// a production bonus, the ship banks it under that allocation instead.
// Never take progress from a current project or change the bonus selection.
function banks(tech) {
  const rows=[[tech,'relic']]
  if (tech?.stash) for(const name of ['food','supply','credits']) rows.push([tech.stash,name])
  return rows
}
export function surplus(tech) {
  return banks(tech).reduce((sum,[obj,k])=>sum+amount(obj?.[k]),0)
}
function spendRP(tech,cost) {
  // Check the full payment before writing anything, including split payments.
  const changes=[]
  for(const [obj,k] of banks(tech)) {
    const funds=amount(obj?.[k])
    if(!funds) continue
    const paid=Math.min(cost,funds)
    changes.push([obj,k,funds-paid])
    cost-=paid
    if(cost===0) break
  }
  if(cost!==0) return false
  for(const [obj,k,left] of changes) obj[k]=left
  return true
}

// Rank zero means the first treatment is next. Rank belongs to one soldier.
// Only the price and time double. Every completed rank is always 10 HP.
export function quote(id,person=empty) {
  const slot=procedures.findIndex(row=>row[0]===id)
  if(slot<0) return null
  const [code,name,effect]=procedures[slot]
  const kind=slot<3?'gene':slot<6?'implant':'rank'
  const scale=kind==='rank'?2**person.rank:1
  const price=kind==='gene'?300:kind==='implant'?450:500*scale
  const seconds=kind==='gene'?180:kind==='implant'?120:30*scale
  return {code,kind,name,effect,price,seconds}
}

function facilities(c) {
  const hub=c?.ship?.hub, rooms=new Set()
  for(const s of Object.values(hub?.slots||{})) if(s?.state==='built') rooms.add(s.type)
  const missing=[]
  for(const [key,name] of [['training','Combat Training'],['medicine','Field Medicine']]){
    if(!hub?.tech?.done?.includes(key)) missing.push(name)
  }
  for(const [key,name] of [['training','Training Hall'],['medbay','Med Bay'],['workshop','Fabrication Workshop'],[bay,'Augmentation Bay']]){
    if(!rooms.has(key)) missing.push(name)
  }
  return missing.length?'Requires '+missing.join(', '):''
}
function completed(tech,topics) {
  if(!tech || tech.current || !Array.isArray(tech.done))return false
  const keys=Object.keys(topics||{})
  return keys.length>0 && keys.every(name=>tech.done.includes(name))
}

function unavailable(game,state,u,plan,topics) {
  if(!plan) return 'Unknown procedure'
  if(!state.roster.includes(u.id)) return 'Train this soldier first'
  if(state.augments?.job) return 'Augmentation Bay occupied'
  if(!Array.isArray(game.medbay) || !u.extracted || u.dead || u.downed || u.away || u.transit ||
     u.inbound || u.boarded || game.medbay.includes(u) || !(u.hp>0) || !(u.maxHp>0) ||
     [game.deployQueue,game.returnQueue].some(q=>q?.some?.(s=>s===u || s?.u===u || s===u.id)))
    return 'Soldier unavailable'
  const c=game.campaign, person=record(state,u.id)
  const need=facilities(c)
  if(need) return need
  if(plan.kind==='gene' && person.gene) return 'Genetic traits are permanent'
  if(plan.kind==='implant' && person.implant===plan.code) return 'Implant already fitted'
  if(plan.kind==='rank'){
    if(!person.gene) return 'Choose a genetic trait first'
    const tech=c.ship.hub.tech
    if(!completed(tech,topics)) return 'Complete all research to use surplus RP'
    if(!Number.isFinite(plan.price) || surplus(tech)<plan.price) return 'Insufficient surplus RP'
  } else if(amount(c.ship.supply)<plan.price) return 'Insufficient supply'
  return ''
}

// Dropnauts excludes ward patients from both the drop party and Loadout.
// Use the real ward list for that check, without inflicting a wound or
// marking anyone downed. The procedure uses campaign seconds. Normal ward
// bonuses must not discharge the patient early or award the upgrade twice.
function admit(game,u,job) {
  if(!game.medbay.includes(u)) game.medbay.push(u)
  u.inWard=true
  u.medK=true
  u.recoverAt=(game.time||0)+job.left+2
}
function discharge(game,u,job) {
  if(!u.downed){
    const at=game.medbay.indexOf(u)
    if(at>=0) game.medbay.splice(at,1)
    game.wardWait?.delete?.(u)
    for(const field of ['inWard','medK','wardAt','recoverAt']){
      if(Object.hasOwn(job.before,field)) u[field]=job.before[field]
      else delete u[field]
    }
  }
  game.ui?.refreshRoster?.()
}

// Only the host accepts a booking. It calculates costs from the actual
// record and rejects old confirmation buttons, even after the bay empties.
export function book(game,state,u,code,revision,topics) {
  const plan=quote(code,record(state,u.id))
  if(revision!==(state.augments?.revision||0)) return 'Procedure changed. Review again.'
  const why=unavailable(game,state,u,plan,topics)
  if(why) return why
  const ship=game.campaign.ship
  if(plan.kind==='rank'){
    if(!spendRP(ship.hub.tech,plan.price))return 'Insufficient surplus RP'
  } else ship.supply-=plan.price
  const a=state.augments??={people:{},revision:0}
  a.revision++
  const before={}
  for(const field of ['inWard','medK','wardAt','recoverAt'])if(u[field]!=null)before[field]=u[field]
  a.job={uid:u.id,code,left:plan.seconds,before}
  admit(game,u,a.job)
  game.ui?.refreshRoster?.()
  return null
}

export function lost(game,state,u) {
  if(!state || !u?.dead || u.side!=='friendly' || !Number.isSafeInteger(u.id))return
  if(state.roster.includes(u.id))state.roster=state.roster.filter(id=>id!==u.id)
  const a=state.augments
  if(!a)return
  delete a.people[u.id]
  if(patient(state,u.id)){
    const job=a.job
    a.job=null
    discharge(game,u,job)
  }
}

export function advance(game,state,dt) {
  const a=state?.augments, job=a?.job
  if(!job || !game?.squad || !Array.isArray(game.medbay))return
  const u=game.squad.find(s=>s?.id===job.uid)
  if(!u)return
  if(u.dead){lost(game,state,u);return}
  job.left=Math.max(0,job.left-amount(dt))
  if(job.left>1e-7){admit(game,u,job);return}
  const person=a.people[u.id]??={...empty}
  const plan=quote(job.code,person)
  a.job=null
  if(plan.kind==='rank')person.rank++
  else person[plan.kind]=plan.code
  // The vanilla loadout editor preserves bonus HP in addition to the suit,
  // drill and kit. Older soldiers infer their bonus from maxHp until the
  // first equipment change. Add the increase exactly once on completion.
  const gain=job.code==='vitality'?30:plan.kind==='rank'?10:0
  if(gain){
    const fraction=Math.min(1,Math.max(0,u.hp/u.maxHp))
    if(Number.isFinite(u.hpBonus))u.hpBonus+=gain
    u.maxHp+=gain
    u.hp=u.maxHp*fraction
  }
  discharge(game,u,job)
  game.alert?.((u.name||'Operator')+' · '+plan.name+(plan.kind==='rank'?' '+person.rank:'')+' complete','info',5)
}

// The soldier's card stays in Special Forces. The only temporary state is
// which card is open and which price the player is reviewing.
export function augmentationPanel(api,escape) {
  const topics=api.getTable('TECH')
  let selected=null, review=null, campaign
  function reset(c) {
    if(c!==campaign){selected=null;review=null;campaign=c}
  }
  const button=(cmd,text,on=false)=>`<button type="button" class="ui-chip${on?' is-on':''}" data-bm-aug="${cmd}">${text}</button>`
  function status(game,state) {
    reset(game.campaign)
    const c=game.campaign, tech=c.ship?.hub?.tech, job=state.augments?.job
    const who=job && game.squad.find(u=>u.id===job.uid)
    const lock=facilities(c)
    const line=job?escape(who?.name||'Operator')+' · '+label(job.code)+' · '+duration(job.left)+' remaining':lock||'Ready · one operator at a time'
    return `<div style="border:1px solid #486270;background:#132430;padding:9px 10px;margin-top:12px;border-radius:5px">
      <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:space-between"><strong>Augmentation Bay</strong>
      <span style="color:#8ee2e1">${completed(tech,topics)?number(surplus(tech))+' surplus RP':'Conditioning unlocks after all research'}</span></div>
      <div style="margin-top:4px;color:${job?'#ffd48b':'#bfd4df'}">${line}</div>
    </div>`
  }
  function summary(state,u) {
    const p=record(state,u.id)
    const items=[p.gene&&label(p.gene),p.implant&&label(p.implant),p.rank&&'Conditioning '+p.rank+' (+'+10*p.rank+' HP)'].filter(Boolean)
    if(items.length && Number.isFinite(u.maxHp))items.push(number(u.maxHp)+' max HP')
    return items.length?'<div style="color:#8ee2e1;margin:5px 0">'+items.join(' · ')+'</div>':''
  }
  function details(game,state,u) {
    if(selected!==u.id || !state.roster.includes(u.id))return ''
    const p=record(state,u.id), job=state.augments?.job
    if(job)return ''
    const rows=procedures.map(([id,name,effect],i)=>{
      const plan=quote(id,p), kind=plan.kind
      const locked=kind==='gene'&&p.gene || kind==='implant'&&p.implant===id
      const heading=i===0?'Genetics · one permanent trait':i===3?'Cybernetics · one replaceable implant':i===6?'Conditioning · unlimited ranks':''
      const show=review?.code===id && review.revision===(state.augments?.revision||0)
      const why=show?unavailable(game,state,u,plan,topics):''
      const unit=kind==='rank'?' RP':' supply'
      const cost=number(plan.price)+unit
      const next=kind==='rank'?' '+(p.rank+1):''
      const gain=id==='vitality'?30:kind==='rank'?10:0
      const preview=gain && !locked && Number.isFinite(u.maxHp)?' · '+number(u.maxHp)+' → '+number(u.maxHp+gain)+' HP':''
      const warn=kind==='gene'?'Permanent choice.':kind==='implant'&&p.implant?'Replaces '+label(p.implant)+' without a refund.':kind==='rank'?'Each rank doubles RP and recovery time.':''
      return (heading?'<div style="color:#8ee2e1;margin:10px 0 3px"><strong>'+heading+'</strong></div>':'')+
       `<div style="padding:6px 0;border-top:1px solid #394f60">
         <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
           <strong style="flex:1">${name+next}</strong>
           ${locked?(p[kind]===id?'Installed':'Locked'):'<span>'+cost+' · '+duration(plan.seconds)+'</span>'+button(id,show?'Close':'Review',show)}
         </div>
         <div style="color:#c0d1da">${effect+preview}</div>
         ${show?'<div style="margin-top:6px;color:#ffd48b">'+(why||warn+' '+escape(u.name||'Operator')+' cannot deploy for '+duration(plan.seconds)+'.')+'</div>'+
           (why?'':button('confirm','Confirm · '+cost,true)+' '+button('cancel','Cancel')):''}
       </div>`
    })
    return '<div style="margin-top:8px;background:#142532;padding:3px 10px 6px;border-radius:4px">'+rows.join('')+'</div>'
  }
  function click(game,state,uid,cmd,send) {
    reset(game.campaign)
    if(cmd==='open'){
      selected=selected===uid?null:uid
      review=null
    } else if(selected===uid){
      if(cmd==='confirm' && review){
        const {code,revision}=review
        review=null
        return send(game,'augment',uid,code,revision)
      }
      review=review?.code===cmd||cmd==='cancel'?null:{code:cmd,revision:state.augments?.revision||0}
    }
    return null
  }
  return {topics,status,summary,details,click,button(uid){return button('open',uid===selected?'Close upgrades':'Augment',uid===selected)}}
}
