"use client";

import { useState } from "react";

/**
 * Collapsible tree view over any JSON-ish value — the "inspect every data
 * structure" panel. Objects and arrays expand; primitives are color-coded.
 */
function Entry({
  name,
  value,
  depth,
}: {
  name?: string;
  value: unknown;
  depth: number;
}) {
  const [open, setOpen] = useState(depth < 2);

  const label = name !== undefined && (
    <span className="text-sky-300">{name}: </span>
  );

  if (value === null || value === undefined)
    return (
      <div>
        {label}
        <span className="text-muted italic">{String(value)}</span>
      </div>
    );

  if (typeof value === "string")
    return (
      <div className="break-all">
        {label}
        <span className="text-emerald-300">&quot;{value}&quot;</span>
      </div>
    );

  if (typeof value === "number" || typeof value === "bigint")
    return (
      <div>
        {label}
        <span className="text-amber-300">{String(value)}</span>
      </div>
    );

  if (typeof value === "boolean")
    return (
      <div>
        {label}
        <span className="text-fuchsia-300">{String(value)}</span>
      </div>
    );

  if (typeof value === "function")
    return (
      <div>
        {label}
        <span className="text-violet-300">ƒ()</span>
      </div>
    );

  const isArray = Array.isArray(value);
  const entries = isArray
    ? (value as unknown[]).map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);
  const preview = isArray ? `Array(${entries.length})` : "{…}";

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 text-left hover:bg-white/5"
      >
        <span className="inline-block w-3 text-muted">{open ? "▾" : "▸"}</span>
        {label}
        <span className="text-muted">{open ? (isArray ? "[" : "{") : preview}</span>
      </button>
      {open && (
        <>
          <div className="border-l border-line pl-4" style={{ marginLeft: 5 }}>
            {entries.map(([k, v]) => (
              <Entry key={k} name={isArray ? undefined : k} value={v} depth={depth + 1} />
            ))}
          </div>
          <span className="pl-3 text-muted">{isArray ? "]" : "}"}</span>
        </>
      )}
    </div>
  );
}

export function Inspector({ data }: { data: unknown }) {
  if (data === undefined)
    return (
      <p className="text-sm text-muted">
        Nothing to inspect at this step — advance the timeline.
      </p>
    );
  return (
    <div className="font-mono text-xs leading-relaxed">
      <Entry value={data} depth={0} />
    </div>
  );
}
