"use client";

/**
 * CINEASTE — Zero-Key In-Browser Whisper Transcription Engine
 *
 * Powers voice search seamlessly in Brave (which blocks Google's cloud
 * Web Speech proxy), Firefox (no SpeechRecognition API), and restricted
 * networks — 100% client-side via quantized ONNX Whisper (~39 MB, cached
 * in the browser after the first download).
 *
 * Loaded lazily at runtime from jsDelivr ESM CDN only when native
 * SpeechRecognition is unavailable or returns a network/service error,
 * adding 0 KB to the initial page bundle.
 */

const TRANSFORMERS_CDN_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/dist/transformers.min.js";
const WHISPER_MODEL_ID = "onnx-community/whisper-tiny";

const WHISPER_LANG_MAP: Record<string, string> = {
  en: "english",
  ta: "tamil",
  hi: "hindi",
  ml: "malayalam",
  te: "telugu",
  kn: "kannada",
  es: "spanish",
  fr: "french",
  de: "german",
  ja: "japanese",
  ko: "korean",
  zh: "chinese",
};

type TranscriberFn = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text?: string } | Array<{ text?: string }>>;

let pipelinePromise: Promise<TranscriberFn> | null = null;
let lastProgressPct = 0;
const progressListeners = new Set<(pct: number, status: string) => void>();

function notifyProgress(pct: number, status: string) {
  lastProgressPct = pct;
  progressListeners.forEach((fn) => {
    try {
      fn(pct, status);
    } catch {
      // Ignore listener errors
    }
  });
}

function dynamicImportExternal(url: string): Promise<any> {
  // Prevent Next.js / webpack from statically trying to bundle a remote ESM URL
  // eslint-disable-next-line no-new-func
  const importer = new Function("u", "return import(u)") as (u: string) => Promise<any>;
  return importer(url);
}

export function isLocalWhisperSupported(): boolean {
  if (typeof window === "undefined") return false;
  const hasMediaRecorder = typeof window.MediaRecorder !== "undefined";
  const hasGetUserMedia = Boolean(navigator.mediaDevices?.getUserMedia);
  const hasAudioContext =
    typeof window.AudioContext !== "undefined" ||
    typeof (window as any).webkitAudioContext !== "undefined";
  const hasWasm = typeof WebAssembly === "object";
  return hasMediaRecorder && hasGetUserMedia && hasAudioContext && hasWasm;
}

export function isWhisperReady(): boolean {
  return Boolean(pipelinePromise && lastProgressPct >= 100);
}

export function subscribeWhisperProgress(
  listener: (pct: number, status: string) => void
): () => void {
  progressListeners.add(listener);
  return () => {
    progressListeners.delete(listener);
  };
}

export function getOrLoadWhisper(): Promise<TranscriberFn> {
  if (pipelinePromise) return pipelinePromise;

  const fileProgress = new Map<string, { loaded: number; total: number }>();

  pipelinePromise = (async () => {
    notifyProgress(5, "Loading offline voice engine...");
    const mod = await dynamicImportExternal(TRANSFORMERS_CDN_URL);

    if (mod?.env) {
      mod.env.allowLocalModels = false;
      mod.env.useBrowserCache = true;
      // Avoid SharedArrayBuffer requirement so YouTube iframes & TMDB images work without COOP/COEP
      if (
        mod.env.backends?.onnx?.wasm &&
        (typeof crossOriginIsolated === "undefined" || !crossOriginIsolated)
      ) {
        mod.env.backends.onnx.wasm.numThreads = 1;
      }
    }

    const transcriber: TranscriberFn = await mod.pipeline(
      "automatic-speech-recognition",
      WHISPER_MODEL_ID,
      {
        dtype: "q8",
        device: "wasm",
        progress_callback: (info: any) => {
          if (!info || typeof info !== "object") return;
          if (info.status === "progress" && typeof info.file === "string") {
            const total = Number(info.total) || 0;
            const loaded = Number(info.loaded) || 0;
            if (total > 0) {
              fileProgress.set(info.file, { loaded, total });
              let sumL = 0;
              let sumT = 0;
              fileProgress.forEach((v) => {
                sumL += v.loaded;
                sumT += v.total;
              });
              const pct = sumT > 0 ? Math.min(98, Math.round((sumL / sumT) * 100)) : 50;
              notifyProgress(pct, `Preparing offline voice (${pct}%)...`);
            }
          } else if (info.status === "ready") {
            notifyProgress(100, "Offline voice engine ready");
          }
        },
      }
    );

    notifyProgress(100, "Offline voice engine ready");
    return transcriber;
  })().catch((err) => {
    // Allow clean retry on subsequent tap if download was momentarily interrupted
    pipelinePromise = null;
    lastProgressPct = 0;
    throw err;
  });

  return pipelinePromise;
}

export function pickSupportedAudioMimeType(): string {
  if (typeof window === "undefined" || typeof window.MediaRecorder === "undefined") {
    return "";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // Skip unsupported MIME probes
    }
  }
  return "";
}

async function decodeAndResampleTo16kMono(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const targetRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, frameCount, targetRate);
    const src = offline.createBufferSource();

    // Downmix multi-channel audio cleanly to mono
    const mono = offline.createBuffer(1, decoded.length, decoded.sampleRate);
    const dst = mono.getChannelData(0);
    const chCount = decoded.numberOfChannels;
    for (let c = 0; c < chCount; c += 1) {
      const ch = decoded.getChannelData(c);
      for (let i = 0; i < ch.length; i += 1) {
        dst[i] += ch[i] / chCount;
      }
    }

    src.buffer = mono;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0);
  } finally {
    ctx.close().catch(() => {});
  }
}

export function cleanWhisperTranscript(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/♪+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    // Strip trailing sentence punctuation Whisper tends to add to short movie titles
    .replace(/[.!,;:]+$/g, "")
    .trim();
}

export async function transcribeAudioBlob(
  blob: Blob,
  bcp47Lang?: string
): Promise<string> {
  if (!blob || blob.size < 800) {
    return "";
  }
  const [pcm16k, transcriber] = await Promise.all([
    decodeAndResampleTo16kMono(blob),
    getOrLoadWhisper(),
  ]);

  // Basic energy gate so pure silence doesn't hallucinate words
  let sumSq = 0;
  for (let i = 0; i < pcm16k.length; i += 1) {
    sumSq += pcm16k[i] * pcm16k[i];
  }
  const rms = Math.sqrt(sumSq / Math.max(1, pcm16k.length));
  if (rms < 0.004) return "";

  const baseLang = String(bcp47Lang || "en-US").split("-")[0].toLowerCase();
  const whisperLang = WHISPER_LANG_MAP[baseLang] || "english";

  const out = await transcriber(pcm16k, {
    task: "transcribe",
    language: whisperLang,
    chunk_length_s: 12,
  });
  const text = Array.isArray(out) ? out.map((x) => x?.text || "").join(" ") : out?.text || "";
  return cleanWhisperTranscript(text);
}
