import { Life } from "./life.mjs";
import { N } from "./world.mjs";
import { chord, clock, moods, noteSteps, period, steps } from "./score.mjs";

// Each pitched voice is a small additive instrument with a faster decay
// for upper partials. All partials release before the third following step.
function voice(ctx, bus, note, mood, time) {
  const pan = ctx.createStereoPanner();
  pan.pan.value = note.pan;
  pan.connect(bus);
  const end = time + noteSteps * period(mood);
  const fundamental = 440 * 2 ** ((note.midi - 69) / 12);
  const total = mood.partials.reduce((sum, [, amp]) => sum + amp, 0);
  for (const [ratio, amp] of mood.partials) {
    const oscillator = ctx.createOscillator(),
      env = ctx.createGain();
    oscillator.frequency.value = fundamental * ratio;
    const peak = (note.level * amp) / total;
    const attack = time + mood.attack;
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(peak, attack);
    env.gain.exponentialRampToValueAtTime(
      peak * Math.exp(-mood.decay * Math.sqrt(ratio)),
      end - 0.095,
    );
    env.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(env).connect(pan);
    oscillator.start(time);
    oscillator.stop(end);
  }
}

export function player(overlay, board) {
  const head = overlay.querySelector(".beam");
  let context, session;
  function stop() {
    if (!session) return;
    clearInterval(session.timer);
    session.bus.disconnect();
    session = null;
    overlay.hidden = true;
    overlay.replaceChildren(head);
    context.suspend().catch(() => {});
  }
  async function start(mood, volume, take) {
    stop();
    context ??= new AudioContext();
    const bus = context.createGain();
    bus.gain.value = volume;
    bus.connect(context.destination);
    const run = (session = { bus, events: [] });
    await context.resume();
    if (session !== run) return;
    run.epoch = context.currentTime + 0.065;
    run.dt = period(mood);
    const schedule = clock(run.epoch, mood);
    function tick() {
      if (session !== run) return;
      const now = context.currentTime;
      if (take && now >= run.epoch) {
        take.sample(now - run.epoch, board());
        if (session !== run) return;
      }
      schedule(now, (step, time) => {
        if (take && time - run.epoch >= take.duration) return;
        const { life, v } = board();
        for (const note of chord(life, v, step, mood)) {
          voice(context, bus, note, mood, time);
          take?.note(note, time - run.epoch);
          run.events.push({ note, time });
        }
      });
    }
    overlay.hidden = false;
    tick();
    run.timer = setInterval(tick, 25);
  }
  function paint() {
    if (!session?.epoch) return;
    const { epoch, dt, events } = session;
    const now = context.currentTime;
    const phase = (Math.max(0, (now - epoch) / dt) % steps) / steps;
    head.style.transform = `translateX(${(phase / 0.12 - 1) * 100}%)`;
    const { v } = board();
    for (let i = events.length - 1; i >= 0; i--) {
      const event = events[i],
        age = (now - event.time) / dt;
      if (age < 0) continue;
      if (age >= noteSteps) {
        event.light?.remove();
        events.splice(i, 1);
        continue;
      }
      if (!event.light) {
        event.light = document.createElement("div");
        event.light.className = "spark";
        overlay.append(event.light);
      }
      const { note, light } = event;
      if (event.view !== v) {
        event.view = v;
        light.style.left = ((note.x + 0.5 - v.x) * 100) / v.span + "%";
        light.style.top = ((note.y + 0.5 - v.y) * 100) / v.span + "%";
      }
      light.style.opacity = (1 - age / noteSteps) ** 2;
    }
  }
  return {
    start,
    stop,
    paint,
    volume(value) {
      if (session)
        session.bus.gain.setTargetAtTime(value, context.currentTime, 0.015);
    },
  };
}

function encodeWav(buffer) {
  const bytes = new ArrayBuffer(44 + buffer.length * 4);
  const data = new DataView(bytes);
  function tag(offset, s) {
    for (let i = 0; i < s.length; i++)
      data.setUint8(offset + i, s.charCodeAt(i));
  }
  const u32 = (offset, n) => data.setUint32(offset, n, true);
  const u16 = (offset, n) => data.setUint16(offset, n, true);
  tag(0, "RIFF");
  u32(4, bytes.byteLength - 8);
  tag(8, "WAVEfmt ");
  u32(16, 16);
  u16(20, 1);
  u16(22, 2);
  u32(24, buffer.sampleRate);
  u32(28, buffer.sampleRate * 4);
  u16(32, 4);
  u16(34, 16);
  tag(36, "data");
  u32(40, bytes.byteLength - 44);
  for (let ch = 0; ch < 2; ch++) {
    const samples = buffer.getChannelData(ch);
    for (let i = 0; i < samples.length; i++) {
      const fade = Math.min(
        1,
        (samples.length - i) / (0.1 * buffer.sampleRate),
      );
      const sample = Math.max(-1, Math.min(1, samples[i] * fade));
      data.setInt16(44 + 4 * i + 2 * ch, Math.round(sample * 32767), true);
    }
  }
  return new Blob([bytes], { type: "audio/wav" });
}

// Render the next 30 seconds on an independent simulation. No microphone,
// device playback or real-time waiting is needed to save the clip.
export async function wave(source, v, mood, volume, speed) {
  const rate = 44100;
  const ctx = new OfflineAudioContext(2, 30 * rate, rate);
  const gain = ctx.createGain();
  gain.gain.value = volume;
  gain.connect(ctx.destination);
  const game = new Life(N, N);
  game.cells.set(source.cells);
  game.locked = new Set(source.locked);
  game.next.set(source.next);
  game.generation = source.generation;
  let generation = 0;
  for (let i = 0; i * period(mood) < 30; i++) {
    const t = i * period(mood);
    while (generation < Math.floor(speed * t)) {
      game.step();
      generation++;
      if (generation % 16 === 0)
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
    for (const note of chord(game, v, i % steps, mood))
      voice(ctx, gain, note, mood, t);
  }
  return encodeWav(await ctx.startRendering());
}

// Replay the exact scheduled events. Re-simulating Life would lose edits,
// pans and dropped scheduler ticks that happened during the performance.
export async function renderEvents({ duration, volume, events, mood }) {
  const rate = 44100;
  const ctx = new OfflineAudioContext(2, Math.round(duration * rate), rate);
  const gain = ctx.createGain();
  gain.gain.value = volume;
  gain.connect(ctx.destination);
  for (const { note, time } of events)
    if (time < duration) voice(ctx, gain, note, mood, time);
  return encodeWav(await ctx.startRendering());
}
