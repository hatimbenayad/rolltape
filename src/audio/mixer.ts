import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { computeMotionTimeline } from "../motion/index.js";
import type { MotionTimeline, TimelineSceneSegment } from "../motion/index.js";
import { parseRenderConfig, parseTelemetry } from "../schema/index.js";
import type {
  AudioMode,
  BgmMode,
  RenderConfig,
  RollTapeTelemetry,
  SceneTransition,
  TtsProviderName,
} from "../schema/index.js";
import {
  BGM_SFX_DUCK_DB,
  BGM_TTS_DUCK_DB,
  applyBgmFadesAndDucking,
  decodeAndLoopBgmFile,
  synthesizeAmbientBgmBed,
} from "./bgm.js";
import {
  synthesizeKeystroke,
  synthesizeMouseClick,
  synthesizeTitlePop,
  synthesizeTransitionWhip,
  synthesizeZoomWhoosh,
} from "./sfx-synth.js";
import { resolveTtsProvider } from "./tts.js";
import type { TtsProvider } from "./tts.js";
import { DEFAULT_SAMPLE_RATE, encodeStereoWav, parseWavPcm } from "./wav-writer.js";

export interface BuildAudioTrackOptions {
  telemetry: RollTapeTelemetry;
  outputPath: string;
  timeline?: MotionTimeline;
  config?: Partial<RenderConfig>;
  sampleRate?: number;
  ttsProviderOverride?: TtsProvider;
  voice?: string;
  voiceSpeed?: number;
}

export interface VoiceSpan {
  sceneId: string;
  startMs: number;
  endMs: number;
}

export interface AudioMixResult {
  audioPath?: string;
  mode: AudioMode;
  bgmMode: BgmMode;
  ttsProvider: TtsProviderName;
  sampleRate: number;
  durationMs: number;
  sfxCounts: {
    clicks: number;
    keys: number;
    whooshes: number;
    transitions: number;
    titlePops: number;
  };
  narrationClips: number;
  voiceSpans?: VoiceSpan[];
  adjustedTelemetry?: RollTapeTelemetry;
  fallbackReason?: string;
}

interface SynthesizedSceneVoice {
  sceneId: string;
  left: Float32Array;
  right: Float32Array;
  durationMs: number;
}

const VOICE_BREATH_PAD_MS = 350;
const VOICE_MIN_GAP_MS = 220;

function mapVideoMsToOutputMs(
  segments: readonly TimelineSceneSegment[],
  videoMs: number,
): number {
  for (const seg of segments) {
    if (seg.videoStartMs !== null && seg.videoEndMs !== null) {
      if (videoMs >= seg.videoStartMs && videoMs <= seg.videoEndMs) {
        const videoSpan = Math.max(1, seg.videoEndMs - seg.videoStartMs);
        const outSpan = Math.max(1, seg.outEndMs - seg.outStartMs);
        return seg.outStartMs + ((videoMs - seg.videoStartMs) / videoSpan) * outSpan;
      }
    }
  }
  return videoMs;
}

function mixMonoIntoStereo(params: {
  left: Float32Array;
  right: Float32Array;
  clip: Float32Array;
  startSample: number;
  pan?: number; // -1 (left) .. +1 (right)
  gain?: number;
}): void {
  const pan = Math.max(-1, Math.min(1, params.pan ?? 0));
  const gain = params.gain ?? 1;
  // Equal-power stereo pan law
  const angle = ((pan + 1) * Math.PI) / 4;
  const gainL = Math.cos(angle) * Math.SQRT2 * 0.7071 * gain;
  const gainR = Math.sin(angle) * Math.SQRT2 * 0.7071 * gain;

  const start = Math.max(0, Math.round(params.startSample));
  const limit = Math.min(params.clip.length, params.left.length - start);
  for (let i = 0; i < limit; i += 1) {
    const s = params.clip[i] ?? 0;
    params.left[start + i] = (params.left[start + i] ?? 0) + s * gainL;
    params.right[start + i] = (params.right[start + i] ?? 0) + s * gainR;
  }
}

export async function buildStudioAudioTrack(
  options: BuildAudioTrackOptions,
): Promise<AudioMixResult> {
  const baseTelemetry = parseTelemetry(options.telemetry);
  const config = parseRenderConfig(options.config);
  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;

  if (config.audio === "off" && config.bgm.mode === "off") {
    return {
      audioPath: undefined,
      mode: "off",
      bgmMode: "off",
      ttsProvider: config.ttsProvider,
      sampleRate,
      durationMs: baseTelemetry.capture.durationMs,
      sfxCounts: { clicks: 0, keys: 0, whooshes: 0, transitions: 0, titlePops: 0 },
      narrationClips: 0,
    };
  }

  // Stage 1: Optional local TTS synthesis BEFORE final timeline layout so interstitial
  // title/outro scenes can expand to fit spoken narration without bleeding across cuts.
  const synthesizedClips: SynthesizedSceneVoice[] = [];
  let fallbackReason: string | undefined;

  if (config.audio === "tts") {
    const provider = resolveTtsProvider(config.ttsProvider, options.ttsProviderOverride);
    const available = await provider.isAvailable();

    if (!available) {
      fallbackReason = `TTS provider "${provider.name}" is not installed on PATH; rendered procedural SFX only.`;
    } else if (provider.name !== "silent") {
      const tmpTtsDir = path.join(
        os.tmpdir(),
        `rolltape-tts-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      );
      await mkdir(tmpTtsDir, { recursive: true });

      try {
        const voice = options.voice ?? config.voice;
        const speed = options.voiceSpeed ?? config.voiceSpeed;

        for (const scene of baseTelemetry.scenes) {
          const text = scene.narration ?? scene.caption;
          if (!text) continue;
          const sceneWav = path.join(tmpTtsDir, `${scene.id.replace(/[^a-zA-Z0-9_-]/g, "_")}.wav`);
          await provider.synthesizeScene({
            text,
            outputWavPath: sceneWav,
            voice,
            speed,
          });
          const decoded = parseWavPcm(await readFile(sceneWav));
          const durationMs = Math.round((decoded.left.length / Math.max(1, decoded.sampleRate)) * 1000);
          synthesizedClips.push({
            sceneId: scene.id,
            left: decoded.left,
            right: decoded.right,
            durationMs,
          });
        }
      } catch (err) {
        synthesizedClips.length = 0;
        fallbackReason = `TTS synthesis failed (${err instanceof Error ? err.message : String(err)}); rendered procedural SFX only.`;
      } finally {
        await rm(tmpTtsDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  }

  // Voice-driven pacing: expand ANY scene (interstitial OR recording) when spoken narration
  // is longer than the scene's base duration so voice clips NEVER bleed into the next scene.
  let telemetry = baseTelemetry;
  let timelineChanged = false;
  if (synthesizedClips.length > 0) {
    const clipById = new Map(synthesizedClips.map((c) => [c.sceneId, c]));
    const updatedScenes = baseTelemetry.scenes.map((scene) => {
      const clip = clipById.get(scene.id);
      if (!clip) return scene;

      const isRecording = (scene.kind ?? "recording") === "recording";
      const baseSpanMs = isRecording
        ? Math.max(100, scene.endMs - scene.startMs)
        : (scene.durationMs ?? 1800);
      const currentMs = Math.max(baseSpanMs, scene.durationMs ?? 0);
      const neededMs = Math.min(15_000, clip.durationMs + VOICE_BREATH_PAD_MS);

      if (neededMs > currentMs) {
        timelineChanged = true;
        return { ...scene, durationMs: neededMs };
      }
      return scene;
    });
    if (timelineChanged) {
      telemetry = parseTelemetry({ ...baseTelemetry, scenes: updatedScenes });
    }
  }

  const timeline =
    !timelineChanged && options.timeline
      ? options.timeline
      : computeMotionTimeline(telemetry, config);
  const effectiveDurationMs = Math.max(telemetry.capture.durationMs, timeline.durationMs);
  const totalDurationMs = effectiveDurationMs + 150;
  const totalSamples = Math.max(1, Math.ceil((totalDurationMs / 1000) * sampleRate));

  const sfxLeft = new Float32Array(totalSamples);
  const sfxRight = new Float32Array(totalSamples);

  const clickClip = synthesizeMouseClick(sampleRate);
  const whooshInClip = synthesizeZoomWhoosh(sampleRate, "in");
  const whooshOutClip = synthesizeZoomWhoosh(sampleRate, "out");
  const titlePopClip = synthesizeTitlePop(sampleRate, "title");
  const outroPopClip = synthesizeTitlePop(sampleRate, "outro");
  const transitionClipCache = new Map<Exclude<SceneTransition, "none">, Float32Array>();

  const getTransitionClip = (kind: Exclude<SceneTransition, "none">): Float32Array => {
    let cached = transitionClipCache.get(kind);
    if (!cached) {
      cached = synthesizeTransitionWhip(sampleRate, kind);
      transitionClipCache.set(kind, cached);
    }
    return cached;
  };

  let clicks = 0;
  let keys = 0;
  let whooshes = 0;
  let transitions = 0;
  let titlePops = 0;
  const vw = Math.max(1, telemetry.capture.viewportWidth);

  if (config.audio !== "off") {
    for (const event of telemetry.events) {
      const outMs = mapVideoMsToOutputMs(timeline.segments, event.tMs);
      const startSample = Math.round((outMs / 1000) * sampleRate);
      if (event.type === "click") {
        // Subtle ±18% stereo positioning following cursor horizontal coordinate
        const pan = ((event.x / vw) * 2 - 1) * 0.18;
        mixMonoIntoStereo({
          left: sfxLeft,
          right: sfxRight,
          clip: clickClip,
          startSample,
          pan,
          gain: 1.0,
        });
        clicks += 1;
      } else if (event.type === "key") {
        const isShortcut = !event.isTyping || event.modifiers.length > 0 || event.key.length > 1;
        const keyClip = synthesizeKeystroke(sampleRate, keys + event.key.charCodeAt(0), isShortcut);
        mixMonoIntoStereo({
          left: sfxLeft,
          right: sfxRight,
          clip: keyClip,
          startSample,
          pan: 0,
          gain: 1.0,
        });
        keys += 1;
      }
    }

    for (const impulse of timeline.zoomImpulses) {
      const startSample = Math.round((impulse.tMs / 1000) * sampleRate);
      const clip = impulse.direction === "in" ? whooshInClip : whooshOutClip;
      mixMonoIntoStereo({
        left: sfxLeft,
        right: sfxRight,
        clip,
        startSample,
        pan: 0,
        gain: Math.min(1.2, 0.7 + impulse.magnitude * 0.5),
      });
      whooshes += 1;
    }

    for (const impulse of timeline.transitionImpulses) {
      const startSample = Math.round((impulse.tMs / 1000) * sampleRate);
      const clip = getTransitionClip(impulse.kind);
      const pan = impulse.kind === "whip-left" ? -0.18 : 0;
      mixMonoIntoStereo({
        left: sfxLeft,
        right: sfxRight,
        clip,
        startSample,
        pan,
        gain: 0.92,
      });
      transitions += 1;
    }

    for (const impulse of timeline.titleImpulses) {
      const startSample = Math.round((impulse.tMs / 1000) * sampleRate);
      const clip = impulse.kind === "outro" ? outroPopClip : titlePopClip;
      mixMonoIntoStereo({
        left: sfxLeft,
        right: sfxRight,
        clip,
        startSample,
        pan: 0,
        gain: 0.9,
      });
      titlePops += 1;
    }

    for (const impulse of timeline.interactionImpulses) {
      const startSample = Math.round((impulse.tMs / 1000) * sampleRate);
      if (impulse.kind === "stat-pop") {
        mixMonoIntoStereo({
          left: sfxLeft,
          right: sfxRight,
          clip: titlePopClip,
          startSample,
          pan: 0,
          gain: 0.95,
        });
        titlePops += 1;
      } else {
        mixMonoIntoStereo({
          left: sfxLeft,
          right: sfxRight,
          clip: clickClip,
          startSample,
          pan: 0,
          gain: 1.05,
        });
        clicks += 1;
      }
    }
  }

  // Stage 2: Place synthesized voiceover clips on the exact stitched timeline with a hard
  // non-overlap cursor invariant so two voiceover clips can NEVER overlap by even 1 sample.
  const voiceLeft = new Float32Array(totalSamples);
  const voiceRight = new Float32Array(totalSamples);
  const duckMask = new Uint8Array(totalSamples);
  const segById = new Map(timeline.segments.map((seg) => [seg.id, seg]));
  const minGapSamples = Math.round((VOICE_MIN_GAP_MS / 1000) * sampleRate);
  let nextVoiceCursorSample = 0;
  const voiceSpans: VoiceSpan[] = [];

  for (const clip of synthesizedClips) {
    const segStartMs = segById.get(clip.sceneId)?.outStartMs ?? 0;
    const desiredStartSample = Math.max(0, Math.round(((segStartMs + 80) / 1000) * sampleRate));
    const startSample = Math.max(desiredStartSample, nextVoiceCursorSample);
    const limit = Math.min(clip.left.length, totalSamples - startSample);
    if (limit <= 0) continue;

    for (let i = 0; i < limit; i += 1) {
      voiceLeft[startSample + i] = (voiceLeft[startSample + i] ?? 0) + (clip.left[i] ?? 0) * 0.88;
      voiceRight[startSample + i] =
        (voiceRight[startSample + i] ?? 0) + (clip.right[i] ?? 0) * 0.88;
      duckMask[startSample + i] = 1;
    }

    voiceSpans.push({
      sceneId: clip.sceneId,
      startMs: Math.round((startSample / sampleRate) * 1000),
      endMs: Math.round(((startSample + limit) / sampleRate) * 1000),
    });
    nextVoiceCursorSample = startSample + limit + minGapSamples;
  }

  // Optional BGM audio bed (procedural ambient pulse or decoded/looped user file)
  let bgmLeft: Float32Array | undefined;
  let bgmRight: Float32Array | undefined;

  if (config.bgm.mode === "auto") {
    const rawBed = synthesizeAmbientBgmBed(totalSamples, sampleRate);
    const processed = applyBgmFadesAndDucking({
      bgm: rawBed,
      volume: config.bgm.volume,
      sfxLeft,
      sfxRight,
      ttsMask: duckMask,
      sfxDuckDb: Math.min(BGM_SFX_DUCK_DB, config.bgm.duckDb),
      ttsDuckDb: Math.min(BGM_TTS_DUCK_DB, config.bgm.duckDb),
    });
    bgmLeft = processed.left;
    bgmRight = processed.right;
  } else if (config.bgm.mode === "file" && config.bgm.path) {
    const rawBed = await decodeAndLoopBgmFile(config.bgm.path, totalSamples, sampleRate);
    const processed = applyBgmFadesAndDucking({
      bgm: rawBed,
      volume: config.bgm.volume,
      sfxLeft,
      sfxRight,
      ttsMask: duckMask,
      sfxDuckDb: Math.min(BGM_SFX_DUCK_DB, config.bgm.duckDb),
      ttsDuckDb: Math.min(BGM_TTS_DUCK_DB, config.bgm.duckDb),
    });
    bgmLeft = processed.left;
    bgmRight = processed.right;
  }

  // Combine SFX (ducked -6dB wherever narration is active) + voiceover + BGM bed
  const masterLeft = new Float32Array(totalSamples);
  const masterRight = new Float32Array(totalSamples);
  for (let i = 0; i < totalSamples; i += 1) {
    const sfxGain = duckMask[i] === 1 ? 0.5 : 1.0;
    masterLeft[i] =
      (sfxLeft[i] ?? 0) * sfxGain + (voiceLeft[i] ?? 0) + (bgmLeft ? (bgmLeft[i] ?? 0) : 0);
    masterRight[i] =
      (sfxRight[i] ?? 0) * sfxGain + (voiceRight[i] ?? 0) + (bgmRight ? (bgmRight[i] ?? 0) : 0);
  }

  const outputPath = path.resolve(options.outputPath);
  await mkdir(path.dirname(outputPath), { recursive: true });
  const wavBuffer = encodeStereoWav(masterLeft, masterRight, sampleRate);
  await writeFile(outputPath, wavBuffer);

  return {
    audioPath: outputPath,
    mode: config.audio,
    bgmMode: config.bgm.mode,
    ttsProvider: config.ttsProvider,
    sampleRate,
    durationMs: effectiveDurationMs,
    sfxCounts: { clicks, keys, whooshes, transitions, titlePops },
    narrationClips: synthesizedClips.length,
    voiceSpans: voiceSpans.length > 0 ? voiceSpans : undefined,
    adjustedTelemetry: timelineChanged ? telemetry : undefined,
    fallbackReason,
  };
}
