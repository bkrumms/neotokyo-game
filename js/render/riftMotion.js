import * as THREE from 'three';

const colors = {
  data_mite: '#2dff88', pixel_wraith: '#39fbff', static_crawler: '#67dbff',
  corrupted_sentinel: '#ff3152', gatekeeper_null: '#ff9e36',
  relay_manta:'#39fddc',prism_widow:'#da60ff'
};

// Displace a few horizontal slices after skinning, so dents in the signal
// travel all the way across armor plates, seams, and eyes at the same height.
// Uniforms are unique to the actor. The compiled program is shared.
export function corrupt(actor, id, materials) {
  const clock = { value: actor.t || 0 }, tint = { value: new THREE.Color(colors[id]) };
  for (const mat of materials) {
    mat.customProgramCacheKey = () => 'rift-slices-v1';
    mat.onBeforeCompile = shader => {
      shader.uniforms.riftTime = clock;
      shader.uniforms.riftTint = tint;
      shader.vertexShader = 'uniform float riftTime; varying float scanY; varying float tear;\n' +
        shader.vertexShader.replace('#include <project_vertex>', `
          scanY = transformed.y;
          float band = floor(scanY * 14.);
          float signal = fract(sin(dot(vec2(band, floor(riftTime*9.)),vec2(57.31,78.12)))*1637.9);
          float burst = smoothstep(.68,.94,sin(riftTime*3.45));
          tear = step(.86,signal)*burst;
          transformed.x += (.115 + .055*sin(riftTime*11.)) * tear * sign(signal-.93);
          #include <project_vertex>`);
      shader.fragmentShader = 'uniform vec3 riftTint; uniform float riftTime; varying float scanY; varying float tear;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', `
          float k = fract(scanY*.45-riftTime*.24);
          float beam = smoothstep(.974,1.,k);
          float lines = smoothstep(.64,.96,sin(scanY*195.)) * (1.-smoothstep(.012,.053,fwidth(scanY)));
          float edge = pow(1.-saturate(dot(normal, normalize(vViewPosition))), 3.);
          outgoingLight += riftTint*(.28*tear + (.015 + .14*beam)*lines + .027*beam + .042*edge);
          #include <opaque_fragment>`);
    };
  }
  const update = actor.update.bind(actor);
  actor.update = (dt,st) => {
    clock.value += dt;
    update(dt,st);
  };
  return actor;
}

// All poses start at the rest joints exported by tools/rift/build.py.
export function animateRift(actor,dt,st) {
  const id=actor.id, b=actor.bones;
  actor.step(dt,st,id==='data_mite'?16:10);
  const t=actor.t, walk=actor.blend, cycle=actor.phase;
  // An interrupted tell returns to neutral over a few frames. Use the same
  // short unwind for release to avoid snapping the jaw or flight vanes shut.
  const lunge=(id==='data_mite'||id==='pixel_wraith') && !st.volley;
  const snap=lunge ? THREE.MathUtils.smoothstep(st.windup||0,.72,1) : 0;
  const load=actor.load=Math.max((st.windup||0)*(1-snap),(actor.load||0)-dt*(lunge?14:8));
  const strike=st.swing==null?snap:lunge?1-THREE.MathUtils.smoothstep(st.swing,0,.72):Math.sin(st.swing*Math.PI);
  if (id==='relay_manta') return manta(actor,st,load,strike,dt);
  if (id==='prism_widow') return widow(actor,st,load,strike,dt);
  const sway=Math.sin(t*2.6), gait=Math.sin(cycle)*walk;
  const hover=id==='pixel_wraith'||id==='gatekeeper_null';
  actor.rig.position.y=hover?.089*sway:Math.abs(gait)*.054;
  actor.rig.position.z=strike*(hover?.24:.13)-.1*load;
  b.head.rotation.y=.075*Math.sin(1.79*t);
  b.head.rotation.x=.031*sway-.19*strike;
  if (id==='static_crawler') {
    b.tail.rotation.y=.21*Math.sin(t*4)+gait*.36;
    b.jaw.rotation.x=.12+.086*Math.sin(t*5)+strike*.27+.16*load;
    b.rails.rotation.x=(st.aim?.29:.04)+.075*sway-.19*strike;
    b.rails.position.z=actor.railRest-.14*strike;
  } else if (id==='data_mite') {
    b.body.rotation.z=.045*gait;
    b.head.rotation.x=.13*sway+.36*strike-.31*load;
  } else {
    b.tail.rotation.y=.18*sway;
    b.tail.rotation.x=.08+.27*walk+.09*Math.sin(t*4);
    b.body.rotation.x=walk*.18-.054*sway-.14*load;
    b.glitch.rotation.y=.22*Math.sin(t*3)+.19*strike;
    if (b.halo) b.halo.rotation.z=t*.39+strike*.49;
  }
  for(const side of ['L','R']){
    const s=side==='L'?1:-1;
    if(id==='data_mite'){
      b['wing'+side].rotation.z=s*(.21*Math.sin(t*25)+.18*strike);
      for(let i=0;i<3;i++){
        const f=cycle+i*Math.PI+(s===1?0:Math.PI);
        const leg=b['leg'+side+i];
        leg.rotation.y=s*.274*Math.sin(f)*walk;
        leg.rotation.z=s*(.21*Math.max(0,Math.cos(f))*walk + (i===0?strike*.62:0));
      }
    }else if(id==='static_crawler'){
      b['front'+side].rotation.x=s*.43*gait-.19*strike;
      b['back'+side].rotation.x=-s*.36*gait;
    }else{
      const arm=b['arm'+side],elbow=b['elbow'+side];
      arm.rotation.z=s*(.09*sway+.12*walk+.14*strike);
      arm.rotation.x=-.092+.115*s*Math.sin(t*3.4)-strike*(elbow?.89:1.23)-load*.61;
      if(elbow)elbow.rotation.x=-.16-.11*sway-strike*.4;
    }
  }
}

// The ray banks into its strafe, opening the vanes to fire. Each joint in
// the trailing spine inherits its parent's motion with a delayed flick.
function manta(actor,st,load,shot,dt) {
  const t=actor.t,b=actor.bones,glide=actor.blend,beat=t*3.8;
  const side=actor.bank=THREE.MathUtils.damp(actor.bank||0,st.lateral||0,8,dt);
  actor.rig.rotation.z=-side*.25*glide;
  actor.rig.position.set(0,.105*Math.sin(beat-.8)+.097*load,-.12*shot);
  b.body.rotation.x=.21*glide+.06*Math.sin(beat)-.18*load+.14*shot;
  b.head.rotation.x=-b.body.rotation.x*.9;
  b.head.rotation.y=.085*Math.sin(t*2.01)-.17*side*glide;
  b.drive.rotation.y=t*2.4;
  b.tilt.rotation.x=.32*Math.sin(t*4.1)+.77*load;
  for(let i=0;i<8;i++){
    const tail=b['tail'+i];
    tail.rotation.x=.058+.128*glide+.076*Math.sin(t*4-i*.66)-.028*load;
    tail.rotation.z=.082*Math.sin(t*3-i*.64)+.043*side;
  }
  for(const s of [-1,1]){
    const k=s>0?'L':'R';
    const wing=b['wing'+k];
    wing.rotation.z=s*(.15*Math.sin(beat)+(st.folded?-.33:.22)*load-.26*shot);
    wing.rotation.y=s*(.087*Math.cos(beat)+.15*glide-.24*load);
    b['arm'+k].rotation.x=-.23-.13*Math.sin(beat+.3*s)-.76*load-.35*shot;
    for(let i=0;i<7;i++) b['tile'+k+i].rotation.z=1.1*Math.sin(beat+i*.96);
  }
}

// Two links per leg. In stance the foot travels back by the distance the
// body actually covered. Swing legs clear the ground on alternating diagonals.
const axis=new THREE.Vector3(),elbow=new THREE.Vector3(),toe=new THREE.Vector3(),rot=new THREE.Quaternion();
function widow(actor,st,load,strike,dt) {
  const b=actor.bones,t=actor.t,m=actor.blend;
  if(!actor.legs){
    actor.legs=[];
    for(const s of [1,-1]) for(let i=0;i<4;i++){
      const side=s>0?'L':'R',leg=b['leg'+side+i],shin=b['tibia'+side+i];
      const end=new THREE.Vector3(s*[.944,1.358,1.433,1.151][i],.014,[1.14,.56,-.395,-1.122][i])
        .sub(leg.position).sub(b.body.position);
      const low=end.clone().sub(shin.position);
      actor.legs.push({leg,shin,end,i,s,a:shin.position.length(),b:low.length(),
        upper:shin.position.clone().normalize(),lower:low.normalize()});
    }
    actor.stepAt=0;
  }
  const stride=1.18;
  actor.stepAt+=(st.distance??(st.moving?.027:0))/stride;
  const arc=Math.sin(Math.min(1,(st.swing??0)*1.38)*Math.PI);
  const flight=actor.lift=st.pouncing===false ? Math.max(0,(actor.lift||0)-dt*10) : arc;
  const height=.029*Math.sin(t*3)-load*.19+flight*.405+.029*m*Math.sin(actor.stepAt*4*Math.PI);
  actor.rig.position.y=height;
  b.head.rotation.x=-load*.32+.24*strike;
  b.reactor.rotation.x=.052*Math.sin(t*2.3)+.22*load-.13*strike;
  for(const {leg,shin,end,i,s,a,b:len,upper,lower} of actor.legs){
    const u=(actor.stepAt+(s===1?.5:0)+i*.52)%1;
    const v=Math.max(0,(u-.56)/.44);
    const travel=m*stride*(.28-Math.min(.56,u)+.56*v*v*(3-2*v));
    toe.copy(end);
    toe.z+=travel*(st.forward??1);
    toe.x+=travel*(st.lateral||0);
    toe.y+=.191*m*Math.sin(Math.PI*v)-height+flight*(i===0?.76:.35);
    const d=THREE.MathUtils.clamp(toe.length(),Math.abs(a-len)+.001,a+len-.001);
    axis.copy(toe).normalize();
    const h=(a*a+d*d-len*len)/(2*d);
    elbow.copy(upper).addScaledVector(axis,-axis.dot(upper)).normalize()
      .multiplyScalar(Math.sqrt(Math.max(0,a*a-h*h))).addScaledVector(axis,h);
    leg.quaternion.setFromUnitVectors(upper,elbow.normalize());
    toe.addScaledVector(elbow,-a).normalize().applyQuaternion(rot.copy(leg.quaternion).invert());
    shin.quaternion.setFromUnitVectors(lower,toe);
    const side=s>0?'L':'R';
    if(!i)b['fang'+side].rotation.z=s*(load*.684+strike*.22+.078*Math.sin(t*7.1));
    if(i<3)b['mote'+side+i].rotation.y=s*2.5*t+i;
  }
}
