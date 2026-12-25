"use client";

import * as React from "react";
import {
  getOrLoadWhisper,
  isLocalWhisperSupported,
  isWhisperReady,
  pickSupportedAudioMimeType,
  subscribeWhisperProgress,
  transcribeAudioBlob,
} from "@/lib/local-whisper";

export interface UseVoiceSearchOptions {
  /** Called continuously as interim or final words are recognized */
  onTranscript?: (transcript: string, isFinal: boolean) => void;
  /** Called once when speech is finalized (or stopped with captured speech) */
  onFinalTranscript: (transcript: string) => void;
  /** Optional BCP-47 speech recognition locale (defaults to browser locale or en-IN/en-US) */
  lang?: string;
}

export interface UseVoiceSearchResult {
  isListening: boolean;
  isSupported: boolean;
  voiceError: string | null;
  needsMicPermission: boolean;
  voiceStatusText: string | null;
  voiceLang: string;
  setVoiceLang: (lang: string) => void;
  toggleVoice: (e?: React.MouseEvent) => void;
  requestMicPermission: (e?: React.MouseEvent) => Promise<void>;
  stopVoice: () => void;
  clearVoiceFeedback: () => void;
}

export const VOICE_LANGUAGE_OPTIONS: { code: string; label: string }[] = [
  { code: "en-US", label: "EN" },
  { code: "en-IN", label: "EN-IN" },
  { code: "ta-IN", label: "TA" },
  { code: "hi-IN", label: "HI" },
  { code: "ml-IN", label: "ML" },
  { code: "te-IN", label: "TE" },
  { code: "kn-IN", label: "KN" },
];

const LANG_ALIAS_MAP: Record<string, string> = {
  en: "en-US",
  "en-gb": "en-GB",
  "en-us": "en-US",
  "en-in": "en-IN",
  "en-au": "en-AU",
  ta: "ta-IN",
  "ta-in": "ta-IN",
  hi: "hi-IN",
  "hi-in": "hi-IN",
  ml: "ml-IN",
  "ml-in": "ml-IN",
  te: "te-IN",
  "te-in": "te-IN",
  kn: "kn-IN",
  "kn-in": "kn-IN",
};

function normalizeVoiceLang(raw?: string): string {
  const clean = (raw || "").trim().replace(/_/g, "-");
  if (!clean) return "en-US";
  const lower = clean.toLowerCase();
  if (LANG_ALIAS_MAP[lower]) return LANG_ALIAS_MAP[lower];
  if (/^[a-z]{2}-[a-z]{2}$/i.test(clean)) return clean;
  const base = lower.split("-")[0];
  return LANG_ALIAS_MAP[base] || "en-US";
}

function getSpeechRecognitionCtor(): any {
  if (typeof window === "undefined") return null;
  return (
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition ||
    null
  );
}

// Persisted across hook instances in the current browser session so Brave /
// restricted networks skip the doomed Google Web Speech call on repeat taps.
let sessionPreferLocalEngine = false;

/**
 * Deduplicates overlapping cumulative speech chunks emitted by Android Chrome
 * (e.g. ["Dune", "Dune Part Two"] -> "Dune Part Two").
 */
function mergeSpeechChunks(results: any): { text: string; hasFinal: boolean } {
  const chunks: string[] = [];
  let hasFinal = false;

  for (let i = 0; i < results.length; i += 1) {
    const res = results[i];
    const piece = String(res?.[0]?.transcript || "").trim().replace(/\s+/g, " ");
    if (!piece) continue;
    if (res?.isFinal) hasFinal = true;

    const prev = chunks[chunks.length - 1];
    if (prev) {
      const pLower = piece.toLowerCase();
      const prevLower = prev.toLowerCase();
      if (pLower === prevLower) continue;
      if (pLower.startsWith(prevLower)) {
        chunks[chunks.length - 1] = piece;
        continue;
      }
      if (prevLower.startsWith(pLower)) continue;
    }
    chunks.push(piece);
  }

  return {
    text: chunks.join(" ").replace(/\s+/g, " ").trim(),
    hasFinal,
  };
}

/**
 * Shared cross-browser voice search hook used across Landing Search, Header
 * Search Veil, Quick Add Deck (+), and Discover.
 *
 * - Uses native Web Speech API synchronously in Chrome / Edge / Safari.
 * - Automatically falls back to MediaRecorder + quantized local Whisper
 *   in Brave (which blocks Google Speech proxy), Firefox (no SpeechRecognition),
 *   or restricted networks — zero API keys required.
 */
export function useVoiceSearch({
  onTranscript,
  onFinalTranscript,
  lang,
}: UseVoiceSearchOptions): UseVoiceSearchResult {
  const [isListening, setIsListening] = React.useState(false);
  const [isSupported, setIsSupported] = React.useState(true);
  const [voiceError, setVoiceError] = React.useState<string | null>(null);
  const [needsMicPermission, setNeedsMicPermission] = React.useState(false);
  const [voiceStatusText, setVoiceStatusText] = React.useState<string | null>(null);
  const [voiceLang, setVoiceLangState] = React.useState<string>(() =>
    normalizeVoiceLang(lang || "en-US")
  );

  const isListeningRef = React.useRef(false);
  const modeRef = React.useRef<"idle" | "speech" | "whisper">("idle");
  const recognitionRef = React.useRef<any>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const mediaStreamRef = React.useRef<MediaStream | null>(null);
  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const silenceRafRef = React.useRef<number | null>(null);
  const whisperMaxTimerRef = React.useRef<number | null>(null);
  const whisperChunksRef = React.useRef<Blob[]>([]);
  const isTranscribingRef = React.useRef(false);
  const unmountedRef = React.useRef(false);
  const latestTranscriptRef = React.useRef("");
  const submittedRef = React.useRef(false);
  const retriedLangFallbackRef = React.useRef(false);
  const statusTimerRef = React.useRef<number | null>(null);
  const startWatchdogRef = React.useRef<number | null>(null);
  const silenceTimerRef = React.useRef<number | null>(null);
  const onTranscriptRef = React.useRef(onTranscript);
  const onFinalRef = React.useRef(onFinalTranscript);

  React.useEffect(() => {
    unmountedRef.current = false;
    const nativeOk = Boolean(getSpeechRecognitionCtor());
    const localOk = isLocalWhisperSupported();
    setIsSupported(nativeOk || localOk);

    if (!lang && typeof navigator !== "undefined" && navigator.language) {
      setVoiceLangState(normalizeVoiceLang(navigator.language));
    }

    // Proactively detect Brave so first tap goes directly to local Whisper
    const braveObj = (typeof navigator !== "undefined" ? (navigator as any).brave : null);
    if (braveObj && typeof braveObj.isBrave === "function") {
      braveObj
        .isBrave()
        .then((isBrave: boolean) => {
          if (isBrave && localOk) {
            sessionPreferLocalEngine = true;
          }
        })
        .catch(() => {});
    }

    return () => {
      unmountedRef.current = true;
    };
  }, [lang]);

  React.useEffect(() => {
    onTranscriptRef.current = onTranscript;
    onFinalRef.current = onFinalTranscript;
  }, [onTranscript, onFinalTranscript]);

  const setVoiceLang = React.useCallback((next: string) => {
    setVoiceLangState(normalizeVoiceLang(next));
    setVoiceError(null);
  }, []);

  const clearTimers = React.useCallback(() => {
    if (statusTimerRef.current) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
    if (startWatchdogRef.current) {
      window.clearTimeout(startWatchdogRef.current);
      startWatchdogRef.current = null;
    }
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (whisperMaxTimerRef.current) {
      window.clearTimeout(whisperMaxTimerRef.current);
      whisperMaxTimerRef.current = null;
    }
    if (silenceRafRef.current) {
      window.cancelAnimationFrame(silenceRafRef.current);
      silenceRafRef.current = null;
    }
  }, []);

  const releaseWhisperHardware = React.useCallback(() => {
    if (silenceRafRef.current) {
      window.cancelAnimationFrame(silenceRafRef.current);
      silenceRafRef.current = null;
    }
    if (whisperMaxTimerRef.current) {
      window.clearTimeout(whisperMaxTimerRef.current);
      whisperMaxTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  const abortActive = React.useCallback(() => {
    const active = recognitionRef.current;
    recognitionRef.current = null;
    if (active) {
      try {
        active.abort();
      } catch {
        // Ignore teardown abort errors
      }
    }
    const mr = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (mr && mr.state !== "inactive") {
      try {
        mr.onstop = null;
        mr.stop();
      } catch {}
    }
    releaseWhisperHardware();
    whisperChunksRef.current = [];
    modeRef.current = "idle";
    isListeningRef.current = false;
  }, [releaseWhisperHardware]);

  React.useEffect(() => {
    return () => {
      clearTimers();
      abortActive();
    };
  }, [clearTimers, abortActive]);

  const clearVoiceFeedback = React.useCallback(() => {
    clearTimers();
    setVoiceError(null);
    setNeedsMicPermission(false);
    setVoiceStatusText(null);
  }, [clearTimers]);

  const finalizeTranscript = React.useCallback((text: string) => {
    const clean = text.trim();
    if (!clean || submittedRef.current) return;
    submittedRef.current = true;
    setVoiceError(null);
    setNeedsMicPermission(false);
    setVoiceStatusText(`Searching: "${clean}"`);
    onFinalRef.current(clean);
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => {
      if (!unmountedRef.current) setVoiceStatusText(null);
    }, 1600);
  }, []);

  const stopVoice = React.useCallback(() => {
    if (startWatchdogRef.current) {
      window.clearTimeout(startWatchdogRef.current);
      startWatchdogRef.current = null;
    }
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (modeRef.current === "whisper") {
      const mr = mediaRecorderRef.current;
      if (mr && mr.state === "recording") {
        try {
          mr.stop();
        } catch {
          abortActive();
          setIsListening(false);
        }
        return;
      }
      abortActive();
      setIsListening(false);
      return;
    }
    const active = recognitionRef.current;
    if (!active) {
      isListeningRef.current = false;
      modeRef.current = "idle";
      setIsListening(false);
      return;
    }
    try {
      active.stop();
    } catch {
      abortActive();
      setIsListening(false);
    }
  }, [abortActive]);

  /**
   * Local Whisper fallback: records via MediaRecorder, monitors RMS silence so
   * users don't even have to tap Stop manually, preloads the quantized ONNX
   * model in parallel while the user is speaking, and transcribes locally.
   */
  const startLocalWhisperSession = React.useCallback(
    async (targetLang: string) => {
      if (typeof window === "undefined") return;
      if (!window.isSecureContext) {
        setVoiceStatusText(null);
        setNeedsMicPermission(false);
        setVoiceError("Voice search requires HTTPS (secure browser context).");
        return;
      }
      if (!isLocalWhisperSupported()) {
        setIsSupported(false);
        setVoiceStatusText(null);
        setVoiceError(
          "Voice recognition is unavailable in this browser. Please type your search directly."
        );
        return;
      }

      clearTimers();
      abortActive();

      const safeLang = normalizeVoiceLang(targetLang);
      const shortLang = VOICE_LANGUAGE_OPTIONS.find((o) => o.code === safeLang)?.label || "EN";

      setVoiceError(null);
      setNeedsMicPermission(false);
      setVoiceStatusText("Starting mic...");

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (err: any) {
        const denied =
          err?.name === "NotAllowedError" ||
          err?.name === "PermissionDeniedError" ||
          err?.name === "SecurityError";
        setIsListening(false);
        setVoiceStatusText(null);
        setNeedsMicPermission(denied);
        setVoiceError(
          denied
            ? "Microphone blocked. Click Allow Mic or enable microphone access in your browser address bar."
            : err?.name === "NotFoundError"
              ? "No active microphone found. Check your device audio input settings."
              : "Could not access microphone. Check your browser audio settings."
        );
        return;
      }

      if (unmountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      // Warm up & cache Whisper model in parallel while the user speaks
      if (!isWhisperReady()) {
        getOrLoadWhisper().catch(() => {
          // Error surfaced cleanly during transcription if still failing
        });
      }

      const mimeType = pickSupportedAudioMimeType();
      let recorder: MediaRecorder;
      try {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      whisperChunksRef.current = [];
      submittedRef.current = false;
      latestTranscriptRef.current = "";
      modeRef.current = "whisper";
      isListeningRef.current = true;

      setIsListening(true);
      setVoiceStatusText(`Listening (${shortLang}) — speak a movie, tap mic to stop`);

      // Silence / speech-end detector via Web Audio AnalyserNode
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx();
        audioCtxRef.current = audioCtx;
        const sourceNode = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        sourceNode.connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        const startedAt = performance.now();
        let heardSpeech = false;
        let lastSoundAt = startedAt;

        const tick = () => {
          if (mediaRecorderRef.current !== recorder || recorder.state !== "recording") {
            return;
          }
          analyser.getByteTimeDomainData(buf);
          let sumSq = 0;
          for (let i = 0; i < buf.length; i += 1) {
            const norm = (buf[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / buf.length);
          const now = performance.now();
          if (rms > 0.028) {
            heardSpeech = true;
            lastSoundAt = now;
          }
          // Auto-stop ~1.45s after speech ends (minimum 1.2s elapsed)
          if (heardSpeech && now - startedAt > 1200 && now - lastSoundAt > 1450) {
            try {
              recorder.stop();
            } catch {}
            return;
          }
          silenceRafRef.current = window.requestAnimationFrame(tick);
        };
        silenceRafRef.current = window.requestAnimationFrame(tick);
      } catch {
        // Fallback: max timer or user tapping mic stops recording
      }

      whisperMaxTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current === recorder && recorder.state === "recording") {
          try {
            recorder.stop();
          } catch {}
        }
      }, 7500);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          whisperChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        if (mediaRecorderRef.current === recorder) {
          mediaRecorderRef.current = null;
        }
        releaseWhisperHardware();
        isListeningRef.current = false;
        modeRef.current = "idle";
        setIsListening(false);

        const chunks = whisperChunksRef.current;
        whisperChunksRef.current = [];
        const blobType = mimeType || recorder.mimeType || "audio/webm";
        const audioBlob = new Blob(chunks, { type: blobType });

        if (unmountedRef.current) return;
        if (audioBlob.size < 800) {
          setVoiceStatusText(null);
          setVoiceError("No speech heard — tap the mic icon and speak clearly.");
          return;
        }

        isTranscribingRef.current = true;
        setVoiceError(null);
        setVoiceStatusText(
          isWhisperReady() ? "Transcribing..." : "Preparing offline voice (first time)..."
        );

        const unsub = subscribeWhisperProgress((_pct, status) => {
          if (!unmountedRef.current && isTranscribingRef.current) {
            setVoiceStatusText(status);
          }
        });

        try {
          const text = await transcribeAudioBlob(audioBlob, safeLang);
          if (unmountedRef.current) return;
          if (!text) {
            setVoiceStatusText(null);
            setVoiceError("Could not hear a title — try again closer to your mic.");
            return;
          }
          latestTranscriptRef.current = text;
          onTranscriptRef.current?.(text, true);
          finalizeTranscript(text);
        } catch (err: any) {
          if (unmountedRef.current) return;
          setVoiceStatusText(null);
          const msg = String(err?.message || "");
          setVoiceError(
            /fetch|network|load|failed/i.test(msg)
              ? "Could not download the offline voice model. Check your network or Shields settings, or type directly."
              : "Offline voice transcription failed. Please tap the mic again or type directly."
          );
        } finally {
          unsub();
          isTranscribingRef.current = false;
        }
      };

      try {
        recorder.start(250);
      } catch {
        abortActive();
        setIsListening(false);
        setVoiceStatusText(null);
        setVoiceError("Could not start audio recording. Please try again.");
      }
    },
    [abortActive, clearTimers, finalizeTranscript, releaseWhisperHardware]
  );

  const startRecognitionSession = React.useCallback(
    (targetLang: string) => {
      if (typeof window === "undefined") return;

      if (!window.isSecureContext) {
        setVoiceStatusText(null);
        setNeedsMicPermission(false);
        setVoiceError("Voice search requires HTTPS (secure browser context).");
        return;
      }

      const SpeechRecognitionCtor = getSpeechRecognitionCtor();
      if (!SpeechRecognitionCtor || sessionPreferLocalEngine) {
        if (isLocalWhisperSupported()) {
          void startLocalWhisperSession(targetLang);
          return;
        }
        if (!SpeechRecognitionCtor) {
          setIsSupported(false);
          setVoiceStatusText(null);
          setNeedsMicPermission(false);
          setVoiceError(
            "Voice recognition is unavailable in this browser. Please type your search directly."
          );
          return;
        }
      }

      clearTimers();
      abortActive();

      try {
        const recognition = new SpeechRecognitionCtor();
        const safeLang = normalizeVoiceLang(targetLang);

        recognitionRef.current = recognition;
        modeRef.current = "speech";
        isListeningRef.current = true;
        latestTranscriptRef.current = "";
        submittedRef.current = false;

        recognition.lang = safeLang;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        setIsListening(true);
        setVoiceError(null);
        setNeedsMicPermission(false);
        setVoiceStatusText(`Starting mic (${safeLang})...`);

        startWatchdogRef.current = window.setTimeout(() => {
          if (recognitionRef.current === recognition && !latestTranscriptRef.current) {
            abortActive();
            setIsListening(false);
            setVoiceStatusText(null);
            setNeedsMicPermission(true);
            setVoiceError(
              "Microphone did not start. Tap Allow Mic or check your browser mic permission."
            );
          }
        }, 5000);

        recognition.onstart = () => {
          if (recognitionRef.current !== recognition) return;
          if (startWatchdogRef.current) {
            window.clearTimeout(startWatchdogRef.current);
            startWatchdogRef.current = null;
          }
          isListeningRef.current = true;
          setIsListening(true);
          setVoiceError(null);
          setNeedsMicPermission(false);
          setVoiceStatusText(`Listening (${safeLang}) — speak a movie or mood`);
        };

        recognition.onresult = (event: any) => {
          if (recognitionRef.current !== recognition) return;
          const { text, hasFinal } = mergeSpeechChunks(event.results);
          if (!text) return;

          latestTranscriptRef.current = text;
          onTranscriptRef.current?.(text, hasFinal);
          setVoiceStatusText(hasFinal ? `Heard: "${text}"` : `Hearing: "${text}"`);

          if (silenceTimerRef.current) {
            window.clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
          }

          if (hasFinal) {
            finalizeTranscript(text);
          } else {
            silenceTimerRef.current = window.setTimeout(() => {
              if (recognitionRef.current === recognition && latestTranscriptRef.current) {
                try {
                  recognition.stop();
                } catch {}
                finalizeTranscript(latestTranscriptRef.current);
              }
            }, 1900);
          }
        };

        recognition.onnomatch = () => {
          if (recognitionRef.current !== recognition) return;
          setVoiceStatusText(null);
          setVoiceError("Could not recognize speech — try again closer to your mic.");
        };

        recognition.onerror = (event: any) => {
          if (recognitionRef.current !== recognition) return;
          clearTimers();
          recognitionRef.current = null;
          modeRef.current = "idle";
          isListeningRef.current = false;
          setIsListening(false);
          setVoiceStatusText(null);

          const code = String(event?.error || "");
          if (code === "aborted") return;

          if (
            code === "language-not-supported" &&
            safeLang !== "en-US" &&
            !retriedLangFallbackRef.current
          ) {
            retriedLangFallbackRef.current = true;
            setVoiceLangState("en-US");
            startRecognitionSession("en-US");
            return;
          }

          // Automatically switch to local in-browser Whisper when Google Speech
          // cloud endpoint is blocked/unreachable (Brave, restricted Chrome, etc.).
          if ((code === "network" || code === "service-not-allowed") && isLocalWhisperSupported()) {
            sessionPreferLocalEngine = true;
            void startLocalWhisperSession(safeLang);
            return;
          }

          if (code === "not-allowed" || code === "service-not-allowed") {
            setNeedsMicPermission(true);
            setVoiceError(
              "Microphone blocked. Click Allow Mic or enable microphone access in your browser address bar."
            );
          } else if (code === "audio-capture") {
            setNeedsMicPermission(false);
            setVoiceError("No active microphone found. Check your device audio input settings.");
          } else if (code === "no-speech") {
            setNeedsMicPermission(false);
            setVoiceError("No speech heard — tap the mic icon and speak right away.");
          } else if (code === "network") {
            setNeedsMicPermission(false);
            setVoiceError(
              "Speech service unreachable and offline voice recording is unavailable in this browser."
            );
          } else if (code === "language-not-supported") {
            setNeedsMicPermission(false);
            setVoiceError(`Language "${safeLang}" is unsupported here. Switch Mic Lang to EN.`);
          } else {
            setNeedsMicPermission(false);
            setVoiceError("Voice capture interrupted. Tap the mic icon to try again.");
          }
        };

        recognition.onend = () => {
          if (recognitionRef.current !== recognition) return;
          clearTimers();
          recognitionRef.current = null;
          modeRef.current = "idle";
          isListeningRef.current = false;
          setIsListening(false);

          const pending = latestTranscriptRef.current.trim();
          if (pending && !submittedRef.current) {
            finalizeTranscript(pending);
          } else {
            setVoiceStatusText((prev) =>
              prev && (prev.startsWith("Listening") || prev.startsWith("Starting"))
                ? null
                : prev
            );
          }
        };

        // Call synchronously inside user click gesture to preserve Safari/iOS activation
        recognition.start();
      } catch (err: any) {
        clearTimers();
        recognitionRef.current = null;
        modeRef.current = "idle";
        isListeningRef.current = false;
        setIsListening(false);
        setVoiceStatusText(null);
        const denied = err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
        if (!denied && isLocalWhisperSupported()) {
          sessionPreferLocalEngine = true;
          void startLocalWhisperSession(targetLang);
          return;
        }
        setNeedsMicPermission(denied);
        setVoiceError(
          denied
            ? "Microphone blocked. Click Allow Mic or enable microphone access in your browser settings."
            : "Could not start voice search. Check your microphone and try again."
        );
      }
    },
    [abortActive, clearTimers, finalizeTranscript, startLocalWhisperSession]
  );

  const toggleVoice = React.useCallback(
    (e?: React.MouseEvent) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      retriedLangFallbackRef.current = false;

      if (isListeningRef.current) {
        stopVoice();
        return;
      }

      if (isTranscribingRef.current) {
        return;
      }

      startRecognitionSession(voiceLang);
    },
    [voiceLang, stopVoice, startRecognitionSession]
  );

  const requestMicPermission = React.useCallback(
    async (e?: React.MouseEvent) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        startRecognitionSession(voiceLang);
        return;
      }
      setVoiceError(null);
      setVoiceStatusText("Requesting microphone permission...");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        setNeedsMicPermission(false);
        retriedLangFallbackRef.current = false;
        startRecognitionSession(voiceLang);
      } catch {
        setVoiceStatusText(null);
        setNeedsMicPermission(true);
        setVoiceError(
          "Microphone permission is still blocked. Click the lock/tune icon next to the URL, set Microphone to Allow, and reload."
        );
      }
    },
    [voiceLang, startRecognitionSession]
  );

  return {
    isListening,
    isSupported,
    voiceError,
    needsMicPermission,
    voiceStatusText,
    voiceLang,
    setVoiceLang,
    toggleVoice,
    requestMicPermission,
    stopVoice,
    clearVoiceFeedback,
  };
}
