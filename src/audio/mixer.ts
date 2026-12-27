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
  fallbackReason?: string;
}

function mapVideoMsToOutputMs(
  segments: readonly TimelineSceneSegment[],
  videoMs: number,
): number {
  for (const seg of segments) {
    if (seg.videoStartMs !== null && seg.videoEndMs !== null) {
      if (videoMs >= seg.videoStartMs && videoMs <= seg.videoEndMs) {
        return seg.outStartMs + (videoMs - seg.videoStartMs);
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
  const telemetry = parseTelemetry(options.telemetry);
  const config = parseRenderConfig(options.config);
  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;

  if (config.audio === "off" && config.bgm.mode === "off") {
    return {
      audioPath: undefined,
      mode: "off",
      bgmMode: "off",
      ttsProvider: config.ttsProvider,
      sampleRate,
      durationMs: telemetry.capture.durationMs,
      sfxCounts: { clicks: 0, keys: 0, whooshes: 0, transitions: 0, titlePops: 0 },
      narrationClips: 0,
    };
  }

  const timeline = options.timeline ?? computeMotionTimeline(telemetry, config);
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
  }

  // Optional local TTS voiceover layer with automatic SFX ducking
  const voiceLeft = new Float32Array(totalSamples);
  const voiceRight = new Float32Array(totalSamples);
  const duckMask = new Uint8Array(totalSamples);
  let narrationClips = 0;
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
        const segById = new Map(timeline.segments.map((seg) => [seg.id, seg]));
        for (const scene of telemetry.scenes) {
          const text = scene.narration ?? scene.caption;
          if (!text) continue;
          const sceneWav = path.join(tmpTtsDir, `${scene.id.replace(/[^a-zA-Z0-9_-]/g, "_")}.wav`);
          await provider.synthesizeScene({
            text,
            outputWavPath: sceneWav,
            voice: options.voice,
          });
          const decoded = parseWavPcm(await readFile(sceneWav));
          const segStartMs = segById.get(scene.id)?.outStartMs ?? scene.startMs;
          const startSample = Math.round((segStartMs / 1000) * sampleRate);
          const limit = Math.min(decoded.left.length, totalSamples - startSample);
          for (let i = 0; i < limit; i += 1) {
            voiceLeft[startSample + i] =
              (voiceLeft[startSample + i] ?? 0) + (decoded.left[i] ?? 0) * 0.85;
            voiceRight[startSample + i] =
              (voiceRight[startSample + i] ?? 0) + (decoded.right[i] ?? 0) * 0.85;
            duckMask[startSample + i] = 1;
          }
          narrationClips += 1;
        }
      } catch (err) {
        fallbackReason = `TTS synthesis failed (${err instanceof Error ? err.message : String(err)}); rendered procedural SFX only.`;
      } finally {
        await rm(tmpTtsDir, { recursive: true, force: true }).catch(() => {});
      }
    }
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
    narrationClips,
    fallbackReason,
  };
}
