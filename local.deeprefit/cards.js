// Dropnauts 27560714 still caps its weapon cards at Mk III. These functions
// correct the text in the loadout and dossier. They never change the soldier,
// a weapon, a saved mark or the amount of damage a shot does.
export function installCards(guns, marks, info, getGame, implantFor) {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return

  // Use the same damage, recoil and weight inputs as the game's weapon card.
  // Start from the base gun, since the soldier's copy already has a bonus.
  function stats(key, mk, stable) {
    const gun = guns[key], mark = marks[mk], card = info?.[key]
    if (!mark || !card || !gun?.dmg || !gun.cls || gun.special || gun.melee || gun.lob) return
    const damage = gun.dmg * mark.dmg
    const pellets = gun.pellets || 1
    const recoil = (gun.recoil ?? .12) * mark.recoil * (stable ? .85 : 1)
    const handling = 100 - 80*recoil + 10*((gun.recover ?? 1.5)-1.5) - 3*(card.kg || 0)
    return {
      name:mark.name, model:card.model, upgraded:mk === 3 || mk === 4, stable,
      dmg:Math.round(damage*pellets), head:Math.round(damage*pellets*4), limb:Math.round(damage*pellets*.6),
      meter:gun.blast || gun.shell?.[0] ? 60 + (gun.blastR || gun.shell?.[1] || 0)*10 : Math.round(damage*pellets),
      label:pellets > 1 ? Math.round(damage)+'×'+pellets : String(Math.round(damage*100)/100),
      handling:Math.round(Math.max(5,Math.min(100,handling)))
    }
  }

  // When comparing two marks of the same weapon, the game can show an
  // equals sign even when damage increased. Keep its arrows and colors.
  function arrow(value, old) {
    if (value > old) return ['wi-up','▲','Better']
    if (value < old) return ['wi-dn','▼','Worse']
    return ['wi-eq','–','Same']
  }

  // A blast weapon's meter and comparison icon measure its blast radius.
  // Its direct hit still uses the ordinary damage number.
  const score = (row,key) => key === 'dmg' ? row.meter : row.handling

  function bar(panel, key, row, old) {
    const line = panel.querySelector('.wi-bar[data-k="'+key+'"]')
    const value = line?.querySelector('b')?.firstChild
    if (value?.nodeType !== 3) return
    const label = key === 'dmg' ? row.label : String(row.handling)
    // Stabilizer affects handling at every tier. Keep the game's own
    // rounding for damage on Mk I through III.
    const adjust = row.upgraded || (row.stable && key==='handling')
    if (adjust && value.data !== label) value.data = label
    const max = key === 'dmg' ? 130 : 100
    const meter = line.querySelector('.ui-meter')
    const fill = Math.min(1,score(row,key)/max).toFixed(3)
    if (adjust && meter && meter.style.getPropertyValue('--v') !== fill) meter.style.setProperty('--v',fill)
    const icon = line.querySelector('b i')
    if (old && icon) {
      const [style, text, title] = arrow(score(row,key),score(old,key))
      if (icon.className === style) return
      icon.className = style
      icon.textContent = text
      icon.setAttribute('aria-label',title)
    }
  }

  // Hover text is stored as a separate card on the weapon's name. Keep
  // the game's translations, icons and descriptions. Only the numeric
  // fields and the tier inside this specific weapon's tooltip can change.
  function tip(name, row, old) {
    const source = name?.dataset.tipHtml
    if (!source?.includes('class="wi-tip__grid"')) return
    const template = document.createElement('template')
    template.innerHTML = source
    const title = template.content.querySelector('.wi-tip h4')
    if (!title?.textContent.includes(row.model)) return
    const cells = template.content.querySelectorAll('.wi-tip__grid > dd')
    if (cells.length < 8) return
    const mark = title.querySelector('small')
    if (mark && row.upgraded) mark.textContent = row.name
    for (const [index,key] of [[0,'dmg'],[6,'handling']]) {
      const cell = cells[index]
      if (cell.firstChild?.nodeType !== 3) continue
      if (row.upgraded || (row.stable && key==='handling')) cell.firstChild.data = key === 'dmg' ? row.label : String(row.handling)
      const icon = cell.querySelector('i')
      if (old && icon) {
        const [style,text,title] = arrow(score(row,key),score(old,key))
        if (icon.className !== style) {
          icon.className = style
          icon.textContent = text
          icon.setAttribute('aria-label',title)
        }
      }
    }
    const zones = cells[cells.length-2]
    if (row.upgraded && /^\d+ \/ \d+$/.test(zones.textContent)) zones.textContent = row.head+' / '+row.limb
    if (template.innerHTML !== source) name.dataset.tipHtml = template.innerHTML
  }

  function card(panel, row, old) {
    const model = panel?.querySelector('.wi-head > b')
    if (!row || model?.textContent !== row.model || (!row.upgraded && !old?.upgraded && !row.stable)) return
    const title = panel.querySelector('.wi-head > span')
    if (title && row.upgraded) {
      const next = title.textContent.replace(/Mk (III|IV|V)$/,row.name)
      if (title.textContent !== next) title.textContent = next
    }
    bar(panel,'dmg',row,old)
    bar(panel,'handling',row,old)
    const zones = panel.querySelector('.wi-dl > dd')
    if (zones && row.upgraded) {
      const values = [row.head,row.dmg,row.limb]
      const next = zones.textContent.replace(/\d+/g,()=>values.shift())
      if (!values.length && !next.includes('undefined') && zones.textContent !== next) zones.textContent = next
    }
    tip(model,row,old)
  }

  // The loadout portrait describes the pending purchase. A modded weapon
  // has a colon in its ID, so keep the full ID when reading the mark.
  function redraw(root) {
    const editor = root.matches('.lo')
    const id = editor ? root.querySelector('.lo-crew.is-on')?.dataset.loSoldier :
      root.querySelector('.dz-inv')?.dataset.inv || root.querySelector('[data-portrait]')?.dataset.portrait.slice(1)
    const unit = getGame()?.squad?.find(u=>u && String(u.id) === id)
    const stable = unit && implantFor?.(unit)==='stabilizer'
    const worn = unit && stats(unit.weaponKey,unit.gunMk || 0,stable)
    if (editor) {
      const panel = root.querySelector('.lo-wstats .wi-panel')
      if (!panel) return
      const parts = root.querySelector('[data-lo-doll]')?.dataset.loDoll?.split(':')
      if (!parts || parts.length < 2) return
      const markIndex = /^\d+$/.test(parts[1]) ? 1 : 2
      const key = parts.slice(0,markIndex).join(':')
      const draft = stats(key,Number(parts[markIndex]),stable)
      card(panel,draft,worn)
      return
    }
    if (!worn?.upgraded && !worn?.stable) return
    card(root.querySelector('.dz-fweap .wi-panel'),worn)
    const label = root.querySelector('.dz-wrow__mk')
    if (worn.upgraded && label && label.textContent !== worn.name) label.textContent = worn.name
    tip(root.querySelector('.dz-wrow .wi-name'),worn)
  }

  // Watch just the parts of each screen the game replaces. A single click
  // can update several labels, so redraw each affected screen only once.
  const screen = '.lo.lo-v3,.dz.dz-card,.dz.dz-file'
  const fields = '.lo-wstats,.dz-wrow,.dz-fweap,[data-lo-doll],[data-inv],[data-lo-soldier]'
  const observer = new MutationObserver(records=>{
    const changed = new Set()
    for (const record of records) {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement
      if (target?.closest(fields)) changed.add(target.closest(screen))
      for (const el of record.addedNodes) {
        if (el.nodeType !== 1) continue
        if (el.matches(screen)) changed.add(el)
        else if (el.matches(fields)) changed.add(el.closest(screen))
        else if (el.childElementCount) {
          el.querySelectorAll(screen).forEach(node=>changed.add(node))
          if (el.querySelector(fields)) changed.add(el.closest(screen))
        }
      }
    }
    for (const root of changed) if (root?.isConnected) redraw(root)
  })
  observer.observe(document.documentElement,{childList:true,subtree:true,characterData:true,
    attributes:true,attributeFilter:['data-lo-doll','data-inv','data-tip-html']})
  document.querySelectorAll(screen).forEach(redraw)
}
