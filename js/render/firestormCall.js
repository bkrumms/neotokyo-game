// One recording holds the ten-second call, followed by nine 800 ms number takes.
// Assemble the selected line before playback so the join doesn't depend on frame rate.
const start=7.82, seconds=10, slot=.8, firstFloor=31;

async function briefing(ctx,depth){
  const response=await fetch('assets/audio/firestorm.mp3');
  if(!response.ok)throw new Error('Missing Firestorm recording');
  const bank=await ctx.decodeAudioData(await response.arrayBuffer());
  const frame=t=>Math.round(t*bank.sampleRate);
  const track=ctx.createBuffer(1,frame(seconds),bank.sampleRate);
  const data=bank.getChannelData(0);
  track.copyToChannel(data.subarray(0,track.length),0);
  const number=frame(seconds+slot*(depth-firstFloor));
  // The word "Floor" ends just before this gap. Leave the next breath intact.
  track.copyToChannel(data.subarray(number,number+frame(.73)),0,frame(4.6));
  return track;
}

export class FirestormCall {
  constructor(depth){
    this.ctx=AudioFX.ensure();
    this.source=null;
    this.ready=this.ctx && briefing(this.ctx,depth).then(track=>this.track=track).catch(()=>{
      // The on-screen briefing still works offline or without MP3 support.
      this.track=null;
    });
  }

  stop(){
    if(!this.source)return;
    this.source.stop();
    this.source.disconnect();
    this.source=null;
  }

  sync(time){
    const {ctx,track}=this,offset=time-start;
    if(!track || offset<0 || offset>=seconds || !AudioFX.enabled || document.hidden || ctx.state!=='running'){
      this.stop();
      return;
    }
    // Realign only after a stall or a seek. Normal frames never restart the voice.
    if(this.source && Math.abs(ctx.currentTime-this.started-offset)<.2)return;
    this.stop();
    const source=this.source=ctx.createBufferSource();
    source.buffer=track;
    const gain=ctx.createGain();
    gain.gain.value=.45;
    source.connect(gain).connect(ctx.destination);
    this.started=ctx.currentTime-offset;
    source.start(0,offset);
  }

  // Animate from the recorded syllables even when the player mutes the call.
  mouth(time){
    const track=this.track,offset=time-start;
    if(!track || offset<0 || offset>=seconds)return 0;
    const data=track.getChannelData(0);
    const a=Math.max(0,Math.floor((offset-.035)*track.sampleRate));
    const b=Math.min(data.length,Math.ceil((offset+.05)*track.sampleRate));
    let power=0;
    for(let i=a;i<b;i+=4)power+=data[i]*data[i];
    return Math.min(1,Math.sqrt(power*4/(b-a))*7);
  }
}
