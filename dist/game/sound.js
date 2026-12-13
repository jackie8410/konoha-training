export function gameSound(enabled) {
  let context=null, lastLanding=0;
  const scale=[523.25,587.33,659.25,783.99,880,1046.5,1174.66,1318.5,1567.98];
  function unlock(){
    if(!enabled)return;
    try{
      if(!context){const Audio=window.AudioContext||window.webkitAudioContext;if(Audio)context=new Audio();}
      if(context?.state==='suspended')context.resume().catch(()=>{});
    }catch{}
  }
  function note(from,to,delay,duration,level,wave='sine') {
    if(!context||context.state!=='running')return;
    const oscillator=context.createOscillator(), gain=context.createGain();
    const start=context.currentTime+delay;
    oscillator.type=wave;oscillator.frequency.setValueAtTime(from,start);oscillator.frequency.exponentialRampToValueAtTime(to,start+duration);
    gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(level,start+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    oscillator.connect(gain);gain.connect(context.destination);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};oscillator.start(start);oscillator.stop(start+duration+.02);
  }
  function play(event,n=0) {
    if(!enabled||!context)return;
    if(event==='pickup'){
      const f=scale[(Math.max(1,n)-1)%scale.length];note(f,f,.002,.25,.09);note(f*1.5,f*1.5,.05,.28,.055);
    }else if(event==='jump')note(240,407,0,.125,.045,'triangle');
    else if(event==='double'){note(428,640,0,.12,.049,'triangle');note(650,770,.07,.12,.036);}
    else if(event==='cast'){note(105,365,0,.18,.058,'triangle');note(780,150,.05,.19,.04);}
    else if(event==='wood'){note(163,62,0,.17,.082,'triangle');note(860,310,.014,.075,.03);}
    else if(event==='flag'){note(523,523,0,.22,.05);note(784,784,.09,.32,.053);}
    else if(event==='recover'){note(392,392,0,.15,.055);note(494,494,.13,.24,.045);}
    else if(event==='finish'){[523,659,784,1047].forEach((f,i)=>note(f,f,i*.1,.37,.065));}
    else if(event==='land' && context.currentTime-lastLanding>.25){lastLanding=context.currentTime;note(110,64,0,.07,.028,'triangle');}
  }
  function setEnabled(value){
    enabled=Boolean(value);
    if(enabled)unlock();else if(context?.state==='running')context.suspend().catch(()=>{});
  }
  return {unlock,play,setEnabled,close(){if(context&&context.state!=='closed')context.close().catch(()=>{});context=null;}};
}
