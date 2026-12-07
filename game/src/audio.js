// Kampung Cup — every sound is synthesized with WebAudio: no audio files, no
// network. One job: kick thumps, whistles, crowd cheers and UI clicks.

export function createAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // A low bed of crowd murmur that runs under play.
      const bed = ctx.createBufferSource();
      bed.buffer = noiseBuffer(2);
      bed.loop = true;
      const bedFilter = ctx.createBiquadFilter();
      bedFilter.type = 'lowpass';
      bedFilter.frequency.value = 420;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.05;
      bed.connect(bedFilter);
      bedFilter.connect(crowdGain);
      crowdGain.connect(master);
      bed.start();
      return true;
    } catch {
      return false;
    }
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq, when = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur + 0.1);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  return {
    /** Call on the first user gesture so the browser unlocks audio. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    playEvent(event) {
      if (muted) return;
      if (!ensure()) return;
      if (event.type === 'kick') {
        tone(150 + 60 * (event.power ?? 0.5), 0.09, 'sine', 0.5, 0, 55);
        noiseBurst(0.06, 0.25, 900);
      } else if (event.type === 'tackle') {
        noiseBurst(0.12, 0.3, 500);
      } else if (event.type === 'save') {
        tone(180, 0.12, 'sine', 0.5, 0, 70);
        noiseBurst(0.5, 0.22, 1400);
      } else if (event.type === 'click') {
        tone(660, 0.06, 'triangle', 0.25);
      } else if (event.type === 'goal') {
        // The crowd erupts: a swell of noise, then a rising cheer.
        if (crowdGain) crowdGain.gain.setTargetAtTime(0.22, ctx.currentTime, 0.15);
        noiseBurst(1.6, 0.5, 1100);
        tone(523, 0.5, 'sine', 0.12, 0.1, 784);
        setTimeout(() => {
          if (crowdGain) crowdGain.gain.setTargetAtTime(0.05, ctx.currentTime, 0.8);
        }, 1800);
      } else if (event.type === 'whistle') {
        const times = event.times ?? 1;
        for (let i = 0; i < times; i += 1) {
          const long = i === times - 1 && times > 1;
          tone(2350, long ? 0.7 : 0.28, 'square', 0.12, i * 0.4);
          tone(2480, long ? 0.7 : 0.28, 'square', 0.06, i * 0.4);
        }
      }
    },
    /** A short jingle for the title screen: four notes, home-team colours. */
    jingle() {
      if (muted) return;
      if (!ensure()) return;
      const notes = [262, 330, 392, 523];
      notes.forEach((freq, i) => tone(freq, 0.22, 'triangle', 0.22, i * 0.16));
    },
  };
}
