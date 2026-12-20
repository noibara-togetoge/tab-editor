import type { Score } from '../types/score';
import { createPluckedStringBuffer, createStudioReverbIR } from './physicalGuitar';
import { compileScoreTimeline } from './timeline';

/**
 * Renders the full Score offline using Web Audio OfflineAudioContext + Physical Guitar Synthesis
 * + Stereo Studio Reverb, and encodes to a standard 16-bit Stereo PCM WAV Blob.
 */
export async function renderScoreToWavBlob(score: Score): Promise<Blob> {
  const timeline = compileScoreTimeline(score);
  const sampleRate = 44100;
  const tailSec = 2.2;
  const totalSec = Math.max(1, timeline.totalDurationSec + tailSec);
  const totalFrames = Math.ceil(totalSec * sampleRate);

  const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);

  const compressor = offlineCtx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 18;
  compressor.ratio.value = 3.0;
  compressor.attack.value = 0.006;
  compressor.release.value = 0.16;

  const dryGain = offlineCtx.createGain();
  dryGain.gain.value = 0.88;

  const wetGain = offlineCtx.createGain();
  wetGain.gain.value = 0.24;

  const reverb = offlineCtx.createConvolver();
  reverb.buffer = createStudioReverbIR(offlineCtx, 1.5, 2.5);

  const bus = offlineCtx.createGain();
  bus.gain.value = 0.92;

  bus.connect(dryGain);
  bus.connect(reverb);
  reverb.connect(wetGain);

  dryGain.connect(compressor);
  wetGain.connect(compressor);
  compressor.connect(offlineCtx.destination);

  for (const ev of timeline.events) {
    const buf = createPluckedStringBuffer(offlineCtx, ev.midi, score.instrument, ev.durationSec, {
      palmMute: ev.palmMute,
      dead: ev.dead,
      harmonic: ev.harmonic,
    });
    const src = offlineCtx.createBufferSource();
    src.buffer = buf;

    const gain = offlineCtx.createGain();
    gain.gain.value = ev.velocity * 0.65;

    const panner = offlineCtx.createStereoPanner();
    panner.pan.value = ((3.5 - ev.stringNumber) / 3.5) * 0.22;

    src.connect(gain);
    gain.connect(panner);
    panner.connect(bus);
    src.start(ev.startSec);
  }

  const rendered = await offlineCtx.startRendering();
  return audioBufferToWavBlob(rendered);
}

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, Math.round(int16), true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}
