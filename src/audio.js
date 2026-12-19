/* Tiny WebAudio sound effects: door chime (two soft tones), till ka-ching, UI click, delivery truck horn. Muted until the first click. */
(function () {
  let ac = null, on = localStorage.getItem('cm_mute') !== '1';
  const ctx = () => { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } return ac; };
  function tone(f, t0, dur, type = 'sine', vol = 0.08, slide) {
    const a = ctx(); if (!a || !on) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  let lastDoor = 0, lastSale = 0;
  CM.sfx = {
    door() { const n = performance.now(); if (n - lastDoor < 700) return; lastDoor = n; tone(880, 0, 0.5, 'sine', 0.05); tone(660, 0.22, 0.7, 'sine', 0.05); },
    sale() { const n = performance.now(); if (n - lastSale < 250) return; lastSale = n; tone(1320, 0, 0.08, 'square', 0.03); tone(1760, 0.07, 0.25, 'triangle', 0.05); },
    click() { tone(520, 0, 0.05, 'triangle', 0.04); },
    truck() { tone(330, 0, 0.25, 'sawtooth', 0.03); tone(330, 0.32, 0.3, 'sawtooth', 0.03); },
    bad() { tone(220, 0, 0.18, 'square', 0.03, 160); },
    resume() { const a = ctx(); if (a && a.state === 'suspended') a.resume(); },
    toggle() { on = !on; localStorage.setItem('cm_mute', on ? '0' : '1'); return on; }, get on() { return on; } };
})();
