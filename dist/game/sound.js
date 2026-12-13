const pickupScale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];
const floor = 0.0001;

const signatureNotes = {
  kakashi:[880,1320,1760],
  guy:[185,247,370],
  minato:[1175,1568,2349],
  hashirama:[196,294,392],
  wukong:[523,659,988],
  nezha:[440,659,880],
  erlang:[740,988,1480]
};

export function gameSound(enabled, hero='naruto') {
  let context, bus, output, air, closed = false;
  let lastLanding = -Infinity, lastImpact = -Infinity;
  let awakeningDeadline = 0;
  const voices = new Set();

  function finishUnlock() {
    if (awakeningDeadline > performance.now() && context?.state === 'running') {
      awakeningDeadline = 0;
      play('awakening');
    }
  }

  function unlock() {
    if (!enabled || closed) return;
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio({ latencyHint: 'interactive' });
        bus = context.createDynamicsCompressor();
        bus.threshold.value = -17;
        bus.knee.value = 8;
        bus.ratio.value = 4;
        bus.attack.value = 0.006;
        bus.release.value = 0.12;
        output = context.createGain();
        output.gain.value = 0.72;
        bus.connect(output);
        output.connect(context.destination);
      }
      if (context.state === 'suspended' || context.state === 'interrupted') {
        context.resume().then(finishUnlock).catch(() => {});
      } else finishUnlock();
    } catch { /* Visual feedback is available when the browser disallows audio. */ }
  }

  function disconnect(voice) {
    voice.source.onended = null;
    voice.source.disconnect();
    voice.filter?.disconnect();
    voice.gain.disconnect();
    voices.delete(voice);
  }

  function finishVoice(voice, immediately) {
    if (immediately) {
      voice.source.stop();
      disconnect(voice);
      return;
    }
    if (voice.releasing) return;
    voice.releasing = true;
    const now = context.currentTime;
    const volume = voice.gain.gain;
    if (typeof volume.cancelAndHoldAtTime === 'function') {
      volume.cancelAndHoldAtTime(now);
    } else {
      const current = volume.value;
      volume.cancelScheduledValues(now);
      volume.setValueAtTime(current, now);
    }
    volume.linearRampToValueAtTime(0, now + 0.018);
    voice.source.stop(now + 0.02);
  }

  function attach(source, filter, start, duration, level, attack, charging) {
    if (voices.size >= 28) {
      source.disconnect();
      filter?.disconnect();
      return;
    }
    const gain = context.createGain();
    const peak = start + Math.min(duration * 0.85, attack);
    gain.gain.setValueAtTime(floor, start);
    gain.gain.linearRampToValueAtTime(level, peak);
    gain.gain.exponentialRampToValueAtTime(floor, start + duration);
    if (filter) {
      source.connect(filter);
      filter.connect(gain);
    } else {
      source.connect(gain);
    }
    gain.connect(bus);
    const voice = { source, gain, filter, charging, releasing: false };
    source.onended = () => disconnect(voice);
    voices.add(voice);
    source.start(start);
    source.stop(start + duration + 0.005);
  }

  function tone(from, to, delay, duration, level, wave = 'sine', attack = 0.012, charging = false) {
    const source = context.createOscillator();
    const start = context.currentTime + delay;
    source.type = wave;
    source.frequency.setValueAtTime(from, start);
    source.frequency.exponentialRampToValueAtTime(to, start + duration);
    attach(source, null, start, duration, level, attack, charging);
  }

  function whoosh(from, to, delay, duration, level, attack = 0.022, charging = false) {
    if (!air) {
      air = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = air.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const start = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = air;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + duration);
    attach(source, filter, start, duration, level, attack, charging);
  }

  function cancelCharge() {
    for (const voice of voices) if (voice.charging) finishVoice(voice, false);
  }

  function pause() {
    awakeningDeadline = 0;
    for (const voice of voices) finishVoice(voice, false);
  }

  function play(event, count = 0) {
    if (!enabled || closed) return;
    if (context?.state !== 'running') {
      if (event === 'awakening') awakeningDeadline = performance.now() + 800;
      return;
    }
    const notes=signatureNotes[hero];
    if(notes && (event==='cast'||event==='chargedCast')){
      const full=event==='chargedCast';
      const gap=hero==='minato'?.038:.068;
      for(let i=0;i<(full?3:2);i++){
        const pitch=notes[i];
        tone(pitch,pitch*1.01,gap*i,full?.43:.19,full?.048:.03,i===0?'triangle':'sine');
      }
    }
    switch (event) {
      case 'chargeCancel':
        cancelCharge();
        break;
      case 'chargeStart':
        cancelCharge();
        whoosh(380, 2300, 0, 0.88, 0.12, 0.59, true);
        tone(148, 332, 0, 0.84, 0.055, 'triangle', 0.59, true);
        tone(296, 665, 0.06, 0.78, 0.034, 'sine', 0.55, true);
        break;
      case 'chargedCast':
        cancelCharge();
        tone(236, 82, 0, 0.35, 0.15, 'triangle');
        whoosh(2100, 410, 0.015, 0.53, 0.23);
        tone(840, 280, 0.03, 0.3, 0.065);
        tone(1260, 630, 0.09, 0.35, 0.032);
        break;
      case 'chakraImpact':
        if (context.currentTime - lastImpact < 0.085) break;
        lastImpact = context.currentTime;
        tone(184, 58, 0, 0.24, 0.13, 'triangle', 0.005);
        whoosh(2500, 660, 0, 0.21, 0.2, 0.004);
        tone(932, 587, 0.022, 0.24, 0.04);
        tone(1174, 880, 0.07, 0.24, 0.027);
        break;
      case 'awakening':
        [392, 494, 587, 784].forEach((pitch, i) => tone(pitch, pitch * 1.005, i * 0.075, 0.52, 0.072, 'sine', 0.025));
        whoosh(530, 1650, 0, 0.58, 0.105, 0.27);
        break;
      case 'cast':
        cancelCharge();
        tone(160, 310, 0, 0.15, 0.066, 'triangle');
        whoosh(1300, 480, 0.013, 0.22, 0.127);
        tone(705, 270, 0.04, 0.16, 0.041);
        break;
      case 'pickup': {
        const pitch = pickupScale[(Math.max(1, count) - 1) % pickupScale.length];
        tone(pitch, pitch, 0, 0.25, 0.09);
        tone(pitch * 1.5, pitch * 1.5, 0.05, 0.28, 0.055);
        break;
      }
      case 'jump': tone(240, 407, 0, 0.125, 0.045, 'triangle'); break;
      case 'double':
        tone(428, 640, 0, 0.12, 0.049, 'triangle');
        tone(650, 770, 0.07, 0.12, 0.036);
        break;
      case 'wood':
        tone(163, 62, 0, 0.17, 0.082, 'triangle');
        tone(860, 310, 0.014, 0.075, 0.03);
        break;
      case 'flag':
        tone(523, 523, 0, 0.22, 0.05);
        tone(784, 784, 0.09, 0.32, 0.053);
        break;
      case 'recover':
        tone(392, 392, 0, 0.15, 0.055);
        tone(494, 494, 0.13, 0.24, 0.045);
        break;
      case 'finish':
        [523, 659, 784, 1047].forEach((pitch, i) => tone(pitch, pitch, i * 0.1, 0.37, 0.065));
        break;
      case 'land':
        if (context.currentTime - lastLanding > 0.25) {
          lastLanding = context.currentTime;
          tone(110, 64, 0, 0.07, 0.028, 'triangle');
        }
        break;
    }
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (enabled) return unlock();
    awakeningDeadline = 0;
    for (const voice of voices) finishVoice(voice, true);
    if (context?.state === 'running') context.suspend().catch(() => {});
  }

  function close() {
    closed = true;
    for (const voice of voices) finishVoice(voice, true);
    bus?.disconnect();
    output?.disconnect();
    if (context && context.state !== 'closed') context.close().catch(() => {});
    context = bus = output = air = null;
  }

  return { unlock, play, cancelCharge, pause, setEnabled, close };
}
