"use client";

import * as React from "react";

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
  // Match bare two-letter prefix if full tag is odd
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
 * Shared synchronous Web Speech recognition hook used across Landing Search,
 * Header Search Veil, Quick Add Deck (+), and Discover.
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
  const recognitionRef = React.useRef<any>(null);
  const latestTranscriptRef = React.useRef("");
  const submittedRef = React.useRef(false);
  const retriedLangFallbackRef = React.useRef(false);
  const statusTimerRef = React.useRef<number | null>(null);
  const startWatchdogRef = React.useRef<number | null>(null);
  const silenceTimerRef = React.useRef<number | null>(null);
  const onTranscriptRef = React.useRef(onTranscript);
  const onFinalRef = React.useRef(onFinalTranscript);

  React.useEffect(() => {
    setIsSupported(Boolean(getSpeechRecognitionCtor()));
    if (!lang && typeof navigator !== "undefined" && navigator.language) {
      setVoiceLangState(normalizeVoiceLang(navigator.language));
    }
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
  }, []);

  const abortActive = React.useCallback(() => {
    const active = recognitionRef.current;
    recognitionRef.current = null;
    isListeningRef.current = false;
    if (active) {
      try {
        active.abort();
      } catch {
        // Ignore teardown abort errors
      }
    }
  }, []);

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

  const finalizeTranscript = React.useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean || submittedRef.current) return;
      submittedRef.current = true;
      setVoiceError(null);
      setNeedsMicPermission(false);
      setVoiceStatusText(`Searching: "${clean}"`);
      onFinalRef.current(clean);
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = window.setTimeout(() => {
        setVoiceStatusText(null);
      }, 1600);
    },
    []
  );

  const stopVoice = React.useCallback(() => {
    if (startWatchdogRef.current) {
      window.clearTimeout(startWatchdogRef.current);
      startWatchdogRef.current = null;
    }
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    const active = recognitionRef.current;
    if (!active) {
      isListeningRef.current = false;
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
      if (!SpeechRecognitionCtor) {
        setIsSupported(false);
        setVoiceStatusText(null);
        setNeedsMicPermission(false);
        setVoiceError(
          "Voice recognition is unavailable in this browser. Open Cineaste in Chrome, Edge, or Safari."
        );
        return;
      }

      clearTimers();
      abortActive();

      try {
        const recognition = new SpeechRecognitionCtor();
        const safeLang = normalizeVoiceLang(targetLang);

        recognitionRef.current = recognition;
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

        // Watchdog in case browser/OS silently stalls before firing onstart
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
            // Auto-finalize on mobile/desktop browsers that delay isFinal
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
          isListeningRef.current = false;
          setIsListening(false);
          setVoiceStatusText(null);

          const code = String(event?.error || "");
          if (code === "aborted") return;

          // Automatic fallback to en-US if device/browser rejects locale tag
          if (code === "language-not-supported" && safeLang !== "en-US" && !retriedLangFallbackRef.current) {
            retriedLangFallbackRef.current = true;
            setVoiceLangState("en-US");
            startRecognitionSession("en-US");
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
              "Speech service unreachable (common in Brave, offline, or restricted networks). Use Chrome/Edge or type directly."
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
        isListeningRef.current = false;
        setIsListening(false);
        setVoiceStatusText(null);
        const denied = err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
        setNeedsMicPermission(denied);
        setVoiceError(
          denied
            ? "Microphone blocked. Click Allow Mic or enable microphone access in your browser settings."
            : "Could not start voice search. Check your microphone and try again."
        );
      }
    },
    [abortActive, clearTimers, finalizeTranscript]
  );

  const toggleVoice = React.useCallback(
    (e?: React.MouseEvent) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      retriedLangFallbackRef.current = false;

      if (isListeningRef.current && recognitionRef.current) {
        stopVoice();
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
