import { useSyncExternalStore } from "react";

export type LanguageCode = "en" | "es" | "fr" | "de" | "ja" | "ar";
export type AsrMethodId = "auto" | "whisper" | "webspeech" | "vosk";

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  shortLabel: string;
}

export interface AsrMethodOption {
  id: AsrMethodId;
  label: string;
  shortName: string;
  latencyMs: number;
  accuracyLabel: string;
  description: string;
}

export interface VoxSettings {
  spokenLanguage: LanguageCode;
  listenerLanguage: LanguageCode;
  asrMethod: AsrMethodId;
}

export const SPOKEN_LANGUAGES: LanguageOption[] = [
  { code: "en", label: "English (US)", shortLabel: "English" },
  { code: "es", label: "Spanish (Español)", shortLabel: "Spanish" },
  { code: "fr", label: "French (Français)", shortLabel: "French" },
  { code: "de", label: "German (Deutsch)", shortLabel: "German" },
  { code: "ja", label: "Japanese (日本語)", shortLabel: "Japanese" },
];

export const LISTENER_LANGUAGES: LanguageOption[] = [
  { code: "es", label: "Spanish (Español)", shortLabel: "Spanish" },
  { code: "fr", label: "French (Français)", shortLabel: "French" },
  { code: "ja", label: "Japanese (日本語)", shortLabel: "Japanese" },
  { code: "de", label: "German (Deutsch)", shortLabel: "German" },
  { code: "ar", label: "Arabic (العربية)", shortLabel: "Arabic" },
  { code: "en", label: "English (Original)", shortLabel: "English" },
];

export const ASR_METHODS: AsrMethodOption[] = [
  {
    id: "auto",
    label: "Auto (Best Available in Browser)",
    shortName: "Auto",
    latencyMs: 118,
    accuracyLabel: "98% accuracy",
    description:
      "Automatically selects the lowest-latency engine supported by your hardware.",
  },
  {
    id: "whisper",
    label: "Whisper WebGPU (Local On-Device)",
    shortName: "Whisper WebGPU",
    latencyMs: 142,
    accuracyLabel: "99% accuracy",
    description:
      "Runs quantized Whisper directly on your GPU without sending audio to a server.",
  },
  {
    id: "webspeech",
    label: "Web Speech API (Low-Latency Cloud)",
    shortName: "Web Speech API",
    latencyMs: 94,
    accuracyLabel: "96% accuracy",
    description:
      "Uses the browser's built-in SpeechRecognition engine for fast streaming captions.",
  },
  {
    id: "vosk",
    label: "Vosk WASM (Offline Lightweight)",
    shortName: "Vosk WASM",
    latencyMs: 165,
    accuracyLabel: "94% accuracy",
    description:
      "Compact WebAssembly acoustic model ideal for offline or low-power devices.",
  },
];

export const DEFAULT_SETTINGS: VoxSettings = {
  spokenLanguage: "en",
  listenerLanguage: "es",
  asrMethod: "auto",
};

const SETTINGS_STORAGE_KEY = "voxbridge_settings_v1";
const SETTINGS_EVENT = "voxbridge-settings-change";

let cachedRawSettings: string | null = null;
let cachedSettings: VoxSettings = DEFAULT_SETTINGS;

export function loadVoxSettings(): VoxSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    if (raw === cachedRawSettings) return cachedSettings;
    const parsed = JSON.parse(raw) as Partial<VoxSettings>;
    cachedRawSettings = raw;
    cachedSettings = {
      spokenLanguage: parsed.spokenLanguage ?? DEFAULT_SETTINGS.spokenLanguage,
      listenerLanguage:
        parsed.listenerLanguage ?? DEFAULT_SETTINGS.listenerLanguage,
      asrMethod: parsed.asrMethod ?? DEFAULT_SETTINGS.asrMethod,
    };
    return cachedSettings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveVoxSettings(settings: VoxSettings): void {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(settings);
    cachedRawSettings = raw;
    cachedSettings = settings;
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, raw);
    window.dispatchEvent(new Event(SETTINGS_EVENT));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function subscribeVoxSettings(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(SETTINGS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(SETTINGS_EVENT, handler);
  };
}

export function useVoxSettings(): [
  VoxSettings,
  (patch: Partial<VoxSettings>) => void,
] {
  const settings = useSyncExternalStore(
    subscribeVoxSettings,
    loadVoxSettings,
    () => DEFAULT_SETTINGS
  );

  const updateSettings = (patch: Partial<VoxSettings>) => {
    saveVoxSettings({ ...loadVoxSettings(), ...patch });
  };

  return [settings, updateSettings];
}

export function generateSessionCode(): string {
  const chars = "abcdefghijkmnpqrstuvwxyz";
  const segment = (len: number) =>
    Array.from(
      { length: len },
      () => chars[Math.floor(Math.random() * chars.length)]
    ).join("");
  return `${segment(3)}-${segment(4)}-${segment(3)}`;
}

export function parseSessionCode(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "kxp-mnbq-rst";
  const match = trimmed.match(/([a-z]{3}-[a-z]{4}-[a-z]{3})/i);
  if (match) return match[1].toLowerCase();
  return trimmed.slice(0, 24);
}

export const LISTENER_TRANSLATIONS: Record<
  LanguageCode,
  { label: string; text: string }
> = {
  es: {
    label: "Spanish (Español)",
    text: '"Antes de pasar a las preguntas, veamos cómo los equipos regionales pueden personalizar su motor ASR directamente en el navegador sin instalar complementos de escritorio."',
  },
  fr: {
    label: "French (Français)",
    text: '"Avant de passer aux questions, voyons comment les équipes régionales peuvent personnaliser leur moteur ASR directement dans le navigateur sans installer de plugins."',
  },
  ja: {
    label: "Japanese (日本語)",
    text: "「質疑応答に入る前に、地域のチームがデスクトッププラグインをインストールせずにブラウザ上で直接ASRエンジンをカスタマイズする方法を見ていきましょう。」",
  },
  de: {
    label: "German (Deutsch)",
    text: '"Bevor wir zur Fragerunde übergehen, schauen wir uns an, wie regionale Teams ihre ASR-Engine direkt im Browser ohne Desktop-Plugins anpassen können."',
  },
  ar: {
    label: "Arabic (العربية)",
    text: '"قبل أن نفتح الباب للأسئلة، دعونا نلقي نظرة على كيفية قيام الفرق الإقليمية بتخصيص محرك التعرف على الكلام مباشرة في المتصفح دون تثبيت أي إضافات."',
  },
  en: {
    label: "English (Original)",
    text: '"Before we open the floor to questions, let\'s look at how regional teams can customize their ASR engine directly in the browser without installing any desktop plugins."',
  },
};

export interface TranscriptSegment {
  id: string;
  timestamp: string;
  text: string;
  isLive?: boolean;
}

export const INITIAL_TRANSCRIPT_SEGMENTS: TranscriptSegment[] = [
  {
    id: "seg-1",
    timestamp: "17:04:12",
    text: "Welcome everyone to today's international product briefing. Listeners can select their preferred translation language at the top of their screen at any time.",
  },
  {
    id: "seg-2",
    timestamp: "17:05:40",
    text: "We ran browser benchmarks across Web Speech API and Whisper WebGPU, and today's session is running local on-device recognition for consistent accuracy.",
  },
  {
    id: "seg-3",
    timestamp: "17:06:18 · Live",
    text: "Before we open the floor to questions, let's look at how regional teams can customize their ASR engine directly in the browser without installing any desktop plugins.",
    isLive: true,
  },
];

export interface Participant {
  id: string;
  initials: string;
  name: string;
  language: string;
  handRaised?: boolean;
  avatarColorClass: string;
}

export const INITIAL_PARTICIPANTS: Participant[] = [
  {
    id: "p-1",
    initials: "MK",
    name: "Maya Kapoor",
    language: "Spanish",
    handRaised: true,
    avatarColorClass: "bg-primary-container text-on-primary-container",
  },
  {
    id: "p-2",
    initials: "KT",
    name: "Kenji Takahashi",
    language: "Japanese",
    avatarColorClass: "bg-secondary text-on-secondary",
  },
  {
    id: "p-3",
    initials: "CL",
    name: "Camille Laurent",
    language: "French",
    avatarColorClass: "bg-tertiary text-on-tertiary",
  },
  {
    id: "p-4",
    initials: "DM",
    name: "Diego Morales",
    language: "Spanish",
    avatarColorClass: "bg-surface-container-high text-on-surface",
  },
];
