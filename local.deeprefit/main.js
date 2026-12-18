// Beyond Mk III adds two weapon upgrades and three suits to the loadout menu.
// Dropnauts stops applying weapon bonuses at Mk III, so this script also
// makes sure the higher marks work when a Dropnaut fires.
//
// Use the equipment lists and 3D tools the game already loaded. The game
// saves your gear choices as usual. Its original files stay untouched.
export default async function setup(api) {
  const url = performance.getEntriesByType('resource').map(r => r.name)
    .find(name => /\/assets\/boot-[\w-]+\.js$/.test(name))
  const core = await import(url || new URL('./assets/boot-DDGX5QbZ.js', document.baseURI).href)
  install(api, core, await import(new URL('./assets/three-DNGhLaq4.js', document.baseURI).href))
}

export function install(api, {eq: marks, er: suits, f9: zones, f2: combine, et: plates, eT: guns, IV: range, IS: visibility, oK: combat}, T) {
  // The game uses numbers to tell suits and weapon marks apart. Stop if
  // an update or another mod has changed the lists we rely on.
  if (![marks,suits,zones,plates].every(Array.isArray) ||
      marks.length !== 3 || marks[2].dmg !== 1.2 || marks[2].recoil !== .7 ||
      suits.length !== 4 || suits[3].cost !== 32 || zones.length !== 4 ||
      zones[3].torso !== 5 || typeof combine !== 'function' || !guns?.rifle ||
      [marks,suits,zones].some(a => !Object.isExtensible(a))) {
    throw Error('Beyond Mk III needs the original Dropnauts 0.1.0 equipment tables')
  }
  const dress = nightfall(T)
  const protectedUnits = new WeakMap()
  // Here, u means one unit. Armor 4 is Bastion, 5 is Citadel and 6 is Nightfall.
  const wearing = u => u?.side === 'friendly' && u.armour === 6 && !u.isVehicle && !u.civilian
  // The game loads its damage rules when combat starts. Wait until they're
  // ready and add Nightfall's protection once so the bonus can't stack.
  const wrapped = new WeakSet()
  function bindCombat() {
    const absorb = combat?.absorb
    if (typeof absorb !== 'function' || wrapped.has(absorb)) return
    function reinforced(u,amount,attacker,game,hit) {
      // Let the game check armor and deflection first. If 10 points of damage
      // get through, the wearer takes 4 from a blast or 6 from other hits.
      // Damage from ongoing bleeding passes through unchanged.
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
      Object.defineProperty(u,key,{configurable:true,enumerable:desc.enumerable,
        get() { return value },
        set(next) {
          value = next > value && wearing(u) ? value + (next-value)*factor : next
        }})
    }
    protectedUnits.set(u,fields)
  }
  const optics = new WeakMap()
  // Remember whether the Dropnaut already had night vision so changing
  // out of Nightfall restores their previous setting.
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
  // Nightfall's sensors work only while the wearer is deployed outdoors.
  function active(u) {
    return u?.armour === 6 && u.side === 'friendly' && u.pos && !u.dead &&
      !u.civilian && !u.isVehicle && !u.extracted && !u.boarded && !u.away &&
      !u.transit && !u.indoors && u.alive !== false
  }
  // In low light, use the game's night vision rules to show more terrain
  // around each wearer. The squad's night vision setting stays as it was.
  function sight(game) {
    if (!game?.squad || visibility(game) > .985) return null
    const radius = range * visibility(game,true)
    return game.squad.filter(active).map(u=>[u.pos.x,u.pos.z,radius,true,'nvg'])
  }
  const scans = new WeakMap()
  const heat = heatSignatures(T)
  function clearContacts(game) {
    const scan = scans.get(game)
    if (!scan) return
    for (const contact of scan.contacts.values()) contact.glow.removeFromParent()
    scans.delete(game)
  }
  function reset(game) {
    clearContacts(game)
    refresh(game)
  }
  // Thermal spotting reveals individual enemies to the squad, even in daylight.
  // The surrounding terrain can stay hidden. Guns still have their usual range.
  function thermal(game) {
    const now = game?.time
    if (!Number.isFinite(now) || !game.nav?.los || !game.enemies) return clearContacts(game)
    let scan = scans.get(game)
    if (!scan || scan.site !== game.site || now < scan.last) {
      clearContacts(game)
      scan = {site:game.site, last:-Infinity, contacts:new Map()}
      scans.set(game,scan)
    }
    const {contacts} = scan
    // A gunshot or a drone can also reveal enemies. Only light up targets
    // that a Nightfall wearer has actually spotted.
    for (const [target,contact] of contacts) {
      if (now >= contact.until || !canGlow(target) || contact.glow.parent !== target.mesh) {
        contact.glow.removeFromParent()
        contacts.delete(target)
      } else {
        // Fade gently as the last scan wears off.
        contact.glow.userData.strength = Math.min(1,(contact.until-now)/.2)
      }
    }
    // Leave at least 0.2 seconds of game time between scans.
    if (now-scan.last < .2) return
    scan.last = now
    for (const u of game.squad || []) {
      if (!active(u)) continue
      const {x,z} = u.pos
      for (const t of game.enemies) {
        if (!t?.pos || t.dead || t.alive === false || t.structure || t.civilian ||
            t.side === 'friendly' || t.extracted || t.boarded || t.indoors || t.away) continue
        const {x:tx,z:tz} = t.pos
        // The target must be within 55 meters and in clear line of sight.
        // Each scan keeps the enemy visible for half a second, or longer
        // if something else, like a drone mast, already spotted them.
        if ((x-tx)**2 + (z-tz)**2 > 55**2 || !game.nav.los(x,z,tx,tz)) continue
        t.revealedUntil = Math.max(t.revealedUntil || 0, now + .5)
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
  const needs = 'armory+workshop'
  const variants = new WeakMap()
  const originals = new WeakMap()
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
    let cache = variants.get(base)
    if (!cache) variants.set(base, cache = new Map())
    if (!cache.has(mark)) {
      // Combat already gives Mk III its bonus. For example, a shot worth
      // 100 damage at Mk I becomes 120 at Mk III. Mk IV should reach 130,
      // so multiply by 130/120. Use the same approach for recoil.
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
      // Without plates, the game normally stops at Hardshell. Compare the
      // suit and plate ratings for each body part and use the higher one.
      if (u.armour === 4 || u.armour === 5 || u.armour === 6) {
        const kit = plates[u.plateKit] ? u.plateKit : 0
        const current = combine(u.armour, kit)
        if (!assigned.has(u)) {
          // Save the equipment choices and work out protection again on load.
          // That way, taking a suit off also removes its protection.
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

  // Recheck gear when a mission starts, a save loads or the squad changes
  // equipment. Run thermal scans during tactical play.
  api.registerSystem({name:'refits', siteLoaded:reset, liveRestore:reset, aboard:clearContacts, sight,
    update(game) { refresh(game); thermal(game) },
    campaignUpdate(c, dt, game) { refresh(game) }})
  // Each weapon price is the supply cost for one step up. Damage and recoil
  // are relative to Mk I. For example, .60 means 60% of the original recoil.
  marks.push({name:'Mk IV', cost:60, dmg:1.3, recoil:.60, ap:1, needs},
             {name:'Mk V', cost:90, dmg:1.4, recoil:.50, ap:1, needs})
  suits.push({name:'Bastion', cost:52, hp:100, needs},
             {name:'Citadel', cost:80, hp:100, needs},
             {name:'Nightfall', cost:200, hp:175, needs})
  // These protection ratings follow the suit order above. Higher is better.
  zones.push({head:5, torso:6, arm:3, leg:3},
             {head:6, torso:7, arm:4, leg:4},
             {head:9, torso:10, arm:7, leg:8})
  if (typeof document !== 'undefined') watchLoadout(zones[6])
  api.log('Beyond Mk III loaded: Mk IV, Mk V, Bastion, Citadel and Nightfall')
}

// The glow follows the enemy model. When the game hides a model, it also
// hides the glow. Skip people who are neutral, indoors or riding in a vehicle.
function canGlow(t) {
  return t.side === 'hostile' && !t.dead && t.alive !== false && !t.civilian &&
    !t.neutral && !t.calm && !t.structure && !t.indoors && !t.away &&
    !t.extracted && !t.boarded && !t.mounted && t.mesh?.isObject3D
}

// Draw a warm orange edge close to the target and let it cool to blue.
// The game draws solid objects first, so the target and nearby cover hide
// the parts of the glow behind them. All targets share one drawing recipe.
function heatSignatures(T) {
  let plane, material
  function build() {
    plane = new T.a2(1,1)
    material = new T.ac({
      transparent:true, depthTest:true, depthWrite:false, toneMapped:false,
      uniforms:{strength:{value:1}},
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
  return target => {
    if (!material) build()
    const glow = new T.v(plane,material)
    glow.name = 'Nightfall thermal'
    glow.userData.noInstance = true
    glow.raycast = () => {}
    // Size the glow to the hull on vehicles and to the body on foot.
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
    glow.onBeforeRender = () => {
      material.uniforms.strength.value = glow.userData.strength
      material.uniformsNeedUpdate = true
    }
    target.mesh.add(glow)
    return glow
  }
}

// Nightfall's appearance on the battlefield. Build one suit and give each
// wearer a copy that moves with their upper body and legs.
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
    // Each panel is a box. Choose its finish, position, size and angle.
    function panel(mat,x,y,z,w,h,d,roll=0,yaw=0) {
      const part = new T.v(cube,mat)
      part.position.set(x,y,z)
      part.scale.set(w,h,d)
      part.rotation.set(0,yaw,roll)
      root.add(part)
    }
    // Helmet, visor and chin guard.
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
    // Repeat the side panels on the left and right of the helmet and chest.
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
    // Build one armored leg from hip to boot. The hip is the starting
    // point, so a negative y places a piece below the hip.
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
  // Remove the old pieces if the wearer changes suits or the game redraws
  // their body. This keeps two copies from appearing on the same Dropnaut.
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

// The loadout screen normally shows Hardshell for higher armor tiers.
// When Nightfall is selected, draw its suit and show its four armor ratings.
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
  // The game redraws the preview when you switch gear. Update it each time.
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

// Draw the small loadout portrait with colored rectangles. Leave room
// across the middle for the weapon the game already drew.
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
  // Draw the same shoulder, arm and leg on each side of the portrait.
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
