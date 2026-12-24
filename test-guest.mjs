import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {specialForces} from './local.deeprefit/forces.js'

// Exercise the installed game's guest encoder, host decoder and order
// dispatcher. Only the transport is simulated. No Steam session or save.
const asar = fs.readFileSync(process.argv[2] ||
  'C:/Program Files (x86)/Steam/steamapps/common/Dropnauts/resources/app.asar')
const header = JSON.parse(asar.toString('utf8',16,16+asar.readUInt32LE(12)))
const entry = header.files.dist.files.assets.files['boot-CrqmEBoS.js']
assert(entry,'This test targets Dropnauts build 27638004')
const offset = 8 + asar.readUInt32LE(4) + Number(entry.offset)
const boot = asar.toString('utf8',offset,offset+entry.size)
const start = boot.indexOf('let xh=null;function wPe(')
const end = boot.indexOf(',xWs=.25,c7n=',start)
assert(start > 0 && end > start && end-start < 15000)
const orders = boot.slice(start,end)+';({connect:wPe,...kWs})'
const key = 'mod:local.deeprefit:forces'
const soldier = id => ({id,side:'friendly',extracted:true,role:'recon'})
const messages = []
function peer(role) {
  const net = vm.runInNewContext(orders, {console}, {timeout:1000})
  const campaign = {ship:{hub:{slots:{hall:{type:'training',state:'built'}}}}}
  const game = {campaign,squad:[soldier(1),soldier(2)],medbay:[]}
  const session = {role,active:true,pid:role,campaign,game,
    sendOrder(packet) {messages.push(JSON.parse(JSON.stringify(packet)))}}
  net.connect(session)
  let send, refreshed
  const api = {
    getTable:name=>name==='TECH'?{medicine:{},training:{}}:{}, patchTable(){},
    registerOrder(name,handler) {
      assert.equal('mod:local.deeprefit:'+name,key)
      return send = net.hostOrder(key,handler)
    },
    registerCampaignField(name,init) {
      campaign[key] = init(campaign)
      return key
    }
  }
  const forces = specialForces(api,{},{},null,null,g=>{refreshed=g})
  forces.sync(campaign,game)
  return {game,campaign,net,session,forces,send,refreshed:()=>refreshed}
}
const host = peer('host'), guest = peer('guest')
const state = host.campaign[key], first = host.game.squad[0]
function receive() {
  assert.equal(messages.length,1)
  const packet = messages.shift()
  assert.equal(packet.a[0].$ref,'game')
  assert.equal(packet.a[0].id.squad[0]?.side,undefined)
  return host.net.runOrder(packet,{pid:guest.session.pid,name:'Guest',
    game:host.game,campaign:host.campaign,S:host.session})
}
function request(action,value,...args) {
  assert.equal(guest.send(guest.game,action,value,...args),null)
  return receive()
}
function deny(action,value) {
  const before = structuredClone(state)
  const result = request(action,value)
  assert.equal(result.ok,false)
  assert.doesNotMatch(result.why,/HOST ERROR/)
  assert.deepEqual(state,before)
}

// Use the real panel's handler to send the guest's first training order.
const panel = {contains:()=>true}
guest.forces.tabs(guest.game)[0].bind({}, {querySelector:()=>panel})
const button = {dataset:{bmOrder:'train'},closest:()=>({dataset:{bmId:'1'}})}
await panel.onclick({target:{closest:()=>button},stopPropagation(){}})
assert(receive().ok)
assert.deepEqual(state.roster,[1])
assert.deepEqual(guest.campaign[key].roster,[])
assert(request('train',1).ok)
assert.deepEqual(state.roster,[1])
host.game.medbay.push(first)
deny('return',1)
host.game.medbay.length = 0
assert(request('return',1).ok)
assert.deepEqual(state.roster,[])

// The host may see a different situation when the order arrives.
guest.send(guest.game,'train',1)
first.extracted = false
assert.equal(receive().ok,false)
first.extracted = true
for (const flag of ['dead','civilian','isVehicle','away','downed','inbound','transit']) {
  first[flag] = true
  deny('train',1)
  delete first[flag]
}
first.side = 'hostile'
deny('train',1)
first.side = 'friendly'
host.game.medbay.push(first)
deny('train',1)
host.game.medbay.length = 0
host.campaign.ship.hub.slots.hall.state = 'building'
deny('train',1)
host.campaign.ship.hub.slots.hall.state = 'built'
guest.game.squad.push(soldier(3))
host.game.squad.push(soldier(4))
for (const id of [3,4,999,'1',1.5,null]) deny('train',id)
deny('invalid',1)
deny('balance','invalid')
assert.equal(host.send({campaign:guest.campaign,squad:[first]},'train',1),'Campaign unavailable')
assert.deepEqual(state.roster,[])
assert(request('balance','enhanced').ok)
assert.equal(state.mode,'enhanced')
assert.equal(host.refreshed(),host.game)
assert.equal(host.send(host.game,'train',2),null)
assert.deepEqual(state.roster,[2])
assert(request('return',2).ok)
assert.deepEqual(state.roster,[])
console.log('Passed offline guest orders, host eligibility, rejected requests, damage refresh and host controls')

// A client can propose a procedure. It cannot choose its price, replace a
// permanent gene, reuse a stale confirmation or queue a second patient.
const ship=host.campaign.ship
ship.supply=400
ship.hub.tech={done:['medicine','training'],relic:750}
for(const type of ['local.deeprefit:augmentationBay','medbay','workshop']){
  ship.hub.slots[type]={type,state:'built'}
}
Object.assign(first,{maxHp:100,hp:100})
assert(request('train',1).ok)
assert(request('augment',1,'vitality',0).ok)
assert.equal(ship.supply,100)
assert.equal(request('return',1).ok,false)
host.forces.tick(host.game,180)
assert.equal(first.maxHp,130)
assert.equal(request('augment',1,'conditioning',0).ok,false)
assert.equal(request('augment',1,'clotting',1).ok,false)
assert.equal(request('augment',1,'conditioning',1).ok,true)
assert.equal(ship.hub.tech.relic,250)
host.forces.tick(host.game,30)
assert.equal(first.maxHp,140)
assert.equal(request('augment',1,'conditioning',2).ok,false)
assert.equal(ship.hub.tech.relic,250)
console.log('Passed offline guest augmentation, stale orders and host resource checks')
