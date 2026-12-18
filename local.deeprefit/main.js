// The loadout and refit views share these tables with the boot module.
// Reuse the loaded module. Never edit app.asar or import a second build.
export default async function setup(api) {
  const url = performance.getEntriesByType('resource').map(r => r.name)
    .find(name => /\/assets\/boot-[\w-]+\.js$/.test(name))
  const core = await import(url || new URL('./assets/boot-DDGX5QbZ.js', document.baseURI).href)
  install(api, core, await import(new URL('./assets/three-DNGhLaq4.js', document.baseURI).href))
}

export function install(api, {eq: marks, er: suits, f9: zones, f2: combine, et: plates, eT: guns, IV: range, IS: visibility}, T) {
  if (![marks,suits,zones,plates].every(Array.isArray) ||
      marks.length !== 3 || marks[2].dmg !== 1.2 || marks[2].recoil !== .7 ||
      suits.length !== 4 || suits[3].cost !== 32 || zones.length !== 4 ||
      zones[3].torso !== 5 || typeof combine !== 'function' || !guns?.rifle ||
      [marks,suits,zones].some(a => !Object.isExtensible(a))) {
    throw Error('Beyond Mk III needs the original Dropnauts 0.1.0 equipment tables')
  }
  const dress = nightfall(T)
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
    for (const u of game?.squad || []) {
      if (!u || u.dead || u.isVehicle || u.civilian || u.side !== 'friendly') continue
      refit(u)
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

  api.registerSystem({name:'refits', siteLoaded:refresh, sight,
    update(game) { refresh(game); thermal(game) },
    campaignUpdate(c, dt, game) { refresh(game) }})
  marks.push({name:'Mk IV', cost:60, dmg:1.3, recoil:.60, ap:1, needs},
             {name:'Mk V', cost:90, dmg:1.4, recoil:.50, ap:1, needs})
  suits.push({name:'Bastion', cost:52, hp:100, needs},
             {name:'Citadel', cost:80, hp:100, needs},
             {name:'Nightfall', cost:200, hp:100, needs})
  zones.push({head:5, torso:6, arm:3, leg:3},
             {head:6, torso:7, arm:4, leg:4},
             {head:9, torso:10, arm:7, leg:8})
  api.log('Beyond Mk III loaded: Mk IV, Mk V, Bastion, Citadel and Nightfall')
}

// Attach to the animated torso. Geometry and materials are shared across the squad.
function nightfall(T) {
  const worn = new WeakMap()
  let model
  function build() {
    const root = new T.J(), cube = new T.B(1,1,1)
    const steel = color => new T.K({color,metalness:.25,roughness:.58})
    const shell = steel(0x323f49), edge = steel(0x586977), seal = steel(0x141c25)
    const glass = new T.w({color:0x269ed8}), shine = new T.w({color:0xa0edff})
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
    panel(shine,0,.724,.211,.17,.009,.004)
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
    return root
  }
  return u => {
    const upper = u.armour === 6 && u.body?.upper
    const old = worn.get(u)
    if (old && old.parent === upper) return
    if (old) { old.removeFromParent(); worn.delete(u) }
    if (!upper || !T) return
    const suit = (model ??= build()).clone()
    suit.rotation.x = u.body.hunch || 0
    upper.add(suit)
    worn.set(u,suit)
  }
}
