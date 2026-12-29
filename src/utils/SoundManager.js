export class SoundManager {
  constructor() {
    let storedMuted = false;
    try {
      storedMuted = localStorage.getItem('marble_wc_muted') === 'true';
    } catch (error) {
      storedMuted = false;
    }
    this.muted = storedMuted;
    this.paused = false;
    this.context = null;
    this.noiseBuffer = null;
  }

  // Pausa/retoma o áudio de jogo (usado pelo menu de pausa); não altera a preferência de mudo
  setPaused(paused) {
    if (this.paused === paused) return;
    this.paused = paused;
    if (!this.context) return;
    if (paused) {
      if (this.context.state === 'running') this.context.suspend();
    } else if (!this.muted && this.context.state === 'suspended') {
      this.context.resume();
    }
  }

  ensureContext() {
    if (this.muted || this.paused) return null;
    if (!this.context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      this.context = new AudioContextClass();
    }
    if (this.context.state === 'suspended') this.context.resume();
    return this.context;
  }

  setMuted(muted) {
    this.muted = muted;
    try {
      localStorage.setItem('marble_wc_muted', String(muted));
    } catch (error) {
      // Ignora se o armazenamento local estiver indisponível
    }
  }

  tone({ frequency, endFrequency, duration, type = 'sine', volume = 0.12, delay = 0 }) {
    const context = this.ensureContext();
    if (!context) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  playBounce() {
    this.tone({ frequency: 180, endFrequency: 90, duration: 0.08, type: 'sine', volume: 0.08 });
  }

  playHit(isCritical) {
    this.tone({
      frequency: isCritical ? 145 : 120,
      endFrequency: isCritical ? 35 : 40,
      duration: 0.15,
      type: isCritical ? 'square' : 'sawtooth',
      volume: isCritical ? 0.18 : 0.12
    });
  }

  playGunshot() {
    this.tone({
      frequency: 240,
      endFrequency: 55,
      duration: 0.065,
      type: 'square',
      volume: 0.09
    });
  }

  playSniperShot() {
    // Disparo de precisão: estalo mais grave e longo que o da AK-47
    this.tone({ frequency: 320, endFrequency: 45, duration: 0.22, type: 'sawtooth', volume: 0.16 });
    this.tone({ frequency: 900, endFrequency: 120, duration: 0.08, type: 'square', volume: 0.06 });
  }

  playRpgShot() {
    // Lançamento do RPG: baque grave com sopro metálico
    this.tone({ frequency: 170, endFrequency: 45, duration: 0.32, type: 'sawtooth', volume: 0.18 });
    this.tone({ frequency: 520, endFrequency: 90, duration: 0.14, type: 'square', volume: 0.07 });
  }

  playPickup(type) {
    const heart = type === 'heart';
    this.tone({ frequency: heart ? 523 : 440, endFrequency: heart ? 523 : 440, duration: 0.09, type: 'triangle', volume: 0.1 });
    this.tone({ frequency: heart ? 784 : 660, endFrequency: heart ? 784 : 660, duration: 0.12, type: 'triangle', volume: 0.1, delay: 0.08 });
  }

  playExplosion() {
    const context = this.ensureContext();
    if (!context) return;
    const duration = 0.4;
    // O buffer de ruído é gerado uma só vez e reutilizado nas explosões seguintes
    if (!this.noiseBuffer || this.noiseBuffer.sampleRate !== context.sampleRate) {
      const noise = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = noise;
    }
    const buffer = this.noiseBuffer;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(500, context.currentTime);
    filter.frequency.exponentialRampToValueAtTime(80, context.currentTime + duration);
    gain.gain.setValueAtTime(0.18, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start();
  }

  playWin() {
    [523, 659, 784, 1046].forEach((frequency, index) => {
      this.tone({ frequency, endFrequency: frequency, duration: 0.28, type: 'triangle', volume: 0.11, delay: index * 0.12 });
    });
  }
}
