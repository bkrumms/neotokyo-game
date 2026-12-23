import * as THREE from 'three';

const colors = {
  data_mite: '#2dff88', pixel_wraith: '#39fbff', static_crawler: '#67dbff',
  corrupted_sentinel: '#ff3152', gatekeeper_null: '#ff9e36'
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
  const strike=st.swing==null?0:Math.sin(st.swing*Math.PI);
  const sway=Math.sin(t*2.6), gait=Math.sin(cycle)*walk;
  const hover=id==='pixel_wraith'||id==='gatekeeper_null';
  actor.rig.position.y=hover?.089*sway:Math.abs(gait)*.054;
  actor.rig.position.z=strike*(hover?.24:.13);
  b.head.rotation.y=.075*Math.sin(1.79*t);
  b.head.rotation.x=.031*sway-.19*strike;
  if (id==='static_crawler') {
    b.tail.rotation.y=.21*Math.sin(t*4)+gait*.36;
    b.jaw.rotation.x=.12+.086*Math.sin(t*5)+strike*.27;
    b.rails.rotation.x=(st.aim?.29:.04)+.075*sway-.19*strike;
    b.rails.position.z=actor.railRest-.14*strike;
  } else if (id==='data_mite') {
    b.body.rotation.z=.045*gait;
    b.head.rotation.x=.13*sway+.36*strike;
  } else {
    b.tail.rotation.y=.18*sway;
    b.tail.rotation.x=.08+.27*walk+.09*Math.sin(t*4);
    b.body.rotation.x=walk*.18-.054*sway;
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
      arm.rotation.x=-.092+.115*s*Math.sin(t*3.4)-strike*(elbow?.89:1.23);
      if(elbow)elbow.rotation.x=-.16-.11*sway-strike*.4;
    }
  }
}
