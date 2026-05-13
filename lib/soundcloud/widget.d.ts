declare global {
  interface Window {
    SC?: {
      Widget: {
        (iframe: HTMLIFrameElement | string): SoundCloudWidget;
        Events: {
          READY: "ready";
          PLAY: "play";
          PAUSE: "pause";
          FINISH: "finish";
          PLAY_PROGRESS: "playProgress";
        };
      };
    };
  }
}

export interface SoundCloudWidget {
  bind(event: string, handler: (data?: { currentPosition?: number }) => void): void;
  unbind(event: string): void;
  load(url: string, options?: { auto_play?: boolean }): void;
  play(): void;
  pause(): void;
  seekTo(ms: number): void;
}

export {};
