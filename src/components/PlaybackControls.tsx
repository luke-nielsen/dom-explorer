"use client";

import type { Player } from "@/lib/player";
import { SPEEDS } from "@/lib/player";

function IconButton({
  onClick,
  disabled,
  label,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white/5 text-sm transition hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-white/5"
    >
      {children}
    </button>
  );
}

export function PlaybackControls({ player }: { player: Player }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-1.5">
        <IconButton onClick={player.restart} disabled={player.atStart} label="Rewind to start">
          ⏮
        </IconButton>
        <IconButton onClick={player.prev} disabled={player.atStart} label="Step back">
          ◀︎
        </IconButton>
        <button
          onClick={player.toggle}
          aria-label={player.playing ? "Pause" : "Play"}
          className="flex h-9 w-14 items-center justify-center rounded-lg text-sm font-semibold text-black transition hover:brightness-110"
          style={{ background: "var(--accent)" }}
        >
          {player.playing ? "❚❚" : "▶"}
        </button>
        <IconButton onClick={player.next} disabled={player.atEnd} label="Step forward">
          ▶︎
        </IconButton>
      </div>

      <input
        type="range"
        min={0}
        max={player.total - 1}
        value={player.index}
        onChange={(e) => player.seek(Number(e.target.value))}
        aria-label="Timeline scrubber"
        className="h-1.5 min-w-32 flex-1 cursor-pointer appearance-none rounded-full bg-white/10 accent-(--accent)"
      />

      <div className="flex items-center gap-1" role="group" aria-label="Playback speed">
        {SPEEDS.map((s) => (
          <button
            key={s}
            onClick={() => player.setSpeed(s)}
            className={`rounded-md px-2 py-1 font-mono text-xs transition ${
              player.speed === s
                ? "bg-white/15 text-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            {s}×
          </button>
        ))}
      </div>

      <span className="font-mono text-xs text-muted tabular-nums">
        {player.index + 1} / {player.total}
      </span>
    </div>
  );
}
