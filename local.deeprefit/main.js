// Beyond Mk III
// If you're reading this, feel free to learn from it.
//
// Why are the comments so long?
//
// I wrote this mod so you can learn from it, even if it's your first one.
// The extra detail explains why each part works and what to expect when
// you change it.
//
// Sections 1 through 6 cover how the upgrades work in a mission.
// Section 7 lists the prices, weapon bonuses and armor ratings.
// Sections 8 through 11 draw the thermal glow, suits and loadout portraits.
// forces.js handles the Special Forces roster, equipment and damage options.
// augmentation.js handles the Augmentation Bay, procedures and recovery.
// glow.js lights the visors, suit indicators and weapon details.
//
// In this file, u means one unit, t means a target and T holds the 3D tools.
// The four new guns are in data/weapons.json. Look under props for the
// pieces of each 3D weapon. The registry tells the game which model to use.
import {specialForces} from './forces.js'
import {installCards} from './cards.js'
import {unitPortraits} from './portraits.js'
import {equipmentGlow} from './glow.js'
import {equipment,checkSlots,drawingTools} from './compatibility.js'
export {equipment}

// These are the names shown to the player. Numbers 6 and 7 stay the same
// so saves made with the previous names still load the correct armor.
const specterName = 'RX-4 Specter'
const atlasName = 'AX-7 Atlas'

// These numbers control the suit and the readout in the loadout screen.
// The shield holds 300 points. It waits 5 seconds after a hit, then
// restores 60 points per second. A pace of 1.4 means 40% faster.
const atlas = {capacity:300, delay:5, rate:60, speed:1.4,
  thermal:100, radar:150, sweep:2}

// 1. Loading the mod
// The four guns are regular data patches. They load even if the player
// declines the script. Read the game's finished table without editing it.
//
// The ARMOUR table can add suits, but existing saves rely on the exact
// positions of our suits and weapon marks. Check both before adding rows.
export default async function setup(api) {
  const guns = api.getTable('WEAPONS')
  if (!guns?.rifle) throw Error('Beyond Mk III needs the Dropnauts WEAPONS table')
  // Use the modules the game already loaded. The file names change with
  // game updates and the game can clear its list of downloads before mods run.
  const files = [...document.querySelectorAll('link[rel="modulepreload"],script[type="module"][src]')].map(el=>el.href||el.src)
    .concat(performance.getEntriesByType('resource').map(r=>r.name))
  const asset = name => new URL('./assets/'+name, document.baseURI).href
  const find = pattern => files.find(url=>pattern.test(url) && url.startsWith(asset('')))
  let boot = find(/\/boot-[\w-]+\.js(?:\?.*)?$/)
  let three = find(/\/three-[\w-]+\.js(?:\?.*)?$/)
  // A busy startup can evict the first downloads from the resource list.
  // Read filenames from the game's own local entry script in that case.
  // Only accept sibling assets. No code from the text is executed here.
  if (!boot || !three) {
    const entry = find(/\/main-[\w-]+\.js$/)
    if (entry && entry.startsWith(asset('main-'))) {
      try {
        const source = await (await fetch(entry)).text()
        const linked = kind => {
          const names = new Set([...source.matchAll(/["']\.\/((boot|three)-[\w-]+\.js)["']/g)]
            .filter(match=>match[2]===kind).map(match=>match[1]))
          if (names.size===1) return asset([...names][0])
        }
        boot ||= linked('boot')
        three ||= linked('three')
      } catch { /* Older builds can still use the list below. */ }
    }
  }
  // Only try known files when the game supplied no name.
  const known = [
    ['boot-BXxf1g9f.js', 'loadout-view-DLU5BhWL.js'], // 27749666
    ['boot-CV1g4MUk.js', 'loadout-view-9Fprne25.js'], // 27744807
    ['boot-CrqmEBoS.js', 'loadout-view-MbyrYM6e.js'], // 27638004
    ['boot-edMHXMsK.js', 'loadout-view-B4-iiLUR.js'], // 27560714
    ['boot-Bz8EROwG.js', 'loadout-view-UCFFAuNX.js'], // 27554675
    ['boot-6XlmGVVQ.js', 'loadout-view-BDkklfkG.js'], // 27545097
    ['boot-C3iwc6_q.js', 'loadout-view-CXT6gULd.js'],
    ['boot-BvNZvVKJ.js'], ['boot-Ic72MHNm.js'], ['boot-DDGX5QbZ.js']
  ]
  let core, editorFile
  if (boot) {
    core = await import(boot)
    editorFile = known.find(([name])=>new URL(boot).pathname.endsWith('/'+name))?.[1]
  } else {
    for (const [name,editor] of known) {
      try {
        core = await import(asset(name))
        editorFile = editor
        break
      } catch { /* This build may use one of the earlier file names. */ }
    }
    if (!core) throw Error('Beyond Mk III could not load the game equipment module. Check the game build.')
  }
  let models
  // If startup discarded the preload list, use the renderer paired with
  // the installed build. Older builds used a different Three module.
  const legacy = editorFile && known.slice(2).some(([,editor])=>editor===editorFile)
  try { models = await import(three || asset(legacy ? 'three-DNGhLaq4.js' : 'three-BqrrMk75.js')) }
  catch { /* All gear still works without the 3D renderer. */ }
  // Load the game's own equipment editor only when the player needs it.
  // The first kit can be opened before the editor has been downloaded.
  // Look up its filename in the game's list of modules available on demand.
  // Use only a matching filename in this game's own assets directory.
  const loadEditor = async () => {
    const loaded = find(/\/loadout-view-[\w-]+\.js(?:\?.*)?$/)
    let listed
    try {
      const parts = JSON.parse(document.getElementById('lazy-parts')?.textContent || '[]')
      listed = parts.find(p => typeof p === 'string' && /^assets\/loadout-view-[\w-]+\.js$/.test(p))
    } catch { /* Older game versions can use the matching filename below. */ }
    const fallback = editorFile || known[0][1]
    const path = loaded || asset(listed ? listed.slice('assets/'.length) : fallback)
    const editors = [...new Set(Object.values(await import(path)).filter(v=>
      typeof v?.openLoadout==='function' && typeof v.loadoutOpen==='function' && typeof v.act==='function'))]
    return editors.length===1 ? editors[0] : null
  }
  // Read the same local recipes the game uses for all four weapons.
  // A missing recipe should only cost us its glow, never the other gear.
  const recipes=[]
  if (api.url) for(const key of ['plasmaRifle','railgun','minigun','heavySniper']) {
    try {
      const response=await fetch(api.url+'props/'+key+'.json')
      const recipe=await response.json()
      if(recipe.id==='local.deeprefit:'+key+'Model') recipes.push(recipe)
    } catch {
      api.warn?.('Could not read the glow parts for '+key)
    }
  }
  install(api, equipment(core,guns), models, loadEditor, recipes)
}

// Give the game's short names readable ones. For example, eq becomes
// marks, the list of weapon upgrades, and er becomes suits, the armor list.
export function install(api, {eq: marks, er: suits, f9: zones, f2: combine, et: plates,
  eT: guns, IV: range, IS: visibility, oK: combat, K9: adjustSight, orders}, T, loadEditor, recipes) {
  let activeGame
  // Saved gear uses numbers. We expect Bastion in slot 4, Citadel in 5,
  // Specter in 6 and Atlas in 7. Stop if the lists no longer match what we
  // expect, so a saved number doesn't point to the wrong piece of gear.
  checkSlots(marks,suits,zones,plates,combine,guns)

  // A thrown hook disables the entire mod in Dropnauts. Keep independent
  // visual effects separate and report a failed one only once. Checks that
  // protect equipment slot numbers above are intentionally mandatory.
  const disabled = new Set()
  function unavailable(name,error) {
    if (disabled.has(name)) return
    disabled.add(name)
    api.warn?.(name+' unavailable',error ? String(error) : 'Missing or ambiguous game function')
  }
  function optional(name,fn) {
    if (!fn) unavailable(name)
    return (...args)=>{
      if (disabled.has(name)) return
      try { return fn(...args) }
      catch (error) { unavailable(name,error) }
    }
  }

  if (!combat) unavailable('Powered damage reduction and Atlas shields')
  if (!orders) unavailable('Mk IV/V ground pickups')
  let nightReady = range===44 && !!visibility && !!adjustSight
  if (!nightReady) unavailable('Extended night vision')
  // Draw directly on the tactical HUD. Leave room for the game's siege
  // warning. Recheck the bars every half second of game time and on resize.
  let labelY = 112, lastLayout = -Infinity, lastWidth, lastHeight
  const drawLabel = optional('Radar label',(ctx,text,game)=>{
    const width = globalThis.innerWidth || game.pr.w
    if (!(width > 36) || !ctx.fillText || !ctx.measureText) return
    const height = globalThis.innerHeight || 720
    if (game.time < lastLayout || game.time-lastLayout >= .5 || width !== lastWidth || height !== lastHeight) {
      lastLayout = game.time
      lastWidth = width
      lastHeight = height
      let bottom = 0
      for (const id of ['flow','ui-lane']) {
        const box = globalThis.document?.getElementById?.(id)?.getBoundingClientRect()
        if (box?.height > 1) bottom = Math.max(bottom,box.bottom)
      }
      labelY = Math.round(Math.min(height*.6,Math.max(92,bottom+16)))+20
    }
    ctx.save()
    try {
      ctx.font = '700 11px "Barlow Semi Condensed", "Barlow", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const span = Math.min(width-32,Math.ceil(ctx.measureText(text).width))
      ctx.fillStyle = 'rgba(9,22,33,.86)'
      ctx.fillRect(Math.round((width-span)/2)-6,labelY-9,span+12,18)
      ctx.fillStyle = '#8fe7ed'
      ctx.fillText(text,width/2,labelY,span)
    } finally { ctx.restore() }
  })

  T = drawingTools(T)
  const has = (...keys) => keys.every(key=>typeof T[key]==='function')
  const glow = has('e','F','C','v','ac') && T.ad===2 && equipmentGlow(T,recipes)
  const lights = {
    armor:optional('Suit lights',glow && glow.armor),
    watch:optional('Weapon lights',glow && has('a5','c','B') && glow.watch)
  }
  const dress = optional('Battlefield armor models',has('J','C','K','w','e','F','v') && battlefieldArmor(T,lights,api.mods?.has?.('fonti.fluidsoldiers')))
  let paintPortraits
  const portraits = optional('Unit portraits',game=>{
    paintPortraits ??= unitPortraits()
    paintPortraits(game)
  })

  // 2. Powered armor
  // Remember each wearer's normal bleeding and suppression rules so we
  // can put them back when that Dropnaut takes the suit off.
  const protectedUnits = new WeakMap()
  const wearing = u => u?.side === 'friendly' && (u.armour === 6 || u.armour === 7) &&
    !u.isVehicle && !u.civilian

  // Atlas stores its remaining shield and recharge delay with the soldier.
  // Dropnauts saves these fields in a live mission. Reloading under fire
  // should leave you with exactly the protection you had when you saved.
  // Keep the original save key so an older Vanguard suit carries its
  // remaining charge and recharge delay over to the AX-7 Atlas.
  const power = 'mod:local.deeprefit:vanguard'
  const {capacity,delay,rate,speed} = atlas
  function suitPower(u) {
    if (!u[power]) u[power] = {charge:capacity, wait:0, baseSpeed:u.speed}
    return u[power]
  }

  // Change the soldier's base pace once. Terrain, injuries and the weight
  // of extra plates still affect the final speed. Keep the original pace
  // in the save so loading again won't multiply it a second time.
  const legs='mod:local.deeprefit:servo'
  function motors(u,dt,implant) {
    // Remove only our own speed change before switching sources. Servo
    // legs add 12% outside Atlas. The suit's own motors take priority.
    const servo=implant==='servo' && u.armour!==7
    if (u[legs] && !servo) {
      if(u.speed===u[legs].base*1.12)u.speed=u[legs].base
      delete u[legs]
    }
    if (u.armour !== 7) {
      const old = u[power]
      if(old){
        if (u.speed === old.baseSpeed * speed) u.speed = old.baseSpeed
        delete u[power]
      }
      if(servo && Number.isFinite(u.speed)){
        if(u.speed!==u[legs]?.base*1.12)u[legs]={base:u.speed}
        u.speed=u[legs].base*1.12
      }
      return
    }
    const pack = suitPower(u)
    if (Number.isFinite(u.speed)) {
      if (u.speed !== pack.baseSpeed * speed) pack.baseSpeed = u.speed
      u.speed = pack.baseSpeed * speed
    }

    // Count mission seconds. If a tick crosses the five-second mark,
    // only the part after that mark goes toward filling the shield.
    if (disabled.has('Powered damage reduction and Atlas shields') || !(dt > 0) || u.downed || u.hp <= 0) return
    const charging = Math.max(0,dt-pack.wait)
    pack.wait = Math.max(0,pack.wait-dt)
    pack.charge = Math.min(capacity,pack.charge + charging * rate)
  }

  // Show a small segmented shield meter at the wearer's feet. Hide a
  // full meter unless selected so a whole squad won't clutter the map.
  function hud(ctx,game) {
    if (!game?.pr?.worldToScreen || !ctx) return
    // Each connected suit, mast, vehicle or drone counts once. Keep the
    // link status visible during daylight as well as at night.
    const link = radars.get(game)
    if (link) {
      const night = !disabled.has('Extended night vision') && game.atmos?.dark > 0 ? ' · NIGHT VISION 100%' : ''
      const text = atlasName.toUpperCase()+' · RADAR '+atlas.radar+' m · '+link.sources.length+' ONLINE'+night
      drawLabel(ctx,text,game)
    }
    for (const u of game.squad || []) {
      const pack = !disabled.has('Powered damage reduction and Atlas shields') && u[power]
      if (!pack || !active(u) || u.mesh?.visible === false ||
          (pack.charge === capacity && !u.selected)) continue
      const screen = game.pr.worldToScreen(u.pos)
      if (!screen || screen.behind) continue
      const x = Math.round(screen.x)-18, y = Math.round(screen.y)+11
      ctx.save()
      ctx.fillStyle='#091621'
      ctx.fillRect(x-1,y-1,38,5)
      ctx.fillStyle=pack.wait > 0 ? '#583d2d' : '#20425b'
      ctx.fillRect(x,y,36,3)
      ctx.fillStyle=pack.wait > delay-.22 ? '#ffdc90' : '#5fe4ff'
      ctx.fillRect(x,y,36*pack.charge/capacity,3)
      ctx.fillStyle='#091621'
      for (let i=1;i<6;i++) ctx.fillRect(x+i*6-1,y,1,3)
      ctx.restore()
    }
  }

  // The game loads its damage rules when combat starts. Wait until they're
  // ready and add the suits' protection once so the bonus can't stack.
  const wrapped = new WeakSet()
  const bindCombat = optional('Powered damage reduction and Atlas shields',()=>{
    const absorb = combat?.absorb
    if (typeof absorb !== 'function' || wrapped.has(absorb)) return

    // Work out how much damage gets through on each hit.
    function reinforced(u,amount,attacker,game,hit) {
      // Let the game check armor and deflection first. If 10 points of damage
      // get through, the wearer takes 4 from a blast or 6 from other hits.
      // Damage from ongoing bleeding passes through unchanged.
      const damage = absorb.call(this,u,amount,attacker,game,hit)
      if (!wearing(u) || hit.zone === 'bleed' || !(damage > 0)) return damage
      const scale = hit.zone === 'blast' ? .4 : .6
      let through = damage * scale
      // Atlas spends one shield point per point that would have hit
      // health. A hit for 40 against 25 shield still costs 15 HP.
      // Hits also interrupt charging when the shield is already empty.
      if (u.armour === 7) {
        const pack = suitPower(u)
        const blocked = Math.min(pack.charge,through)
        pack.charge -= blocked
        pack.wait = delay
        through -= blocked
      }
      hit.soak = 1 - (1 - (hit.soak || 0)) * (through/damage)
      return through
    }
    wrapped.add(reinforced)
    combat.absorb = reinforced
  })

  // Check the suit whenever the game updates a squad member. This also
  // covers Dropnauts who were already wearing Specter in a saved mission.
  function reinforce(u,gene) {
    const prior = protectedUnits.get(u)
    if (!wearing(u) && gene!=='clotting' && gene!=='composure') {
      // Remove the meter adjustments only when no trait or suit needs them.
      // Keep whatever bleeding and suppression the wearer already has.
      if (prior) {
        for (const [key,original] of prior) {
          Object.defineProperty(u,key,{...original,value:u[key]})
        }
        protectedUnits.delete(u)
      }
      return
    }

    // The loadout screen normally sets max HP. If an old save still has
    // the previous suit's health, keep the soldier's bonus HP and the
    // fraction of health they have left. A unit at zero stays at zero.
    const base = wearing(u) ? suits[u.armour].hp : 0
    if (u.maxHp > 0 && u.maxHp < base && Number.isFinite(u.hp)) {
      const max = base + Math.max(0,u.maxHp - (u.maxHp >= 175 ? 175 : 100))
      if (u.hp > 0) u.hp = Math.min(1,u.hp/u.maxHp)*max
      u.maxHp = max
    }
    if (prior) return

    // Both suits cut new bleeding by 75% and new suppression by 50%.
    // Healing and recovery still work at their usual speed.
    const fields = new Map()
    for (const [key,factor] of [['bleed',.25],['suppressed',.5]]) {
      const desc = Object.getOwnPropertyDescriptor(u,key)
      if (!desc?.configurable || !desc.writable || !Number.isFinite(desc.value)) continue
      let value = desc.value
      fields.set(key,desc)
      // Watch changes to each meter. For example, if bleeding would go
      // from 4 to 8, only one quarter of the extra 4 gets through, leaving 5.
      Object.defineProperty(u,key,{configurable:true,enumerable:desc.enumerable,
        get() { return value },
        set(next) {
          // Apply the trait to what gets through the suit. Existing wounds
          // and natural recovery are untouched.
          const trait=forces.medical(u).gene
          const scale=key==='bleed' && trait==='clotting' ? .6 :
            key==='suppressed' && trait==='composure' ? .7 : 1
          value = next > value ? value + (next-value)*(wearing(u)?factor:1)*scale : next
        }})
    }
    protectedUnits.set(u,fields)
  }

  // 3. Night vision
  // Remember whether each wearer already had night vision. When they
  // switch armor, give them back their own setting.
  const optics = new WeakMap()
  function vision(u) {
    if (wearing(u) && !optics.has(u)) {
      optics.set(u, Object.getOwnPropertyDescriptor(u,'nvg'))
      Object.defineProperty(u,'nvg',{value:true, configurable:true, writable:true, enumerable:false})
    } else if (!wearing(u) && optics.has(u)) {
      const prior = optics.get(u)
      if (prior) Object.defineProperty(u,'nvg',prior)
      else delete u.nvg
      optics.delete(u)
    }
  }

  // All three sensors use this check. A wearer must
  // be alive, on the ground and outdoors to help the squad see.
  function active(u) {
    return wearing(u) && u.pos && !u.dead && !u.downed &&
      !u.civilian && !u.isVehicle && !u.extracted && !u.boarded && !u.away &&
      !u.transit && !u.indoors && u.alive !== false
  }

  // Atlas cancels darkness. Storms and physical cover still matter
  // just as they would at noon. Specter keeps its usual goggles.
  const daylight = game => Math.max(0,1-(game.atmos?.stormCut || 0))
  function sight(game) {
    if (!nightReady || !game?.squad || (!game.atmos?.dark && visibility(game) > .985)) return null
    const normal = visibility(game,true)
    return game.squad.filter(active).map(u=>{
      const factor = u.armour === 7 ? daylight(game) : normal
      return [u.pos.x,u.pos.z,range*factor,true,'nvg']
    })
  }

  // The game checks sight twice. The map uses the circles above, but a
  // soldier deciding whether to engage has a separate night penalty.
  // If goggles give 80% range, multiplying by 1 / 0.8 restores 100%.
  // The gun's maximum range hasn't changed.
  function nightSight(game,u) {
    if (!nightReady || !game?.atmos?.dark || u?.armour !== 7 || !active(u)) return 1
    const factor = visibility(game,true)
    return factor > 0 && factor < 1 ? Math.max(1,daylight(game)/factor) : 1
  }

  // 4. Thermal spotting and radar
  // Each mission keeps a list of enemies the suits have spotted. Each entry
  // holds the glow you see on screen and the time it should disappear.
  const scans = new WeakMap()
  const radars = new WeakMap()
  const heat = optional('Thermal glow',has('a2','ac','v') && heatSignatures(T))

  // Remove the glows from the enemy models and forget the old scan times.
  function clearContacts(game) {
    radars.delete(game)
    const scan = scans.get(game)
    if (!scan) return
    for (const contact of scan.contacts.values()) contact.glow.removeFromParent()
    scans.delete(game)
  }

  // When a mission starts or a save loads, reapply the squad's gear.
  // The next scan will pick up enemies at their current positions.
  function reset(game) {
    clearContacts(game)
    lights.watch(game?.scene)
    refresh(game)
  }

  // Ignore passengers, noncombatants and anything that's left the field.
  // The vehicle itself can still show up as one contact.
  function threat(t) {
    return t?.side === 'hostile' && t.pos && !t.dead && !t.downed && t.alive !== false &&
      !t.removed && !t.pooled && !t.consumed && !t.wrecked &&
      !t.civilian && !t.neutral && !t.calm && !t.structure && !t.extracted &&
      !t.boarded && !t.indoors && !t.mounted && !t.away && !t.transit
  }

  // One deployed Atlas brings the link online for the whole team.
  // Each sensor scans around its own location, including when the team
  // splits up. An empty vehicle or a wreck can't relay contacts.
  function mobile(u) {
    return u?.side === 'friendly' && u.pos && u.alive !== false && !u.dead &&
      !u.wrecked && !u.removed && !u.extracted && !u.away && !u.transit &&
      !u.liftOut && !u.civilian && !u.civTraffic && !u.routeId && !u.isCraft &&
      !u.neutral && u.online !== false && !(u.hp <= 0)
  }

  function sensors(game) {
    const sources = (game.squad || []).filter(u=>u?.armour === 7 && active(u))
    if (!sources.length) return sources
    for (const vehicle of game.vehicles || []) {
      if (mobile(vehicle) && (vehicle.crewed || vehicle.crew?.length)) sources.push(vehicle)
    }
    for (const drone of game.drones || []) {
      if (mobile(drone)) sources.push(drone)
    }
    // A tethered sentry drone lives in the base's building list. The
    // game uses a different list for free-flying drones, checked above.
    const base = game.fob
    if (base && base.powered !== false) {
      for (const mast of base.structures || []) {
        if (mast.kind !== 'radar' && mast.kind !== 'droneMast') continue
        if (!mast.built || mast.wrecked || mast.removed || mast.moving || mast.online === false ||
            mast.alive === false || mast.hp <= 0 || (mast.side && mast.side !== 'friendly') ||
            base.isOn?.(mast) === false) continue
        sources.push(mast)
      }
    }
    return sources
  }

  // Share the actual enemy with the game's visibility and targeting
  // systems. This is the same timer the sentry drone uses. It never
  // orders anyone to shoot, extends weapon range or bypasses cover.
  // Renew it briefly so a lost link fades quickly. Preserve any longer
  // reveal from thermal vision, gunfire or another mod.
  function share(link,now) {
    // Leave a little overlap at the next sweep. Combat can run earlier
    // in a frame than the sensors, even when both share the same clock.
    const until = now+.45
    for (const target of link.contacts) {
      if (!threat(target)) link.contacts.delete(target)
      else target.revealedUntil = Math.max(target.revealedUntil || 0,until)
    }
    link.checked = now
  }

  // Sweep every two seconds. Between sweeps, check the equipment five
  // times per second. A change in crew, power or deployment triggers a
  // fresh scan so a missing sensor won't keep supplying new sightings.
  function sweep(game) {
    const now = game?.time
    if (!Number.isFinite(now) || !game.enemies) return radars.delete(game)
    const last = radars.get(game)
    if (!game.squad?.some(u=>u?.armour === 7 && active(u))) return radars.delete(game)
    const current = last && last.site === game.site && now >= last.checked &&
      now-last.time < atlas.sweep
    if (current && now-last.checked < .2) return
    const sources = sensors(game)
    if (current && last.sources.length === sources.length &&
        last.sources.every((s,i)=>s.owner === sources[i])) return share(last,now)
    const origins = sources.map(owner=>{
      const {x,z} = owner.pos || owner
      return {owner,x,z}
    })
    const contacts = new Set()
    for (const target of game.enemies) {
      if (!threat(target)) continue
      const {x,z} = target.pos
      if (origins.some(p=>(p.x-x)**2+(p.z-z)**2 <= atlas.radar**2)) {
        contacts.add(target)
      }
    }
    const link = {site:game.site,time:now,sources:origins,contacts}
    radars.set(game,link)
    share(link,now)
  }

  // Use the game's map coordinates so the sweep follows map zoom. The
  // blue rings show each scan area. Overlapping scans share one live dot.
  // The game's own markers take over once a target is visible on the map.
  function minimap(ctx,project,game) {
    const scan = radars.get(game)
    if (!scan || scan.site !== game.site) return
    const age = (game.time-scan.time)/atlas.sweep
    if (age < 0 || age >= 1) return
    ctx.save()
    ctx.lineWidth = 1
    ctx.strokeStyle = '#71e7f4'
    ctx.globalAlpha = .36*(1-age)
    for (const source of scan.sources) {
      const [x,z] = project(source.x,source.z)
      const [edge] = project(source.x+atlas.radar,source.z)
      ctx.beginPath()
      ctx.arc(x,z,Math.abs(edge-x)*age,0,Math.PI*2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1-.38*age
    ctx.fillStyle = '#ffb652'
    ctx.strokeStyle = '#341e13'
    for (const target of scan.contacts) {
      if (!threat(target) || (game.fog?.seen?.(target.pos.x,target.pos.z) &&
          (!target.stealth || target.mesh?.visible))) continue
      const [x,z] = project(target.pos.x,target.pos.z)
      ctx.beginPath()
      ctx.arc(x,z,2.1,0,Math.PI*2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  // Thermal spotting reveals individual enemies even in daylight. The
  // surrounding terrain can stay hidden. Guns keep their usual range.
  function thermal(game) {
    const now = game?.time
    if (!Number.isFinite(now) || !game.enemies) return clearContacts(game)
    // Start over if the squad moved to a new site or the mission clock
    // went backwards, as it can when loading an earlier save.
    let scan = scans.get(game)
    if (!scan || scan.site !== game.site || now < scan.last) {
      clearContacts(game)
      scan = {site:game.site, last:-Infinity, contacts:new Map()}
      scans.set(game,scan)
    }

    // Check existing glows between scans so the fade looks smooth.
    // Remove a glow if its timer ran out or its target is gone or hidden
    // inside a building or vehicle.
    const {contacts} = scan
    for (const [target,contact] of contacts) {
      if (now >= contact.until || !canGlow(target) || contact.glow.parent !== target.mesh) {
        contact.glow.removeFromParent()
        contacts.delete(target)
      } else {
        // Fade over the last 0.2 seconds. A strength of 1 is full brightness.
        contact.glow.userData.strength = Math.min(1,(contact.until-now)/.2)
      }
    }

    // Scan at most five times per second. The whole squad shares a sighting,
    // so stop checking an enemy as soon as one wearer can see them.
    if (now-scan.last < .2) return
    scan.last = now
    const wearers = game.squad?.filter(active)
    if (!wearers?.length) return
    for (const t of game.enemies) {
      if (!threat(t)) continue
      const {x:tx,z:tz} = t.pos
      let spotted = false
      for (const u of wearers) {
        const {x,z} = u.pos
        const reach = u.armour === 7 ? atlas.thermal : 55
        // A blocked view or a shorter range only rules out this wearer.
        if ((x-tx)**2 + (z-tz)**2 > reach**2 || !game.nav?.los?.(x,z,tx,tz)) continue
        spotted = true
        break
      }
      if (!spotted) continue
      // Keep longer reveals from other sources. Only thermal sight
      // refreshes the glow, even if radar already marked the enemy.
      t.revealedUntil = Math.max(t.revealedUntil || 0, now + .5)
      if (!canGlow(t)) continue
      let contact = contacts.get(t)
      if (!contact) {
        const glow = heat(t)
        if (!glow) continue
        contact = {glow, until:0}
        contacts.set(t,contact)
      }
      contact.until = now + .5
      contact.glow.userData.strength = 1
    }
  }

  // 5. Mk IV and Mk V firearm upgrades
  // Every upgrade in section 7 needs the Armoury and Fabrication Workshop.
  // The railgun and plasma rifle also need Energy Weapons research before
  // you can buy the guns themselves. Their entries set this in weapons.json.
  const needs = 'armory+workshop'

  // Keep the upgraded guns and a way back to the original gun so switching
  // tiers never adds a second bonus on top of the first.
  let variants = new WeakMap()
  const originals = new WeakMap()
  const loaders = new WeakMap()

  // The reload routine looks up the standard gun, even on a refitted
  // weapon. Shorten the timer only after a successful reload starts.
  // Never change a shared gun or manufacture ammunition.
  function loader(u,implant) {
    const old=loaders.get(u)
    if(old && implant!=='loader'){
      if(u.startReload===old.wrap){
        if(old.own) Object.defineProperty(u,'startReload',old.own)
        else delete u.startReload
      }
      loaders.delete(u)
    }
    if(implant!=='loader'||old?.wrap===u.startReload||typeof u.startReload!=='function')return
    const start=u.startReload,own=Object.getOwnPropertyDescriptor(u,'startReload')
    if(own?!own.configurable:!Object.isExtensible(u))return
    function wrap(...args) {
      const ok=start.apply(this,args)
      if(ok && !this.sidearm && this.reloading>0)this.reloading*=.85
      return ok
    }
    Object.defineProperty(u,'startReload',{configurable:true,writable:true,enumerable:false,value:wrap})
    loaders.set(u,{own,wrap})
  }

  // Remember the squad's previous body armor ratings for section 6.
  const assigned = new WeakMap()

  // Apply the upgrade to this Dropnaut's primary firearm. Other units can
  // carry the same kind of gun without getting the bonus.
  function refit(u) {
    const base = originals.get(u.w) || u.w
    if (!base || base !== guns[u.weaponKey] || u.sidearm) return
    const mark = marks[u.gunMk]

    // The game counts from zero, so Mk IV is 3 and Mk V is 4.
    // Special weapons, melee attacks and lobbed shots keep their usual stats.
    const stable=forces.medical(u).implant==='stabilizer'
    const upgraded=!!mark && u.gunMk>=3
    if ((!stable && !upgraded) || base.special || base.melee || base.lob || !base.dmg) {
      u.w = base
      return
    }

    // Make one copy per gun and upgrade tier. Dropnauts using the same
    // rifle at the same tier can share that copy.
    let cache = variants.get(base)
    if (!cache) variants.set(base, cache = new Map())
    const variant=(upgraded?u.gunMk:0)+(stable?10:0)
    if (!cache.has(variant)) {
      // The game stops at the Mk III bonus even when you buy Mk IV or V.
      // A 100 damage shot already does 120 at Mk III. To reach 130 at
      // Mk IV, multiply by 130/120. Recoil works the same way.
      const gun = {...base, dmg:upgraded?base.dmg * mark.dmg / marks[2].dmg:base.dmg,
        recoil:(base.recoil || 0) * (upgraded?mark.recoil / marks[2].recoil:1) * (stable?.85:1)}
      originals.set(gun, base)
      cache.set(variant, gun)
    }
    u.w = cache.get(variant)
  }

  // Ground weapons keep the correct mark until the game's pickup order
  // limits it to Mk III. Let the game handle movement, the swap and ammo.
  // Only restore the higher mark after that exact weapon leaves the ground.
  // The game can replace its order handlers when a new mission starts.
  const pickupHandlers = new WeakSet()
  const bindPickup = optional('Mk IV/V ground pickups',()=>{
    const take = orders?.takeGear
    if (typeof take !== 'function' || pickupHandlers.has(take) ||
        !Object.getOwnPropertyDescriptor(orders,'takeGear')?.writable) return
    function takeGear(u,dt,game) {
      const order = u?.order, item = order?.q
      const tracked = order?.type === 'takeGear' && (item?.mk === 3 || item?.mk === 4) &&
        u.side === 'friendly' && !u.isVehicle && !u.civilian && !u.dead &&
        game?.squad?.includes(u) && game.__gear?.includes(item)
      const result = take.apply(this,arguments)
      if (tracked && !u.order && !game.__gear?.includes(item) &&
          u.weaponKey === item.key && u.gunMk === 2 && u.w === guns[item.key]) {
        u.gunMk = item.mk
        refit(u)
      }
      return result
    }
    pickupHandlers.add(takeGear)
    orders.takeGear = takeGear
  })

  // 6. Keeping the squad's gear up to date
  // When a loadout changes, check each friendly Dropnaut's weapon,
  // protection, night vision and visible suit against their current gear.
  function refresh(game,dt=0) {
    if (game) activeGame = game
    portraits(game)
    forces.sync(game?.campaign,game)
    bindCombat()
    bindPickup()
    for (const u of game?.squad || []) {
      if (!u || u.isVehicle || u.civilian || u.side !== 'friendly') continue
      if (u.dead) {forces.death(game,u);continue}
      const {implant,gene}=forces.medical(u)
      refit(u)
      loader(u,implant)
      motors(u,dt,implant)
      reinforce(u,gene)
      vision(u)
      dress(u)

      // Without plates, the game normally stops at Hardshell. Compare the
      // suit and plate ratings for each body part and use the higher one.
      if (u.armour === 4 || u.armour === 5 || wearing(u)) {
        const kit = plates[u.plateKit] ? u.plateKit : 0
        const current = combine(u.armour, kit)
        if (!assigned.has(u)) {
          // Keep the previous ratings so we can restore them. The game
          // saves the gear choices and we calculate the ratings again on load.
          const before = Object.getOwnPropertyDescriptor(u, 'zones')
          Object.defineProperty(u, 'zones', {configurable:true, writable:true,
            enumerable:false, value:current})
          assigned.set(u, {before})
        }
        assigned.get(u).value = u.zones = current
      } else if (assigned.has(u)) {
        // The Dropnaut switched back to standard armor. Restore our old
        // ratings only if nothing else has replaced them in the meantime.
        const old = assigned.get(u)
        if (u.zones === old.value) {
          if (old.before) Object.defineProperty(u, 'zones', old.before)
          else delete u.zones
        }
        assigned.delete(u)
      }
    }
  }

  // Tell Dropnauts when to run each part. Check gear in the campaign and
  // in missions, run scans during missions and clear glows back on the ship.
  const forces = specialForces(api, guns, suits, loadEditor, refit, game => {
    // Rebuild Mk IV/V from the new base damage. Keep the old gun references
    // until every existing soldier has switched to the new version.
    variants = new WeakMap()
    if (game) refresh(game)
  },disabled)
  const spotHeat = optional('Thermal detection',thermal)
  const scanRadar = optional('Linked radar',sweep)
  api.registerSystem({name:'refits', siteLoaded:reset, liveRestore:reset,
    sight:optional('Extended night vision',sight),
    aboard(game) { lights.watch(null); clearContacts(game) },
    campaignLoaded:forces.loaded, shipTabs:forces.tabs, init(game) {
      activeGame = game
      lights.watch(game?.scene)
      portraits(game)
      forces.sync(game?.campaign,game)
      bindPickup()
    },
    hud:optional('Shield display',hud), minimap:optional('Radar map',minimap),
    update(game,dt) { refresh(game,dt); spotHeat(game); scanRadar(game) },
    campaignUpdate(c, dt, game) {
      if(game?.campaign===c)forces.tick(game,dt)
      forces.sync(c,game)
      refresh(game)
    }})
  if (nightReady) {
    const adjust = optional('Extended night vision',nightSight)
    try { adjustSight((game,u)=>adjust(game,u) ?? 1) }
    catch (error) { nightReady=false; unavailable('Extended night vision',error) }
  }

  // 7. Upgrade prices and stats
  // Weapon costs are in supply per step. Going from Mk III to Mk V costs
  // 60 + 90. A damage value of 1.3 means 30% more damage than Mk I.
  // A recoil value of .60 means 60% of the original recoil.
  marks.push({name:'Mk IV', cost:60, dmg:1.3, recoil:.60, ap:1, needs},
             {name:'Mk V', cost:90, dmg:1.4, recoil:.50, ap:1, needs})

  // The game uses these IDs to save the supply cost of each suit.
  // Keep the order too. Existing soldiers wear armor by slot number (4 to 7).
  suits.push({id:'local.deeprefit:bastion', name:'Bastion', cost:52, hp:100, needs},
             {id:'local.deeprefit:citadel', name:'Citadel', cost:80, hp:100, needs},
             {id:'local.deeprefit:specter', name:specterName, cost:200, hp:175, needs},
             {id:'local.deeprefit:atlas', name:atlasName, cost:3000, hp:500, needs})

  // Each row gives protection for four body parts. Keep the rows in the
  // same order as the suits above. Higher ratings mean better protection.
  zones.push({head:5, torso:6, arm:3, leg:3},
             {head:6, torso:7, arm:4, leg:4},
             {head:9, torso:10, arm:7, leg:8},
             {head:12, torso:14, arm:10, leg:11})

  // Use the same armor and plate calculation for the viewer and combat.
  if (typeof document !== 'undefined') {
    const implantFor = u => u && forces.medical(u).implant
    optional('Loadout overlay',()=>watchLoadout(combine,plates,uid => implantFor(activeGame?.squad?.find(u=>String(u?.id)===uid)),!!combat,nightReady))()
    optional('Weapon cards',()=>installCards(guns,marks,api.getTable('WINFO'),() => activeGame,implantFor))()
    // Paused games have no simulation tick after applying a loadout.
    // Wait for the purchase to finish before reading the soldier's suit.
    document.addEventListener('click',event=>{
      const act=event.target.closest?.('[data-lo-act]')?.dataset.loAct
      if (act==='apply' || act==='applyAll') setTimeout(()=>portraits(activeGame),0)
    },true)
  }
  api.log('Beyond Mk III loaded: Mk IV, Mk V, Bastion, Citadel, '+specterName+' and '+atlasName)
}

// 8. Drawing the thermal glow
// Section 4 decides who the squad can spot. This check decides who gets
// a glow. Only a live hostile with a 3D model can light up. Skip passengers
// and anyone indoors, neutral or calm.
function canGlow(t) {
  return t.side === 'hostile' && !t.dead && t.alive !== false && !t.civilian &&
    !t.neutral && !t.calm && !t.structure && !t.indoors && !t.away &&
    !t.extracted && !t.boarded && !t.mounted && t.mesh?.isObject3D
}

// Make the drawing tools once. Every enemy uses the same colors and shape,
// but each gets its own position, size and brightness.
function heatSignatures(T) {
  let plane, material
  function build() {
    // Draw on a transparent rectangle behind the enemy. Solid objects
    // closer to the camera, including the enemy's body, cover the glow.
    plane = new T.a2(1,1)
    material = new T.ac({
      transparent:true, depthTest:true, depthWrite:false, toneMapped:false,
      uniforms:{strength:{value:1}},

      // The first drawing step positions the rectangle. It faces the
      // camera and stretches along the body as the camera angle changes.
      vertexShader:`
        varying vec2 offset, axis;
        varying float radius;
        void main() {
          // Face the camera and follow the target's center line as it turns.
          vec3 center = modelViewMatrix[3].xyz;
          vec3 halfAxis = modelViewMatrix[1].xyz * 0.5;
          axis = halfAxis.xy;
          radius = length(modelViewMatrix[0].xyz);
          offset = position.xy * 2.0 * (abs(axis) + radius * 2.0);
          center.xy += offset;
          // Keep the glow just behind the body, including the legs.
          center.z += dot(offset,axis) * halfAxis.z / (dot(axis,axis) + radius*radius) - radius*.38;
          gl_Position = projectionMatrix * vec4(center, 1.0);
        }`,

      // The second step colors each pixel by its distance from the body's
      // center line. Orange blends into blue, then fades to transparent.
      // Strength controls how bright the whole glow is as a scan wears off.
      fragmentShader:`
        uniform float strength;
        varying vec2 offset, axis;
        varying float radius;
        void main() {
          float along = clamp(dot(offset, axis) / max(dot(axis, axis), 0.0001), -1.0, 1.0);
          float distanceToBody = length(offset - along * axis) / radius;
          float blue = smoothstep(0.86, 1.48, distanceToBody);
          vec3 color = mix(vec3(1.0, 0.20, 0.02), vec3(0.02, 0.33, 1.0), blue);
          float fade = 1.0 - smoothstep(1.10, 1.94, distanceToBody);
          gl_FragColor = vec4(color, strength * fade * (0.27 - 0.09 * blue));
        }`
    })
  }

  // Create one glow when a target first shows up on a scan.
  return target => {
    if (!material) build()
    const glow = new T.v(plane,material)
    glow.name = 'Thermal signature'
    // Draw each glow separately and let clicks pass through it so it
    // can't get in the way when the player aims at something.
    glow.userData.noInstance = true
    glow.raycast = () => {}

    // Lay the glow along a vehicle's hull, use a small round spot for a
    // drone and stand it upright for an enemy on foot.
    if (target.isVehicle) {
      const width = target.width || 2
      glow.position.y = (target.bbox?.[1] || 2) / 2
      glow.rotation.x = Math.PI / 2
      glow.scale.set(width*.55,Math.max(0.1,(target.len || 4)-width),1)
    } else if (target.isDrone) {
      glow.scale.set(.45,.1,1)
    } else {
      glow.position.y = .99
      glow.scale.set(.34,.84,1)
    }

    // Just before drawing this enemy, use the brightness from its own
    // scan timer. Two enemies can fade at different times.
    glow.onBeforeRender = () => {
      material.uniforms.strength.value = glow.userData.strength
      material.uniformsNeedUpdate = true
    }
    // Attach the glow to the model so they move and disappear together.
    target.mesh.add(glow)
    return glow
  }
}

// 9. The four suits on the battlefield
// Build each suit the first time someone wears it. Each Dropnaut gets
// separate moving pieces, but the squad shares the shapes and materials.
// Somehow Better Animations stores its knee bend in the length of the
// leg's X axis. Compare it with Z so scaling the whole soldier cancels
// out. This is an unofficial convention. Ignore unfamiliar values.
function followKnee(piece) {
  const [thigh,knee,shin,boot] = piece.children
  const compose = piece.updateMatrix
  piece.updateMatrix = function() {
    const m = this.parent?.matrixWorld.elements
    const ratio = m && Math.hypot(m[0],m[1],m[2])/Math.hypot(m[8],m[9],m[10])
    const encoded = ratio >= 1.2499 && ratio <= 1.386
    const half = encoded ? Math.max(0,Math.min(1.35,(ratio-1.25)*10)) : 0
    this.scale.x = encoded ? 1/ratio : 1

    // Keep the metal rigid. The knee is .41 below the hip, and the
    // ankle is another .31 down. Swing each plate around its own joint.
    const forward = Math.sin(half), down = Math.cos(half)
    thigh.rotation.x = -half
    knee.position.set(0,.41*(1-down),.46*forward)
    shin.rotation.x = half
    shin.position.z = .82*forward
    if (boot) {
      const tilt = .45*half
      boot.rotation.x = tilt
      boot.position.set(0,.72*(Math.cos(tilt)-down),.1*forward+.72*Math.sin(tilt))
    }
    compose.call(this)
  }
}

function battlefieldArmor(T,lights,fluid) {
  const worn = new WeakMap()
  const models = new Map()

  // The same Dropnaut can change suits without changing body parts.
  // Check both the suit number and the three attachment points.
  return u => {
    const id = u.armour
    const upper = (id === 4 || id === 5 || id === 6 || id === 7) && u.body?.upper
    const old = worn.get(u)
    if (old && old.id === id && upper && old.upper.parent === upper &&
        old.left?.parent === (u.body.legL ?? undefined) &&
        old.right?.parent === (u.body.legR ?? undefined)) return
    if (old) {
      old.removeSleeves?.()
      for (const piece of [old.upper,old.left,old.right]) piece?.removeFromParent()
      worn.delete(u)
    }

    // Match the upper body's lean and attach each leg guard to the
    // corresponding leg so it follows the Dropnaut's stride.
    if (!upper || !T) return
    const articulated = !!(fluid && globalThis.__fluidSoldiers && u.body.merged && !u.body.robe)
    const key = articulated ? -id : id
    if (!models.has(key)) models.set(key,buildFieldArmor(T,id,lights,articulated))
    const model = models.get(key)
    const suit = model.upper.clone()
    suit.rotation.x = u.body.hunch || 0
    upper.add(suit)
    function greave(parent) {
      if (!parent) return
      const piece = model.leg.clone()
      if (articulated) followKnee(piece)
      parent.add(piece)
      return piece
    }
    const removeSleeves = id === 7 ? coverArms(T,u,suit,model) : null
    worn.set(u,{id,upper:suit,left:greave(u.body.legL),right:greave(u.body.legR),removeSleeves})
  }
}

// Dropnauts draws the arms separately from the torso. The four poses in
// anim.al tell us where each upper arm and forearm is in the current
// frame. Following those poses keeps the gloves on the weapon grips.
function coverArms(T,u,suit,model) {
  const body = u.body
  const sleeves = new T.J()
  sleeves.name = atlasName+' sleeves'
  // The arm poses already include the soldier's lean. Undo the extra
  // tilt that the breastplate needs, so the sleeves won't lean twice.
  sleeves.rotation.x = -suit.rotation.x
  suit.add(sleeves)

  // A dark undersuit covers the skin between the moving plates. Give this
  // soldier a new color so other soldiers can keep their original sleeves.
  const original = body.foreCol
  const lining = new T.C(fieldColors(7).dark)
  body.foreCol = lining
  for (let i=0;i<4;i++) {
    const side = i<2 ? 'L' : 'R'
    const guard = (i%2 ? model.gauntlet : model.arm).clone()
    guard.name += ' '+side
    // Read the pose when the scene is drawn, including while aiming,
    // reloading and changing stance between game updates.
    guard.updateMatrix = function() {
      const pose = u.anim?.al?.[i]
      this.visible = !u.armGone?.[side] && pose?.length === 16 && pose[15] === 1
      if (!this.visible) return
      this.matrix.fromArray(pose)
      this.matrixWorldNeedsUpdate = true
    }
    guard.updateMatrix()
    sleeves.add(guard)
  }
  // Removing the torso also removes its sleeves. Restore the original
  // forearm color unless a different outfit has already replaced it.
  return () => {
    if (body.foreCol === lining) body.foreCol = original
  }
}

// All four suits use the colors from their portraits.
// The measurements below are in meters. The front of the suit faces +z.
function buildFieldArmor(T,id,lights,articulated=false) {
  // Without the optional animation mod, batch the whole leg as before.
  // With it, split the backing behind the kneecap so it can bend too.
  const segments = []
  let calf
  function lining(color,x,y,z,w,h,d,cut) {
    if (!articulated) return panel(color,x,y,z,w,h,d,cut)
    const top = y+h/2, bottom = id >= 6 ? -.72 : y-h/2
    panel(color,x,(top-.43)/2,z,w,top+.43,d,cut)
    calf = [color,x,(bottom-.39)/2,z,w,-.39-bottom,d,cut]
  }
  function joint(part) {
    if (!articulated) return
    segments.push(finish(part))
    if (part === 'knee') panel(...calf)
  }
  const heavy = id === 5
  const name = id === 7 ? atlasName : id === 6 ? specterName : heavy ? 'Citadel' : 'Bastion'
  const {plate,rim,light,dark} = fieldColors(id)
  const metal = new T.K({vertexColors:true,metalness:.16,roughness:.62})
  const glass = new T.w({vertexColors:true})

  // A leg or torso can have dozens of panels. Join them into two pieces
  // for the game to draw, one for metal and one for the lit markings.
  let solid = [], lit = [], lamps = []
  function finish(part) {
    const group = new T.J()
    group.name = name+' '+part
    for (const [faces,material] of [[solid,metal],[lit,glass]]) {
      if (!faces.length) continue
      const positions = [], colors = []
      for (const [color,a,b,c] of faces) {
        positions.push(...a,...b,...c)
        for (let i=0;i<3;i++) colors.push(color.r,color.g,color.b)
      }
      const shape = new T.e()
      shape.setAttribute('position',new T.F(positions,3))
      shape.setAttribute('color',new T.F(colors,3))
      shape.computeVertexNormals()
      const mesh = new T.v(shape,material)
      mesh.receiveShadow = material === metal
      // Build the soft edges once per body part. The game copies them
      // with the plates when a soldier equips the suit.
      if (material === glass) lights?.armor(mesh,id,part,lamps)
      group.add(mesh)
    }
    solid = []
    lit = []
    lamps = []
    if (articulated && part === 'leg') {
      const leg = new T.J()
      leg.name = group.name
      group.name = name+(segments.length === 2 ? ' shin' : ' boot')
      leg.add(...segments,group)
      return leg
    }
    return group
  }

  // Each plate starts as a box. Cut trims the corners. Taper makes the
  // top narrower, giving helmets and shoulders a sloping outer edge.
  function panel(tint,x,y,z,width,height,depth,cut=0,taper=0,roll=0) {
    // The small orange bars on Specter are lights. Its wide shoulder
    // stripe stays painted even though both use orange.
    const illuminated = tint === light || tint === '#ff9e36'
    if (illuminated) lamps.push({x,y,z,width,height,depth,roll,tint})
    const faces = illuminated ? lit : solid
    const color = new T.C(tint)
    function ring(level,inset) {
      const w=width/2-inset, d=depth/2-inset
      const k=Math.min(cut,w*.9,d*.9)
      const corners=k ? [[-w+k,d],[w-k,d],[w,d-k],[w,-d+k],
                         [w-k,-d],[-w+k,-d],[-w,-d+k],[-w,d-k]]
                      : [[-w,d],[w,d],[w,-d],[-w,-d]]
      // Rotate a plate around its center for the slanted shoulder guards.
      const c=Math.cos(roll), s=Math.sin(roll)
      return corners.map(([dx,dz])=>[x+dx*c-level*s,y+level*c+dx*s,z+dz])
    }
    // Trim only the large plates. Narrow strips keep their full width
    // and stay visible when the camera zooms out.
    const bevel=cut>=.014 ? Math.min(.012,cut*.43,height*.2,depth*.12,width*.12) : 0
    const half=height/2
    const outlines=bevel
      ? [ring(-half,bevel),ring(-half+bevel,0),ring(half-bevel,taper),ring(half,taper+bevel)]
      : [ring(-half,0),ring(half,taper)]
    const bottom=outlines[0], top=outlines[outlines.length-1]
    for (let i=0;i<top.length;i++) {
      const j=(i+1)%top.length
      for (let n=1;n<outlines.length;n++) {
        const a=outlines[n-1], b=outlines[n]
        faces.push([color,a[i],a[j],b[j]],[color,a[i],b[j],b[i]])
      }
      if (i>0 && j!==0) faces.push([color,top[0],top[i],top[j]],[color,bottom[0],bottom[j],bottom[i]])
    }
  }

  // All four helmets share a neck joint. The outlines above it are different.
  // A visor wraps around the cheeks. Its corners sit farther back than
  // its center. The last number lifts the ends of the lower edge.
  function visor(tint,w,low,high,z,sweep,lift=0) {
    const color=new T.C(tint)
    const faces = [light,'#ffaf36','#ffe0a1','#edf6fc','#bed4e4','#7894ae','#b76a1f'].includes(tint) ? lit : solid
    const front=[], back=[]
    for (const t of [-1,-.62,0,.62,1]) {
      const x=t*w/2, bend=t*t
      const depth=z-sweep*bend, bottom=low+lift*bend
      front.push([[x,bottom,depth],[x,high,depth+.004]])
      back.push([[x,bottom,depth-.035],[x,high,depth-.031]])
    }
    function quad(a,b,c,d) { faces.push([color,a,b,c],[color,a,c,d]) }
    for (let i=0;i<4;i++) {
      const [a,b]=front[i], [c,d]=front[i+1], [e,f]=back[i], [g,h]=back[i+1]
      quad(a,c,d,b)
      quad(e,f,h,g)
      quad(b,d,h,f)
      quad(a,e,g,c)
      if (i===0) quad(a,b,f,e)
      if (i===3) quad(c,g,h,d)
    }
  }
  const specter=id===6, atlas=id===7
  const inset=atlas ? '#334a3e' : heavy ? '#26354a' : specter ? '#26333f' : '#3a4036'
  const helmetWidth=atlas ? .386 : heavy ? .382 : specter ? .342 : .356
  panel(dark,0,.545,0,.29,.114,.274,.065)
  panel(inset,0,.548,0,.321,.044,.306,.073,.009)
  panel(dark,0,.679,0,helmetWidth,.225,.37,.068,.005)

  // The raised center rib runs over the top of the helmet. From the
  // overhead view the broad Citadel stays square and Specter sweeps back.
  panel(plate,0,.781,-.013,helmetWidth+.021,.133,.403,heavy ? .046 : .078,heavy ? .022 : .045)
  panel(rim,0,.837,-.021,helmetWidth-.084,.037,.308,.049,.017)
  panel(plate,0,.849,-.021,helmetWidth-.103,.03,.293,.044,.012)
  if (atlas || specter) panel(inset,0,.861,-.023,atlas ? .095 : .046,.016,.274,.013,.003)
  panel(plate,0,.659,-.139,helmetWidth-.021,.128,.131,.044,.009)
  panel(inset,0,.659,-.203,.228,.052,.026,.009)
  // The rear identification strip stays visible above the pack.
  panel(light,0,.662,-.218,.135,.012,.009)

  // The thin top edge of each lens catches the light. Specter has a
  // continuous silver face shield and Atlas has a deep amber faceplate.
  visor(dark,helmetWidth-.003,.599,.754,.215,.064,.049)
  if (specter || atlas) {
    visor(atlas ? '#b76a1f' : '#7894ae',helmetWidth-.03,.615,.739,.222,.061,.047)
    visor(atlas ? '#ffaf36' : '#bed4e4',helmetWidth-.043,.643,.735,.228,.06,.042)
    visor(atlas ? '#ffe0a1' : '#edf6fc',helmetWidth-.064,.704,.731,.233,.059,.01)
    visor(inset,helmetWidth-.052,.575,.613,.208,.066,.029)
    visor(plate,.217,.562,.598,.213,.044,.021)
    panel(dark,0,.589,.214,.093,.012,.012)
  } else {
    visor(light,helmetWidth-(heavy ? .038 : .087),heavy ? .668 : .69,.731,.223,.052,heavy ? .011 : .006)
    visor(heavy ? '#edf6fc' : '#ffe0a1',heavy ? .282 : .235,.72,.73,.229,.047)
    visor(plate,helmetWidth-.062,.569,.649,.211,.063,.034)
    panel(dark,0,.61,.215,.136,.058,.023,.01)
    for (const x of [-.045,-.015,.015,.045]) panel(rim,x,.61,.229,.011,.039,.009)
  }
  visor(plate,helmetWidth+.011,.737,.781,.233,.062,.006)
  visor(rim,helmetWidth-.018,.739,.75,.238,.057,.003)
  for (const side of [-1,1]) {
    // Side-mounted receivers, angled jaw guards and a recessed ear insert.
    const x=side*helmetWidth/2
    panel(inset,x,.68,-.027,.045,.147,.148,.016,.006)
    panel(rim,x+side*.021,.682,-.025,.018,.09,.101,.007)
    panel(dark,x+side*.03,.682,-.025,.01,.064,.064,.004)
    panel(light,x+side*.035,.682,-.025,.006,.024,.044)
    panel(plate,side*(helmetWidth/2-.046),.621,.129,.086,.068,.1,.019,.006,side*.53)
    if (specter) panel(plate,side*.144,.766,.121,.078,.049,.148,.027,.009,side*.23)
  }
  if (atlas) return buildAtlas(panel,finish,lining,joint)
  if (specter) return buildSpecter(panel,finish,lining,joint)

  // The gray chest insert sits between the two shoulder straps. Keep it
  // close to the body so the Dropnaut can still hold a rifle in front.
  panel(plate,0,.332,.005,.468,.343,.336,.044,.009)
  panel(dark,0,.184,.113,.377,.09,.126,.025)
  panel(plate,0,.181,.169,.339,.065,.061,.02,.007)
  for (const s of [-1,1]) {
    panel(plate,s*.193,.377,.155,.077,.228,.094,.018,.006,s*.18)
    panel(rim,s*.162,.454,.186,.09,.021,.043,.007,0,s*.26)
    panel(plate,s*.149,.102,.161,.126,.109,.07,.018,.006)
  }
  panel(rim,0,.488,.151,.345,.027,.072,.012)
  panel(dark,0,.331,.17,.31,.241,.035,.012)
  // Leave the strip above the insert clear for the unit's own insignia.
  panel(inset,0,.326,.19,.277,.181,.034,.016)
  for (const side of [-1,1]) {
    const slope=side*(heavy ? .075 : .157)
    panel(heavy ? '#596c81' : '#747968',side*.067,.33,.201,.125,.147,.033,.014,.004,slope)
    panel(rim,side*.067,.393,.218,.106,.012,.011,0,0,slope)
    for (const y of [.291,.317]) panel(inset,side*.072,y,.218,.074,.01,.009,0,0,slope)
  }
  panel(dark,0,.358,.214,.054,.056,.018,.006)
  panel(light,0,.363,.224,.036,.012,.007)

  // Wrap the back plate around the pack. Its top lip and signal strip
  // help identify the wearer from the usual overhead camera angle.
  panel(dark,0,.308,-.245,.372,.398,.203,.028)
  panel(plate,0,.317,-.259,.347,.36,.205,.031)
  for (const s of [-1,1]) {
    panel(rim,s*.14,.285,-.355,.029,.24,.035,.009)
    panel(dark,s*.132,.427,-.355,.047,.07,.034,.011)
  }
  panel(rim,0,.483,-.264,.356,.069,.215,.028,.012)
  panel(plate,0,.511,-.263,.284,.033,.159,.018)
  panel(light,0,.446,-.369,heavy ? .225 : .14,.02,.009)
  for (const y of [.255,.301,.347]) panel(dark,0,y,-.363,.187,.016,.009)

  // A dark waist under the belt covers the joint when the torso turns.
  panel(dark,0,.039,0,.419,.219,.302,.046)
  panel(plate,0,.087,0,.445,.098,.336,.04)
  panel(rim,0,.09,.171,.128,.071,.025)
  panel(dark,0,.09,.186,.088,.036,.01)

  // Citadel has a second layer under its broad caps.
  // Bastion's caps slope inwards.
  for (const side of [-1,1]) {
    panel(rim,side*.177,.355,.177,.026,.236,.026,.006)
    panel(rim,side*.177,.364,-.16,.026,.227,.027,.006)
    const x=side*(heavy ? .304 : .281), span=heavy ? .212 : .171
    const slope=-side*(heavy ? .115 : .32)
    panel(dark,x,.435,.012,span+.013,.174,.276,.039,.013,slope)
    if (heavy) {
      panel(plate,x+side*.013,.389,.012,.218,.106,.305,.042,.01,slope)
      panel(rim,x+side*.016,.364,.012,.216,.022,.294,.033,.004,slope)
    }
    panel(plate,x,.49,.012,span+.007,.192,.318,.046,.023,slope)
    panel(rim,x-side*.012,.563,.012,span-.011,.059,.309,.04,.014,slope)
    panel(plate,x-side*.016,.579,.012,span-.026,.053,.27,.038,.012,slope)
    panel(dark,x,.482,.169,.126,.051,.026,.008,.002,slope)
    panel(light,x,.482,.184,.079,.017,.011,0,0,slope)
    panel(light,x,.47,-.145,.082,.018,.012,0,0,slope)
    panel(rim,x+side*(span/2-.001),.444,.012,.027,.069,.128,.007,.002,slope)
    panel(dark,x+side*(span/2+.012),.44,.012,.01,.045,.094,.004,0,slope)
    panel(light,x+side*(span/2+.017),.439,.012,.008,.016,.062,0,0,slope)
  }
  const upper=finish('upper')

  // Leg measurements start at the hip. Leave the original boots exposed
  // and put the light inside a raised frame on each knee.
  const width=heavy ? .185 : .169
  lining(dark,0,-.403,-.006,width-.005,.713,.204,.02)
  panel(plate,0,-.211,.003,width,.292,.218,.024)
  panel(inset,0,-.218,.111,width-.037,.17,.024,.009,.003)
  panel(plate,0,-.209,.119,width-.056,.144,.023,.01,.004)
  panel(rim,0,-.164,.132,width-.091,.014,.008)
  panel(rim,0,-.097,.005,width+.004,.031,.225,.021)
  joint('thigh')
  panel(dark,0,-.397,.014,width+.011,.16,.266,.028)
  panel(rim,0,-.397,.127,width,.124,.066,.018)
  panel(plate,0,-.397,.159,width-.04,.081,.02,.007)
  panel(light,0,-.387,.172,.092,.019,.009)
  joint('knee')
  panel(plate,0,-.588,-.005,width-.009,.24,.212,.022)
  panel(rim,0,-.58,.106,width-.049,.188,.055,.021,.008)
  panel(plate,0,-.593,.129,width-.082,.165,.034,.012,.004)
  return {upper,leg:finish('leg')}
}

// Specter trades the large pack for a low sensor housing and a slim
// collar. The orange band belongs only on the wearer's left shoulder.
function buildSpecter(panel,finish,lining,joint) {
  const {dark,plate,rim,light}=fieldColors(6)
  const stripe='#e69338'
  panel(dark,0,.318,.003,.46,.374,.337,.048,.008)
  panel(rim,0,.488,-.01,.446,.058,.381,.065,.017)
  panel(plate,0,.498,-.011,.422,.056,.358,.06,.015)
  panel(plate,0,.318,-.217,.339,.361,.162,.039,.009)
  panel(dark,0,.34,-.295,.226,.217,.036,.014)
  for (const y of [.287,.325,.363]) panel(rim,0,y,-.316,.147,.016,.014)
  panel(light,0,.409,-.316,.108,.012,.008)
  for (const s of [-1,1]) {
    panel(rim,s*.111,.385,.174,.205,.167,.079,.024,.011,s*.2)
    panel(plate,s*.113,.378,.184,.206,.159,.078,.024,.01,s*.2)
    panel(plate,s*.105,.238,.179,.192,.092,.055,.016,.006,s*.1)
    panel(dark,s*.281,.428,0,.148,.172,.25,.043,.014,-s*.31)
    panel(rim,s*.282,.475,0,.164,.172,.281,.038,.022,-s*.31)
    panel(plate,s*.292,.47,.002,.155,.163,.291,.042,.023,-s*.31)
    panel(dark,s*.348,.455,.004,.026,.063,.145,.009,0,-s*.31)
    panel(light,s*.362,.45,.004,.007,.013,.071,0,0,-s*.31)
    panel(light,s*.153,.488,.133,.045,.013,.028,.005)
  }
  panel(stripe,-.279,.49,.003,.04,.163,.294,.009,.003,.31)
  panel(dark,0,.36,.225,.097,.042,.017,.006)
  panel('#ff9e36',0,.36,.236,.067,.013,.01)
  panel(dark,0,.079,0,.435,.186,.319,.04)
  panel(rim,0,.104,.161,.128,.073,.038,.014)
  panel(plate,0,.104,.177,.094,.048,.023,.009)
  const upper=finish('upper')

  // Start at the hip and work down. The knee and shin are separate
  // layers so the indicator stays on the front when the leg swings.
  lining(dark,0,-.393,0,.183,.766,.195,.031)
  panel(plate,0,-.186,0,.193,.302,.229,.035,.009)
  panel(rim,0,-.177,.113,.147,.214,.052,.019,.009)
  panel(plate,0,-.187,.133,.122,.19,.034,.014,.006)
  joint('thigh')
  panel(rim,0,-.397,.046,.196,.146,.211,.036,.007)
  panel(plate,0,-.397,.144,.151,.111,.066,.021,.008)
  panel('#ff9e36',0,-.378,.178,.082,.016,.01)
  joint('knee')
  panel(plate,0,-.596,0,.184,.248,.221,.031)
  panel(rim,0,-.577,.103,.141,.191,.066,.022,.012)
  joint('shin')
  panel(dark,0,-.758,.043,.196,.128,.282,.034)
  panel(plate,0,-.748,.139,.194,.093,.126,.029,.013)
  return {upper,leg:finish('leg')}
}

// Atlas has a split breastplate and two exposed power cells.
function buildAtlas(panel,finish,lining,joint) {
  const {plate,rim,dark,light}=fieldColors(7)
  const green='#334a3e', bone='#d1d3b3'
  // Layer smaller plates around the waist to leave room for the hips.
  panel(dark,0,.283,0,.487,.497,.364,.056)
  panel(green,0,.492,0,.52,.077,.389,.055,.02)
  for (const y of [.184,.245]) panel(plate,0,y,.178,.392,.058,.128,.026,.005)
  panel(dark,0,.056,0,.45,.203,.33,.057)
  panel(green,0,.103,0,.47,.088,.369,.045)
  panel(rim,0,.103,.19,.15,.073,.03,.009)
  panel(dark,0,.103,.205,.106,.042,.012)
  panel(light,0,.103,.213,.056,.012,.009)
  panel(dark,0,.332,-.239,.411,.42,.199,.04)
  panel(green,0,.344,-.282,.158,.396,.147,.018)
  for (const y of [.27,.317,.364,.411]) panel(dark,0,y,-.357,.102,.021,.012)
  for (const s of [-1,1]) {
    // Helmet earpieces and angled cheek plates.
    panel(green,s*.185,.674,-.024,.047,.149,.169,.018)
    panel(rim,s*.202,.681,-.025,.027,.074,.09,.012)
    panel(plate,s*.119,.628,.177,.108,.071,.102,.015,0,s*.48)
    panel(rim,s*.151,.658,.184,.029,.029,.077,.012)

    // Slope the chest inward. Leave a dark seam between the halves.
    panel(plate,s*.124,.39,.188,.229,.183,.121,.024,.012,s*.19)
    panel(rim,s*.123,.469,.239,.185,.021,.031,.009,0,s*.19)
    panel(green,s*.126,.324,.249,.15,.023,.01,0,0,s*.19)
    panel(light,s*.059,.423,.249,.052,.014,.012,0,0,s*.19)

    // Two layers over each shoulder. Only the left cap gets white bars.
    panel(dark,s*.309,.407,0,.205,.218,.311,.044)
    panel(green,s*.334,.41,0,.206,.141,.331,.035,0,-s*.24)
    panel(plate,s*.321,.507,.007,.241,.187,.348,.041,.033,-s*.27)
    panel(rim,s*.299,.595,.007,.184,.036,.293,.029,.013,-s*.27)
    panel(dark,s*.331,.481,.18,.119,.037,.019,.006,0,-s*.27)
    panel(light,s*.331,.481,.191,.069,.012,.007,0,0,-s*.27)
    if (s < 0) for (const x of [.266,.309])
      panel(bone,-x,.611-(x-.292)*.27,.012,.022,.014,.267,.005,0,.27)

    // Power cells flank the cooling vents on the spine.
    panel(plate,s*.151,.345,-.293,.142,.397,.174,.028,.01)
    panel(dark,s*.151,.362,-.376,.092,.254,.027,.009)
    panel(light,s*.151,.377,-.391,.029,.195,.007)
    panel(light,s*.151,.544,-.289,.044,.009,.085,.004)
  }
  const upper=finish('upper')

  // The shoulder is the starting point. The elbow sits 27 cm below it.
  // Wrap the upper arm in green plates with a dark flexible elbow joint.
  panel(dark,0,-.133,0,.144,.29,.144,.04)
  panel(green,0,-.145,0,.166,.161,.166,.042)
  panel(plate,0,-.137,0,.176,.115,.176,.044,.008)
  panel(plate,0,-.134,.075,.107,.146,.046,.018,.007)
  panel(rim,0,-.189,0,.173,.014,.173,.042)
  panel(dark,0,-.255,0,.15,.103,.15,.042,.012)
  const arm=finish('arm')

  // Start again at the elbow. The bracer tapers toward the wrist, and
  // the glove reaches past the end of the hand even with a bent elbow.
  panel(dark,0,-.123,0,.133,.269,.133,.039)
  panel(green,0,-.021,0,.158,.084,.158,.045,.012)
  panel(plate,0,-.131,0,.154,.154,.154,.041)
  panel(plate,0,-.117,.069,.104,.163,.046,.017,.006)
  panel(rim,0,-.071,0,.165,.028,.165,.044,.003)
  panel(green,0,-.158,0,.16,.076,.16,.042,.003)
  panel(plate,0,-.164,0,.162,.038,.162,.043)
  for (const side of [-1,1]) {
    panel(light,side*.081,-.16,0,.006,.014,.054,.002)
  }
  panel(dark,0,-.227,0,.145,.045,.145,.041)
  panel(rim,0,-.219,0,.148,.012,.148,.039)
  panel(dark,0,-.309,.005,.133,.137,.145,.038,.004)
  panel(green,0,-.306,.005,.142,.074,.152,.04)
  panel(dark,0,-.36,.005,.118,.04,.124,.03)
  const gauntlet=finish('gauntlet')

  // One articulated leg gets copied onto the other hip by the dresser.
  lining(dark,0,-.419,0,.19,.752,.221,.033)
  panel(plate,0,-.211,0,.203,.266,.251,.032,.009)
  panel(green,0,-.216,.119,.134,.202,.046,.015)
  panel(rim,0,-.168,.142,.093,.02,.01)
  joint('thigh')
  panel(dark,0,-.39,.04,.21,.165,.257,.037)
  panel(plate,0,-.39,.157,.189,.131,.078,.021,.011)
  panel(light,0,-.374,.196,.083,.014,.008)
  joint('knee')
  panel(green,0,-.591,0,.197,.248,.238,.03)
  panel(plate,0,-.586,.096,.166,.222,.1,.02,.013)
  panel(rim,0,-.57,.146,.044,.165,.018,.005)
  joint('shin')
  panel(dark,0,-.76,.034,.203,.13,.324,.025)
  panel(plate,0,-.749,.15,.199,.083,.128,.022,.009)
  return {upper,leg:finish('leg'),arm,gauntlet}
}

// 10. Updating the loadout screen
// The game draws Hardshell for anything above its original armor limit.
// Read the actual suit from the preview so trying on gear, applying it
// and switching to another Dropnaut all show the right protection.
function watchLoadout(combine,plates,implantFor,shield=true,night=true) {
  const selector = 'canvas[data-lo-doll][data-drawn]'
  const watched = new WeakSet()
  // A modded gun name contains a colon, which is also the separator
  // between fields. Find the mark and armor numbers after the full name.
  function outfit(doll) {
    const parts = doll.dataset.loDoll.split(':')
    if (!/^\d+$/.test(parts[1])) parts.shift()
    return {suit:Number(parts[2]),kit:Number(parts[4]?.replace(/^q/,''))}
  }
  function ratings(well) {
    // The portrait label lists the suit third and the plates fifth.
    // A leading q means this Dropnaut uses the squad's choice of plates.
    const doll = well.querySelector(selector)
    if (!doll) return
    const {suit,kit} = outfit(doll)
    // The stock speed readout only counts plate weight. Include the
    // motors in the displayed pace, with the shield details underneath.
    const row = well.nextElementSibling
    if (row?.matches('.lo-stats')) {
      const pace = row.children[1]
      const tag = row.querySelector('[data-atlas]')
      const uid = well.closest('.lo')?.querySelector('.lo-crew.is-on')?.dataset.loSoldier
      const servo = uid && implantFor(uid)==='servo'
      if ((suit === 7 || servo) && pace) {
        const pct = Math.round((suit===7 ? 100*atlas.speed : 112) * (plates[kit]?.speed || 1))
        const content = '<b>'+pct+'%</b>'
        const title = pace.querySelector('i')?.outerHTML || ''
        if (pace.innerHTML !== title+content) pace.innerHTML = title+content
        if (suit!==7 || !shield) tag?.remove()
        else if (!tag) {
          const extra = document.createElement('span')
          extra.dataset.atlas = ''
          extra.title = 'Recharges '+atlas.rate+' points per second after '+atlas.delay+
            ' seconds without a hit. '+(night?'Full night vision, ':'')+atlas.thermal+' m thermal and '+
            atlas.radar+' m linked radar. Suits, powered masts, crewed vehicles and drones share targets '+
            'with the whole squad every '+atlas.sweep+' seconds.'
          extra.innerHTML = '<i>Shield</i><b style="color:#75def1">'+atlas.capacity+'</b>'
          row.append(extra)
        }
      } else if (tag) {
        tag.remove()
        const value = pace?.querySelector('b')
        if (value) value.textContent = Math.round(100*(plates[kit]?.speed || 1))+'%'
      }
    }
    if (![4,5,6,7].includes(suit)) return
    const stats = combine(suit,plates[kit] ? kit : 0)

    // Match the game's labels to the ratings in section 7. The screen
    // says "arms" and "legs" where the armor list says "arm" and "leg".
    for (const [zone,value] of Object.entries(stats)) {
      const key = zone === 'arm' || zone === 'leg' ? zone+'s' : zone
      const label = well.querySelector('.lo-zone--'+key+' b')
      if (label && label.textContent !== String(value)) label.textContent = String(value)
    }
  }

  function paint(c) {
    if (!c.matches(selector) || c.width !== 64 || c.height !== 100) return
    const {suit} = outfit(c)
    const well = c.closest('.lo-well')
    // Apply can reset just the numbers without redrawing the portrait.
    // Check the four labels whenever the game rewrites this panel.
    if (well) {
      if (!watched.has(well)) {
        new MutationObserver(()=>ratings(well)).observe(well,{
          subtree:true,childList:true,characterData:true
        })
        watched.add(well)
      }
      ratings(well)
    }
    if (suit === 7) paintAtlas(c.getContext('2d'))
    else if (suit === 6) paintSpecter(c.getContext('2d'))
    else if (suit === 4 || suit === 5) paintPlates(c.getContext('2d'),suit)
  }

  // Watch for portraits the game adds or redraws when the player changes
  // gear. Collect them first so each portrait only gets painted once per
  // batch of screen changes.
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

  // Start watching for changes and paint any portraits already on screen.
  observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,
    attributeFilter:['data-drawn','data-lo-doll']})
  document.querySelectorAll(selector).forEach(paint)
}

// 11. Drawing the loadout portraits
// Bastion has bronze trim. Citadel has a wider blue visor and shoulder
// guards. Keep the weapon and pouches that the game drew underneath.
function fieldColors(suit) {
  if (suit === 6) return {plate:'#323f49',rim:'#586977',light:'#a0edff',dark:'#141c25'}
  if (suit === 7) return {plate:'#607754',rim:'#9aa986',light:'#64e9ff',dark:'#162429'}
  return suit === 5
    ? {plate:'#374960',rim:'#7f94ab',light:'#7bd1ee',dark:'#1b252b'}
    : {plate:'#53594b',rim:'#93947b',light:'#edac5c',dark:'#1b252b'}
}
// Follow the same outline as the field model. The visor is offset by
// one pixel to catch a reflection. Keep the player's gun visible.
function paintAtlas(ctx) {
  const {plate,rim,light,dark}=fieldColors(7)
  const shade='#334a3e'
  function block(color,x,y,w,h) {
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  ctx.save()
  ctx.resetTransform()
  block(dark,22,6,20,15)
  block(plate,23,4,18,6)
  block(rim,25,3,14,2)
  block(shade,29,3,6,4)
  block(rim,24,8,16,1)
  block('#b67323',24,10,16,4)
  block('#ffaf36',25,10,14,3)
  block('#ffe0a1',26,10,9,1)
  block(shade,28,15,8,6)
  for (const y of [17,19]) block(dark,30,y,4,1)
  block(dark,19,21,26,17)
  block(shade,20,53,24,5)
  block(rim,28,54,8,3)
  block(light,30,55,4,1)
  for (const flip of [false,true]) {
    const p=(color,x,y,w,h)=>block(color,flip ? 64-x-w : x,y,w,h)
    // Face guard, shoulder cap, two chest halves and status lights.
    p(shade,21,10,3,7)
    p(rim,21,11,2,3)
    p(plate,24,14,3,3)
    p(plate,26,16,3,3)
    p(dark,9,23,12,13)
    p(shade,10,26,11,12)
    p(plate,9,23,12,9)
    p(plate,11,21,10,3)
    p(rim,12,20,9,2)
    p(rim,10,22,4,2)
    p(dark,12,27,6,3)
    p(light,13,28,4,1)
    p(plate,20,24,11,10)
    p(plate,25,33,6,3)
    p(rim,21,24,5,1)
    p(rim,26,25,5,1)
    p(light,27,28,3,1)
    // Arm plates and cuffs stop at the top edge of the gun.
    p(dark,12,32,8,12)
    p(plate,12,32,8,5)
    p(rim,13,32,6,1)
    p(shade,13,33,2,4)
    p(plate,13,39,7,5)
    p(rim,13,39,7,1)
    p(shade,14,41,6,2)
    p(light,15,41,3,1)
    // Thigh plates, boots and illuminated knees.
    p(dark,21,58,10,37)
    p(plate,21,58,10,10)
    p(shade,23,59,6,8)
    p(rim,24,61,4,1)
    p(plate,21,69,10,6)
    p(light,24,70,4,1)
    p(shade,21,76,10,11)
    p(plate,22,76,8,10)
    p(rim,24,77,2,8)
    p(dark,20,88,11,6)
    p(plate,20,90,10,3)
  }
  // Each glove wraps over the weapon the game drew in the portrait.
  for (const x of [19,36]) {
    block(dark,x,46,4,4)
    block(shade,x,46,4,2)
    block(rim,x+1,46,2,1)
  }
  for (const x of [14,17]) block('#d1d3b3',x,20,1,5)
  ctx.restore()
}

function paintPlates(ctx,suit) {
  const heavy = suit === 5
  const {plate,rim,light,dark} = fieldColors(suit)
  function box(color,x,y,w,h) {
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  ctx.save()
  ctx.resetTransform()
  // Helmet shell, brow, visor and chin guard.
  box(dark,23,5,18,14)
  box(plate,24,4,16,6)
  box(rim,26,3,12,2)
  box(rim,23,8,18,1)
  box(light,heavy?24:26,11,heavy?16:12,2)
  box(plate,26,15,12,4)
  box(dark,29,16,6,2)
  box(plate,21,22,22,6)
  box(rim,23,22,18,1)
  for (const mirror of [false,true]) {
    const p=(color,x,y,w,h)=>box(color,mirror?64-x-w:x,y,w,h)
    // Shoulder pads and chest plates leave the center clear for equipment.
    const x=heavy?10:12
    p(dark,x,22,22-x,10)
    p(plate,x+1,22,20-x,9)
    p(rim,x+2,22,19-x,2)
    p(light,x+2,27,4,1)
    p(plate,20,26,4,12)
    p(rim,20,26,1,10)
    // Reinforced thighs, knees and shins.
    p(plate,22,58,9,28)
    p(rim,22,58,8,2)
    p(dark,21,68,11,8)
    p(rim,22,68,9,6)
    p(plate,23,69,7,4)
    p(light,24,70,5,1)
    p(rim,23,77,2,8)
  }
  ctx.restore()
}

// Specter covers the whole body, including the boots and silver visor.
// The loadout picture is made of colored rectangles. Leave room across
// the middle for the weapon the game already drew.
export function paintSpecter(ctx) {
  const ink='#111a23', dark='#24313d', shell='#394c5c', rim='#62798a', light='#92a9b6'
  const amber='#f2a43c', ice='#a4f4ff'

  // After the color, give the distance from the left and top edges,
  // then the width and height of the rectangle in pixels.
  function box(color,x,y,w,h) {
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }

  // Remember the game's drawing settings, then draw at normal pixel size.
  ctx.save()
  ctx.resetTransform()

  // Helmet outline, top plates and brow.
  box(ink,23,6,18,15)
  box(shell,24,4,16,6)
  box(rim,25,3,14,3)
  box(light,26,3,9,1)
  box(dark,29,4,6,3)
  box(rim,23,8,18,1)

  // Silver visor, reflected light and chin guard.
  box('#849aa9',25,10,14,4)
  box('#cedbe3',26,10,12,3)
  box('#f8fcff',26,10,8,1)
  box('#edf6fc',28,11,3,1)
  box('#a8bbc9',35,11,3,2)
  box('#657b8b',28,13,8,2)
  box('#9bb9cd',28,13,8,1)
  box(shell,28,16,8,5)
  box(ink,30,18,4,2)

  // Chest, collar, belt and buckle.
  box(dark,19,21,26,19)
  box(ink,23,22,18,4)
  box(rim,25,22,14,1)
  box(shell,24,36,16,4)
  box(ink,22,53,20,5)
  box(rim,29,54,6,2)

  // Draw the left side once, then flip the same shapes to the right.
  for (const mirror of [false,true]) {
    const p=(color,x,y,w,h)=>box(color,mirror?64-x-w:x,y,w,h)
    // Helmet sides and chest plates.
    p(rim,22,10,2,6)
    p(shell,24,15,4,4)
    p(rim,26,15,2,2)
    p(shell,21,25,10,11)
    p(rim,22,25,8,2)
    p(rim,29,27,2,6)
    // Shoulder, arm and glove.
    p(ink,12,23,9,17)
    p(shell,11,23,10,9)
    p(rim,12,22,8,2)
    p(dark,12,30,8,2)
    p(shell,13,33,7,8)
    p(rim,14,34,2,6)
    p(dark,15,44,5,3)
    p(ink,19,46,4,4)
    p(shell,19,46,4,2)
    // Thigh plate and knee guard with the orange stripe.
    p(ink,21,57,10,38)
    p(shell,21,58,10,10)
    p(rim,22,58,7,2)
    p(rim,22,60,2,7)
    p(dark,29,61,2,7)
    p(rim,21,69,10,6)
    p(dark,22,70,8,4)
    p(amber,24,71,4,1)
    // Shin guard and boot.
    p(shell,22,76,9,11)
    p(rim,23,76,6,9)
    p(light,23,76,2,7)
    p(dark,22,88,9,5)
    p(shell,20,90,10,4)
    p(rim,21,90,8,1)
    p(ink,20,94,11,1)
  }

  // The shoulder stripe and chest light only appear on one side each.
  box(amber,14,24,2,6)
  box(ice,35,29,5,1)
  // Give the game back its original drawing settings.
  ctx.restore()
}
