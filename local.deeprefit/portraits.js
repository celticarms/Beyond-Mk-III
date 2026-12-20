// These portraits use the same helmet, visor and shoulder colors as the
// armor in Loadout. The picture is 54 pixels wide and 35 high. Each pixel
// covers a 2 by 2 square in a full-size crew card.
const paint = {
  4: ['#262e29','#3c453b','#53594b','#737862','#93947b','#ccd0a7','#edac5c'],
  5: ['#182331','#26354b','#374960','#506883','#7f94ab','#bdd5e0','#7bd1ee'],
  6: ['#18232e','#24313d','#394c5c','#526a7d','#829cae','#c1d9df','#f2a43c'],
  7: ['#1b302a','#334a3e','#52694b','#708859','#9aa986','#d1d3b3','#64e9ff']
}

// Draw one helmet at a time, looking slightly to the left. The player
// should be able to tell the suits apart even in the small squad list.
export function drawSuit(ctx,suit) {
  const [deep,shade,base,mid,rim,high,signal] = paint[suit]
  const ink='#0a141c', edge='#6cb7c6', sun='#ffd377'
  function box(color,x,y,w,h) {
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  // Fill a plate one row at a time. Coordinates come in x,y pairs around
  // the outside. Rounding the edges keeps the metal crisp at small sizes.
  function plate(color,...points) {
    const ys=points.filter((_,i)=>i%2)
    for(let y=Math.min(...ys);y<Math.max(...ys);y++) {
      const xs=[]
      for(let i=0,j=points.length-2;i<points.length;j=i,i+=2) {
        const a=points[i+1], b=points[j+1]
        if((a>y)===(b>y)) continue
        xs.push(Math.round(points[i]+(points[j]-points[i])*(y+.5-a)/(b-a)))
      }
      xs.sort((a,b)=>a-b)
      for(let i=0;i+1<xs.length;i+=2) box(color,xs[i],y,xs[i+1]-xs[i],1)
    }
  }

  // The card background, far shoulder and raised collar.
  box('#0e2436',0,0,54,35)
  plate('#123048',0,31,0,10,10,0,32,0)
  plate('#182f40',54,11,54,35,31,35)
  plate(edge,0,35,4,26,12,22,23,21,24,35)
  plate(ink,1,35,5,27,12,23,19,22,32,17,40,20,49,35)
  plate(base,2,35,6,27,12,24,18,24,12,35)
  plate(rim,5,30,7,26,12,24,18,24,15,26,10,26)
  plate(shade,4,35,8,29,13,27,15,29,11,35)
  plate(ink,9,35,16,27,37,22,50,35)
  plate(mid,11,35,17,28,23,28,29,35)
  plate(base,15,35,20,29,25,28,40,25,35,35)
  plate(rim,15,32,20,28,28,28,22,30)
  plate(shade,18,35,22,32,36,30,33,35)
  box(deep,21,33,9,2)
  box(signal,22,33,5,1)
  plate(ink,12,24,20,20,33,16,40,17,37,25,25,31,16,29)
  plate(shade,27,26,36,18,40,18,37,24,28,29)

  // The four shells have different brows, face plates and side fittings.
  if(suit===7) {
    // Atlas has a cutaway brow, gold face shield and vented chin guard.
    plate(edge,11,14,12,9,19,2,32,2,39,9,36,19,26,27,15,25)
    plate(ink,11,13,14,8,21,2,33,2,39,7,39,17,33,23,25,28,16,26,13,21)
    plate(base,12,12,17,6,22,3,32,3,38,8,38,16,32,17,27,12)
    plate(mid,14,10,19,5,23,3,31,3,34,8,28,11)
    plate(rim,15,9,22,3,31,3,33,5,22,5)
    plate(shade,20,8,25,3,29,3,25,8)
    plate(high,12,11,16,8,29,8,34,11,29,10,15,10)
    plate(deep,11,12,14,10,29,10,34,12,30,16,26,12)
    plate('#a4561c',13,12,26,12,30,14,26,19,20,20,15,18)
    plate('#f5a52c',13,12,26,12,29,14,25,17,20,18,14,17)
    plate('#ffdb71',14,12,25,12,19,17,14,16)
    box('#fff5ca',14,12,9,1)
    box('#fffbe7',16,13,2,2)
    box('#ffcf69',26,14,2,1)
    plate(shade,14,19,20,21,27,19,30,15,34,19,25,26,17,25)
    plate(mid,15,20,18,19,23,20,21,23,17,23)
    plate(base,22,21,28,18,30,15,32,18,25,24,22,24)
    plate(rim,23,21,29,16,30,17,25,21)
    box(deep,17,22,4,3)
    box(ink,17,22,4,1)
    box(ink,17,24,4,1)
    box(mid,32,12,5,6)
    box(shade,33,13,4,4)
    box(signal,35,13,1,2)
    plate(sun,31,2,34,2,40,8,39,13,38,8)
  } else if(suit===6) {
    // Specter's short silver visor and side sensor sit under a low hood.
    plate(edge,12,13,16,6,23,2,31,2,38,7,39,17,30,25,21,28,15,24)
    plate(ink,13,13,17,6,24,2,32,2,39,8,38,18,29,25,21,28,15,25)
    plate(base,13,12,17,7,24,3,32,3,38,8,37,17,30,18,28,11)
    plate(mid,14,11,20,5,29,3,34,5,27,9)
    plate(rim,16,9,21,5,25,3,31,3,27,5)
    plate(deep,20,8,25,4,32,4,27,7)
    plate(high,12,12,15,10,28,8,32,10,27,10,16,12)
    plate(ink,12,13,28,10,33,12,30,18,23,21,14,19)
    plate('#8299ad',14,13,28,11,31,12,26,17,18,19,14,17)
    plate('#d2e5ed',14,13,28,11,30,12,21,16,15,16)
    plate('#ffffff',15,13,25,12,20,15,15,15)
    plate(shade,15,19,21,20,30,16,32,20,24,25,19,26)
    plate(mid,16,20,21,20,24,24,19,26)
    plate(rim,22,20,29,17,26,20,23,21)
    box(ink,18,22,4,2)
    box(deep,33,11,5,8)
    box(rim,34,12,3,5)
    box(ink,34,14,3,2)
    box(signal,35,14,2,1)
    box('#a4f4ff',29,22,3,1)
    plate(sun,32,2,34,3,39,7,39,11,38,8)
  } else {
    // Citadel has a deeper blue shell, a wider visor and a neck guard.
    // Bastion uses a narrower amber slit and an exposed radio aerial.
    const heavy=suit===5
    if(!heavy) {
      box(ink,37,3,2,18)
      box(signal,37,3,1,2)
      box(mid,37,8,1,8)
    }
    plate(edge,11,12,16,5,21,3,32,3,39,9,37,19,27,27,16,25)
    plate(ink,12,12,17,5,22,3,33,3,39,9,39,18,32,24,25,27,16,26,13,20)
    plate(base,12,12,18,5,22,4,32,4,38,9,38,16,32,15,29,12)
    plate(mid,13,11,18,5,31,4,26,10)
    plate(rim,14,10,19,5,23,4,30,4,23,6)
    plate(shade,26,10,32,5,37,9,34,10)
    box(rim,12,10,19,1)
    box(deep,11,11,23,2)
    plate(shade,14,17,28,16,34,13,34,21,25,26,17,25)
    plate(base,15,18,27,17,23,22,16,22)
    box(ink,14,13,17,4)
    box(signal,14,13,heavy?17:13,heavy?3:2)
    box(heavy?'#d4fdff':'#fff0ac',15,13,heavy?11:8,1)
    box(heavy?'#3994bd':'#ac6129',heavy?24:22,14,heavy?7:5,1)
    box(ink,17,20,6,4)
    for(const x of [18,20,22]) box(mid,x,20,1,3)
    plate(rim,24,19,31,16,27,19,24,22)
    box(ink,32,12,6,8)
    box(mid,33,13,5,6)
    box(shade,34,14,3,4)
    box(signal,35,15,1,2)
    plate(sun,32,3,34,3,40,9,39,12,38,9)
    if(heavy) {
      plate(deep,22,26,31,22,40,17,42,21,35,28,23,29)
      plate(rim,24,26,39,18,39,20,29,26)
      box(signal,29,25,4,1)
      box(mid,19,3,12,2)
      box(high,21,3,7,1)
    }
  }

  // Near shoulder. The narrow Specter pad has an orange stripe. Atlas
  // carries a blue power cell and Citadel has a second layer of plating.
  const x=suit===5?29:suit===6?35:32
  plate(ink,x-4,35,x,25,x+6,20,46,20,53,27,54,35)
  plate(shade,x-2,35,x+1,25,x+7,21,46,21,52,27,54,35)
  plate(base,x,32,x+2,25,x+7,21,46,21,51,27,48,31)
  plate(mid,x+1,29,x+3,24,x+7,21,46,21,49,24,40,24)
  plate(rim,x+2,26,x+6,21,46,21,47,22,x+7,23)
  plate(sun,44,20,47,20,53,26,53,30,51,27,46,22)
  if(suit===6) {
    plate(signal,36,32,39,25,42,25,39,32)
    box('#ffdc8f',39,25,3,1)
  } else {
    box(deep,x+3,26,10,4)
    box(ink,x+4,26,8,3)
    box(signal,x+4,27,7,1)
    box('#e2fcff',x+4,27,2,1)
    if(suit===5) {
      box(rim,x+1,31,17,1)
      box(base,x,32,16,2)
    }
  }
}

// The game loads a role picture after drawing the face. Place the armor
// in front of both, below the game's injury border. Removing these rules
// immediately reveals the original face, including any scars.
export function unitPortraits() {
  if (typeof document === 'undefined' || !document.head) return () => {}
  const style=document.createElement('style')
  style.id='local-deeprefit-unit-portraits'
  document.head.append(style)
  const names=['Bastion','Citadel','RX-4 Specter','AX-7 Atlas']
  const images=names.map((_,i)=>{
    const canvas=document.createElement('canvas')
    canvas.width=54
    canvas.height=35
    drawSuit(canvas.getContext('2d'),i+4)
    return 'url("'+canvas.toDataURL()+'")'
  })

  // Only soldier IDs appear in selectors. Rebuild the list on a change
  // of suit or squad, never on every frame or on a draft selection.
  let previous=new Map()
  function update(game) {
    const squad=game?.squad || []
    let count=0, changed=false
    for(const u of squad) {
      if(!equipped(u)) continue
      count++
      if(previous.get(u.id)!==u.armour) changed=true
    }
    if(!changed && count===previous.size) return
    previous=new Map()
    const groups=names.map(()=>[])
    for(const u of squad) if(equipped(u)) {
      previous.set(u.id,u.armour)
      groups[u.armour-4].push(u.id)
    }
    style.textContent=groups.map((ids,i)=>{
      if(!ids.length) return ''
      const select=(attr,prefix='')=>':is('+ids.map(id=>'['+attr+'="'+prefix+id+'"]').join(',')+')'
      const art='.dz-art'+select('data-portrait-art','u')
      const face='canvas.dz-pt'+select('data-portrait','u')
      const crew='.dn-card'+select('data-drag-id')
      const roster='.hud-sold'+select('data-id')
      const sf='[data-bm-forces] '+select('data-bm-id')
      const pic=images[i]
      const color=['#eac088','#92d9ee','#cbdfea','#b3d69e'][i]
      return `
        ${art}>.dz-art__c,${art}>.dz-art__i{visibility:hidden!important}
        ${art}::before{content:"";position:absolute;inset:0;background:${pic} center 30% / cover;image-rendering:pixelated;pointer-events:none}
        ${art}.is-kia::before{filter:grayscale(1) brightness(.6)}
        ${face},canvas.lo-pt${select('data-lo-pt')}{content:${pic};object-fit:cover;object-position:center;image-rendering:pixelated}
        ${crew} .dn-hit::after{content:"${names[i]}";color:${color};font:600 var(--fs-small)/1.1 var(--font-head);text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        ${crew} .dn-st{order:1}
        .dz-fid:has(${art}) .dz-roles::after{content:"${names[i]}";color:${color};overflow:hidden;text-overflow:ellipsis}
        ${sf}>div:first-child::before,${roster} .hud-sold__nm::before{content:"";display:block;flex:none;align-self:center;width:16px;height:16px;background:${pic} center / cover;image-rendering:pixelated;pointer-events:none}
        ${sf}>div:first-child::before{width:36px;height:28px}
      `
    }).join('')
  }
  function equipped(u) {
    return u?.side==='friendly' && !u.civilian && !u.isVehicle && Number.isSafeInteger(u.id) &&
      Number.isInteger(u.armour) && u.armour>=4 && u.armour<=7
  }
  return update
}
