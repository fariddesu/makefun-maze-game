// Pure Web Audio API procedural sound engine (zero external audio files).
// Shifts footstep acoustic brightness downward as the player approaches a dead end.

export function createAudioSynth() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) ctx = new Ctor();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, duration, type = 'sine', gainPeak = 0.08, delay = 0) {
    const ac = ensureContext();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    playStep(deadEndDamp = 0, isBacktrack = false) {
      // Bright limestone click in open corridors; hollow damped low thud in cul-de-sacs
      const base = isBacktrack ? 165 : 260 - deadEndDamp * 105;
      tone(base, base * 0.58, 0.065 + deadEndDamp * 0.04, 'triangle', 0.055);
      if (deadEndDamp > 0.35) {
        tone(112, 82, 0.14, 'sine', 0.032 * deadEndDamp, 0.03);
      }
    },
    playBump() {
      tone(110, 62, 0.08, 'square', 0.045);
    },
    playDeadEndWarn() {
      tone(220, 185, 0.18, 'sine', 0.055);
      tone(185, 146, 0.22, 'triangle', 0.04, 0.09);
    },
    playBreach() {
      tone(180, 52, 0.24, 'sawtooth', 0.095);
      tone(420, 110, 0.15, 'square', 0.055, 0.02);
    },
    playPrism() {
      tone(740, 1180, 0.22, 'sine', 0.07);
      tone(1110, 1480, 0.28, 'triangle', 0.05, 0.05);
    },
    playRelay() {
      tone(523.25, 659.25, 0.2, 'triangle', 0.075);
      tone(783.99, 1046.5, 0.32, 'sine', 0.065, 0.08);
    },
    playPin(rewound = false) {
      if (rewound) {
        tone(340, 880, 0.22, 'triangle', 0.075);
        tone(660, 990, 0.18, 'sine', 0.05, 0.06);
      } else {
        tone(580, 440, 0.11, 'triangle', 0.065);
      }
    },
    playShard() {
      tone(659.25, 880, 0.14, 'sine', 0.065);
      tone(987.77, 1318.5, 0.2, 'sine', 0.055, 0.06);
    },
    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => {
        tone(n, n * 1.01, 0.45, i % 2 === 0 ? 'triangle' : 'sine', 0.075, i * 0.075);
      });
    },
    playEclipseFail() {
      tone(240, 120, 0.45, 'sawtooth', 0.065);
      tone(160, 80, 0.55, 'triangle', 0.06, 0.14);
    },
  };
}
