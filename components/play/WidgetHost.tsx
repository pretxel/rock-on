"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";
import type { SoundCloudWidget } from "@/lib/soundcloud/widget";

const SEEK_MS = 50_000;
const PLAY_MS = 10_000;

export function WidgetHost({
  trackUrl,
  active,
  onStarted,
  onFinished,
}: {
  trackUrl: string;
  active: boolean;
  onStarted?: () => void;
  onFinished?: () => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const widgetRef = useRef<SoundCloudWidget | null>(null);
  const playStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active) return;
    if (!iframeRef.current) return;
    if (!window.SC) return;

    const widget = window.SC.Widget(iframeRef.current);
    widgetRef.current = widget;

    widget.bind(window.SC.Widget.Events.READY, () => {
      widget.load(
        `https://w.soundcloud.com/player/?url=${encodeURIComponent(trackUrl)}&auto_play=false`,
        { auto_play: false },
      );
    });

    widget.bind(window.SC.Widget.Events.PLAY, () => {
      playStartRef.current = Date.now();
      onStarted?.();
    });

    widget.bind(window.SC.Widget.Events.PLAY_PROGRESS, (data) => {
      const pos = data?.currentPosition ?? 0;
      if (playStartRef.current === null) return;
      if (pos < SEEK_MS) {
        widget.seekTo(SEEK_MS);
        return;
      }
      if (pos >= SEEK_MS + PLAY_MS) {
        widget.pause();
        onFinished?.();
        playStartRef.current = null;
      }
    });

    // Initiate playback after a microtask to let load complete.
    setTimeout(() => {
      widget.seekTo(SEEK_MS);
      widget.play();
    }, 250);

    return () => {
      try {
        widget.pause();
      } catch {
        // ignore
      }
      widgetRef.current = null;
    };
  }, [active, trackUrl, onStarted, onFinished]);

  return (
    <>
      <Script src="https://w.soundcloud.com/player/api.js" strategy="afterInteractive" />
      <iframe
        ref={iframeRef}
        title="SoundCloud Widget"
        width="100%"
        height="120"
        scrolling="no"
        frameBorder="no"
        allow="autoplay"
        src={`https://w.soundcloud.com/player/?url=${encodeURIComponent(trackUrl)}&auto_play=false`}
        className="rounded-md"
      />
    </>
  );
}
