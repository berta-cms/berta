declare module 'webfontloader' {
  export function load(config: {
    google?: { families: string[] };
    context?: Window;
  }): void;
}
