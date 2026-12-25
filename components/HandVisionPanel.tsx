"use client";

import { useEffect, useRef, useState } from "react";
import Hand3DView from "@/components/Hand3DView";
import { BASE_LANDMARKS, BONE_CONNECTIONS, Point } from "@/lib/handPose";
import { AnimFrame, PoseStreamSample, poseStreamAt } from "@/lib/handShapes";

interface HandVisionPanelProps {
  /** Headline word or phrase being shown */
  label: string;
  /** Sign sequence rendered as a continuous interpolated pose stream */
  frames?: AnimFrame[];
  /** Real camera-tracked landmarks (21 points, normalized 0-1). Overrides playback. */
  liveLandmarks?: Point[] | null;
  trackingStatus?: "active" | "searching";
  visualCue?: string;
  index?: number;
  total?: number;
}

const VIEW_WIDTH = 220;
const VIEW_HEIGHT = 260;

const REF_HAND_SIZE = Math.hypot(BASE_LANDMARKS[9].x - BASE_LANDMARKS[0].x, BASE_LANDMARKS[9].y - BASE_LANDMARKS[0].y);

/**
 * Re-frames camera landmarks (normalized 0-1, z relative to the wrist) into the
 * panel's coordinate space: centred, scaled to a standard hand size so it is always
 * fully visible, with depth kept so real wrist/finger rotation shows in 3D.
 */
function normalizeLiveHand(live: Point[]): Point[] {
  const wrist = live[0];
  const knuckle = live[9];
  const span = Math.hypot((knuckle.x - wrist.x) * VIEW_WIDTH, (knuckle.y - wrist.y) * VIEW_HEIGHT) || 1;
  const scale = REF_HAND_SIZE / span;
  const xs = live.map((p) => p.x * VIEW_WIDTH);
  const ys = live.map((p) => p.y * VIEW_HEIGHT);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return live.map((p) => ({
    x: VIEW_WIDTH / 2 + (p.x * VIEW_WIDTH - cx) * scale,
    y: VIEW_HEIGHT / 2 + (p.y * VIEW_HEIGHT - cy) * scale,
    // MediaPipe z: smaller = closer to camera; ours: larger = toward the viewer
    z: -((p.z ?? 0) - (wrist.z ?? 0)) * VIEW_WIDTH * scale,
  }));
}

export default function HandVisionPanel({
  label,
  frames,
  liveLandmarks,
  trackingStatus = "active",
  visualCue,
  index,
  total,
}: HandVisionPanelProps) {
  const [sample, setSample] = useState<PoseStreamSample>(() => poseStreamAt(undefined, 0));
  const [webglFailed, setWebglFailed] = useState(false);
  const [fps, setFps] = useState<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const framesRef = useRef<AnimFrame[] | undefined>(frames);
  framesRef.current = frames;
  const frameTimestampsRef = useRef<number[]>([]);

  // Frame arrays are rebuilt on every parent render, so restart playback only
  // when the actual sign sequence changes (otherwise a new word starts mid-sign).
  const framesKey = frames ? frames.map((f) => f.label).join("|") : "";

  const isLive = Boolean(liveLandmarks && liveLandmarks.length === 21);

  // Track real update timestamps so the on-screen fps reflects what's
  // actually rendering, in both pose-stream and live-camera modes.
  function recordFrameTimestamp() {
    const now = performance.now();
    const timestamps = frameTimestampsRef.current;
    timestamps.push(now);
    while (timestamps.length > 0 && now - timestamps[0] > 1000) timestamps.shift();
    if (timestamps.length >= 2) {
      const elapsedSeconds = (now - timestamps[0]) / 1000;
      setFps(Math.round((timestamps.length - 1) / elapsedSeconds));
    }
  }

  useEffect(() => {
    if (isLive) return; // live camera mode drives the skeleton directly

    let start: number | null = null;

    function tick(now: number) {
      if (start === null) start = now;
      // Sample the continuous pose stream at this frame's timestamp — the
      // stream interpolates every joint coordinate, so playback stays fluid
      // regardless of how many signs the sequence chains together.
      setSample(poseStreamAt(framesRef.current, now - start));
      recordFrameTimestamp();
      rafRef.current = requestAnimationFrame(tick);
    }

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isLive, framesKey]);

  useEffect(() => {
    if (!isLive) return;
    recordFrameTimestamp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLive, liveLandmarks]);

  const landmarks = isLive
    ? normalizeLiveHand(liveLandmarks!)
    : sample.points;
  const secondaryLandmarks = !isLive ? sample.secondaryPoints : undefined;
  const handCount = secondaryLandmarks ? 2 : 1;

  const isTracking = trackingStatus === "active";

  return (
    <div className="relative overflow-hidden rounded-3xl border border-apricot/30 bg-[#2B1810] p-5 text-apricot shadow-warm">
      <div className="mb-4 flex items-center justify-between text-xs font-bold uppercase tracking-widest text-apricot/80">
        <span>3D Hand View</span>
        <span className={`flex items-center gap-1 ${isTracking ? "text-[#8DE7B8]" : "text-honey"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${isTracking ? "bg-[#8DE7B8]" : "bg-honey"} animate-pulse`} />
          {isTracking ? "Tracking Active" : "Searching..."}
        </span>
      </div>

      <div className="relative rounded-2xl border border-white/5 bg-[#1E0F09]">
        {webglFailed ? (
          <svg viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} className="h-64 w-full">
            <defs>
              <pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse">
                <path d="M 22 0 L 0 0 0 22" fill="none" stroke="#E96F4C" strokeOpacity="0.1" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width={VIEW_WIDTH} height={VIEW_HEIGHT} fill="url(#grid)" />

            {BONE_CONNECTIONS.map(([a, b]) => (
              <line
                key={`${a}-${b}`}
                x1={landmarks[a].x}
                y1={landmarks[a].y}
                x2={landmarks[b].x}
                y2={landmarks[b].y}
                stroke="#F4A97F"
                strokeWidth={1.5}
                strokeLinecap="round"
                opacity={0.85}
              />
            ))}

            {landmarks.map((point, i) => (
              <g key={i}>
                <circle cx={point.x} cy={point.y} r={i === 0 ? 6 : 4} fill="#1E0F09" stroke="#F4A97F" strokeWidth={1.5} />
                <circle cx={point.x} cy={point.y} r={i === 0 ? 2.5 : 1.5} fill="#FFE4D0" />
              </g>
            ))}

            {secondaryLandmarks && (
              <>
                {BONE_CONNECTIONS.map(([a, b]) => (
                  <line
                    key={`second-${a}-${b}`}
                    x1={secondaryLandmarks[a].x}
                    y1={secondaryLandmarks[a].y}
                    x2={secondaryLandmarks[b].x}
                    y2={secondaryLandmarks[b].y}
                    stroke="#8DE7B8"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    opacity={0.85}
                  />
                ))}
                {secondaryLandmarks.map((point, i) => (
                  <g key={`second-${i}`}>
                    <circle cx={point.x} cy={point.y} r={i === 0 ? 6 : 4} fill="#1E0F09" stroke="#8DE7B8" strokeWidth={1.5} />
                    <circle cx={point.x} cy={point.y} r={i === 0 ? 2.5 : 1.5} fill="#E4FFF2" />
                  </g>
                ))}
              </>
            )}
          </svg>
        ) : (
          <Hand3DView points={landmarks} secondaryPoints={secondaryLandmarks} onUnavailable={() => setWebglFailed(true)} />
        )}

        {sample.label && !isLive && (
          <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/40 px-3 py-1 text-[11px] font-bold tracking-wide text-peach backdrop-blur-sm">
            {sample.label}
            {sample.frameCount > 1 && (
              <span className="ml-2 text-apricot/70">
                {sample.frameIndex + 1}/{sample.frameCount}
              </span>
            )}
          </div>
        )}

        {!webglFailed && (
          <p className="pointer-events-none absolute bottom-2 right-3 text-[10px] font-semibold uppercase tracking-wider text-apricot/50">
            Drag to rotate · double-tap to reset
          </p>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] font-mono text-apricot/70">
        <div className="rounded-lg border border-white/5 bg-white/5 px-2 py-1">
          NODES <span className="text-white">{21 * handCount}/{21 * handCount}</span>
        </div>
        <div className="rounded-lg border border-white/5 bg-white/5 px-2 py-1">
          MODE{" "}
          <span className="text-white">
            {isLive ? "LIVE CAM" : "POSE STREAM"} · {handCount === 2 ? "2 hands" : "1 hand"}
          </span>
        </div>
        <div className="col-span-2 truncate rounded-lg border border-white/5 bg-white/5 px-2 py-1">
          SIGN <span className="text-white">{label}</span>
        </div>
        <div className="col-span-2 truncate rounded-lg border border-white/5 bg-white/5 px-2 py-1">
          PIPELINE{" "}
          <span className="text-white">
            gloss-free · continuous coordinates{fps !== null ? ` · ${fps} fps` : ""}
          </span>
        </div>
        {visualCue && (
          <div className="col-span-2 truncate rounded-lg border border-white/5 bg-white/5 px-2 py-1">
            VECTOR TAG <span className="text-white">{visualCue}</span>
          </div>
        )}
        {typeof index === "number" && typeof total === "number" && total > 1 && (
          <div className="col-span-2 rounded-lg border border-white/5 bg-white/5 px-2 py-1">
            FRAME <span className="text-white">{index + 1} / {total}</span>
          </div>
        )}
      </div>
    </div>
  );
}
