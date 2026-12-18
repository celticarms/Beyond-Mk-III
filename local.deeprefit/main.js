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
//
// In this file, u means one unit, t means a target and T holds the 3D tools.

// 1. Loading the mod
// Look up the files Dropnauts loaded at startup. The names change with
// game updates and the game can clear its list of downloads before mods run.
export default async function setup(api) {
  const files = [...document.querySelectorAll('link[rel="modulepreload"]')].map(link=>link.href)
    .concat(performance.getEntriesByType('resource').map(r=>r.name))
  const asset = name => new URL('./assets/'+name, document.baseURI).href
  const find = pattern => files.find(url=>pattern.test(url) && url.startsWith(asset('')))
  const boot = find(/\/boot-[\w-]+\.js$/)
  const three = find(/\/three-[\w-]+\.js$/)
  // On builds that don't list the startup file, try the current release
  // and then the earlier build that first supported Nightfall.
  const core = boot ? await import(boot) : await import(asset('boot-Ic72MHNm.js'))
    .catch(()=>import(asset('boot-DDGX5QbZ.js')))
  install(api, core, await import(three || asset('three-DNGhLaq4.js')))
}

// Give the game's short names readable ones. For example, eq becomes
// marks, the list of weapon upgrades, and er becomes suits, the armor list.
export function install(api, {eq: marks, er: suits, f9: zones, f2: combine, et: plates, eT: guns, IV: range, IS: visibility, oK: combat}, T) {
  // Saved gear uses numbers. We expect Bastion in slot 4, Citadel in 5
  // and Nightfall in 6. Stop if the game's lists no longer match what we
  // expect, so a saved number doesn't point to the wrong piece of gear.
  if (![marks,suits,zones,plates].every(Array.isArray) ||
      marks.length !== 3 || marks[2].dmg !== 1.2 || marks[2].recoil !== .7 ||
      suits.length !== 4 || suits[3].cost !== 32 || zones.length !== 4 ||
      zones[3].torso !== 5 || typeof combine !== 'function' || !guns?.rifle ||
      [marks,suits,zones].some(a => !Object.isExtensible(a))) {
    throw Error('Beyond Mk III needs the original Dropnauts 0.1.0 equipment tables')
  }

  // Section 9 builds the 3D armor. We call dress to put it on each wearer.
  const dress = battlefieldArmor(T)

  // 2. Nightfall protection
  // Remember each wearer's normal bleeding and suppression rules so we
  // can put them back when that Dropnaut takes the suit off.
  const protectedUnits = new WeakMap()
  const wearing = u => u?.side === 'friendly' && u.armour === 6 && !u.isVehicle && !u.civilian

  // The game loads its damage rules when combat starts. Wait until they're
  // ready and add Nightfall's protection once so the bonus can't stack.
  const wrapped = new WeakSet()
  function bindCombat() {
    const absorb = combat?.absorb
    if (typeof absorb !== 'function' || wrapped.has(absorb)) return

    // Work out how much damage gets through on each hit.
    function reinforced(u,amount,attacker,game,hit) {
      // Let the game check armor and deflection first. If 10 points of damage
      // get through, the wearer takes 4 from a blast or 6 from other hits.
      // Damage from ongoing bleeding passes through unchanged.
      const damage = absorb.call(this,u,amount,attacker,game,hit)
      if (!wearing(u) || hit.zone === 'bleed') return damage
      const scale = hit.zone === 'blast' ? .4 : .6
      // Include Nightfall's extra protection in the share of damage
      // the game records as blocked.
      hit.soak = 1 - (1 - (hit.soak || 0)) * scale
      return damage * scale
    }
    wrapped.add(reinforced)
    combat.absorb = reinforced
  }

  // Check the suit whenever the game updates a squad member. This also
  // covers Dropnauts who were already wearing Nightfall in a saved mission.
  function reinforce(u) {
    const prior = protectedUnits.get(u)
    if (!wearing(u)) {
      // Taking the suit off restores normal bleeding and suppression rules.
      // Keep whatever bleeding and suppression the wearer already has.
      if (prior) {
        for (const [key,original] of prior) {
          Object.defineProperty(u,key,{...original,value:u[key]})
        }
        protectedUnits.delete(u)
      }
      return
    }

    // Older saves gave Nightfall 100 base HP. Add the missing 75 HP while
    // keeping the same percentage of health. A unit at zero stays at zero.
    if (u.maxHp > 0 && u.maxHp < 175 && Number.isFinite(u.hp)) {
      const max = u.maxHp + 75
      if (u.hp > 0) u.hp = Math.min(1,u.hp/u.maxHp)*max
      u.maxHp = max
    }
    if (prior) return

    // Nightfall cuts new bleeding by 75% and new suppression by 50%.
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
          value = next > value && wearing(u) ? value + (next-value)*factor : next
        }})
    }
    protectedUnits.set(u,fields)
  }

  // 3. Night vision
  // Remember whether each wearer already had night vision. When they
  // switch armor, give them back their own setting.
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

  // Both night vision and thermal spotting use this check. A wearer must
  // be alive, on the ground and outdoors to help the squad see.
  function active(u) {
    return u?.armour === 6 && u.side === 'friendly' && u.pos && !u.dead &&
      !u.civilian && !u.isVehicle && !u.extracted && !u.boarded && !u.away &&
      !u.transit && !u.indoors && u.alive !== false
  }

  // In low light, tell the game which patches of terrain to reveal.
  // Each row gives a wearer's position and how far they can see with
  // night vision. The rest of the squad keeps its usual sight settings.
  function sight(game) {
    if (!game?.squad || visibility(game) > .985) return null
    const radius = range * visibility(game,true)
    return game.squad.filter(active).map(u=>[u.pos.x,u.pos.z,radius,true,'nvg'])
  }

  // 4. Thermal spotting
  // Each mission keeps a list of enemies Nightfall has spotted. Each entry
  // holds the glow you see on screen and the time it should disappear.
  const scans = new WeakMap()
  const heat = heatSignatures(T)

  // Remove the glows from the enemy models and forget the old scan times.
  function clearContacts(game) {
    const scan = scans.get(game)
    if (!scan) return
    for (const contact of scan.contacts.values()) contact.glow.removeFromParent()
    scans.delete(game)
  }

  // When a mission starts or a save loads, reapply the squad's gear.
  // The next scan will pick up enemies at their current positions.
  function reset(game) {
    clearContacts(game)
    refresh(game)
  }

  // Thermal spotting reveals individual enemies even in daylight. The
  // surrounding terrain can stay hidden. Guns keep their usual range.
  function thermal(game) {
    const now = game?.time
    if (!Number.isFinite(now) || !game.nav?.los || !game.enemies) return clearContacts(game)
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

    // Scan at most five times per second of game time. Check each wearer
    // separately because one may see around a corner that blocks another.
    if (now-scan.last < .2) return
    scan.last = now
    for (const u of game.squad || []) {
      if (!active(u)) continue
      const {x,z} = u.pos
      for (const t of game.enemies) {
        if (!t?.pos || t.dead || t.alive === false || t.structure || t.civilian ||
            t.side === 'friendly' || t.extracted || t.boarded || t.indoors || t.away) continue
        const {x:tx,z:tz} = t.pos
        // Skip enemies over 55 meters away or behind cover that blocks
        // the wearer's line of sight. The distance check uses squared meters.
        if ((x-tx)**2 + (z-tz)**2 > 55**2 || !game.nav.los(x,z,tx,tz)) continue

        // Spot the enemy for half a second. Keep a longer sighting if a
        // drone or another source has already revealed the same target.
        t.revealedUntil = Math.max(t.revealedUntil || 0, now + .5)

        // Give the heat glow its own half-second timer. Two wearers
        // spotting the same enemy refresh one glow. A drone can't renew it.
        if (!canGlow(t)) continue
        let contact = contacts.get(t)
        if (!contact) {
          contact = {glow:heat(t), until:0}
          contacts.set(t,contact)
        }
        contact.until = now + .5
        contact.glow.userData.strength = 1
      }
    }
  }

  // 5. Mk IV and Mk V firearm upgrades
  // Every upgrade in section 7 needs the Armoury and Fabrication Workshop.
  const needs = 'armory+workshop'

  // Keep the upgraded guns and a way back to the original gun so switching
  // tiers never adds a second bonus on top of the first.
  const variants = new WeakMap()
  const originals = new WeakMap()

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
    if (!mark || u.gunMk < 3 || base.special || base.melee || base.lob || !base.dmg) {
      u.w = base
      return
    }

    // Make one copy per gun and upgrade tier. Dropnauts using the same
    // rifle at the same tier can share that copy.
    let cache = variants.get(base)
    if (!cache) variants.set(base, cache = new Map())
    if (!cache.has(mark)) {
      // The game stops at the Mk III bonus even when you buy Mk IV or V.
      // A 100 damage shot already does 120 at Mk III. To reach 130 at
      // Mk IV, multiply by 130/120. Recoil works the same way.
      const gun = {...base, dmg:base.dmg * mark.dmg / marks[2].dmg,
        recoil:(base.recoil || 0) * mark.recoil / marks[2].recoil}
      originals.set(gun, base)
      cache.set(mark, gun)
    }
    u.w = cache.get(mark)
  }

  // 6. Keeping the squad's gear up to date
  // When a loadout changes, check each friendly Dropnaut's weapon,
  // protection, night vision and visible suit against their current gear.
  function refresh(game) {
    bindCombat()
    for (const u of game?.squad || []) {
      if (!u || u.dead || u.isVehicle || u.civilian || u.side !== 'friendly') continue
      refit(u)
      reinforce(u)
      vision(u)
      dress(u)

      // Without plates, the game normally stops at Hardshell. Compare the
      // suit and plate ratings for each body part and use the higher one.
      if (u.armour === 4 || u.armour === 5 || u.armour === 6) {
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
  api.registerSystem({name:'refits', siteLoaded:reset, liveRestore:reset, aboard:clearContacts, sight,
    update(game) { refresh(game); thermal(game) },
    campaignUpdate(c, dt, game) { refresh(game) }})

  // 7. Upgrade prices and stats
  // Weapon costs are in supply per step. Going from Mk III to Mk V costs
  // 60 + 90. A damage value of 1.3 means 30% more damage than Mk I.
  // A recoil value of .60 means 60% of the original recoil.
  marks.push({name:'Mk IV', cost:60, dmg:1.3, recoil:.60, ap:1, needs},
             {name:'Mk V', cost:90, dmg:1.4, recoil:.50, ap:1, needs})

  // Each suit has a supply price and a starting health value in HP.
  suits.push({name:'Bastion', cost:52, hp:100, needs},
             {name:'Citadel', cost:80, hp:100, needs},
             {name:'Nightfall', cost:200, hp:175, needs})

  // Each row gives protection for four body parts. Keep the rows in the
  // same order as the suits above. Higher ratings mean better protection.
  zones.push({head:5, torso:6, arm:3, leg:3},
             {head:6, torso:7, arm:4, leg:4},
             {head:9, torso:10, arm:7, leg:8})

  // Use the same armor and plate calculation for the viewer and combat.
  if (typeof document !== 'undefined') watchLoadout(combine,plates)
  api.log('Beyond Mk III loaded: Mk IV, Mk V, Bastion, Citadel and Nightfall')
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
    glow.name = 'Nightfall thermal'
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

// 9. The three suits on the battlefield
// Build each suit the first time someone wears it. Each Dropnaut gets
// separate moving pieces, but the squad shares the shapes and materials.
function battlefieldArmor(T) {
  const worn = new WeakMap()
  const models = new Map()
  function buildNightfall() {
    // New pieces go on the upper body until we switch to the leg below.
    const upper = new T.J(), leg = new T.J(), cube = new T.B(1,1,1)
    let root = upper

    // Pick the finishes for the metal plates, dark joints, silver visor,
    // lights and orange markings.
    const steel = color => new T.K({color,metalness:.25,roughness:.58})
    const shell = steel(0x323f49), edge = steel(0x586977), seal = steel(0x141c25)
    const glass = new T.K({color:0xd6e1e8,metalness:.32,roughness:.19,emissive:0x455463})
    const glint = new T.w({color:0xf5fbff}), shine = new T.w({color:0xa0edff})
    const stripe = steel(0xe69338)

    // Each panel is a box. The first three numbers set its position.
    // The next three set width, height and depth. The last two, when
    // supplied, tilt the piece sideways and turn it left or right.
    function panel(mat,x,y,z,w,h,d,roll=0,yaw=0) {
      const part = new T.v(cube,mat)
      part.position.set(x,y,z)
      part.scale.set(w,h,d)
      part.rotation.set(0,yaw,roll)
      root.add(part)
    }

    // Build the helmet from the outside in, then add the silver visor,
    // its reflection and the chin guard.
    panel(shell,0,.714,0,.336,.22,.34)
    panel(edge,0,.827,-.013,.265,.048,.29)
    panel(seal,0,.677,.171,.31,.145,.054)
    panel(shell,0,.755,.182,.35,.035,.073)
    panel(glass,0,.692,.202,.19,.089,.016)
    panel(glint,-.023,.724,.211,.127,.009,.004)
    panel(new T.w({color:0x889dab}),0,.658,.211,.18,.017,.004)
    panel(shell,0,.599,.17,.152,.069,.083)
    panel(seal,0,.594,.214,.086,.02,.01)

    // Start with the dark layer under the chest plates. Flipping the
    // sign from -1 to 1 mirrors the helmet sides, chest and shoulders.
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

    // Add the single shoulder stripe, chest light, belt and buckle.
    panel(stripe,-.281,.481,0,.041,.176,.252,.24)
    panel(shine,.113,.418,.213,.073,.014,.008,.14)
    panel(seal,0,.069,0,.438,.143,.311)
    panel(edge,0,.091,.163,.124,.078,.032)

    // Build one armored leg from hip to boot. The hip is the starting
    // point, so a negative y places a piece below the hip.
    root = leg
    panel(seal,0,-.391,0,.183,.764,.195)
    panel(shell,0,-.186,0,.196,.304,.227)
    panel(edge,0,-.188,.115,.148,.236,.029)
    panel(shell,0,-.198,.134,.121,.208,.014)

    // Fit the knee guard and orange stripe below the thigh plates.
    panel(edge,0,-.397,.046,.196,.141,.19)
    panel(shell,0,-.397,.143,.151,.101,.041)
    panel(stripe,0,-.372,.165,.074,.015,.009)

    // Finish the shin plates, boot and toe cap.
    panel(shell,0,-.596,0,.183,.245,.211)
    panel(edge,0,-.578,.11,.139,.196,.035)
    panel(seal,0,-.758,.043,.195,.128,.282)
    panel(shell,0,-.748,.137,.192,.083,.122)
    return {upper,leg}
  }

  // The same Dropnaut can change suits without changing body parts.
  // Check both the suit number and the three attachment points.
  return u => {
    const id = u.armour
    const upper = (id === 4 || id === 5 || id === 6) && u.body?.upper
    const old = worn.get(u)
    if (old && old.id === id && upper && old.upper.parent === upper &&
        old.left?.parent === (u.body.legL ?? undefined) &&
        old.right?.parent === (u.body.legR ?? undefined)) return
    if (old) {
      for (const piece of [old.upper,old.left,old.right]) piece?.removeFromParent()
      worn.delete(u)
    }

    // Match the upper body's lean and attach each leg guard to the
    // corresponding leg so it follows the Dropnaut's stride.
    if (!upper || !T) return
    if (!models.has(id)) models.set(id,id === 6 ? buildNightfall() : buildFieldArmor(T,id))
    const model = models.get(id)
    const suit = model.upper.clone()
    suit.rotation.x = u.body.hunch || 0
    upper.add(suit)
    function greave(parent) {
      if (!parent) return
      const piece = model.leg.clone()
      parent.add(piece)
      return piece
    }
    worn.set(u,{id,upper:suit,left:greave(u.body.legL),right:greave(u.body.legR)})
  }
}

// Bastion and Citadel use the exact colors from the loadout portraits.
// The measurements below are in meters. The front of the suit faces +z.
function buildFieldArmor(T,id) {
  const heavy = id === 5
  const name = heavy ? 'Citadel' : 'Bastion'
  const {plate,rim,light,dark} = fieldColors(id)
  const metal = new T.K({vertexColors:true,metalness:.16,roughness:.62})
  const glass = new T.w({vertexColors:true})

  // A leg or torso can have dozens of panels. Join them into two pieces
  // for the game to draw, one for metal and one for the lit markings.
  let solid = [], lit = []
  function finish(part) {
    const group = new T.J()
    group.name = name+' '+part
    for (const [faces,material] of [[solid,metal],[lit,glass]]) {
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
      group.add(mesh)
    }
    solid = []
    lit = []
    return group
  }

  // Each plate starts as a box. Cut trims the corners. Taper makes the
  // top narrower, giving helmets and shoulders a sloping outer edge.
  function panel(tint,x,y,z,width,height,depth,cut=0,taper=0) {
    const faces = tint === light ? lit : solid
    const color = new T.C(tint)
    function ring(level,inset) {
      const w=width/2-inset, d=depth/2-inset
      const k=Math.min(cut,w*.9,d*.9)
      const corners=k ? [[-w+k,d],[w-k,d],[w,d-k],[w,-d+k],
                         [w-k,-d],[-w+k,-d],[-w,-d+k],[-w,d-k]]
                      : [[-w,d],[w,d],[w,-d],[-w,-d]]
      return corners.map(([dx,dz])=>[x+dx,y+level,z+dz])
    }
    const bottom=ring(-height/2,0), top=ring(height/2,taper)
    // Join the two outlines, then close the top and bottom.
    for (let i=0;i<top.length;i++) {
      const j=(i+1)%top.length
      faces.push([color,bottom[i],bottom[j],top[j]],[color,bottom[i],top[j],top[i]])
      if (i>0 && j!==0) faces.push([color,top[0],top[i],top[j]],[color,bottom[0],bottom[j],bottom[i]])
    }
  }

  // Bastion has a low, rounded crown and a recessed amber slit.
  // Citadel's wider blue visor reaches the armored sides of the helmet.
  const helmet = heavy ? .37 : .35
  panel(dark,0,.661,.01,helmet,.195,.35,.048)
  panel(plate,0,.781,0,helmet+.018,.122,.394,heavy ? .035 : .061,heavy ? .018 : .036)
  panel(rim,0,.835,-.012,heavy ? .28 : .236,.042,.29,.034,.014)
  panel(plate,0,.855,-.016,heavy ? .219 : .17,.013,.23,.022)
  panel(rim,0,.736,.182,helmet,.027,.052,.016)
  panel(dark,0,.686,.183,helmet-.016,.084,.041,.018)
  panel(light,0,.689,.206,heavy ? .315 : .232,heavy ? .043 : .038,.014,.005)
  panel(plate,0,.606,.163,.225,.079,.082,.021)
  panel(dark,0,.615,.206,.125,.029,.012)
  panel(plate,0,.675,-.155,helmet-.027,.11,.079,.024)
  panel(rim,0,.695,-.196,heavy ? .216 : .144,.023,.01)
  panel(dark,0,.538,0,.259,.11,.253,.055)

  // The gray chest insert sits between the two shoulder straps. Keep it
  // close to the body so the Dropnaut can still hold a rifle in front.
  panel(plate,0,.332,.005,.468,.343,.336,.036)
  panel(rim,0,.488,.151,.345,.027,.072,.012)
  panel(dark,0,.331,.17,.31,.241,.035,.012)
  // Leave the strip above the insert clear for the unit's own insignia.
  panel('#80898b',0,.326,.19,.277,.181,.034,.012)
  panel('#9ba4a6',0,.408,.208,.256,.013,.005)

  // Wrap the back plate around the pack. Its top lip and signal strip
  // help identify the wearer from the usual overhead camera angle.
  panel(dark,0,.308,-.245,.372,.398,.203,.028)
  panel(plate,0,.317,-.259,.347,.36,.205,.031)
  panel(rim,0,.483,-.264,.356,.069,.215,.028,.012)
  panel(plate,0,.511,-.263,.284,.033,.159,.018)
  panel(light,0,.446,-.369,heavy ? .225 : .14,.02,.009)
  for (const y of [.255,.301,.347]) panel(dark,0,y,-.363,.187,.016,.009)

  // A dark waist under the belt covers the joint when the torso turns.
  panel(dark,0,.039,0,.419,.219,.302,.046)
  panel(plate,0,.087,0,.445,.098,.336,.04)
  panel(rim,0,.09,.171,.128,.071,.025)
  panel(dark,0,.09,.186,.088,.036,.01)

  // Mirror the cheek guards, straps and shoulder pads. Citadel has a
  // second layer under its broad caps. Bastion's caps slope inwards.
  for (const side of [-1,1]) {
    panel(plate,side*helmet/2,.673,0,.031,.116,.164,.012)
    panel(rim,side*(helmet/2+.017),.673,0,.012,.065,.084,.004)
    panel(rim,side*.177,.355,.177,.026,.236,.026,.006)
    panel(rim,side*.177,.364,-.16,.026,.227,.027,.006)
    const x=side*(heavy ? .306 : .282), span=heavy ? .216 : .169
    if (heavy) panel(plate,x,.392,.014,.206,.102,.247,.032)
    panel(dark,x,.458,.012,span+.014,.159,.299,.038)
    panel(plate,x,.49,.012,span,.174,.315,.033)
    panel(rim,x,.571,.012,span+.006,.046,.322,.032,heavy ? .008 : .019)
    panel(plate,x,.596,.012,span-.052,.028,.248,.023,.009)
    panel(light,x,.473,.173,.082,.022,.012)
    panel(light,x,.473,-.149,.082,.022,.012)
    panel(light,x+side*(span/2+.009),.472,.012,.009,.021,.085)
  }
  const upper=finish('upper')

  // Leg measurements start at the hip. Leave the original boots exposed
  // and put the light inside a raised frame on each knee.
  const width=heavy ? .185 : .169
  panel(dark,0,-.403,-.006,width-.005,.713,.204,.02)
  panel(plate,0,-.211,.003,width,.292,.218,.024)
  panel(rim,0,-.097,.005,width+.004,.031,.225,.021)
  panel(dark,0,-.397,.014,width+.011,.16,.266,.028)
  panel(rim,0,-.397,.127,width,.124,.066,.018)
  panel(plate,0,-.397,.159,width-.04,.081,.02,.007)
  panel(light,0,-.387,.172,.092,.019,.009)
  panel(plate,0,-.588,-.005,width-.009,.24,.212,.022)
  panel(rim,0,-.58,.103,.055,.16,.026,.011)
  return {upper,leg:finish('leg')}
}

// 10. Updating the loadout screen
// The game draws Hardshell for anything above its original armor limit.
// Read the actual suit from the preview so trying on gear, applying it
// and switching to another Dropnaut all show the right protection.
function watchLoadout(combine,plates) {
  const selector = 'canvas[data-lo-doll][data-drawn]'
  const watched = new WeakSet()
  function ratings(well) {
    // The portrait label lists the suit third and the plates fifth.
    // A leading q means this Dropnaut uses the squad's choice of plates.
    const doll = well.querySelector(selector)
    if (!doll) return
    const parts = doll.dataset.loDoll.split(':')
    const suit = Number(parts[2])
    if (![4,5,6].includes(suit)) return
    const kit = Number(parts[4]?.replace(/^q/,''))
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
    const suit = Number(c.dataset.loDoll.split(':')[2])
    if (![4,5,6].includes(suit)) return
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
    if (suit === 6) paintNightfall(c.getContext('2d'))
    else paintPlates(c.getContext('2d'),suit)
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
  return suit === 5
    ? {plate:'#374960',rim:'#7f94ab',light:'#7bd1ee',dark:'#1b252b'}
    : {plate:'#53594b',rim:'#93947b',light:'#edac5c',dark:'#1b252b'}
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

// Nightfall covers the whole body, including the boots and silver visor.
// The loadout picture is made of colored rectangles. Leave room across
// the middle for the weapon the game already drew.
export function paintNightfall(ctx) {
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
