// Beyond Mk III equipment lighting
// Each light has a bright surface and a softer edge around it. Both are
// painted on the screen. Neither one adds a light source to the simulation.
export function equipmentGlow(T, recipes=[]) {
  const guns = new Map()
  const visorColors = {4:'#ff9c32',5:'#58d8ff',6:'#b5e6ff',7:'#ff9018'}

  // The center of each strip follows the model. Its soft edge faces the
  // camera, so it stays visible from the side without covering the whole gun.
  // Keep the depth test on. Walls, the back of a helmet and the soldier's
  // fingers must still block light from a part behind them.
  function finish(color,positions,edges,settings,spans,colors) {
    const shape = new T.e()
    shape.setAttribute('position',new T.F(positions,3))
    shape.setAttribute('edge',new T.F(edges,2))
    shape.setAttribute('lamp',new T.F(settings,3))
    shape.setAttribute('span',new T.F(spans,3))
    shape.setAttribute('accent',new T.F(colors,3))
    shape.computeVertexNormals()
    const material = new T.ac({
      transparent:true, depthTest:true, depthWrite:false, toneMapped:false,
      blending:T.ad, // Add light to the scene without darkening anything.
      uniforms:{tint:{value:new T.C(color)}},
      vertexShader:`
        attribute vec2 edge;
        attribute vec3 lamp;
        attribute vec3 span, accent;
        uniform vec3 tint;
        varying vec3 shade;
        varying vec2 offset, axis;
        varying float radius, strength;
        void main() {
          mat4 pose = modelViewMatrix;
          #ifdef USE_INSTANCING
            pose = pose * instanceMatrix;
          #endif
          vec4 center = pose * vec4(position,1.0);
          float scale = length(pose[0].xyz);
          radius = lamp.y * scale;
          strength = lamp.z;
          shade = dot(accent,accent) > 0.0 ? accent : tint;
          vec3 direction = mat3(pose) * span;
          axis = direction.xy;
          offset = vec2(0.0);
          if (radius > 0.0) {
            // Stretch the soft edge along the strip. Follow the slope in
            // depth too, so a rail pointing away doesn't shine through a wall.
            offset = edge * (abs(axis) + radius);
            float along = clamp(dot(offset,axis) / max(dot(axis,axis),0.000001),-1.0,1.0);
            center.xy += offset;
            center.z += along * direction.z + 0.008 * scale;
            // Only the visor fades when the helmet turns away. The pack
            // lights must still be visible from behind.
            if (lamp.x > 0.5) strength *= smoothstep(-0.06,0.42,pose[2].z / max(scale,0.0001));
          }
          gl_Position = projectionMatrix * center;
        }`,
      fragmentShader:`
        varying vec3 shade;
        varying vec2 offset, axis;
        varying float radius, strength;
        void main() {
          float intensity = strength;
          if (radius > 0.0) {
            float along = clamp(dot(offset,axis) / max(dot(axis,axis),0.000001),-1.0,1.0);
            float d = length(offset - axis * along) / radius;
            intensity *= (1.0 - smoothstep(0.0,1.0,d)) * exp(-2.8*d*d);
          }
          gl_FragColor = vec4(shade,intensity);
          #include <colorspace_fragment>
        }`
    })
    return {shape,material}
  }

  function builder() {
    const positions=[], edges=[], settings=[], spans=[], colors=[]
    // Two triangles make a rectangle. The shader above rounds off its ends.
    // The span points from the center to one end of the strip in meters.
    function strip(x,y,z,span,radius,strength,color,visor=false) {
      const tone=color ? new T.C(color) : null
      for (const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
        positions.push(x,y,z)
        edges.push(a,b)
        settings.push(visor?1:0,radius,strength)
        spans.push(...span)
        colors.push(tone?.r??0,tone?.g??0,tone?.b??0)
      }
    }
    // Use the longest edge of the lamp. This lets a vertical power cell,
    // tilted shoulder badge and horizontal knee bar use the same code.
    function bar(x,y,z,w,h,d,angle,shade,intensity) {
      const c=Math.cos(angle), s=Math.sin(angle)
      const length=Math.max(w,h,d), half=length*.405
      const span=length===w ? [half*c,half*s,0] :
        length===h ? [-half*s,half*c,0] : [0,0,half]
      strip(x,y,z,span,Math.min(.082,.034+length*.34),intensity,shade)
    }
    // Copy just the lighted details from the weapon recipe. A very thin
    // outer skin keeps the bright surface clear of the original paint.
    function cell(p,brightness) {
      const gap=.0005
      const shape=p.op==='box' ? new T.B(p.w+gap,p.h+gap,p.d+gap)
        : new T.c(p.r+gap,p.r+gap,p.h+gap,p.seg)
      shape.rotateZ(p.rz||0)
      shape.translate(p.x,p.y,p.z)
      const points=shape.attributes.position
      for(let i=0;i<(shape.index?.count??points.count);i++) {
        const j=shape.index ? shape.index.getX(i) : i
        positions.push(points.getX(j),points.getY(j),points.getZ(j))
        edges.push(0,0)
        settings.push(0,0,brightness)
        spans.push(0,0,0)
        colors.push(0,0,0)
      }
      shape.dispose()
    }
    return {strip,bar,cell,build:color=>finish(color,positions,edges,settings,spans,colors)}
  }

  // Share shapes and shaders across the squad. Ignore mouse clicks on
  // the glow so players can still select a soldier or aim past them.
  function prepare(mesh,name) {
    mesh.name=name
    mesh.userData.noInstance=true
    mesh.raycast=()=>{}
    mesh.frustumCulled=false
    return mesh
  }
  function armor(mesh,id,part,lamps) {
    const light=builder()
    if (part==='upper') {
      const center=id===4 ? .71 : id===5 ? .7 : .689
      light.strip(0,center,.232,[id===4 ? .105 : .132,0,0],id<6 ? .116 : .145,.49,null,true)
    }
    for (const p of lamps) {
      light.bar(p.x,p.y,p.z,p.width,p.height,p.depth,p.roll,p.tint,.36)
    }
    const {shape,material}=light.build(visorColors[id])
    mesh.add(prepare(new T.v(shape,material),'Beyond Mk III '+part+' glow'))
  }

  // Only pieces marked "charge" emit light. The paint and metal on the
  // rest of the weapon keep their normal shading.
  function weapon(recipe) {
    const light=builder()
    const plasma=recipe.id==='local.deeprefit:plasmaRifleModel'
    const rail=recipe.id==='local.deeprefit:railgunModel'
    for(const p of recipe.parts) {
      if(p.tile!=='charge') continue
      light.cell(p,plasma||rail ? .86 : .72)
      if(p.op==='box') {
        // The two long rails are visible on both sides of the rifle.
        if(rail && p.w>.4) {
          for (const side of [-1,1]) light.strip(p.x,p.y,side*p.d/2,[p.w*.48,0,0],.058,.29)
        } else {
          light.bar(p.x,p.y,p.z,p.w,p.h,p.d,p.rz||0,null,p.w>.1 ? .32 : .24)
        }
      } else if(p.r>=.04) {
        // Wrap the glow around the Tempest barrel ring and Corona coils.
        // The center stays dark where the barrel blocks the far side.
        for (let i=0;i<8;i++) {
          const angle=i*Math.PI/4
          light.strip(p.x,p.y+Math.cos(angle)*p.r,p.z+Math.sin(angle)*p.r,
            [p.h*.44,0,0],plasma ? .078 : .057,plasma ? .22 : .17)
        }
      } else {
        // Small round lights include the Longwatch objective lens.
        light.strip(p.x,p.y,p.z,[0,0,0],p.r*2.35,.32)
      }
    }
    return light.build(plasma ? '#2affe2' : rail ? '#57baff' : recipe.tiles.charge.color)
  }

  // Dropnauts draws all visible copies of a gun together. Read the very
  // same poses and count, including when someone holsters or drops a gun.
  // The names and pose buffer are private to the game. Skip this effect
  // if a future update changes them, leaving the original model intact.
  const byName=new Map(recipes.map(r=>['hands:'+r.id,r]))
  const attached=new WeakMap()
  let scene
  function attach(parent) {
    const recipe=byName.get(parent?.name)
    if(!recipe || !parent.isInstancedMesh || parent.instanceMatrix?.itemSize!==16 ||
       attached.has(parent)) return
    if(!guns.has(recipe.id)) guns.set(recipe.id,weapon(recipe))
    const {shape,material}=guns.get(recipe.id)
    const glow=prepare(new T.a5(shape,material,0),'Beyond Mk III weapon glow')
    glow.instanceMatrix=parent.instanceMatrix
    Object.defineProperty(glow,'count',{get:()=>parent.count})
    attached.set(parent,glow)
    parent.add(glow)
  }
  function detach(child) {
    const glow=attached.get(child)
    if (!glow) return
    glow.removeFromParent()
    attached.delete(child)
  }
  // Three reuses the event when a model is added or removed. Changing
  // its lights inside that event leaves the renderer with a missing model.
  // Wait for all listeners to finish, then check where the weapon ended up.
  const pending=new Set()
  function changed({child}) {
    if (!child || (!attached.has(child) && !byName.has(child.name)) || pending.has(child)) return
    pending.add(child)
    queueMicrotask(()=>{
      pending.delete(child)
      if (scene && child.parent===scene) attach(child)
      else detach(child)
    })
  }
  function watch(next) {
    if (scene===next || !byName.size || !T.a5 || !T.c) return
    if(scene) {
      scene.removeEventListener('childadded',changed)
      scene.removeEventListener('childremoved',changed)
      for(const child of scene.children) detach(child)
    }
    scene=next?.isScene ? next : null
    if(!scene) return
    scene.addEventListener('childadded',changed)
    scene.addEventListener('childremoved',changed)
    for(const child of scene.children) attach(child)
  }
  return {watch,armor}
}
