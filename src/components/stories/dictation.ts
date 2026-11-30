import { useCallback, useEffect, useRef, useState } from "react";

// Dictation for the story's message box (Shubham, 30 Nov: "add dictate … in to the Ask field"). Speak, and the words
// appear in the box as you go; you read them, fix them, and send them yourself. Nothing is sent by voice. It uses the
// browser's own speech recognition (the Web Speech API, MDN). Where Chrome has the language on the device (Chrome 139
// and later, `processLocally`), the audio never leaves the computer; otherwise the browser's speech service does the
// work (Google's in Chrome, Apple's in Safari, which asks first). Firefox has none yet, so the microphone doesn't show
// there. When the CraftHQ API has its own transcription, only this file changes.

/** The parts of SpeechRecognition used here (TypeScript's DOM types don't have it yet). */
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally?: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionClass = {
  new (): Recognition;
  /** Chrome 139+: whether a language can be recognised on the device ("available", "downloadable", …). */
  available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string>;
};

function recognizer(): RecognitionClass | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** Why dictation stopped, when it wasn't you. */
export type DictationError = "blocked" | "no-speech" | "offline" | "failed";

export const DICTATION_ERROR: Record<DictationError, string> = {
  blocked: "The microphone is blocked. Allow it from the address bar, then try again.",
  "no-speech": "Didn’t hear anything. Try again.",
  offline: "Dictation needs a connection here.",
  failed: "Dictation stopped. Try again.",
};

/**
 * `onText(final, interim)` gets everything said since dictation started: the settled words, then the ones still being
 * worked out. `meter` is a ref callback for an element whose `--level` (0 to 1) follows your voice, so the box shows
 * it's hearing you. Stops on `stop()`, after a long silence, or on an error.
 */
export function useDictation({ onText }: { onText: (final: string, interim: string) => void }) {
  const [supported] = useState(() => Boolean(recognizer()));
  const [listening, setListening] = useState(false);
  const [onDevice, setOnDevice] = useState(false);
  const [error, setError] = useState<DictationError | null>(null);
  const rec = useRef<Recognition | null>(null);
  const meterRef = useRef<HTMLSpanElement | null>(null);
  const audio = useRef<{ ctx?: AudioContext; stream?: MediaStream; frame: number; done: boolean } | null>(null);
  const textRef = useRef(onText);
  useEffect(() => {
    textRef.current = onText;
  });

  const stopMeter = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    a.done = true;
    cancelAnimationFrame(a.frame);
    a.stream?.getTracks().forEach((t) => t.stop());
    void a.ctx?.close().catch(() => {});
    audio.current = null;
    meterRef.current?.style.setProperty("--level", "0");
  }, []);

  /** Your voice's loudness, for the meter: its own microphone stream, read every frame, released when it stops. */
  const startMeter = useCallback(() => {
    const a: { ctx?: AudioContext; stream?: MediaStream; frame: number; done: boolean } = { frame: 0, done: false };
    audio.current = a;
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((stream) => {
        if (a.done) return stream.getTracks().forEach((t) => t.stop());
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        Object.assign(a, { ctx, stream });
        const tick = () => {
          if (a.done) return;
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (const v of data) sum += ((v - 128) / 128) ** 2;
          const level = Math.min(1, Math.sqrt(sum / data.length) * 5);
          meterRef.current?.style.setProperty("--level", level.toFixed(3));
          a.frame = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => {
        // No meter (it was refused, or there's no microphone): recognition says why on its own.
      });
  }, []);

  const stop = useCallback(() => rec.current?.stop(), []);

  const start = useCallback(async () => {
    const R = recognizer();
    if (!R || rec.current) return;
    setError(null);
    const lang = navigator.language || "en-US";
    let local = false;
    try {
      // On the device when Chrome already has the language: the audio stays on the computer.
      if (R.available) local = (await R.available({ langs: [lang], processLocally: true })) === "available";
    } catch {
      local = false;
    }
    const r = new R();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    if (local) r.processLocally = true;
    r.onresult = (e) => {
      let settled = "";
      let pending = "";
      for (let i = 0; i < e.results.length; i++) {
        const said = e.results[i][0]?.transcript ?? "";
        if (e.results[i].isFinal) settled += said;
        else pending += said;
      }
      textRef.current(settled, pending);
    };
    r.onerror = (e) => {
      if (e.error === "aborted") return;
      setError(e.error === "not-allowed" || e.error === "service-not-allowed" ? "blocked" : e.error === "no-speech" ? "no-speech" : e.error === "network" ? "offline" : "failed");
    };
    r.onend = () => {
      rec.current = null;
      setListening(false);
      stopMeter();
    };
    rec.current = r;
    try {
      r.start();
    } catch {
      rec.current = null;
      setError("failed");
      return;
    }
    setOnDevice(local);
    setListening(true);
    startMeter();
  }, [startMeter, stopMeter]);

  // Leaving the page stops listening and lets the microphone go.
  useEffect(
    () => () => {
      rec.current?.abort();
      stopMeter();
    },
    [stopMeter],
  );

  // A callback rather than the ref itself, so the page can read the rest of this while it draws.
  const meter = useCallback((el: HTMLSpanElement | null) => {
    meterRef.current = el;
  }, []);

  return { supported, listening, onDevice, error, clearError: () => setError(null), start, stop, meter };
}
