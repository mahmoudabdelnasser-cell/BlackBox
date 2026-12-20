// Prototype cabin audio, synthesized in the browser so reviewers can actually hear playback.
// It stands in for real recordings: engine hum, road noise and muffled voices.
// Only one sound plays at a time across the app.

let current = null

function noiseBuffer(ctx, seconds, brown) {
  const len = ctx.sampleRate * seconds
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1
    if (brown) { last = (last + 0.02 * white) / 1.02; data[i] = last * 3.5 } else data[i] = white
  }
  return buf
}

export function stopCabinAudio() {
  if (current) { current.stop(); current = null }
}

/**
 * Start cabin sound.
 * @param {object} o
 * @param {number} o.seed   varies engine pitch per recording/vehicle
 * @param {boolean} o.event play an event marker (three beeps) first
 * @param {boolean} o.moving louder road noise when the truck is moving
 * @param {number} o.volume 0..1
 */
export function startCabinAudio({ seed = 1, event = false, moving = true, volume = 0.7 } = {}) {
  stopCabinAudio()
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  const ctx = new Ctx()
  const master = ctx.createGain()
  master.gain.value = volume
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 256
  master.connect(analyser)
  analyser.connect(ctx.destination)
  const t0 = ctx.currentTime + 0.05
  const stops = []

  // engine: two detuned saws through a low-pass, with a slow rpm wobble
  const base = 34 + (seed % 9) * 2
  const engineLp = ctx.createBiquadFilter()
  engineLp.type = 'lowpass'; engineLp.frequency.value = 170
  const engineGain = ctx.createGain()
  engineGain.gain.value = moving ? 0.16 : 0.09
  engineLp.connect(engineGain).connect(master)
  for (const mult of [1, 2.01]) {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'; o.frequency.value = base * mult
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13 + (seed % 5) * 0.02
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 2.5 * mult
    lfo.connect(lfoGain).connect(o.frequency)
    o.connect(engineLp); o.start(t0); lfo.start(t0)
    stops.push(o, lfo)
  }

  // road and wind noise
  const road = ctx.createBufferSource()
  road.buffer = noiseBuffer(ctx, 4, true); road.loop = true
  const roadLp = ctx.createBiquadFilter(); roadLp.type = 'lowpass'; roadLp.frequency.value = moving ? 650 : 300
  const roadGain = ctx.createGain(); roadGain.gain.value = moving ? 0.5 : 0.18
  road.connect(roadLp).connect(roadGain).connect(master); road.start(t0)
  stops.push(road)

  // muffled voices: band-passed noise shaped into syllable-like bursts
  const voiceSrc = ctx.createBufferSource()
  voiceSrc.buffer = noiseBuffer(ctx, 3, false); voiceSrc.loop = true
  const formant = ctx.createBiquadFilter(); formant.type = 'bandpass'; formant.frequency.value = 900; formant.Q.value = 4
  const voiceGain = ctx.createGain(); voiceGain.gain.value = 0
  voiceSrc.connect(formant).connect(voiceGain).connect(master); voiceSrc.start(t0)
  stops.push(voiceSrc)
  let rnd = seed * 9301 + 49297
  const r = () => { rnd = (rnd * 9301 + 49297) % 233280; return rnd / 233280 }
  const talk = setInterval(() => {
    const now = ctx.currentTime
    if (r() < 0.45) return // pauses between phrases
    const syll = 3 + Math.floor(r() * 6)
    for (let i = 0; i < syll; i++) {
      const s = now + i * (0.16 + r() * 0.1)
      formant.frequency.setValueAtTime(600 + r() * 900, s)
      voiceGain.gain.setValueAtTime(0, s)
      voiceGain.gain.linearRampToValueAtTime(0.09 + r() * 0.05, s + 0.04)
      voiceGain.gain.linearRampToValueAtTime(0, s + 0.14)
    }
  }, 1400)

  // event marker
  if (event) {
    for (let i = 0; i < 3; i++) {
      const b = ctx.createOscillator(); b.frequency.value = 1046
      const g = ctx.createGain(); g.gain.value = 0
      b.connect(g).connect(master)
      const s = t0 + i * 0.22
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.18, s + 0.01); g.gain.setValueAtTime(0.18, s + 0.12); g.gain.linearRampToValueAtTime(0, s + 0.14)
      b.start(s); b.stop(s + 0.2)
    }
  }

  const handle = {
    analyser,
    setVolume(v) { master.gain.setTargetAtTime(v, ctx.currentTime, 0.05) },
    level() {
      const arr = new Uint8Array(analyser.frequencyBinCount)
      analyser.getByteTimeDomainData(arr)
      let peak = 0
      for (const x of arr) peak = Math.max(peak, Math.abs(x - 128))
      return Math.min(1, peak / 70)
    },
    stop() {
      clearInterval(talk)
      try { master.gain.setTargetAtTime(0, ctx.currentTime, 0.03); stops.forEach((n) => n.stop(ctx.currentTime + 0.1)) } catch { /* already stopped */ }
      setTimeout(() => ctx.close(), 200)
      if (current === handle) current = null
    },
  }
  current = handle
  return handle
}
