// All sound is synthesised with WebAudio — no audio files, no network. The context is
// created lazily on the first user gesture (browsers block sound before one), every call
// is guarded, and M toggles mute. Each effect is a few oscillators: a gobble is two
// descending chirps, a coin is a bright ping, a hit is a low thud.

export function createSoundBoard() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
    } catch {
      context = null;
    }
    return context;
  }

  /** One short tone: frequency slides from `from` to `to` over `seconds`. */
  function tone(from, to, seconds, type, gainValue, delay) {
    if (muted) return;
    const audio = ensure();
    if (audio === null) return;
    try {
      if (audio.state === 'suspended') void audio.resume();
      const start = audio.currentTime + (delay || 0);
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type || 'sine';
      oscillator.frequency.setValueAtTime(from, start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + seconds);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainValue || 0.12, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + seconds + 0.02);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    click() {
      tone(660, 660, 0.06, 'square', 0.05);
    },
    jump() {
      tone(280, 620, 0.16, 'sine', 0.1);
    },
    land() {
      tone(160, 90, 0.08, 'triangle', 0.07);
    },
    corn() {
      tone(880, 880, 0.07, 'sine', 0.09);
      tone(1318, 1318, 0.1, 'sine', 0.08, 0.06);
    },
    feather() {
      tone(523, 523, 0.09, 'sine', 0.09);
      tone(659, 659, 0.09, 'sine', 0.09, 0.08);
      tone(784, 784, 0.14, 'sine', 0.09, 0.16);
    },
    gobble() {
      tone(320, 180, 0.09, 'square', 0.06);
      tone(300, 170, 0.09, 'square', 0.06, 0.1);
      tone(340, 200, 0.12, 'square', 0.06, 0.2);
    },
    hit() {
      tone(220, 60, 0.25, 'sawtooth', 0.14);
    },
    stage() {
      tone(392, 392, 0.1, 'triangle', 0.1);
      tone(523, 523, 0.16, 'triangle', 0.1, 0.1);
    },
    caught() {
      tone(392, 392, 0.16, 'sawtooth', 0.11);
      tone(311, 311, 0.16, 'sawtooth', 0.11, 0.16);
      tone(233, 110, 0.4, 'sawtooth', 0.12, 0.32);
    },
    escaped() {
      const notes = [523, 659, 784, 1046];
      for (let index = 0; index < notes.length; index += 1) {
        tone(notes[index], notes[index], 0.16, 'triangle', 0.1, index * 0.12);
      }
    },
  };
}
