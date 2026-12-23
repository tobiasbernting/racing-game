import type { Car, Input } from './model';

// Four-cylinder firing frequency plus a lower exhaust harmonic. Filtered
// noise follows slip and surface speed independently of the rev counter.
export function engineAudio() {
  const ctx = new AudioContext();
  const mix = ctx.createGain(),
    filter = ctx.createBiquadFilter();
  mix.gain.value = 0;
  mix.connect(ctx.destination);
  filter.connect(mix);
  const engine = ctx.createOscillator(),
    exhaust = ctx.createOscillator();
  engine.type = 'sawtooth';
  exhaust.type = 'triangle';
  for (const osc of [engine, exhaust]) {
    osc.connect(filter);
    osc.start();
  }
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource(),
    road = ctx.createBiquadFilter(),
    level = ctx.createGain();
  source.buffer = noise;
  source.loop = true;
  road.type = 'bandpass';
  source.connect(road).connect(level).connect(mix);
  source.start();
  return {
    resume: () => void ctx.resume(),
    update(c: Car, u: Input, id: number, enabled: boolean) {
      const adjust = (param: AudioParam, target: number) => param.setTargetAtTime(target, ctx.currentTime, 0.045);
      adjust(mix.gain, enabled ? 0.067 : 0);
      adjust(engine.frequency, c.rpm / 30);
      adjust(exhaust.frequency, c.rpm / 60);
      adjust(filter.frequency, 210 + u.gas * 430 + (c.boost ? 480 : 0));
      const skid = Math.min(1, Math.abs(c.side) / 6);
      adjust(road.frequency, c.scrape ? 180 : id === 3 ? 1150 + skid * 430 : 460 + id * 180);
      adjust(road.Q, id === 3 ? 4 : 0.7);
      adjust(level.gain, Math.min(0.6, c.speed / 55) + skid * 2 + (c.scrape > 0.61 ? 4 : 0));
    },
  };
}
