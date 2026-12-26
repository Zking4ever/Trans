import type { Language } from "../api";

export interface RecognizerOptions {
  language: Language;
  /** Words heard so far that may still change. */
  onInterim(text: string): void;
  /** A finished piece of speech. */
  onFinal(text: string): void;
  /**
   * Recognition has stopped and will not restart by itself. `unsupported` means
   * this engine cannot do the language here, so another one should take over.
   */
  onError(message: string, options?: { unsupported: boolean }): void;
}

let microphone: Promise<unknown> = Promise.resolve();

/** Waits until the recogniser before this one has let go of the microphone. */
export function takeMicrophone(released: Promise<unknown>): Promise<unknown> {
  const free = microphone;
  microphone = released;
  return free;
}

export interface Recognizer {
  /** Stops listening. Resolves once the last words have been delivered. */
  stop(): Promise<void>;
}

/**
 * One way of turning speech into text. To add an engine, implement this,
 * register it in ./index.ts and list it in backend/src/asr/engines.ts.
 */
export interface AsrAdapter {
  isSupported(): boolean;
  /** Asks for the permissions it needs. False when they were refused. */
  allow(): Promise<boolean>;
  start(options: RecognizerOptions): Recognizer;
}
