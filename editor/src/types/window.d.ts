export {};

declare global {
  interface Window {
    /** Debugging helpers the editor adds in dev mode */
    bt?: { [helper: string]: unknown };
    helpcrunchSettings?: unknown;
    HelpCrunch?: unknown;
    Intercom?: unknown;
  }
}
