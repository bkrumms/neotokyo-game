import * as THREE from 'three';
import {disposeTree} from './kit.js';
import {controlRoom,apartment} from './introSet.js';
import {operator,operate,sleepingCitizen,wake} from './introCast.js';
import {FirestormCall} from './firestormCall.js';

const end=18,cut=6.45;
const ramp=THREE.MathUtils.smoothstep;
const mix=THREE.MathUtils.lerp;

// Short cues are clocked with the action rather than queued for the whole film.
function alarm(){
  AudioFX.synth(sound=>{
    sound('triangle',480,793,.42,.48,0,.067);
    sound('sine',960,1586,.32,.13,0,.04);
    sound('triangle',793,475,.42,.35,.37,.036);
    sound('bandpass',415,75,.51,.42);
  });
}
function connect(){
  AudioFX.synth(sound=>{
    sound('highpass',2100,7100,.23,.24);
    sound('sine',930,1670,.11,.42);
    sound('sine',1610,1630,.25,.28,.13);
    sound('bandpass',108,1860,.62,.45,.07,.27);
  });
}

function signal(){
  AudioFX.synth(sound=>{
    sound('bandpass',1200,340,.22,.28);
    sound('sine',1750,1400,.095,.18);
    sound('sine',440,387,.34,.18,.055);
  });
}

export class RiftIntro {
  constructor(player,depth){
    this.scene=new THREE.Scene();
    this.scene.background=new THREE.Color('#080a17');
    this.camera=new THREE.PerspectiveCamera(36,1,.08,32);
    this.lab=controlRoom(depth);
    this.room=apartment();
    this.clock={value:0};
    this.fire=operator();
    this.fire.root.position.set(-.74,0,.46);
    this.fire.root.rotation.y=Math.PI-.13;
    this.lab.set.add(this.fire.root);
    this.citizen=sleepingCitizen(player);
    this.holo=operator(this.clock);
    this.holo.root.rotation.y=-1.02;
    this.room.set.add(this.citizen.root,this.holo.root);
    this.scene.add(this.lab.set,this.room.set);
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.time=0;
    this.dt=0;
    this.voice=new Audio('assets/audio/rift-alert.mp3');
    this.voice.preload='auto';
    this.voice.volume=.72;
    this.call=new FirestormCall(depth);
    this.cues=[[.88,alarm],[1.24,()=>{
      if(AudioFX.enabled)this.playAlert();
    }],[1.98,alarm],[3.08,alarm],[4.18,alarm],[5.47,connect],[7.31,connect],
      [8.68,()=>AudioFX.synth(sound=>sound('bandpass',1900,410,.84,.32,.05,.24))],
      [9.3,signal],[13.07,signal],[17.72,signal]];
    this.lines=[
      [0,'Rift Lab',''],
      [.9,'Breach detected','UAEC have breached the Rift.'],
      [4.45,'Firestorm','Outer Citizen #3685'],
      [cut,'Citizen quarters',''],
      [7.82,'Firestorm → '+player.name,'Citizen, wake up!'],
      [9.38,'Firestorm','The UAEC have breached the Rift. Floor '+depth+'.'],
      [13.18,'Firestorm','Get down there now. Stop Commander Voss before his troops reach Neo Tokyo.']
    ];
    const hud=this.hud=document.createElement('div');
    hud.id='rift-intro';
    hud.innerHTML='<div class="film-fade"></div><div class="film-controls"><button type="button" class="audio"></button><button type="button" class="skip">Skip <kbd>Esc</kbd></button></div>'+
      '<div class="film-caption" role="status" aria-live="polite"><strong></strong><p></p></div><div class="film-progress"></div>';
    this.fade=hud.querySelector('.film-fade');
    this.progress=hud.querySelector('.film-progress');
    this.label=hud.querySelector('strong');
    this.dialog=hud.querySelector('p');
    const audio=hud.querySelector('.audio');
    const soundLabel=()=>{
      audio.textContent=AudioFX.enabled?'Sound on':'Sound off';
      audio.setAttribute('aria-pressed',String(AudioFX.enabled));
    };
    audio.onclick=()=>{
      AudioFX.enabled=!AudioFX.enabled;
      if(!AudioFX.enabled)this.voice.pause();
      else if(this.speaking)this.playAlert();
      this.call.sync(this.time);
      soundLabel();
    };
    soundLabel();
    hud.querySelector('.skip').onclick=()=>this.skip=true;
    hud.onkeydown=e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation()};
    document.body.appendChild(hud);
    this.visibility=()=>{
      this.last=null;
      if(document.hidden)this.voice.pause();
      else if(this.speaking && AudioFX.enabled)this.playAlert();
      this.call.sync(this.time);
    };
    document.addEventListener('visibilitychange',this.visibility);
  }

  playAlert(){
    this.voice.currentTime=Math.max(0,this.time-1.24);
    this.voice.play().catch(()=>{}); // Captions stay available if autoplay is restricted.
  }

  update(){
    if(this.skip||Input.consume('back')||Input.consume('confirm')||Input.consume('attackKey'))return true;
    Input.clearEdges();
    if(document.hidden)return false;
    const now=performance.now();
    const dt=this.dt=this.last==null?0:Math.min(.25,(now-this.last)/1000);
    this.last=now;
    this.time+=dt;
    const t=this.time;
    if(t>=end)return true;
    while(this.cues.length && this.cues[0][0]<=t)this.cues.shift()[1]();
    this.speaking=t>=1.24&&t<4.26;
    if(!this.speaking&&!this.voice.paused)this.voice.pause();
    this.call.sync(t);
    const line=this.lines.findLast(l=>l[0]<=t);
    if(line!==this.current){
      this.current=line;
      this.label.textContent=line[1];
      this.dialog.textContent=line[2];
      this.hud.dataset.mode=t<.9||t>=cut&&t<7.82?'place':t<4.45?'alarm':t<cut?'id':'call';
    }
    this.fade.style.opacity=Math.max(1-ramp(t,0,.38),1-ramp(Math.abs(t-cut),.03,.38),ramp(t,end-.62,end));
    this.progress.style.transform='scaleX('+t/end+')';
    return false;
  }

  render(renderer,aspect){
    const {time:t,dt,lab,room,camera}=this;
    this.clock.value=t;
    lab.set.visible=t<cut;
    room.set.visible=!lab.set.visible;
    const shot=(fov,x,y,z,tx,ty,tz)=>{
      camera.aspect=aspect;
      // Keep the action inside the frame on both portrait and ultra-wide displays.
      camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,1.55/aspect)));
      camera.updateProjectionMatrix();
      camera.position.set(x,y,z);
      camera.lookAt(tx,ty,tz);
    };
    if(t<cut){
      lab.draw(t);
      lab.alarm(t,this.reduced);
      operate(this.fire,t,dt,false);
      if(t<4.45){
        const k=this.reduced?.72:ramp(t,0,5.2);
        shot(33,mix(1.57,1.28,k),mix(2.67,2.48,k),mix(4.86,3.4,k),-.04+.15*k,2.08,-.98);
      }else{
        const k=this.reduced?.55:ramp(t,4.4,6.6);
        shot(49,.57-.18*k,2.29,-1.01,-.75,2.17,.44);
      }
    }else{
      wake(this.citizen,t,dt);
      const signal=ramp(t,7.32,7.98);
      room.emitter.visible=signal>0;
      room.emitter.scale.set(1,signal,1);
      room.emitter.rotation.y=t*.56;
      room.light.intensity=signal*(2.7+.15*Math.sin(t*8));
      this.holo.root.visible=signal>0;
      this.holo.root.position.set(1.53,.18+.026*Math.sin(t*2.7),-.26);
      this.holo.root.scale.setScalar(.84*signal);
      operate(this.holo,t,dt,true,this.call.mouth(t));
      if(t<13.18){
        const k=this.reduced?.85:ramp(t,7.02,10.33);
        shot(35,mix(-.84,.44,k),mix(2.78,1.97,k),mix(4.89,5.03,k),mix(-.82,.06,k),mix(1.02,1.48,k),0);
      }else{
        const k=this.reduced?.5:ramp(t,13.18,end);
        shot(32,-1.91+.3*k,2.09,2.34-.25*k,.81,1.77,-.25);
      }
    }
    renderer.render(this.scene,camera);
  }

  dispose(){
    document.removeEventListener('visibilitychange',this.visibility);
    this.voice.pause();
    this.call.stop();
    this.hud.remove();
    for(const actor of [this.fire,this.citizen,this.holo]){
      actor.root.removeFromParent();
      actor.dispose();
    }
    disposeTree(this.scene);
  }
}
