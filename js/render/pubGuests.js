// One rotation controls both the bar's framed portraits and their 3D projections.
import * as THREE from 'three';
import {Humanoid,characterModels} from './hero.js';
import {hasModel,loadModels} from './models.js';
import {GUESTS,GRID,SKIN} from './guestList.js';

const PERIOD=45000, PREFETCH=12000;
const images=new THREE.ImageLoader();
function weaponSpec(number){
  if(number<0)return {};
  for(const [base,looks] of Object.entries(ITEM_LOOKS)){
    const found=looks.find(({art})=>art.startsWith('weapon/')&&parseInt(art.slice(7))===number);
    if(found)return {weapon:base,weaponArt:found.art};
  }
  return {};
}

function guest(index){
  const [id,helm,cloth,dye,weapon]=GUESTS[index];
  const outfit=cloth===32?'32-0':String(cloth);
  const skin='#'+SKIN[dye],spec={
    skin,hands:skin,gloves:skin,helmArt:'helm/'+helm,armorArt:'cloth/'+outfit,
    ...weaponSpec(weapon)
  };
  // Only the upper body is visible above the projector.
  return {index,id,spec};
}

// The same portrait and equipment IDs as the displays, with a full lower
// outfit and empty hands so patrons can stand beside a table in the pub.
export function visitorSpec(index){
  const {skin,hands,gloves,armorArt,helmArt}=guest(index).spec;
  const hem=armorArt.replace('cloth/','hem/'), pants=armorArt.replace('cloth/','pants/');
  return {skin,hands,gloves,armorArt,helmArt,hemArt:MODEL_LIST.includes(hem)?hem:null,
    pantsArt:MODEL_LIST.includes(pants)?pants:'pants/16'};
}

function hologram(spec,stand,clock) {
  const {x,z,ink}=stand,visitor=new Humanoid(spec);
  visitor.root.position.set(x,-.99,z);
  visitor.root.rotation.y=x<21 ? .71 : .32;
  visitor.root.scale.setScalar(1.66);
  projectCitizen(visitor,clock,ink);
  return visitor;
}

// Clip the projection below its emitter and scan upwards through the model.
export function projectCitizen(visitor,clock,ink,base=.57) {
  const tint={value:new THREE.Color(ink)};
  visitor.root.traverse(o=>{o.castShadow=false});
  for(const mat of [visitor.mats.solid,visitor.mats.glow,...visitor.modelMats]){
    mat.transparent=true;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{phase:clock,tint,emitter:{value:base}});
      shader.vertexShader='varying float altitude;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n altitude = (modelMatrix * vec4(transformed, 1.)).y;');
      shader.fragmentShader='varying float altitude; uniform float phase; uniform float emitter; uniform vec3 tint;\n'+
        shader.fragmentShader.replace('#include <opaque_fragment>',`
          if (altitude < emitter) discard;
          float scan = .5 + .5 * sin(altitude * 80. - phase * 3.);
          float sweep = smoothstep(.96,1.,cos(altitude * 2.3 - phase * 1.6));
          float lightness = dot(outgoingLight, vec3(.28,.56,.16));
          // Keep the original helmet and garment colors visible through the scan.
          outgoingLight = .94 * outgoingLight + tint * (.036 + scan * .086 + lightness * .62 + sweep * .29);
          diffuseColor.a *= smoothstep(emitter-.02,emitter+1.19,altitude) * (.64 + scan * .23);
          #include <opaque_fragment>`);
    };
  }
}

export class PubGuests {
  constructor(stands) {
    this.root=new THREE.Group();
    this.stands=stands;
    this.clock={value:0};
    this.current=[];
    this.due=0;
    this.prepare();
  }

  async prepare(){
    // No repeats within a pair or across adjacent rotations. Keep the old
    // pair visible until all four assets can switch on the same frame.
    const excluded=new Set(this.current.map(g=>g.index));
    for(const n of Town.npcs)if(n.guestIndex!=null)excluded.add(n.guestIndex);
    const pool=GUESTS.map((_,i)=>i).filter(i=>!excluded.has(i));
    const pair=this.stands.map(()=>guest(pool.splice(Math.floor(Math.random()*pool.length),1)[0]));
    const keys=characterModels(pair.map(g=>g.spec));
    this.loading=true;
    try{
      const sheets=new Map();
      for(const g of pair){
        g.sheet=Math.floor(g.index/(GRID*GRID));
        if(!sheets.has(g.sheet))sheets.set(g.sheet,images.loadAsync('assets/portraits/guests/'+g.sheet+'.png'));
      }
      await Promise.all([loadModels(keys,false),...sheets.values()]);
      if(!keys.every(hasModel))throw Error('Incomplete Citizen model');
      for(const g of pair)g.image=await sheets.get(g.sheet);
      if(!this.disposed)this.next=pair;
    }catch(e){
      this.retryAt=performance.now()+3000;
      console.warn('Skipping unavailable pub guests',e);
    }finally{
      this.loading=false;
    }
  }

  clear(){
    for(const g of this.current){
      this.root.remove(g.actor.root);
      g.actor.dispose();
    }
    this.current=[];
  }

  update(t,dt,now=performance.now()){
    if(this.disposed)return;
    this.clock.value=t;
    // The simulation caps dt for combat. Use elapsed milliseconds so a slow
    // frame rate or a hidden tab cannot stretch a 45-second appearance.
    if(!this.next&&!this.loading&&now>=this.due-PREFETCH&&now>=(this.retryAt||0))this.prepare();
    if(this.next&&now>=this.due){
      this.clear();
      this.current=this.next;
      this.next=null;
      this.due=now+PERIOD;
      this.current.forEach((g,i)=>{
        const stand=this.stands[i];
        g.actor=hologram(g.spec,stand,this.clock);
        g.actor.root.name='Citizen #'+g.id;
        this.root.add(g.actor.root);
        stand.frame.show(g.id,g.image,g.index%(GRID*GRID),GRID);
        delete g.image;
      });
    }
    for(const {actor} of this.current){
      actor.update(dt,{pose:actor.spec.weapon?'shoulder':null});
      actor.root.position.y=-.99+.045*Math.sin(t*2+actor.root.position.x);
    }
  }

  dispose(){
    this.disposed=true;
    this.next=null;
    this.clear();
  }
}
