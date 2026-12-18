// The loadout and refit views share these tables with the boot module.
// Reuse the loaded module. Never edit app.asar or import a second build.
export default async function setup(api) {
  const url = performance.getEntriesByType('resource').map(r => r.name)
    .find(name => /\/assets\/boot-[\w-]+\.js$/.test(name))
  const core = await import(url || new URL('./assets/boot-DDGX5QbZ.js', document.baseURI).href)
  install(api, core)
}

export function install(api, {eq: marks, er: suits, f9: zones, f2: combine, et: plates, eT: guns}) {
  if (![marks,suits,zones,plates].every(Array.isArray) ||
      marks.length !== 3 || marks[2].dmg !== 1.2 || marks[2].recoil !== .7 ||
      suits.length !== 4 || suits[3].cost !== 32 || zones.length !== 4 ||
      zones[3].torso !== 5 || typeof combine !== 'function' || !guns?.rifle ||
      [marks,suits,zones].some(a => !Object.isExtensible(a))) {
    throw Error('Beyond Mk III needs the original Dropnauts 0.1.0 equipment tables')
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
      // The unplated fallback caps at Hardshell. Use the native zone
      // override, recomputing it whenever the suit or plate kit changes.
      if (u.armour === 4 || u.armour === 5) {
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

  api.registerSystem({name:'refits', siteLoaded:refresh, update:refresh,
    campaignUpdate(c, dt, game) { refresh(game) }})
  marks.push({name:'Mk IV', cost:60, dmg:1.3, recoil:.60, ap:1, needs},
             {name:'Mk V', cost:90, dmg:1.4, recoil:.50, ap:1, needs})
  suits.push({name:'Bastion', cost:52, hp:100, needs},
             {name:'Citadel', cost:80, hp:100, needs})
  zones.push({head:5, torso:6, arm:3, leg:3},
             {head:6, torso:7, arm:4, leg:4})
  api.log('Beyond Mk III loaded: Mk IV, Mk V, Bastion and Citadel')
}
