export function createAudio() {
  let context;
  let master;
  let muted = false;

  function unlock() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return;
    }
    const Audio = window.AudioContext;
    if (!Audio) return;
    try {
      context = new Audio();
      master = context.createGain();
      master.gain.value = muted ? 0 : .46;
      master.connect(context.destination);
      context.resume().catch(() => {});
      const rain = makeNoise(3);
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1150;
      const level = context.createGain();
      level.gain.value = .105;
      rain.loop = true;
      rain.connect(filter).connect(level).connect(master);
      rain.start();
    } catch {
      context = undefined;
    }
  }

  function makeNoise(duration) {
    const buffer = context.createBuffer(1, context.sampleRate * duration, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let seed = 1907;
    for (let i = 0; i < samples.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      samples[i] = seed / 2147483648 - 1;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    return source;
  }

  function tone(frequency, start, duration, volume, type) {
    const note = context.createOscillator();
    const gain = context.createGain();
    note.type = type;
    note.frequency.value = frequency;
    gain.gain.setValueAtTime(.001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .018);
    gain.gain.exponentialRampToValueAtTime(.001, start + duration);
    note.connect(gain).connect(master);
    note.start(start);
    note.stop(start + duration + .015);
  }

  function play(effect) {
    if (!context || muted || !effect) return;
    const now = context.currentTime;
    if (effect === 'chime') {
      [392, 523.25, 659.25].forEach((frequency, index) => tone(frequency, now + index * .075, .46, .13, 'sine'));
    } else if (effect === 'whoosh') {
      const air = makeNoise(.7);
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(480, now);
      filter.frequency.exponentialRampToValueAtTime(1720, now + .3);
      const gain = context.createGain();
      gain.gain.setValueAtTime(.001, now);
      gain.gain.exponentialRampToValueAtTime(.37, now + .13);
      gain.gain.exponentialRampToValueAtTime(.001, now + .65);
      air.connect(filter).connect(gain).connect(master);
      air.start(now);
      tone(330, now + .1, .56, .1, 'sine');
    } else {
      tone(183, now, .09, .095, 'triangle');
    }
  }

  function toggleMute() {
    muted = !muted;
    if (context) master.gain.setTargetAtTime(muted ? 0 : .46, context.currentTime, .025);
    return muted;
  }

  return { unlock, play, toggleMute };
}
