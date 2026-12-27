// All cue times are in AudioContext seconds. A late download joins the
// round in progress, so the final beat still lands near the countdown.
(() => {
  'use strict';
  // Optional soundtrack path, relative to the game page.
  const music = document.currentScript?.dataset.music;
  const url = music ? new URL(music, document.baseURI).href : '';
  const local = url.startsWith('file:');
  const direct = local ? new Audio(url) : null;
  const bytes = url && !local && fetch(url, { priority: 'low' })
    .then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  let ctx, out, master, noise, track, source;
  let muted = false, state = 'idle', offset = 0, since = 0;

  function unlock() {
    const Engine = window.AudioContext || window.webkitAudioContext;
    if (!Engine) return;
    if (!ctx) {
      try { ctx = new Engine({ latencyHint: 'interactive' }); }
      catch { return; }
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
      out = ctx.createGain();
      out.connect(master);
      noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.6), ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      if (bytes) bytes.then(data => {
        if (!data) return;
        ctx.decodeAudioData(data, decoded => {
          track = decoded;
          if (state === 'playing') cueMusic();
        }, () => {});
      });
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function setMuted(flag) {
    muted = !!flag;
    if (direct) direct.muted = muted;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.004);
  }

  function hush() {
    // Clear only existing cues. A fresh cue (e.g. the result) can play immediately.
    if (!out) return;
    const old = out;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.004);
    setTimeout(() => old.disconnect(), 75);
    out = ctx.createGain();
    out.connect(master);
  }

  function cueMusic() {
    if (direct) {
      direct.volume = 0.49;
      direct.play().catch(() => {});
      return;
    }
    if (!track || !ctx) return;
    const position = offset + ctx.currentTime - since;
    if (position >= track.duration) return;
    const node = ctx.createBufferSource();
    const volume = ctx.createGain();
    node.buffer = track;
    node.connect(volume).connect(master);
    volume.gain.value = 0;
    volume.gain.setTargetAtTime(0.49, ctx.currentTime, 0.005);
    node.start(0, position);
    source = { node, volume };
  }

  function fadeMusic() {
    if (direct) direct.pause();
    if (!source) return;
    source.volume.gain.setTargetAtTime(0, ctx.currentTime, 0.005);
    source.node.stop(ctx.currentTime + 0.03);
    source = null;
  }

  function pause() {
    if (state !== 'playing') return;
    if (ctx) offset += ctx.currentTime - since;
    state = 'paused';
    hush();
    fadeMusic();
  }
  function resume() {
    if (state !== 'paused') return;
    unlock();
    state = 'playing';
    since = ctx ? ctx.currentTime : 0;
    cueMusic();
  }
  function stop() {
    fadeMusic();
    if (direct) direct.currentTime = 0;
    state = 'idle';
    offset = 0;
  }
  function start() {
    stop();
    state = 'paused';
    resume();
  }

  // A chirp or a pass of band-limited noise, with a short attack and
  // exponential decay. Schedule in the audio thread, never with timers.
  function fx(wave, delay, length, from, to, peak, attack = 0.004) {
    const t = ctx.currentTime + delay;
    const end = t + length;
    const gain = ctx.createGain();
    const hiss = wave === 'noise';
    const voice = hiss ? ctx.createBufferSource() : ctx.createOscillator();
    let filter = voice;
    if (hiss) {
      voice.buffer = noise;
      filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1;
      voice.connect(filter);
    } else voice.type = wave;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, end);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    filter.connect(gain).connect(out);
    voice.start(t);
    voice.stop(end);
  }

  function play(event, combo = 1) {
    if (!ctx || muted) return;
    const pitch = 1 + Math.min(12, Math.max(0, combo - 1)) * 0.043;
    switch (event) {
      case 'tap':
        fx('sine', 0, 0.095, 580, 170, 0.24);
        fx('noise', 0, 0.041, 5200, 1200, 0.14);
        break;
      case 'hit':
        fx('sine', 0, 0.135, 205 * pitch, 1620 * pitch, 0.33, 0.019);
        fx('triangle', 0.04, 0.21, 835 * pitch, 1320 * pitch, 0.17, 0.012);
        fx('noise', 0, 0.064, 4700, 620, 0.25);
        if (combo >= 3) fx('sine', 0.089, 0.18, 1650 * pitch, 2200 * pitch, 0.075);
        break;
      case 'miss':
        for (const t of [0, 0.103]) {
          fx('sawtooth', t, 0.16, 196 - 410 * t, 63, 0.13, 0.024);
          fx('square', t, 0.15, 201 - 410 * t, 68, 0.071, 0.017);
          fx('noise', t, 0.082, 2200, 370, 0.18);
        }
        break;
      case 'tick':
        fx('triangle', 0, 0.105, 1310, 1160, 0.19);
        fx('noise', 0, 0.037, 7000, 3300, 0.21);
        break;
      case 'flash':
        fx('noise', 0, 0.095, 5200, 2200, 0.36);
        fx('triangle', 0, 0.064, 880, 280, 0.2);
        fx('noise', 0.068, 0.15, 2400, 490, 0.39);
        fx('triangle', 0.068, 0.097, 490, 110, 0.28);
        break;
      case 'fever':
        fx('noise', 0, 0.51, 340, 7900, 0.3, 0.25);
        fx('triangle', 0, 0.44, 190, 2420, 0.17, 0.155);
        fx('sine', 0.245, 0.31, 187, 45, 0.34);
        break;
      case 'finish':
        fx('sine', 0, 0.49, 172, 35, 0.32);
        fx('triangle', 0, 0.58, 1030, 118, 0.21, 0.077);
        fx('sawtooth', 0, 0.46, 520, 105, 0.084, 0.077);
        fx('noise', 0, 0.39, 5100, 400, 0.24);
        break;
      case 'record':
        for (let i = 0; i < 7; i++) {
          const hz = 952 + i * 302;
          fx('sine', 0.049 * i, 0.41, hz, hz * 1.067, 0.104);
          fx('noise', 0.049 * i, 0.08, hz * 2.4, hz, 0.124);
        }
        break;
    }
  }

  window.sfx = { unlock, setMuted, start, pause, resume, stop, play };
})();
