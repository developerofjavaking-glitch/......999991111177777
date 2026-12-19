import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Maximize2,
  Download,
  Loader2,
  Film,
} from 'lucide-react';
import { downloadHtmlFile, exportIframeCanvasToWebM } from '../lib/videoExporter';

export interface StudioStageHandle {
  exportVideo: () => Promise<void>;
  downloadHtml: () => void;
}

interface StudioStageProps {
  srcDoc: string;
  duration: number;
  title: string;
  generating: boolean;
  onRuntimeError: (msg: string) => void;
  onExportStateChange?: (exporting: boolean, progress: number) => void;
}

export const StudioStage = forwardRef<StudioStageHandle, StudioStageProps>(
  function StudioStage(
    { srcDoc, duration, title, generating, onRuntimeError, onExportStateChange },
    ref,
  ) {
    const stageRef = useRef<HTMLDivElement | null>(null);
    const wrapRef = useRef<HTMLDivElement | null>(null);
    const iframeRef = useRef<HTMLIFrameElement | null>(null);

    const [playing, setPlaying] = useState(false);
    const [loop, setLoop] = useState(true);
    const [time, setTime] = useState(0);
    const [exporting, setExporting] = useState(false);
    const [exportProgress, setExportProgress] = useState(0);
    const [exportMessage, setExportMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(
      null,
    );

    const stateRef = useRef({
      playing: false,
      loop: true,
      time: 0,
      shown: -1,
      last: 0,
      duration: duration,
      dragging: false,
      exporting: false,
    });

    useEffect(() => {
      stateRef.current.playing = playing;
    }, [playing]);
    useEffect(() => {
      stateRef.current.loop = loop;
    }, [loop]);
    useEffect(() => {
      stateRef.current.duration = duration;
    }, [duration]);
    useEffect(() => {
      stateRef.current.exporting = exporting;
      onExportStateChange?.(exporting, exportProgress);
    }, [exporting, exportProgress, onExportStateChange]);

    const seekFrame = useCallback((tt: number) => {
      const iframe = iframeRef.current;
      const win = iframe?.contentWindow as
        | (Window & {
            __hfThreeTime?: number;
            __timelines?: Record<string, { pause: () => void; time: (v: number) => void; duration: () => number }>;
            CustomEvent: typeof CustomEvent;
          })
        | null;
      if (!win) return;
      win.__hfThreeTime = tt;
      if (win.__timelines) {
        for (const k of Object.keys(win.__timelines)) {
          try {
            const tl = win.__timelines[k];
            tl.pause();
            tl.time(Math.min(tt, tl.duration()));
          } catch {
            // ignore timeline errors
          }
        }
      }
      try {
        win.dispatchEvent(new win.CustomEvent('hf-seek', { detail: { time: tt } }));
      } catch {
        // ignore seek dispatch errors
      }
    }, []);

    // Bind global frame error listener used by Studio.html & generated HTML
    useEffect(() => {
      const w = window as Window & { __frameErr?: (m: string) => void };
      w.__frameErr = (m: string) => onRuntimeError(`Animation error: ${m}`);
      return () => {
        delete w.__frameErr;
      };
    }, [onRuntimeError]);

    // Scale 1080x1920 preview cleanly inside the darkroom well
    useEffect(() => {
      const el = stageRef.current;
      const wrap = wrapRef.current;
      if (!el || !wrap) return;
      const fit = () => {
        const r = el.getBoundingClientRect();
        const padX = 32;
        const padY = 24;
        const availW = Math.max(120, r.width - padX);
        const availH = Math.max(120, r.height - padY);
        const scale = Math.min(availW / 1080, availH / 1920);
        wrap.style.transform = `scale(${scale})`;
      };
      fit();
      const ro = new ResizeObserver(fit);
      ro.observe(el);
      document.addEventListener('fullscreenchange', fit);
      return () => {
        ro.disconnect();
        document.removeEventListener('fullscreenchange', fit);
      };
    }, []);

    // Animation loop
    useEffect(() => {
      let raf = 0;
      const tick = (now: number) => {
        const st = stateRef.current;
        if (!st.exporting) {
          if (st.playing && !st.dragging) {
            const dt = (now - st.last) / 1000;
            if (dt > 0 && dt < 0.25) {
              st.time += dt;
            }
            if (st.time >= st.duration) {
              if (st.loop && st.duration > 0) {
                st.time = st.time % st.duration;
              } else {
                st.time = st.duration;
                st.playing = false;
                setPlaying(false);
              }
            }
          }
          st.last = now;
          if (Math.abs(st.time - st.shown) > 0.001) {
            seekFrame(st.time);
            st.shown = st.time;
            setTime(st.time);
          }
        }
        raf = requestAnimationFrame(tick);
      };
      stateRef.current.last = performance.now();
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }, [seekFrame]);

    // Keyboard shortcuts
    useEffect(() => {
      const onKey = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement | null)?.tagName || '';
        if (/^(TEXTAREA|INPUT|SELECT)$/.test(tag)) return;
        if (e.key === ' ') {
          e.preventDefault();
          if (!stateRef.current.playing && stateRef.current.time >= stateRef.current.duration) {
            stateRef.current.time = 0;
            setTime(0);
          }
          stateRef.current.last = performance.now();
          setPlaying((p) => !p);
        } else if (e.key === 'r' || e.key === 'R') {
          stateRef.current.time = 0;
          stateRef.current.shown = -1;
          stateRef.current.last = performance.now();
          setTime(0);
          setPlaying(true);
        } else if (e.key === 'f' || e.key === 'F') {
          if (document.fullscreenElement) document.exitFullscreen();
          else stageRef.current?.requestFullscreen?.();
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, []);

    const handleIframeLoad = () => {
      if (!srcDoc) return;
      stateRef.current.time = 0;
      stateRef.current.shown = -1;
      stateRef.current.last = performance.now();
      setTime(0);
      setExportMessage(null);
      setPlaying(true);
      setTimeout(() => seekFrame(0), 40);
    };

    const handleDownloadHtml = useCallback(() => {
      if (!srcDoc) return;
      downloadHtmlFile(srcDoc, title || 'animation-studio');
      setExportMessage({ kind: 'info', text: 'Downloaded standalone HTML animation.' });
    }, [srcDoc, title]);

    const handleExportVideo = useCallback(async () => {
      if (!iframeRef.current || !srcDoc || exporting) return;
      const wasPlaying = stateRef.current.playing;
      stateRef.current.playing = false;
      setPlaying(false);
      setExporting(true);
      setExportProgress(0);
      setExportMessage(null);

      try {
        await exportIframeCanvasToWebM({
          iframe: iframeRef.current,
          duration,
          fps: 30,
          filenameBase: title || 'animation-video',
          seekFrame,
          onProgress: (fraction) => setExportProgress(fraction),
        });
        setExportMessage({ kind: 'info', text: 'WebM video exported successfully.' });
      } catch (err) {
        setExportMessage({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Video export failed.',
        });
      } finally {
        setExporting(false);
        setExportProgress(0);
        stateRef.current.last = performance.now();
        stateRef.current.shown = -1;
        if (wasPlaying) setPlaying(true);
      }
    }, [duration, exporting, seekFrame, srcDoc, title]);

    useImperativeHandle(ref, () => ({
      exportVideo: handleExportVideo,
      downloadHtml: handleDownloadHtml,
    }));

    const scrubValue = duration > 0 ? Math.min(1000, Math.round((time / duration) * 1000)) : 0;

    return (
      <div className="flex min-h-0 flex-1 flex-col bg-[#08090C]">
        {/* Viewport Well */}
        <div
          ref={stageRef}
          className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"
        >
          <div
            ref={wrapRef}
            className="relative shrink-0 origin-center rounded-[18px] border border-[#262932] bg-black shadow-2xl"
            style={{ width: 1080, height: 1920 }}
          >
            <iframe
              ref={iframeRef}
              title="Animation preview"
              srcDoc={srcDoc}
              onLoad={handleIframeLoad}
              sandbox="allow-scripts allow-same-origin"
              className="block h-[1920px] w-[1080px] rounded-[16px] border-0 bg-black"
            />
          </div>

          {/* Generating Overlay */}
          {generating && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#08090C]/75 backdrop-blur-[2px]">
              <Loader2 className="h-7 w-7 animate-spin text-[#E85D3F]" />
              <p className="mt-3 font-display text-sm font-medium text-[#F1F3F5]">
                Writing animation code...
              </p>
              <p className="mt-1 text-xs text-[#9299A6]">
                Applying skill rules and building a 1080×1920 timeline
              </p>
            </div>
          )}

          {/* Exporting Overlay */}
          {exporting && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#08090C]/80 backdrop-blur-[2px]">
              <Film className="h-7 w-7 text-[#E85D3F]" />
              <p className="mt-3 font-display text-sm font-medium text-[#F1F3F5] tabular-nums">
                Rendering WebM video · {Math.round(exportProgress * 100)}%
              </p>
              <div className="mt-3 h-1.5 w-56 overflow-hidden rounded-full bg-[#262932]">
                <div
                  className="h-full bg-[#E85D3F] transition-[width] duration-75"
                  style={{ width: `${Math.round(exportProgress * 100)}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-[#9299A6]">Capturing frames at 30 fps</p>
            </div>
          )}

          {/* Inline Export Feedback Banner */}
          {exportMessage && !exporting && (
            <div
              className={`absolute bottom-4 left-1/2 z-20 max-w-md -translate-x-1/2 rounded-lg border px-4 py-2 text-xs ${
                exportMessage.kind === 'error'
                  ? 'border-[#7F1D1D] bg-[#1F1112] text-[#FCA5A5]'
                  : 'border-[#14532D] bg-[#0D1E15] text-[#86EFAC]'
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <span>{exportMessage.text}</span>
                <button
                  type="button"
                  onClick={() => setExportMessage(null)}
                  className="cursor-pointer whitespace-nowrap font-medium underline opacity-80 hover:opacity-100"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Transport Bar */}
        <div className="flex h-14 shrink-0 items-center gap-3 border-t border-[#262932] bg-[#15171C] px-4">
          <button
            type="button"
            onClick={() => {
              if (!playing && time >= duration) {
                stateRef.current.time = 0;
                setTime(0);
              }
              stateRef.current.last = performance.now();
              setPlaying((p) => !p);
            }}
            aria-label={playing ? 'Pause' : 'Play'}
            title="Play / Pause (Space)"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#262932] bg-[#1C1F26] text-[#F1F3F5] transition-colors hover:border-[#3A3F4D]"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              stateRef.current.time = 0;
              stateRef.current.shown = -1;
              stateRef.current.last = performance.now();
              setTime(0);
              setPlaying(true);
            }}
            aria-label="Restart"
            title="Restart (R)"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#262932] bg-[#1C1F26] text-[#F1F3F5] transition-colors hover:border-[#3A3F4D]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <input
            type="range"
            min={0}
            max={1000}
            value={scrubValue}
            aria-label="Timeline scrubber"
            onChange={(e) => {
              stateRef.current.dragging = true;
              const next = (Number(e.target.value) / 1000) * duration;
              stateRef.current.time = next;
              stateRef.current.shown = next;
              seekFrame(next);
              setTime(next);
            }}
            onMouseUp={() => {
              stateRef.current.dragging = false;
              stateRef.current.last = performance.now();
            }}
            onTouchEnd={() => {
              stateRef.current.dragging = false;
              stateRef.current.last = performance.now();
            }}
            className="timeline-scrub min-w-0 flex-1"
          />

          <span className="w-[88px] shrink-0 text-right font-mono text-xs text-[#9299A6] tabular-nums">
            {time.toFixed(1)} / {duration.toFixed(1)} s
          </span>

          <label className="hidden cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs text-[#9299A6] sm:flex">
            <input
              type="checkbox"
              checked={loop}
              onChange={(e) => setLoop(e.target.checked)}
              className="accent-[#E85D3F]"
            />
            Loop
          </label>

          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) document.exitFullscreen();
              else stageRef.current?.requestFullscreen?.();
            }}
            aria-label="Fullscreen"
            title="Fullscreen (F)"
            className="hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#262932] bg-[#1C1F26] text-[#CBD2DC] transition-colors hover:border-[#3A3F4D] hover:text-white sm:flex"
          >
            <Maximize2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleDownloadHtml}
            title="Download standalone HTML file"
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#262932] bg-[#1C1F26] px-3 text-xs font-medium text-[#F1F3F5] transition-colors hover:border-[#3A3F4D]"
          >
            <Download className="h-3.5 w-3.5" />
            HTML
          </button>
        </div>
      </div>
    );
  },
);
