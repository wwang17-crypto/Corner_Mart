/* Tiny WebAudio sound effects (synthesised, no files): door chime, scanner beep + till ka-ching, shelf-filled pop, day-end jingle, level-up, UI click, truck horn. */
(function () {
  let ac = null, on = localStorage.getItem('cm_mute') !== '1';
  const ctx = () => { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } return ac; };
  function tone(f, t0, dur, type = 'sine', vol = 0.08, slide) {
    const a = ctx(); if (!a || !on) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  let lastDoor = 0, lastSale = 0, lastPop = 0;
  CM.sfx = {
    door() { const n = performance.now(); if (n - lastDoor < 700) return; lastDoor = n; tone(880, 0, 0.5, 'sine', 0.05); tone(660, 0.22, 0.7, 'sine', 0.05); },
    // checkout: a scanner beep, then the till's ka-ching
    sale() { const n = performance.now(); if (n - lastSale < 250) return; lastSale = n; tone(2093, 0, 0.06, 'square', 0.025); tone(1320, 0.09, 0.08, 'square', 0.03); tone(1760, 0.16, 0.25, 'triangle', 0.05); },
    pop() { const n = performance.now(); if (n - lastPop < 400) return; lastPop = n; tone(660, 0, 0.07, 'triangle', 0.05, 990); },  // a shelf filled up
    good() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.35, 'triangle', 0.06)); },     // a profitable day
    meh() { tone(392, 0, 0.3, 'triangle', 0.05); tone(330, 0.22, 0.45, 'triangle', 0.05); },            // a losing day
    level() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.2, 'sine', 0.05)); },       // level-up, task done
    click() { tone(520, 0, 0.05, 'triangle', 0.04); },
    truck() { tone(330, 0, 0.25, 'sawtooth', 0.03); tone(330, 0.32, 0.3, 'sawtooth', 0.03); },
    bad() { tone(220, 0, 0.18, 'square', 0.03, 160); },
    resume() { const a = ctx(); if (a && a.state === 'suspended') a.resume(); },
    toggle() { on = !on; localStorage.setItem('cm_mute', on ? '0' : '1'); return on; }, get on() { return on; } };
})();
