import assert from 'node:assert/strict'
import {drawSuit,unitPortraits} from './local.deeprefit/portraits.js'

// The portrait art uses solid pixels. Keep a small copy of the drawing
// in memory so we can compare each helmet without opening a game.
function surface() {
  const pixels=Array(54*35)
  const ctx={
    fillRect(x,y,w,h) {
      assert([x,y,w,h].every(Number.isInteger))
      assert(x>=0 && y>=0 && w>=0 && h>=0 && x+w<=54 && y+h<=35)
      for(let row=y;row<y+h;row++) pixels.fill(this.fillStyle,row*54+x,row*54+x+w)
    }
  }
  return {pixels,getContext:()=>ctx,toDataURL:()=>pixels.join('')}
}
const results=new Set()
for(const suit of [4,5,6,7]) {
  const canvas=surface()
  drawSuit(canvas.getContext(),suit)
  assert(!canvas.pixels.includes(undefined))
  assert(new Set(canvas.pixels).size>=12)
  results.add(canvas.toDataURL())
}
assert.equal(results.size,4)

const style={writes:0,set textContent(value){this.css=value;this.writes++}}
globalThis.document={head:{append(node){assert.equal(node,style)}},
  createElement:tag=>tag==='style'?style:surface()}
const update=unitPortraits()
const soldier=(id,armour)=>({id,armour,side:'friendly'})
const lead=soldier(1,7)
const game={squad:[lead,soldier(2,6),soldier(3,5),soldier(4,4),soldier(5,3),
  {...soldier(6,7),civilian:true},{...soldier(7,6),isVehicle:true},
  {...soldier(8,5),side:'hostile'},soldier('9',4)]}
const original=structuredClone(game)
update(game)
for(let n=0;n<100;n++) update(game)
assert.deepEqual(game,original)
assert.equal(style.writes,1)
for(const name of ['Bastion','Citadel','RX-4 Specter','AX-7 Atlas']) assert(style.css.includes(name))
for(const id of [1,2,3,4]) {
  for(const selector of ['data-portrait-art="u','data-lo-pt="','data-bm-id="','data-drag-id="','data-id="'])
    assert(style.css.includes(selector+id+'"'))
}
for(const id of [5,6,7,8,9]) assert(!style.css.includes('data-portrait-art="u'+id+'"'))
lead.armour=6
update(game)
assert(!style.css.includes('AX-7 Atlas'))
assert(style.css.includes('data-portrait-art="u1"'))
lead.armour=3
update(game)
assert(!style.css.includes('data-portrait-art="u1"'))
update({squad:[]})
assert.equal(style.css,'')
console.log('Passed four distinct suits, valid soldier IDs, unchanged stats, redraws, swaps and removal')
