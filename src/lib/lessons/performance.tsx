import { useEffect, useRef, useState } from "react";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

function busyWait(ms: number) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    // burn the main thread on purpose
  }
}

/* ------------------------------------------------------------------ */
/* Demo 1 — frame budget simulator                                     */
/* ------------------------------------------------------------------ */

function FrameBudgetDemo() {
  const [running, setRunning] = useState(false);
  const [work, setWork] = useState(0);
  const [fps, setFps] = useState<number | null>(null);
  const workRef = useRef(0);
  const ballRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    workRef.current = work;
  }, [work]);

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let frames: number[] = [];
    let lastFpsUpdate = 0;
    const loop = (t: number) => {
      // Simulated per-frame JS work — this genuinely blocks the main thread.
      busyWait(workRef.current);
      // Animate the ball from JS so it stutters with the thread.
      if (ballRef.current) {
        const x = (Math.sin(t / 450) * 0.5 + 0.5) * 100;
        ballRef.current.style.left = `calc(${x.toFixed(2)}% - 13px)`;
      }
      // Real FPS measurement from rAF timestamps, updated 4×/second.
      frames.push(t);
      frames = frames.filter((f) => t - f <= 1000);
      if (t - lastFpsUpdate > 250) {
        lastFpsUpdate = t;
        setFps(frames.length);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      setFps(null);
    };
  }, [running]);

  const over = work > 16.7;
  const fpsColor =
    fps === null
      ? "var(--muted)"
      : fps >= 55
        ? "var(--accent)"
        : fps >= 30
          ? "#facc15"
          : "#f87171";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => setRunning((r) => !r)}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-black"
          style={{ background: running ? "#f87171" : "var(--accent)" }}
        >
          {running ? "Stop" : "Start animation"}
        </button>
        <label className="flex flex-1 items-center gap-2 text-xs text-muted">
          JS work per frame:
          <input
            type="range"
            min={0}
            max={50}
            step={1}
            value={work}
            onChange={(e) => setWork(Number(e.target.value))}
            className="flex-1 accent-current"
            style={{ color: "var(--accent)" }}
          />
          <span className="w-12 text-right font-mono" style={{ color: over ? "#f87171" : "inherit" }}>
            {work} ms
          </span>
        </label>
        <div className="rounded-lg border border-line bg-black/40 px-3 py-1.5 text-center">
          <span className="font-mono text-lg font-bold" style={{ color: fpsColor }}>
            {fps === null ? "—" : fps}
          </span>
          <span className="ml-1 text-[10px] text-muted">fps (measured)</span>
        </div>
      </div>

      {/* Budget bar */}
      <div>
        <div className="mb-1 flex justify-between font-mono text-[10px] text-muted">
          <span>frame budget at 60 Hz</span>
          <span>16.7 ms</span>
        </div>
        <div className="relative h-3 overflow-hidden rounded bg-white/5">
          <div
            className="h-full transition-all duration-200"
            style={{
              width: `${Math.min(100, (work / 33.4) * 100)}%`,
              background: over ? "#f87171" : "var(--accent)",
            }}
          />
          <div className="absolute left-1/2 top-0 h-full w-px bg-white/60" />
        </div>
        <div className="mt-1 text-[10px] text-muted">
          {over
            ? `Over budget: at ${work} ms of JS per frame the browser can only complete ~${Math.floor(1000 / work)} frames/second of pipeline work.`
            : "Within budget — JS, style, layout, paint and composite all fit inside one vsync interval."}
        </div>
      </div>

      {/* The ball track */}
      <div className="relative h-10 overflow-hidden rounded-lg border border-line bg-black/40">
        <div
          ref={ballRef}
          className="absolute top-1/2 h-[26px] w-[26px] -translate-y-1/2 rounded-full"
          style={{
            left: "calc(0% - 13px)",
            background: "var(--accent)",
            boxShadow: "0 0 16px -2px var(--accent)",
          }}
        />
      </div>
      <p className="text-xs text-muted">
        The ball is positioned from JavaScript inside requestAnimationFrame, and the FPS
        number is a real measurement of your browser&apos;s frame callbacks. Drag the slider
        past 16.7 ms and watch the motion tear into a slideshow — every millisecond of
        blocking JS is a millisecond the pipeline can&apos;t use. (A CSS `transform`
        animation could survive this by running on the compositor thread — see the
        Compositor exhibit.)
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 2 — long-task chunking experiment                              */
/* ------------------------------------------------------------------ */

const CHUNK_MS = 50;
const CHUNKS = 20;

interface RunResult {
  mode: "sync" | "chunked";
  totalMs: number;
  pingMs: number;
}

function ChunkingExperiment() {
  const [status, setStatus] = useState<"idle" | "sync" | "chunked">("idle");
  const [results, setResults] = useState<RunResult[]>([]);
  const [clicks, setClicks] = useState<number[]>([]);
  const spinnerRef = useRef<HTMLDivElement>(null);

  // A permanently spinning marker — driven by rAF, so it visibly freezes
  // whenever the main thread is blocked.
  useEffect(() => {
    let raf = 0;
    const loop = (t: number) => {
      if (spinnerRef.current) {
        spinnerRef.current.style.transform = `rotate(${(t / 4) % 360}deg)`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const finish = (mode: "sync" | "chunked", totalMs: number, pingMs: number) => {
    setResults((r) => [...r.slice(-3), { mode, totalMs, pingMs }]);
    setStatus("idle");
  };

  const runSync = () => {
    setStatus("sync");
    setClicks([]);
    // Yield one task so the UI can show "running…" before we block.
    setTimeout(() => {
      const queued = performance.now();
      let ping = -1;
      setTimeout(() => {
        ping = performance.now() - queued;
      }, 0);
      const t0 = performance.now();
      for (let i = 0; i < CHUNKS; i++) busyWait(CHUNK_MS);
      const total = performance.now() - t0;
      // Let the ping task run (it's queued behind us), then record.
      setTimeout(() => finish("sync", total, ping), 1);
    }, 60);
  };

  const runChunked = () => {
    setStatus("chunked");
    setClicks([]);
    setTimeout(() => {
      const queued = performance.now();
      let ping = -1;
      let pinged = false;
      setTimeout(() => {
        ping = performance.now() - queued;
        pinged = true;
      }, 0);
      const t0 = performance.now();
      let i = 0;
      const step = () => {
        busyWait(CHUNK_MS);
        i++;
        if (i < CHUNKS) {
          setTimeout(step, 0);
        } else {
          const total = performance.now() - t0;
          const report = () => finish("chunked", total, ping);
          if (pinged) report();
          else setTimeout(report, 1);
        }
      };
      step(); // first chunk runs in this task; the ping interleaves after it
    }, 60);
  };

  const busy = status !== "idle";

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">
        Both buttons run the identical workload: {CHUNKS} × {CHUNK_MS} ms of real blocking
        JS (~1 second total). One runs it as a single long task; the other yields back to
        the event loop between chunks with <code>setTimeout(step, 0)</code>. A probe task is
        queued the moment work starts — its delay is our input-latency measurement. Try
        clicking the target during each run, too.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={runSync}
          disabled={busy}
          className="rounded-lg border border-red-400/60 px-3 py-1.5 text-xs text-red-300 hover:bg-red-400/10 disabled:opacity-40"
        >
          {status === "sync" ? "Blocking…" : "Run as ONE long task"}
        </button>
        <button
          onClick={runChunked}
          disabled={busy}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-40"
          style={{ background: "var(--accent)" }}
        >
          {status === "chunked" ? "Chunking…" : `Run as ${CHUNKS} chunked tasks`}
        </button>
        <button
          onClick={(e) => setClicks((c) => [...c, performance.now() - e.timeStamp])}
          className="rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-white/5"
        >
          🎯 Click me during a run
        </button>
        <div
          ref={spinnerRef}
          className="ml-auto h-5 w-5 rounded-[4px] border-2"
          style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
          title="rAF-driven spinner — freezes when the main thread blocks"
        />
      </div>

      {results.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left font-mono text-[11px]">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="px-2 py-1.5 font-normal">strategy</th>
                <th className="px-2 py-1.5 font-normal">total work time</th>
                <th className="px-2 py-1.5 font-normal">probe-task latency (input delay)</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r, i) => (
                <tr key={i} className="border-b border-line/50 last:border-0">
                  <td className="px-2 py-1.5">
                    {r.mode === "sync" ? "1 × long task" : `${CHUNKS} × chunked`}
                  </td>
                  <td className="px-2 py-1.5">{r.totalMs.toFixed(0)} ms</td>
                  <td
                    className="px-2 py-1.5 font-bold"
                    style={{ color: r.pingMs > 200 ? "#f87171" : "var(--accent)" }}
                  >
                    {r.pingMs < 0 ? "—" : `${r.pingMs.toFixed(0)} ms`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {clicks.length > 0 && (
        <p className="font-mono text-[11px] text-muted">
          your clicks (event → handler delay):{" "}
          {clicks
            .slice(-6)
            .map((c) => `${c.toFixed(0)} ms`)
            .join(" · ")}
        </p>
      )}
      <p className="text-xs text-muted">
        Same ~1000 ms of work either way — chunking doesn&apos;t make work faster, it makes
        the page <em>responsive while working</em>: between chunks the loop can run input
        tasks and paint frames, so the probe (and your clicks) get served in ~{CHUNK_MS} ms
        instead of ~1000 ms.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The lesson                                                          */
/* ------------------------------------------------------------------ */

export const lesson: Lesson = {
  ...lessonMeta("performance"),
  relatedModules: ["event-loop", "compositor"],
  sections: [
    {
      kind: "text",
      heading: "Performance is a perception problem",
      body: [
        "Users don't experience milliseconds; they experience *waiting*. Decades of HCI research put numbers on it: feedback within **~100 ms** feels instantaneous, motion must update every **~16 ms** to feel continuous, and attention drifts after about a second. Google's **RAIL** model turns these into engineering budgets — **R**espond to input within 100 ms, **A**nimate each frame in under 16 ms, use **I**dle time in chunks of 50 ms or less, and get meaningful content **L**oaded fast.",
        "The unifying enemy behind all four letters is the same one you met in the Event Loop exhibit: the main thread is single-threaded, and *everything* queues behind your JavaScript — input handlers, style, layout, paint. Every performance technique in this lesson is ultimately a way of not hogging that one thread.",
      ],
    },
    {
      kind: "text",
      heading: "Core Web Vitals: the three numbers that count",
      body: [
        "The industry's current scoreboard is the **Core Web Vitals**, measured on real users. **LCP (Largest Contentful Paint)** asks *when did the main content appear?* — good is under **2.5 s**. **INP (Interaction to Next Paint)** asks *when the user interacted, how long until the page visibly responded?* — good is under **200 ms**, measured across *all* interactions on the page, so one janky handler can wreck a session's score. **CLS (Cumulative Layout Shift)** asks *did the page jump around?* — a unitless score of unexpected layout movement, good under **0.1**.",
        "Notice how each vital maps onto browser internals you've toured: LCP is the rendering pipeline plus resource loading; INP is task scheduling on the main thread (this lesson's core topic); CLS is the layout engine reacting to late-arriving content — reserve space for images and ads, and it stays near zero.",
      ],
    },
    {
      kind: "text",
      heading: "16.7 milliseconds, minus rent",
      body: [
        "At 60 Hz the display refreshes every **16.7 ms**, and everything for a frame must fit inside that window: your rAF callbacks and other JS, then style recalculation, layout, paint, and compositing. The browser's share of that pipeline typically costs several milliseconds, so *your* JS budget per frame is realistically **~10 ms** — less on 120 Hz screens, where the whole window shrinks to 8.3 ms.",
        "Any task longer than **50 ms** is officially a **long task**: it makes the page flunk the 100 ms respond budget, because an input arriving mid-task waits for all of it. This is the arithmetic of jank: a 300 ms JSON parse means 18 dropped frames and every click frozen in the queue behind it. The demo below lets you feel the budget breaking in real time.",
      ],
    },
    {
      kind: "demo",
      heading: "Interactive: blow the frame budget",
      component: FrameBudgetDemo,
      caption:
        "Real blocking work, real FPS measurement. 17 ms of JS per frame halves your frame rate; 33 ms takes you to slideshow territory.",
    },
    {
      kind: "text",
      heading: "Measure before you optimize",
      body: [
        "The first tool is **`performance.now()`**: a monotonic, sub-millisecond clock, unaffected by system-time changes, ideal for timing your own code (its precision is deliberately coarsened a little to blunt timing attacks). Wrap suspect code, log the delta, and you have your own micro-benchmarks — the demos in this lesson are built on nothing else.",
        "For everything you *can't* wrap, there's **`PerformanceObserver`**: a subscription to the browser's own timeline entries. `longtask` entries fire for every main-thread task over 50 ms; `event` entries (the Event Timing API, which powers INP) report input-to-paint latency; `largest-contentful-paint` and `layout-shift` entries let you compute your own Vitals in production. Observing real users this way — *field data* — regularly contradicts your dev machine, which is why the pros treat lab profiling as hypothesis and field telemetry as truth.",
      ],
    },
    {
      kind: "code",
      heading: "A minimal production long-task monitor",
      language: "js",
      code: `new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    // any main-thread task > 50 ms
    report("long-task", {
      duration: entry.duration,      // e.g. 137 ms
      start: entry.startTime,
    });
  }
}).observe({ type: "longtask", buffered: true });

// and the metric behind INP:
new PerformanceObserver((list) => {
  for (const e of list.getEntries()) {
    report("slow-interaction", {
      type: e.name,                  // "click", "keydown"…
      delay: e.processingStart - e.startTime,
      total: e.duration,             // input → next paint
    });
  }
}).observe({ type: "event", durationThreshold: 200 });`,
      caption: "observe.js — buffered:true replays entries from before the observer existed",
    },
    {
      kind: "text",
      heading: "Scheduling: yield, chunk, defer",
      body: [
        "You usually can't make the work smaller — but you can change *when* it runs. **Chunking** splits a long task into many short ones, yielding to the event loop between chunks (classically `setTimeout(step, 0)`, or `await scheduler.yield()` in new Chromium): total time barely changes, but input and rendering interleave between chunks, so the page stays alive. This single trick is the difference between a frozen tab and a responsive one, and it's exactly what React's concurrent rendering does internally.",
        "**`requestIdleCallback`** goes further: it runs your callback only when the browser has nothing better to do, handing you a deadline object — `timeRemaining()` — telling you how many milliseconds of slack remain before the next frame. Perfect for prefetching, analytics, index building; wrong for anything user-visible (it may not run for seconds on a busy page, so always pass a `timeout`). And **`navigator.scheduling.isInputPending()`** (Chromium) lets a chunked loop ask *is a user event waiting right now?* — keep crunching while the answer is no, yield immediately when it's yes. That combination — chunk, check, yield — is the current state of the art for big main-thread jobs; the truly heavy stuff belongs in a **Web Worker**, off the main thread entirely.",
        "For *inputs* rather than computations, the classic pair: **debounce** (run once, after events stop — right for search-as-you-type) and **throttle** (run at most every N ms — right for scroll and resize). Both are just disciplined ways of turning a firehose of tasks into a trickle. And remember from the Event Loop exhibit: for anything visual, `requestAnimationFrame` *is* the scheduler — one callback per frame, perfectly timed, automatically paused in background tabs.",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: one long task vs twenty short ones",
      component: ChunkingExperiment,
      caption:
        "The same second of work, scheduled two ways, with input latency measured by a real probe task and your own clicks (event.timeStamp → handler delta).",
    },
    {
      kind: "text",
      heading: "A budget-first mental model",
      body: [
        "Pulling the lesson together into the checklist that survives contact with real codebases: **measure first** (`PerformanceObserver` in the field, the Performance panel in the lab — never guess). **Respect the frame**: under ~10 ms of JS on any frame that animates; move continuous animation to compositor properties (`transform`, `opacity`) so it survives main-thread hiccups. **Kill long tasks**: chunk them, yield with `isInputPending`/`scheduler.yield`, or exile them to a worker. **Schedule by urgency**: rAF for visual work, microtasks only for must-run-before-paint bookkeeping, `requestIdleCallback` for the truly deferrable. Do this and the vitals mostly take care of themselves — LCP, INP and CLS are downstream of a main thread that always has time to answer.",
        "Simplification worth flagging honestly: we treated the frame budget as a fixed 16.7 ms. Real displays vary (90/120 Hz), browsers skip render steps for unchanged frames, and Chromium's scheduler dynamically prioritizes input over timers. The budget *arithmetic* changes; the discipline — short tasks, scheduled deliberately — doesn't.",
      ],
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt: "What officially makes a task a 'long task'?",
          options: [
            "It blocks the main thread for more than 16.7 ms",
            "It blocks the main thread for more than 50 ms",
            "It causes at least one dropped frame",
            "It runs during page load",
          ],
          answer: 1,
          explanation:
            "The Long Tasks API defines the threshold at 50 ms, derived from RAIL: to respond to input within 100 ms you need ~50 ms of headroom for the response work itself. 16.7 ms is the frame budget — a different (stricter) constraint for animation smoothness.",
        },
        {
          prompt: "What does INP (Interaction to Next Paint) actually measure?",
          options: [
            "The time from navigation start until the page becomes interactive",
            "The average duration of all JavaScript event handlers",
            "How long after a user interaction the page next paints visible feedback — assessed across all interactions on the page",
            "The delay between two consecutive animation frames",
          ],
          answer: 2,
          explanation:
            "INP captures the full input-to-pixel journey: input delay (queue time behind other tasks), handler processing, and the rendering work up to the next paint. It's reported for the page's interactions as a whole (roughly the worst one), which is why a single 500 ms click handler can fail the metric for the whole visit.",
        },
        {
          prompt:
            "Chunking 1000 ms of work into 20 × 50 ms tasks left total work time ~unchanged in the experiment. Why is it still a huge win?",
          options: [
            "Shorter tasks are optimized better by the JIT compiler",
            "Between chunks the event loop can run input tasks and render frames, so responsiveness drops from ~1000 ms to ~50 ms",
            "setTimeout moves each chunk to a background thread",
            "The garbage collector can only run between tasks, preventing leaks",
          ],
          answer: 1,
          explanation:
            "Yielding gives the event loop gaps in which queued input and the render pipeline get their turn — that's what the probe task measured. setTimeout never changes threads; JIT behavior is essentially unchanged; and while GC likes idle time too, that's not the responsiveness mechanism.",
        },
        {
          prompt:
            "Which scheduling choice is wrong for its job?",
          options: [
            "requestAnimationFrame for updating an element's position every frame",
            "requestIdleCallback (with a timeout) for warming a search index",
            "queueMicrotask for a 200 ms data-processing job so it runs 'as soon as possible'",
            "A debounced handler for search-as-you-type network requests",
          ],
          answer: 2,
          explanation:
            "Microtasks run before the browser may render and drain completely — 200 ms in a microtask blocks painting exactly like 200 ms of synchronous code, just slightly later. Heavy work belongs in chunked tasks, idle callbacks, or a worker. The other three pair each API with precisely its intended use.",
        },
      ],
    },
  ],
};
