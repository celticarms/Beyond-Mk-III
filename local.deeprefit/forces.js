import {augmentationPanel, advance, book, lost, patient, record} from './augmentation.js'

// Special Forces is a roster inside the existing squad. The same Dropnaut
// keeps their name, injuries, equipment, role and place in the drop party.
// The game still handles purchases and deployment.
const prefix = 'local.deeprefit:'
const profiles = [
  // Weapon ID, model, Standard damage, Enhanced damage, field kit, armor slot.
  ['plasmaRifle', 'Corona', 50, 70, 'Assault', 6],
  ['railgun', 'Lancer', 150, 250, 'Anti-armor', 7],
  ['minigun', 'Tempest', 24, 45, 'Support', 7],
  ['heavySniper', 'Longwatch', 145, 200, 'Overwatch', 6]
]
const modes = ['standard','enhanced']
const escape = text => String(text).replace(/[&<>"']/g, ch =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch])

function ready(game,u) {
  if (game.medbay?.includes(u) || u.downed) return 'Recovering'
  if (u.away || u.transit || u.inbound) return 'Away'
  if (!u.extracted) return 'Deployed'
  return ''
}
const members = game => (game.squad || []).filter(u => u && !u.dead && !u.civilian &&
  !u.isVehicle && u.side === 'friendly' && Number.isSafeInteger(u.id))
const training = c => Object.values(c.ship?.hub?.slots || {}).some(s =>
  s?.type === 'training' && s.state === 'built')

export function specialForces(api, guns, suits, loadEditor, refit, changed, disabled=new Set()) {
  // The game calls this initializer for new campaigns AND old saves that
  // lack our field. Only the second group receives a campaignLoaded event.
  // Track that difference without adding temporary flags to the save.
  const fresh = new WeakSet()
  const key = api.registerCampaignField('forces', c => {
    fresh.add(c)
    return {mode:'standard', roster:[]}
  })
  const issue = api.getTable('GUNS')
  const info = api.getTable('WINFO')
  const bay = augmentationPanel(api,escape)
  // A downed operator can recover. Only a confirmed death loses upgrades.
  api.on?.('unitKilled',(u,from,game)=>{
    if(game?.squad?.includes(u)) lost(game,game.campaign?.[key],u)
  })

  // A guest sends a short list of soldier IDs and status flags. It leaves
  // out the soldier's side and the medbay. Keep the full game from our
  // own game hooks so the host can check the actual soldier on arrival.
  let activeGame
  function sync(c, game) {
    if (c && game?.campaign === c) activeGame = game
    applyDamage(c)
  }

  // WDEF feeds the combat table and the equipment cards. Change only the
  // four damage numbers. Switching modes never reloads a gun or charges
  // supply, and leaves the original game weapons alone.
  let applied = 'enhanced'
  function applyDamage(c, game) {
    const mode = c?.[key]?.mode
    if (!modes.includes(mode) || mode === applied) return
    const patch = {}
    for (const [name,,standard,enhanced] of profiles) {
      patch[prefix+name] = {dmg:mode === 'standard' ? standard : enhanced}
    }
    api.patchTable({table:'WDEF',patch})
    applied = mode
    changed(game)
  }
  function loaded(c) {
    if (fresh.delete(c)) c[key].mode = 'enhanced'
    sync(c)
  }

  // Send orders through the host in multiplayer. Validate the ID and current
  // ship status again on receipt in case the soldier has since deployed.
  const order = api.registerOrder('forces', (caller,action,value,code,revision) => {
    const game = activeGame
    const c = game?.campaign, state = c?.[key]
    if (!state || caller?.campaign !== c) return 'Campaign unavailable'
    if (action === 'balance') {
      if (!modes.includes(value)) return 'Unknown damage option'
      state.mode = value
      applyDamage(c,game)
      return null
    }
    // Only accept a selection that was in the caller's squad. Recheck
    // eligibility using the host's current roster and medical records.
    if (!Number.isSafeInteger(value) || !Array.isArray(caller.squad) ||
        !caller.squad.some(s => s?.id === value)) return 'Soldier unavailable'
    const u = members(game).find(s => s.id === value)
    if (!u || ready(game,u) || patient(state,value)) return 'Soldier unavailable'
    if (action === 'augment') return book(game,state,u,code,revision,bay.topics)
    if (action === 'train') {
      if (!training(c)) return 'Build a Training Hall first'
      if (!state.roster.includes(value)) state.roster.push(value)
    } else if (action === 'return') {
      state.roster = state.roster.filter(id => id !== value)
    } else return 'Unknown roster order'
    return null
  })

  // Open a draft in the real editor. Picking a kit here must never buy it.
  // Leave the existing mark and other slots in the draft so the player sees
  // the full refit price before pressing Apply. Undo a partial selection if
  // either piece needs a room or research the ship doesn't have yet.
  async function preview(game,uid,kit) {
    try {
      const editor = await loadEditor()
      const u = members(game).find(s => s.id === uid)
      const c = game.campaign
      if (!u || ready(game,u) || patient(c[key],uid) || !c[key].roster.includes(uid)) return 'Soldier unavailable'
      if (!editor?.openLoadout || !editor.loadoutOpen || !editor.act) throw Error('Missing editor')
      const ctl = editor.openLoadout(game,{uid})
      const panel = editor.loadoutOpen()
      if (!ctl || panel?.st?.uid !== uid || panel.ctl !== ctl) throw Error('Wrong soldier')
      // The editor gives a new weapon its base stats. While paused there
      // is no game tick to restore Mk IV/V. Run after the editor's Apply
      // handler so the bonus is already in place when the player resumes.
      // Apply to role can change more than one weapon at once.
      // Read the button before the editor redraws it, then wait until the
      // purchase has finished before checking each soldier's current gear.
      ctl.bodyEl?.addEventListener('click', event => {
        const act = event.target.closest('[data-lo-act]')?.dataset.loAct
        if (act === 'apply' || act === 'applyAll') {
          setTimeout(() => { for (const soldier of members(game)) refit(soldier) },0)
        }
      },true)
      if (!kit) return
      const row = profiles.find(p => p[0] === kit)
      if (!row || !issue[prefix+kit]?.roles?.includes(u.role)) return 'Role cannot carry this weapon'
      const st = panel.st, before = {...st.draft}
      for (const [slot,value] of [['weapon',prefix+kit],['armour',row[5]]]) {
        editor.act(st,c,game,{t:'pick',v:slot+'|'+value})
        if (st.draft[slot] !== value) {
          st.draft = before
          st.msg ||= {bad:true,t:'Kit unavailable. Check ship facilities and research.'}
          break
        }
      }
      panel.render()
    } catch (error) {
      api.warn('Loadout preview unavailable',String(error))
      return 'Open Loadout from the Dropnauts tab'
    }
  }

  // The ship panel is redrawn often. Use the native button classes and
  // replace each click handler instead of adding another on every redraw.
  function tabs(game) {
    const c = game?.campaign, state = c?.[key]
    if (!state || !c.ship) return []
    const isOperator = u => state.roster.includes(u.id)
    function card(u) {
      const status = patient(state,u.id)?'In treatment':ready(game,u), assigned = isOperator(u)
      const able = !status && (assigned || training(c))
      const weapon = info[u.weaponKey]?.model || u.weaponKey || 'Unarmed'
      const armor = suits[u.armour]?.name || 'Standard'
      const kits = assigned && !status ? profiles.filter(([id]) =>
        issue[prefix+id]?.roles?.includes(u.role)).map(([id,name,,,title,slot]) =>
        `<button type="button" class="ui-chip" data-bm-kit="${id}">${title} · ${name} + ${slot===6?'Specter':'Atlas'}</button>`).join('') : ''
      return `<article data-bm-id="${u.id}" style="border-top:1px solid #455663;padding:10px 0">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <strong style="flex:1;overflow-wrap:anywhere">${escape(u.name || 'Dropnaut '+u.id)}</strong>
          <span style="text-transform:capitalize">${escape(u.role)}</span>
          ${status ? '<span>'+status+'</span>' : able ?
            '<button type="button" class="ui-chip" data-bm-order="'+(assigned?'return':'train')+'">'+(assigned?'Stand down':'Train')+'</button>' : ''}
        </div>
        <div style="opacity:.84;margin:4px 0">${escape(armor)} · ${escape(weapon)} · Mk ${['I','II','III','IV','V'][u.gunMk||0] || '–'}</div>
        ${bay.summary(state,u)}
        ${assigned && !status ? '<div style="display:flex;gap:5px;flex-wrap:wrap"><button type="button" class="ui-chip" data-bm-kit="">Loadout</button>'+
          (state.augments?.job?'':bay.button(u.id))+kits+'</div>'+bay.details(game,state,u) : ''}
      </article>`
    }
    function html() {
      const all = members(game), team = all.filter(isOperator)
      const recruits = all.filter(u=>!isOperator(u))
      const standard = state.mode === 'standard'
      const choices = modes.map(m => `<button class="ui-chip${state.mode===m?' is-on':''}" type="button" data-bm-mode="${m}" aria-pressed="${state.mode===m}">${m==='standard'?'Standard':'Enhanced'}</button>`).join('')
      return `<section data-bm-forces style="padding:10px;line-height:1.4">
        ${disabled.size ? '<div role="status" style="color:#ffd48b;margin-bottom:8px"><strong>Unavailable on this build</strong><br>'+[...disabled].map(escape).join(' · ')+'</div>' : ''}
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><strong style="flex:1">Weapon damage</strong>${choices}</div>
        <p style="margin:6px 0">Campaign-wide · ${standard?'Reduced damage':'Original 0.7.7 damage'} · Supply costs unchanged</p>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 18px">
          ${profiles.map(([id,name])=>`<div>${name} <b style="float:right;color:#8ee2e1">${guns[prefix+id].dmg}</b></div>`).join('')}
        </div>
        ${bay.status(game,state)}
        <p style="margin:14px 0 5px"><strong>Special Forces · ${team.length}</strong></p>
        <p style="margin:4px 0 8px">Use Apply in Loadout to purchase a kit. Standing down keeps gear and augmentations.</p>
        ${team.map(card).join('') || '<div>No operators assigned.</div>'}
        <p style="margin:14px 0 5px"><strong>Regulars · ${recruits.length}</strong></p>
        <p style="margin:4px 0 8px">${training(c)?'Train a soldier aboard the ship to join Special Forces. Training is free.':'Research Combat Training and build a Training Hall to train operators.'}</p>
        ${recruits.map(card).join('')}
      </section>`
    }
    function bind(view,root) {
      const panel = root.querySelector('[data-bm-forces]')
      if (!panel) return
      panel.onclick = async event => {
        const b = event.target.closest('button')
        if (!b || !panel.contains(b)) return
        event.stopPropagation()
        const uid = Number(b.closest('[data-bm-id]')?.dataset.bmId)
        const {bmMode,bmKit,bmOrder,bmAug} = b.dataset
        const error = bmAug ? bay.click(game,state,uid,bmAug,order) :
          bmKit!==undefined ? await preview(game,uid,bmKit) :
          bmMode ? order(game,'balance',bmMode) : order(game,bmOrder,uid)
        if (error) game.alert?.(error,'warn',4)
        if (bmKit===undefined) view.d?.updatePanel?.()
      }
    }
    return [{key:prefix+'forces',label:'Special Forces',group:'personnel',
      order:2,icon:'user',html,bind}]
  }
  return {tabs,loaded,sync,
    medical(u) { return record(activeGame?.campaign?.[key],u.id) },
    tick(game,dt) {
      const state=game?.campaign?.[key]
      if(state?.augments)advance(game,state,dt)
    },
    death(game,u) { lost(game,game?.campaign?.[key],u) }
  }
}
