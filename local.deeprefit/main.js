// The loadout and refit views share these tables with the boot module.
// Reuse the loaded module. Never edit app.asar or import a second build.
export default async function setup(api) {
  const url = performance.getEntriesByType('resource').map(r => r.name)
    .find(name => /\/assets\/boot-[\w-]+\.js$/.test(name))
  const core = await import(url || new URL('./assets/boot-DDGX5QbZ.js', document.baseURI).href)
  install(api, core, await import(new URL('./assets/three-DNGhLaq4.js', document.baseURI).href))
}

export function install(api, {eq: marks, er: suits, f9: zones, f2: combine, et: plates, eT: guns, IV: range, IS: visibility, oK: combat}, T) {
  if (![marks,suits,zones,plates].every(Array.isArray) ||
      marks.length !== 3 || marks[2].dmg !== 1.2 || marks[2].recoil !== .7 ||
      suits.length !== 4 || suits[3].cost !== 32 || zones.length !== 4 ||
      zones[3].torso !== 5 || typeof combine !== 'function' || !guns?.rifle ||
      [marks,suits,zones].some(a => !Object.isExtensible(a))) {
    throw Error('Beyond Mk III needs the original Dropnauts 0.1.0 equipment tables')
  }
  const dress = nightfall(T)
  const protectedUnits = new WeakMap()
  const wearing = u => u?.side === 'friendly' && u.armour === 6 && !u.isVehicle && !u.civilian
  // Combat installs its damage handler lazily. Let it classify the hit and
  // roll deflection first, before HP loss, wounds and knockout checks.
  const wrapped = new WeakSet()
  function bindCombat() {
    const absorb = combat?.absorb
    if (typeof absorb !== 'function' || wrapped.has(absorb)) return
    function reinforced(u,amount,attacker,game,hit) {
      const damage = absorb.call(this,u,amount,attacker,game,hit)
      if (!wearing(u) || hit.zone === 'bleed') return damage
      const scale = hit.zone === 'blast' ? .4 : .6
      hit.soak = 1 - (1 - (hit.soak || 0)) * scale
      return damage * scale
    }
    wrapped.add(reinforced)
    combat.absorb = reinforced
  }
  function reinforce(u) {
    const prior = protectedUnits.get(u)
    if (!wearing(u)) {
      if (prior) {
        for (const [key,original] of prior) {
          Object.defineProperty(u,key,{...original,value:u[key]})
        }
        protectedUnits.delete(u)
      }
      return
    }
    // Existing suits used 100 base HP. Native refits already include the
    // new base. Preserve injury percentage and never revive a downed unit.
    if (u.maxHp > 0 && u.maxHp < 175 && Number.isFinite(u.hp)) {
      const max = u.maxHp + 75
      if (u.hp > 0) u.hp = Math.min(1,u.hp/u.maxHp)*max
      u.maxHp = max
    }
    if (prior) return
    const fields = new Map()
    for (const [key,factor] of [['bleed',.25],['suppressed',.5]]) {
      const desc = Object.getOwnPropertyDescriptor(u,key)
      if (!desc?.configurable || !desc.writable || !Number.isFinite(desc.value)) continue
      let value = desc.value
      fields.set(key,desc)
      Object.defineProperty(u,key,{configurable:true,enumerable:desc.enumerable,
        get() { return value },
        set(next) {
          value = next > value && wearing(u) ? value + (next-value)*factor : next
        }})
    }
    protectedUnits.set(u,fields)
  }
  const optics = new WeakMap()
  function vision(u) {
    if (u.armour === 6 && !optics.has(u)) {
      optics.set(u, Object.getOwnPropertyDescriptor(u,'nvg'))
      Object.defineProperty(u,'nvg',{value:true, configurable:true, writable:true, enumerable:false})
    } else if (u.armour !== 6 && optics.has(u)) {
      const prior = optics.get(u)
      if (prior) Object.defineProperty(u,'nvg',prior)
      else delete u.nvg
      optics.delete(u)
    }
  }
  function active(u) {
    return u?.armour === 6 && u.side === 'friendly' && u.pos && !u.dead &&
      !u.civilian && !u.isVehicle && !u.extracted && !u.boarded && !u.away &&
      !u.transit && !u.indoors && u.alive !== false
  }
  // Mirror the game's NVG fog source without buying or toggling squad gear.
  function sight(game) {
    if (!game?.squad || visibility(game) > .985) return null
    const radius = range * visibility(game,true)
    return game.squad.filter(active).map(u=>[u.pos.x,u.pos.z,radius,true,'nvg'])
  }
  const scans = new WeakMap()
  function thermal(game) {
    const now = game?.time
    if (!Number.isFinite(now) || !game.nav?.los || !game.enemies) return
    const last = scans.get(game)
    if (now >= last && now-last < .2) return
    scans.set(game,now)
    for (const u of game.squad || []) {
      if (!active(u)) continue
      const {x,z} = u.pos
      for (const t of game.enemies) {
        if (!t?.pos || t.dead || t.alive === false || t.structure || t.civilian ||
            t.side === 'friendly' || t.extracted || t.boarded || t.indoors || t.away) continue
        const {x:tx,z:tz} = t.pos
        if ((x-tx)**2 + (z-tz)**2 <= 55**2 && game.nav.los(x,z,tx,tz))
          t.revealedUntil = Math.max(t.revealedUntil || 0, now + .5)
      }
    }
  }
  const needs = 'armory+workshop'
  const variants = new WeakMap()
  const originals = new WeakMap()
  const assigned = new WeakMap()

  // Normal gunfire caps its multipliers at Mk III. Apply only the remainder
  // to the individual primary weapon, leaving the shared gun table untouched.
  function refit(u) {
    const base = originals.get(u.w) || u.w
    if (!base || base !== guns[u.weaponKey] || u.sidearm) return
    const mark = marks[u.gunMk]
    if (!mark || u.gunMk < 3 || base.special || base.melee || base.lob || !base.dmg) {
      u.w = base
      return
    }
    let cache = variants.get(base)
    if (!cache) variants.set(base, cache = new Map())
    if (!cache.has(mark)) {
      const gun = {...base, dmg:base.dmg * mark.dmg / marks[2].dmg,
        recoil:(base.recoil || 0) * mark.recoil / marks[2].recoil}
      originals.set(gun, base)
      cache.set(mark, gun)
    }
    u.w = cache.get(mark)
  }

  function refresh(game) {
    bindCombat()
    for (const u of game?.squad || []) {
      if (!u || u.dead || u.isVehicle || u.civilian || u.side !== 'friendly') continue
      refit(u)
      reinforce(u)
      vision(u)
      dress(u)
      // The unplated fallback caps at Hardshell. Use the native zone
      // override, recomputing it whenever the suit or plate kit changes.
      if (u.armour === 4 || u.armour === 5 || u.armour === 6) {
        const kit = plates[u.plateKit] ? u.plateKit : 0
        const current = combine(u.armour, kit)
        if (!assigned.has(u)) {
          // The save writer enumerates unit fields. Only persist the suit
          // index, so taking the suit off after a reload clears protection.
          const before = Object.getOwnPropertyDescriptor(u, 'zones')
          Object.defineProperty(u, 'zones', {configurable:true, writable:true,
            enumerable:false, value:current})
          assigned.set(u, {before})
        }
        assigned.get(u).value = u.zones = current
      } else if (assigned.has(u)) {
        const old = assigned.get(u)
        if (u.zones === old.value) {
          if (old.before) Object.defineProperty(u, 'zones', old.before)
          else delete u.zones
        }
        assigned.delete(u)
      }
    }
  }

  api.registerSystem({name:'refits', siteLoaded:refresh, liveRestore:refresh, sight,
    update(game) { refresh(game); thermal(game) },
    campaignUpdate(c, dt, game) { refresh(game) }})
  marks.push({name:'Mk IV', cost:60, dmg:1.3, recoil:.60, ap:1, needs},
             {name:'Mk V', cost:90, dmg:1.4, recoil:.50, ap:1, needs})
  suits.push({name:'Bastion', cost:52, hp:100, needs},
             {name:'Citadel', cost:80, hp:100, needs},
             {name:'Nightfall', cost:200, hp:175, needs})
  zones.push({head:5, torso:6, arm:3, leg:3},
             {head:6, torso:7, arm:4, leg:4},
             {head:9, torso:10, arm:7, leg:8})
  if (typeof document !== 'undefined') watchLoadout(zones[6])
  api.log('Beyond Mk III loaded: Mk IV, Mk V, Bastion, Citadel and Nightfall')
}

// Attach to the animated torso. Geometry and materials are shared across the squad.
function nightfall(T) {
  const worn = new WeakMap()
  let model
  function build() {
    const upper = new T.J(), leg = new T.J(), cube = new T.B(1,1,1)
    let root = upper
    const steel = color => new T.K({color,metalness:.25,roughness:.58})
    const shell = steel(0x323f49), edge = steel(0x586977), seal = steel(0x141c25)
    const glass = new T.K({color:0xd6e1e8,metalness:.32,roughness:.19,emissive:0x455463})
    const glint = new T.w({color:0xf5fbff}), shine = new T.w({color:0xa0edff})
    const stripe = steel(0xe69338)
    function panel(mat,x,y,z,w,h,d,roll=0,yaw=0) {
      const part = new T.v(cube,mat)
      part.position.set(x,y,z)
      part.scale.set(w,h,d)
      part.rotation.set(0,yaw,roll)
      root.add(part)
    }
    panel(shell,0,.714,0,.336,.22,.34)
    panel(edge,0,.827,-.013,.265,.048,.29)
    panel(seal,0,.677,.171,.31,.145,.054)
    panel(shell,0,.755,.182,.35,.035,.073)
    panel(glass,0,.692,.202,.19,.089,.016)
    panel(glint,-.023,.724,.211,.127,.009,.004)
    panel(new T.w({color:0x889dab}),0,.658,.211,.18,.017,.004)
    panel(shell,0,.599,.17,.152,.069,.083)
    panel(seal,0,.594,.214,.086,.02,.01)
    panel(seal,0,.32,.017,.46,.344,.318)
    for (const sign of [-1,1]) {
      panel(glass,sign*.118,.704,.194,.068,.061,.016,0,sign*.38)
      panel(edge,sign*.171,.669,.008,.046,.122,.15)
      panel(shell,sign*.115,.618,.171,.094,.06,.063,sign*.44)
      panel(shell,sign*.11,.389,.182,.205,.177,.057,sign*.14)
      panel(edge,sign*.269,.471,0,.14,.162,.269,-sign*.24)
      panel(shell,sign*.281,.474,0,.139,.169,.246,-sign*.24)
      panel(shell,sign*.115,.251,.183,.194,.072,.046)
    }
    panel(stripe,-.281,.481,0,.041,.176,.252,.24)
    panel(shine,.113,.418,.213,.073,.014,.008,.14)
    panel(seal,0,.069,0,.438,.143,.311)
    panel(edge,0,.091,.163,.124,.078,.032)
    // Each leg pivots at the hip, .82 above the ground.
    root = leg
    panel(seal,0,-.391,0,.183,.764,.195)
    panel(shell,0,-.186,0,.196,.304,.227)
    panel(edge,0,-.188,.115,.148,.236,.029)
    panel(shell,0,-.198,.134,.121,.208,.014)
    panel(edge,0,-.397,.046,.196,.141,.19)
    panel(shell,0,-.397,.143,.151,.101,.041)
    panel(stripe,0,-.372,.165,.074,.015,.009)
    panel(shell,0,-.596,0,.183,.245,.211)
    panel(edge,0,-.578,.11,.139,.196,.035)
    panel(seal,0,-.758,.043,.195,.128,.282)
    panel(shell,0,-.748,.137,.192,.083,.122)
    return {upper,leg}
  }
  return u => {
    const upper = u.armour === 6 && u.body?.upper
    const old = worn.get(u)
    if (old && upper && old.upper.parent === upper &&
        old.left?.parent === u.body.legL && old.right?.parent === u.body.legR) return
    if (old) {
      for (const piece of Object.values(old)) piece?.removeFromParent()
      worn.delete(u)
    }
    if (!upper || !T) return
    const suit = (model ??= build()).upper.clone()
    suit.rotation.x = u.body.hunch || 0
    upper.add(suit)
    function greave(parent) {
      if (!parent) return
      const piece = model.leg.clone()
      parent.add(piece)
      return piece
    }
    worn.set(u,{upper:suit,left:greave(u.body.legL),right:greave(u.body.legR)})
  }
}

// The vanilla doll and its four numeric labels clamp armour to index 3.
// Paint after the game draws its weapon, leaving that strip intact.
function watchLoadout(stats) {
  const selector = 'canvas[data-lo-doll][data-drawn]'
  function paint(c) {
    if (c.dataset.loDoll.split(':')[2] !== '6' || c.width !== 64 || c.height !== 100) return
    const well = c.closest('.lo-well')
    for (const [zone,value] of Object.entries(stats)) {
      const key = zone === 'arm' || zone === 'leg' ? zone+'s' : zone
      const label = well?.querySelector('.lo-zone--'+key+' b')
      if (label && label.textContent !== String(value)) label.textContent = String(value)
    }
    paintNightfall(c.getContext('2d'))
  }
  const observer = new MutationObserver(records => {
    const dolls = new Set()
    for (const r of records) {
      if (r.type === 'attributes' && r.target.matches(selector)) dolls.add(r.target)
      for (const node of r.addedNodes) {
        if (node.nodeType !== 1) continue
        if (node.matches(selector)) dolls.add(node)
        else if (node.childElementCount) node.querySelectorAll(selector).forEach(c=>dolls.add(c))
      }
    }
    dolls.forEach(paint)
  })
  observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,
    attributeFilter:['data-drawn','data-lo-doll']})
  document.querySelectorAll(selector).forEach(paint)
}

export function paintNightfall(ctx) {
  const ink='#111a23', dark='#24313d', shell='#394c5c', rim='#62798a', light='#92a9b6'
  const amber='#f2a43c', ice='#a4f4ff'
  function box(color,x,y,w,h) {
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  ctx.save()
  ctx.resetTransform()
  box(ink,23,6,18,15)
  box(shell,24,4,16,6)
  box(rim,25,3,14,3)
  box(light,26,3,9,1)
  box(dark,29,4,6,3)
  box(rim,23,8,18,1)
  box('#849aa9',25,10,14,4)
  box('#cedbe3',26,10,12,3)
  box('#f8fcff',26,10,8,1)
  box('#edf6fc',28,11,3,1)
  box('#a8bbc9',35,11,3,2)
  box('#657b8b',28,13,8,2)
  box('#9bb9cd',28,13,8,1)
  box(shell,28,16,8,5)
  box(ink,30,18,4,2)
  box(dark,19,21,26,19)
  box(ink,23,22,18,4)
  box(rim,25,22,14,1)
  box(shell,24,36,16,4)
  box(ink,22,53,20,5)
  box(rim,29,54,6,2)
  for (const mirror of [false,true]) {
    const p=(color,x,y,w,h)=>box(color,mirror?64-x-w:x,y,w,h)
    p(rim,22,10,2,6)
    p(shell,24,15,4,4)
    p(rim,26,15,2,2)
    p(shell,21,25,10,11)
    p(rim,22,25,8,2)
    p(rim,29,27,2,6)
    p(ink,12,23,9,17)
    p(shell,11,23,10,9)
    p(rim,12,22,8,2)
    p(dark,12,30,8,2)
    p(shell,13,33,7,8)
    p(rim,14,34,2,6)
    p(dark,15,44,5,3)
    p(ink,19,46,4,4)
    p(shell,19,46,4,2)
    p(ink,21,57,10,38)
    p(shell,21,58,10,10)
    p(rim,22,58,7,2)
    p(rim,22,60,2,7)
    p(dark,29,61,2,7)
    p(rim,21,69,10,6)
    p(dark,22,70,8,4)
    p(amber,24,71,4,1)
    p(shell,22,76,9,11)
    p(rim,23,76,6,9)
    p(light,23,76,2,7)
    p(dark,22,88,9,5)
    p(shell,20,90,10,4)
    p(rim,21,90,8,1)
    p(ink,20,94,11,1)
  }
  box(amber,14,24,2,6)
  box(ice,35,29,5,1)
  ctx.restore()
}
