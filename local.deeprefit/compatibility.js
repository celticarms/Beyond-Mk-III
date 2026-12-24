// Dropnauts gives its internal functions short names when it builds the
// game. The same name can mean something different after an update.
// Look up the data by its contents once at startup. Don't try functions
// one after another to see what they do. Some of them change the game.
function unique(values, matches) {
  let result
  for (const value of values) {
    if (!matches(value)) continue
    if (result !== undefined && value !== result) return undefined
    result = value
  }
  return result
}

function functions(values) {
  const entries = []
  for (const fn of new Set(values)) {
    if (typeof fn === 'function') entries.push([fn,Function.prototype.toString.call(fn)])
  }
  return (...parts) => unique(entries,([,code]) =>
    parts.every(part => typeof part === 'string' ? code.includes(part) : part.test(code)))?.[0]
}

// Armor and marks are stored as numbers. Check the original rows in order,
// including the ones before Hardshell and Mk III. Never insert into an
// occupied slot, guess between two lists or write to a frozen table.
const ratings = ['head','torso','arm','leg']
const marksOK = a => Array.isArray(a) && a.length===3 &&
  Array.from(a).every((row,i)=>row?.dmg===[1,1.1,1.2][i] && row.recoil===[1,.85,.7][i] && row.cost===[0,18,36][i])
const armorOK = a => Array.isArray(a) && a.length===4 &&
  Array.from(a).every((row,i)=>row?.hp===100 && row.cost===[0,8,18,32][i])
const zonesOK = a => Array.isArray(a) && a.length===4 &&
  Array.from(a).every((row,i)=>ratings.every((key,j)=>row?.[key]===[[2,0,0,0],[2,2,0,0],[3,4,1,0],[4,5,2,2]][i][j]))
const platesOK = a => Array.isArray(a) && a.length>=4 &&
  ['none','light','medium','heavy'].every((key,i)=>a[i]?.key===key && Number.isFinite(a[i].speed) &&
    (i===0 ? a[i].zones==null : ratings.every(part=>Number.isFinite(a[i].zones?.[part]))))

export function checkSlots(marks,suits,zones,plates,combine,guns) {
  if (!marksOK(marks) || !armorOK(suits) || !zonesOK(zones) || !platesOK(plates) ||
      typeof combine!=='function' || !guns?.rifle ||
      [marks,suits,zones].some(a=>!Object.isExtensible(a) || !Object.getOwnPropertyDescriptor(a,'length')?.writable)) {
    throw Error('Beyond Mk III needs the original equipment slots. Check for a game update or another mod that adds armor or marks.')
  }
}

export function equipment(core,guns) {
  const values=Object.values(core)
  const arrays=values.filter(Array.isArray)
  const groups=values.filter(v=>v && typeof v==='object' && Object.getPrototypeOf(v)===null)
  const find=functions(values)
  // The game's own module groups retain descriptive field names even
  // when their export letters change. Prefer those references.
  const weapons=unique(groups,g=>g.MK && g.ARMOUR_ZONES && typeof g.zonesOf==='function')
  const units=unique(groups,g=>g.ORDER_HANDLERS && g.COMBAT && g.WEAPONS)
  const pickup=unique(groups,g=>typeof g.dropGear==='function' &&
    typeof g.takeGear==='function' && typeof g.orderTakeGear==='function')
  const eq=weapons?.MK ?? unique(arrays,marksOK)
  const f9=weapons?.ARMOUR_ZONES ?? unique(arrays,zonesOK)
  const er=unique(arrays,armorOK), et=unique(arrays,platesOK)
  const f2=find('.zones','Math.max(','.head','.torso','.arm','.leg','.get(','.set(')

  // Only wrap the live combat object, never another object carrying a
  // similarly named function. absorb starts out null until a mission loads.
  const damage=units?.COMBAT ?? unique(values,v=>v && typeof v==='object' &&
    Object.hasOwn(v,'absorb') && Object.hasOwn(v,'fire') && Object.hasOwn(v,'zone') && Object.hasOwn(v,'frame'))
  const hit=damage && Object.getOwnPropertyDescriptor(damage,'absorb')
  const oK=hit?.writable && (hit.value===null || typeof hit.value==='function') ? damage : null
  const orders=pickup && units?.ORDER_HANDLERS || null

  // The bundled names can wrap from Z to _ and $, so sorting them can
  // separate the night settings. Check the values and visibility function.
  // If two exports could be the base sight radius, leave night vision alone.
  const IS=find('.atmos','.dark','.stormCut','"nvgCut"')
  const radius=IS && values.includes(.08) && values.includes(.35)
    ? unique(Object.keys(core),key=>core[key]===44) : undefined
  // The night penalty and its registration function share one private
  // callback list. Check the list's name too. Many hooks use push/splice.
  const penalty=find('.atmos','.hidden++','.lit++','.length?Math.max(')
  const list=penalty && Function.prototype.toString.call(penalty).match(/([\w$]+)\.length\?Math\.max\(/)?.[1]
  const K9=list && find(list+'.push(',list+'.indexOf(',list+'.splice(','()=>')
  const fq=find('.measureText(','.textBaseline=','weight:','plate:','fam:')
  const IU=find('.bottom?Math.round(','.bottom+','Math.max(','=14)')
  return {eq,er,f9,f2,et,eT:guns,IV:radius && core[radius],IS,oK,K9,fq,IU,orders}
}

// Three's export names can shift too. The constructor for each shape
// still declares its type. Resolve each one separately so a missing
// glow shader never takes away body armor or thermal detection.
export function drawingTools(module) {
  const find=functions(Object.values(module || {}))
  return {
    a2:find('this.type="PlaneGeometry"'), ac:find('this.isShaderMaterial='),
    v:find('this.isMesh='), J:find('this.isGroup='), B:find('this.type="BoxGeometry"'),
    K:find('this.isMeshStandardMaterial='), w:find('this.isMeshBasicMaterial='),
    C:find('this.isColor='), e:find('this.isBufferGeometry='),
    F:find(/constructor\(\w+,\w+,\w+\)\{super\(new Float32Array\(\w+\),\w+,\w+\)\}/),
    a5:find('this.isInstancedMesh='), c:find('this.type="CylinderGeometry"'),
    // AdditiveBlending is material mode 2. The bundled Three library
    // also exports other unrelated settings as 2, so use the mode directly.
    ad:2
  }
}
