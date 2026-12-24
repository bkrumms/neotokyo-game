// The operator and his projection share the same costume and Citizen skeleton.
import * as THREE from 'three';
import {Humanoid,heroSpec} from './hero.js';
import {Parts,geo} from './kit.js';
import {projectCitizen} from './pubGuests.js';

const ramp=(t,start,end)=>THREE.MathUtils.smoothstep(t,start,end);

function dressOperator(h){
  // Re-dye only this instance of the fitted blazer.
  for(const part of h.rig.children){
    if(!['cloth/14','hem/14'].includes(part.userData.garment))continue;
    const g=part.geometry=part.geometry.clone();
    g.userData={};
    const c=g.attributes.color;
    for(let i=0;i<c.count;i++){
      const shade=Math.min(1,.37+1.3*Math.sqrt(c.getX(i)*.3+c.getY(i)*.5+c.getZ(i)*.2));
      c.setXYZ(i,shade*.86,shade*.94,shade);
    }
  }
  const blue='#18233a',silver='#9eaac4',lens='#ff457d';
  const coat=new Parts();
  const cable=(pts,r,color)=>coat.add(new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts.map(v=>new THREE.Vector3(...v))),18,r,7,false),color);
  coat.add(geo.box(.068,.28,.033,.011),blue,{p:[0,.49,.194],r:[-.07,0,0]});
  coat.add(geo.box(.079,.07,.048,.014),blue,{p:[0,.617,.19],r:[0,0,.78]});
  for(const side of [1,-1]){
    cable([[.13*side,.61,-.08],[.166*side,.69,.035],[.182*side,.62,.163],
      [.19*side,.5,.202],[.166*side,.41,.205]],.015,blue);
  }
  cable([[-.166,.41,.205],[-.141,.315,.207],[-.082,.34,.21],[-.088,.443,.215]],.011,silver);
  coat.add(geo.cyl(.057,.057,.027,20),silver,{p:[.16,.389,.22],r:[1.57,0,0]});
  coat.add(geo.cyl(.041,.041,.031,20),blue,{p:[.16,.389,.228],r:[1.57,0,0]});
  coat.lit(geo.box(.08,.018,.01),'#65fcff',{p:[-.194,.474,.213]});
  h.torso.add(coat.build(h.mats));

  const face=new Parts();
  // Firestorm's right-eye scanner, earpiece, and swept flame crest.
  face.add(geo.box(.093,.21,.16,.026),blue,{p:[-.239,.236,.013]});
  face.add(geo.box(.069,.17,.119,.024),silver,{p:[-.27,.236,.015]});
  face.add(geo.box(.035,.109,.086,.012),blue,{p:[-.298,.236,.015]});
  face.lit(geo.box(.01,.055,.018),lens,{p:[-.318,.24,.022]});
  face.add(geo.box(.081,.082,.218,.02),silver,{p:[-.216,.268,.144],r:[0,.21,0]});
  face.add(geo.box(.255,.142,.063,.024),blue,{p:[-.115,.26,.237],r:[0,-.27,0]});
  face.add(geo.box(.231,.12,.044,.017),'#9f2755',{p:[-.122,.263,.26],r:[0,-.27,0]});
  face.lit(geo.box(.175,.014,.008),lens,{p:[-.11,.277,.289],r:[0,-.27,0]});
  for(let i=0;i<3;i++)face.lit(geo.box(.012,.042,.009),'#ffc8c3',
    {p:[-.15+i*.022,.263,.285+i*.006],r:[0,-.27,-.41]});
  face.add(geo.sphere(.255,18,10),'#702034',{p:[0,.355,-.048],s:[1,.73,.9]});
  h.head.add(face.build(h.mats));
  // Curved, tapering locks with a continuous ember-to-gold gradient.
  const rand=mulberry32(3685),fire=new Parts();
  const ember=new THREE.Color('#8a192b'),orange=new THREE.Color('#ff5220'),gold=new THREE.Color('#ffe576');
  for(let i=0;i<41;i++){
    const a=i*2.4,r=.222*Math.sqrt(i/41),x=r*Math.cos(a),z=r*Math.sin(a);
    const height=.305-.4*r+.153*rand(),bend=(rand()-.5)*.105;
    const tuft=new THREE.CylinderGeometry(.001,.084,height,7,7,true);
    const pos=tuft.attributes.position;
    for(let k=0;k<pos.count;k++){
      const v=.5+pos.getY(k)/height;
      const thick=1+.41*Math.sin(v*3.14);
      pos.setXYZ(k,pos.getX(k)*thick+x*v*.41+bend*Math.sin(v*7)+.039*v*v,
        height*v,pos.getZ(k)*thick+z*v*.35-.129*v*v+.022*Math.sin(v*7+a)*v);
    }
    tuft.computeVertexNormals();
    fire.lit(tuft,'#ffffff',{p:[x,.415-r*r*1.77,z-.01]});
    const shape=fire.lists.glow.at(-1),c=shape.attributes.color,offset=rand()*.16;
    for(let k=0;k<c.count;k++){
      const y=shape.attributes.position.getY(k);
      const v=(y-.332)/.417+offset;
      const color=ember.clone().lerp(orange,ramp(v,.02,.51)).lerp(gold,ramp(v,.43,1));
      color.multiplyScalar(.84+.16*shape.attributes.normal.getX(k));
      c.setXYZ(k,color.r,color.g,color.b);
    }
  }
  h.flame=fire.build(h.mats);
  h.head.add(h.flame);
}

export function operator(clock){
  const h=new Humanoid({skin:'#70432f',hair:'bald',implant:'none',armorArt:'cloth/14',
    hemArt:'hem/14',pantsArt:'pants/16',hands:'#70432f',gloves:'#563933',outfit:'#e7edf8'});
  dressOperator(h);
  if(clock){
    const mouth=new Parts();
    mouth.add(geo.sphere(1,16,8),'#230f17',{s:[.043,.023,.009]});
    mouth.add(geo.box(.061,.009,.005,.002),'#dcc6b4',{p:[0,.011,.006]});
    h.mouth=mouth.build(h.mats);
    h.head.add(h.mouth);
    projectCitizen(h,clock,'#45dfff',.9);
  }
  return h;
}

export function operate(h,t,dt,calling,open=0){
  h.update(dt);
  if(h.mouth){
    h.mouth.visible=open>.08;
    h.mouth.position.set(0,.157-.012*open,.201);
    h.mouth.scale.set(.84+.2*open,.24+.95*open,1);
  }
  h.flame.scale.y=1+.012*Math.sin(8*t)+.007*Math.sin(13*t);
  const lift=calling?0:ramp(t,4.36,5.09);
  const gesture=calling?ramp(t,12.6,13.35)*(1-ramp(t,15,16.3)):0;
  h.torso.rotation.x=calling?.035:.1-.08*lift;
  h.head.rotation.set(.17-.2*ramp(t,.9,1.33)+.055*Math.sin(t*3.6)+.08*gesture,
    calling?-.26+.07*Math.sin(t*2):.2-.44*lift,-.045*lift);
  for(const sign of [-1,1]){
    const arm=sign<0?h.armR:h.armL, elbow=sign<0?h.elbowR:h.elbowL;
    const key=calling?0:Math.sin(t*14+sign)*.06;
    arm.rotation.set(calling?-.13-.48*gesture:-.4+key,0,-sign*.25);
    elbow.rotation.set(calling?-.42-.96*gesture:-.86-key*1.55,-sign*.15,0);
  }
  // Lift the right wrist from the console to the optic's transmitter.
  h.armR.rotation.x-=1.03*lift;
  h.armR.rotation.z-=.19*lift;
  h.elbowR.rotation.x-=1.26*lift;
  h.elbowR.rotation.y+=.095*lift;
  h.poseHands();
}

export function sleepingCitizen(player){
  const {skin,hair,hairColor,outfit}=heroSpec(player);
  const h=new Humanoid({skin,hair,hairColor,outfit,implant:'none',hands:skin,gloves:skin});
  h.root.position.set(-.62,-.17,.075);
  h.root.rotation.y=Math.PI/2;
  h.rig.traverse(o=>{
    if(o.parent?.userData.slot==='face' && o.material?.name==='cloth')h.eyes=o;
  });
  if(h.eyes){
    const lids=new Parts();
    for(const sign of [-1,1]){
      const curve=new THREE.CatmullRomCurve3([[.038,.244,.223],[.087,.232,.211],[.143,.245,.178]]
        .map(([x,y,z])=>new THREE.Vector3(x*sign,y,z)));
      lids.add(new THREE.TubeGeometry(curve,12,.009,6,false),'#27152a');
      lids.add(geo.box(.097,.019,.02,.009),'#45232a',{p:[sign*.09,.308,.201],r:[0,sign*.48,sign*.05]});
    }
    lids.add(geo.box(.076,.012,.028,.005),'#542339',{p:[0,.148,.203]});
    h.lids=lids.build(h.mats);h.head.add(h.lids);
  }
  return h;
}

export function wake(h,t,dt){
  h.update(dt);
  const startle=ramp(t,8.48,8.9),rise=ramp(t,8.72,10.03),settle=ramp(t,10,10.78);
  const nod=ramp(t,15,15.3)*(1-ramp(t,15.3,15.85));
  const tilt=-1.44+1.62*rise-.21*settle;
  if(h.eyes){
    h.eyes.visible=t>=8.52 && !(t>10.22&&t<10.37);
    h.lids.visible=!h.eyes.visible;
  }
  h.hips.position.y=1.04+.008*Math.sin(t*2.7);
  h.torso.rotation.set(tilt,-.17*(1-rise)+.15*rise,.045*Math.sin(rise*Math.PI));
  h.head.rotation.set(.08+.32*startle-.43*rise+.11*nod,-.55+.82*startle-.21*rise,-.04);
  for(const sign of [-1,1]){
    const leg=sign<0?h.legR:h.legL,knee=sign<0?h.kneeR:h.kneeL;
    const arm=sign<0?h.armR:h.armL,elbow=sign<0?h.elbowR:h.elbowL;
    leg.rotation.set(-1.57-.064*rise,0,sign*.043);
    knee.rotation.set(.32+.16*rise,0,0);
    arm.rotation.set(.19+.08*rise,-.17*sign,-.06*sign);
    elbow.rotation.set(-.19-.11*rise,.12*sign,0);
  }
  h.armL.rotation.x-=.84*startle;
  h.elbowL.rotation.x-=.15*(1-rise);
  h.poseHands();
}
