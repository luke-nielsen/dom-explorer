import { useEffect, useRef, useState } from "react";
import type { Lesson } from "../types";
import { lessonMeta } from "./meta";

/* ------------------------------------------------------------------ */
/* Demo 1 — URL → pixels animated stepper                             */
/* ------------------------------------------------------------------ */

const NAV_STAGES = [
  {
    icon: "⌨️",
    title: "You press Enter",
    where: "Browser process",
    blurb:
      "The UI thread in the browser process decides: search query or URL? It's a URL — so the network service is asked to fetch it. A renderer process is warmed up in parallel, speculatively.",
  },
  {
    icon: "🔍",
    title: "DNS lookup",
    where: "Network service",
    blurb:
      "example.com means nothing to the internet — it needs an IP address. The resolver checks caches (browser, OS, router) and finally asks a DNS server. Typical cost: 20–120 ms on a cold lookup.",
  },
  {
    icon: "🤝",
    title: "TCP + TLS handshake",
    where: "Network service",
    blurb:
      "A TCP connection opens (SYN, SYN-ACK, ACK), then TLS negotiates keys and verifies the certificate. Each round-trip costs a full ping. HTTP/3 over QUIC collapses much of this.",
  },
  {
    icon: "📨",
    title: "HTTP request → response",
    where: "Network service",
    blurb:
      "GET / HTTP/2. The server responds with headers and a body that streams in as chunks. The Content-Type says text/html, so navigation commits: this will become a page.",
  },
  {
    icon: "🌳",
    title: "Parse: HTML → DOM",
    where: "Renderer · main thread",
    blurb:
      "The chosen renderer process receives the byte stream and starts parsing immediately — tokenizer, tree builder, DOM. Subresources (CSS, JS, images) are discovered and fetched along the way.",
  },
  {
    icon: "🎨",
    title: "Style: CSS → CSSOM → computed styles",
    where: "Renderer · main thread",
    blurb:
      "Stylesheets parse into the CSSOM; selectors match against DOM elements; the cascade resolves every property of every element to a concrete value.",
  },
  {
    icon: "📐",
    title: "Layout: geometry",
    where: "Renderer · main thread",
    blurb:
      "The render tree (visible elements + computed styles) gets measured: every box receives an exact x, y, width and height, flowing constraints down and sizes back up.",
  },
  {
    icon: "🖌️",
    title: "Paint: display lists",
    where: "Renderer · main thread",
    blurb:
      "Each element's visuals are recorded as an ordered list of draw commands — not pixels yet, instructions. Order follows stacking rules so backgrounds land under text.",
  },
  {
    icon: "🖥️",
    title: "Composite: pixels on screen",
    where: "Compositor thread + GPU process",
    blurb:
      "Layers are rasterized into GPU textures and assembled into the final frame by the GPU process. The frame is presented on the next vsync — you see the page.",
  },
];

function UrlToPixelsStepper() {
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stage = NAV_STAGES[idx];

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setIdx((i) => {
        if (i >= NAV_STAGES.length - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 2600);
    return () => clearInterval(t);
  }, [playing]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-1">
        {NAV_STAGES.map((s, i) => (
          <button
            key={s.title}
            onClick={() => {
              setPlaying(false);
              setIdx(i);
            }}
            title={s.title}
            className="flex h-8 w-8 items-center justify-center rounded-lg border text-sm transition-all duration-300"
            style={{
              borderColor: i === idx ? "var(--accent)" : "rgba(255,255,255,0.09)",
              background:
                i < idx
                  ? "color-mix(in srgb, var(--accent) 18%, transparent)"
                  : i === idx
                    ? "color-mix(in srgb, var(--accent) 30%, transparent)"
                    : "transparent",
              transform: i === idx ? "scale(1.15)" : "scale(1)",
              boxShadow: i === idx ? "0 0 16px -4px var(--accent)" : "none",
              opacity: i > idx ? 0.5 : 1,
            }}
          >
            {s.icon}
          </button>
        ))}
      </div>

      <div className="mb-3 h-1 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${((idx + 1) / NAV_STAGES.length) * 100}%`,
            background: "var(--accent)",
          }}
        />
      </div>

      <div key={idx} className="min-h-[110px] rounded-lg border border-line bg-white/3 p-3">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold">
            {idx + 1}. {stage.title}
          </span>
          <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[10px] text-muted">
            {stage.where}
          </span>
        </div>
        <p className="text-[13px] leading-relaxed text-foreground/80">{stage.blurb}</p>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          onClick={() => setPlaying((p) => !p)}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-black"
          style={{ background: "var(--accent)" }}
        >
          {playing ? "❚❚ Pause" : "▶ Play"}
        </button>
        <button
          onClick={() => {
            setPlaying(false);
            setIdx((i) => Math.max(0, i - 1));
          }}
          className="rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-white/5"
        >
          ← Back
        </button>
        <button
          onClick={() => {
            setPlaying(false);
            setIdx((i) => Math.min(NAV_STAGES.length - 1, i + 1));
          }}
          className="rounded-lg border border-line px-3 py-1.5 text-xs hover:bg-white/5"
        >
          Next →
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demo 2 — frame-budget experiment                                   */
/* ------------------------------------------------------------------ */

function FrameBudgetLab() {
  const [blockMs, setBlockMs] = useState(0);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ frames: number; longest: number; fps: number } | null>(
    null,
  );
  const cancelled = useRef(false);

  useEffect(() => () => {
    cancelled.current = true;
  }, []);

  const run = () => {
    setRunning(true);
    setResult(null);
    let frames = 0;
    let longest = 0;
    let last = performance.now();
    const start = last;
    const tick = () => {
      if (cancelled.current) return;
      const now = performance.now();
      longest = Math.max(longest, now - last);
      last = now;
      frames++;
      // Simulate main-thread work inside this frame (busy-wait).
      const until = performance.now() + blockMs;
      while (performance.now() < until) {
        /* burn CPU */
      }
      if (performance.now() - start < 1000) {
        requestAnimationFrame(tick);
      } else {
        setResult({
          frames,
          longest: Math.round(longest * 10) / 10,
          fps: frames,
        });
        setRunning(false);
      }
    };
    requestAnimationFrame(tick);
  };

  return (
    <div>
      <style>{`
        @keyframes intro-slide-transform { 0% { transform: translateX(0); } 50% { transform: translateX(180px); } 100% { transform: translateX(0); } }
        @keyframes intro-slide-left { 0% { left: 0; } 50% { left: 180px; } 100% { left: 0; } }
      `}</style>
      <p className="mb-3 text-[13px] leading-relaxed text-foreground/80">
        Two dots animate forever. The <span className="accent-text">top one</span> animates{" "}
        <code className="font-mono text-xs">transform</code> — driven by the compositor thread.
        The <span className="text-orange-300">bottom one</span> animates{" "}
        <code className="font-mono text-xs">left</code> — which needs layout on the main
        thread every frame. Now use the slider to make each of <em>your</em> frames do N ms of
        fake JavaScript work, run the benchmark, and watch which dot stutters.
      </p>

      <div className="mb-3 space-y-2 rounded-lg border border-line bg-white/3 p-3">
        <div className="relative h-5">
          <div
            className="absolute h-4 w-4 rounded-full"
            style={{
              background: "var(--accent)",
              animation: "intro-slide-transform 2s ease-in-out infinite",
              boxShadow: "0 0 12px -2px var(--accent)",
            }}
          />
        </div>
        <div className="relative h-5">
          <div
            className="absolute h-4 w-4 rounded-full bg-orange-400"
            style={{ animation: "intro-slide-left 2s ease-in-out infinite" }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-muted">
          main-thread work per frame:
          <input
            type="range"
            min={0}
            max={120}
            step={5}
            value={blockMs}
            onChange={(e) => setBlockMs(Number(e.target.value))}
            className="accent-current"
            style={{ color: "var(--accent)" }}
          />
          <span className="w-14 font-mono text-foreground">{blockMs} ms</span>
        </label>
        <button
          onClick={run}
          disabled={running}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-50"
          style={{ background: "var(--accent)" }}
        >
          {running ? "measuring…" : "Run 1 second of frames"}
        </button>
      </div>

      {result && (
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            { label: "frames in 1 s", value: String(result.fps), warn: result.fps < 50 },
            { label: "longest frame", value: `${result.longest} ms`, warn: result.longest > 25 },
            {
              label: "verdict",
              value: result.fps >= 55 ? "smooth" : result.fps >= 30 ? "janky" : "slideshow",
              warn: result.fps < 55,
            },
          ].map((r) => (
            <div key={r.label} className="rounded-lg border border-line bg-white/3 p-2">
              <div
                className="font-mono text-lg font-semibold"
                style={{ color: r.warn ? "#fb923c" : "var(--accent)" }}
              >
                {r.value}
              </div>
              <div className="text-[10px] uppercase tracking-wide text-muted">{r.label}</div>
            </div>
          ))}
        </div>
      )}
      <p className="mt-2 text-[11px] text-muted">
        At 60 Hz you get ~16.7 ms per frame — for JavaScript, style, layout AND paint
        combined. Notice the transform dot keeps gliding even when your main-thread frames
        collapse: it lives on the compositor thread.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson                                                             */
/* ------------------------------------------------------------------ */

export const lesson: Lesson = {
  ...lessonMeta("introduction"),
  relatedModules: ["html-parsing", "pipeline"],
  sections: [
    {
      kind: "text",
      heading: "What a browser actually is",
      body: [
        "It's easy to think of a browser as \"the thing that shows websites\" — but under the hood it's closer to an operating system. It schedules work across dozens of threads, isolates mutually distrusting programs (web pages!) in sandboxed processes, manages memory with its own garbage collectors, talks to the GPU, and repaints the screen up to 120 times per second. Chrome, Edge, Brave and others build on **Chromium**, whose rendering engine is **Blink** and whose JavaScript engine is **V8**; Safari uses WebKit, and Firefox uses Gecko. This museum describes the Blink family, and flags the places where we simplify.",
        "Every page you visit is, essentially, an untrusted program: arbitrary markup, styles and code downloaded from strangers and executed on your machine. Nearly everything about browser architecture — process boundaries, sandboxing, the same-origin policy — follows from that one uncomfortable fact.",
        "The other defining constraint is *the frame budget*. A 60 Hz display gives the browser roughly 16.7 milliseconds to produce each frame. Everything you'll see in this museum — streaming parsers, cached styles, compositor threads, GPU rasterization — exists to fit meaningful work into that sliver of time.",
      ],
    },
    {
      kind: "text",
      heading: "One program, many processes",
      body: [
        "Open your task manager while Chrome runs and you'll find not one process but a small crowd. The **browser process** is the coordinator: it owns the UI (address bar, tabs, bookmarks), user input routing, and — via a dedicated network service — all fetching. It is the only process with your cookies and disk access.",
        "Each site runs in its own **renderer process** — the star of this museum. The renderer parses HTML, runs your JavaScript, computes styles and layout, and paints. It is heavily sandboxed: it cannot open files or sockets; it must ask the browser process politely over IPC. One renderer per *site* (this is **site isolation**) means a tab running `evil.example` shares no address space with your bank's tab — even Spectre-class attacks can't read cross-site memory that isn't there.",
        "The **GPU process** talks to the graphics driver on behalf of everyone, turning compositor instructions into actual drawn frames. Crashy graphics drivers take down this one process, not your tabs. Smaller **utility processes** host things like audio and the network service. The practical takeaway: *a slow script janks its own tab, but scrolling another site's tab often stays smooth — different renderer, different main thread.*",
      ],
    },
    {
      kind: "code",
      heading: "The cast, in one diagram",
      language: "text",
      code: `┌────────────────────────── Browser process ──────────────────────────┐
│  UI thread (address bar, tabs)   ·   IPC hub   ·   storage, cookies │
└──────────┬────────────────────────────────┬─────────────────────────┘
           │                                │
   ┌───────▼────────┐              ┌────────▼───────┐
   │ Network service │              │  GPU process   │◄── draws every tab's
   │ DNS · TLS · HTTP│              │ raster + draw  │    frames on the GPU
   └───────┬────────┘              └────────▲───────┘
           │  bytes                          │ compositor frames
┌──────────▼──────────────── Renderer process (per site, sandboxed) ──┐
│  Main thread: parse HTML → DOM · JS (V8) · style · layout · paint   │
│  Compositor thread: scroll, transform/opacity animations            │
│  Raster/worker threads: display lists → GPU textures                │
└─────────────────────────────────────────────────────────────────────┘`,
      caption: "Simplified Chromium process model — enough to navigate this museum.",
    },
    {
      kind: "demo",
      heading: "Interactive: from URL to pixels",
      component: UrlToPixelsStepper,
      caption:
        "Nine stops between pressing Enter and seeing a page. Click any stage or press Play.",
    },
    {
      kind: "text",
      heading: "The journey, narrated",
      body: [
        "Notice where the boundaries fall in that stepper. Stages 1–4 never touch a renderer: the browser process and its network service resolve DNS, negotiate TLS, and stream the response. Only when the response headers say `text/html` does the navigation *commit* — the browser process picks a renderer (usually pre-warmed) and starts piping bytes into it.",
        "Stages 5–8 all happen on the renderer's **main thread** — the most contested resource in web performance. Parsing, JavaScript, style recalculation, layout and paint all queue up on this single thread. When people say \"the page is janky\", they almost always mean \"the main thread is busy\".",
        "Stage 9 is the escape hatch: compositing. The compositor thread and GPU process can keep scrolling and certain animations (`transform`, `opacity`) running even while the main thread is drowning. Understanding *which work lands on which thread* is the master key to browser performance — and it's the finale of the Pipeline exhibit.",
        "One honest simplification: these stages overlap aggressively in reality. The parser streams while the network still downloads; style and layout interleave with parsing; frames are produced continuously. The pipeline is a loop, not a line.",
      ],
    },
    {
      kind: "text",
      heading: "Inside the renderer: the pipeline you'll walk through",
      body: [
        "The renderer's rendering pipeline is this museum's spine, and each hall zooms into one stage. **HTML Parsing** shows bytes → tokens → DOM, including the parser's famous error recovery and how a `<script>` tag can slam the brakes. **CSS & the CSSOM** shows how stylesheets become objects, how selectors match (backwards!), and how the cascade picks each property's winner.",
        "**Render Tree & Pipeline** — the centerpiece, in 3D — fuses DOM and CSSOM into the render tree, then runs it through layout, paint and composite. Downstream halls go deeper: **Layout Engine** into block/flex/grid geometry, **Paint** into display lists and rasterization, **Compositor** into GPU layers, plus halls for the JavaScript engine, the event loop, event propagation, and DOM mutation costs.",
        "A rule that will echo through every hall: *work flows downhill, and cost depends on where you enter*. Change an element's geometry and you pay for layout, paint and composite. Change only its color and layout is skipped. Change only a transform and even paint is skipped. Same pipeline, three price tags.",
      ],
    },
    {
      kind: "demo",
      heading: "Experiment: bully the main thread",
      component: FrameBudgetLab,
      caption:
        "A measurable experiment: inject N ms of busy-work into every frame for one second, then compare achieved FPS and the two animated dots. transform survives; left does not.",
    },
    {
      kind: "text",
      heading: "How to use this museum",
      body: [
        "Each exhibit is a **timeline**: play it like a film, scrub it like a video, or step frame-by-frame. Everything on stage is a pure function of the current step, so stepping *backwards* is always safe — rewind freely.",
        "Four tabs ride alongside every stage. **Steps** lists the timeline. **Inspect** shows the real data structure at the current moment — token lists, open-element stacks, display lists — as an expandable tree. **Source** holds the input document being parsed or styled. **Internals** tells you how Blink actually implements what you're watching, including where the exhibit simplifies.",
        "Click things! Nodes, tokens, layers — most objects on stage reveal a detail card when clicked. And in 3D exhibits, drag to orbit and scroll to zoom; the machine looks better from an angle.",
        "Suggested route: finish the three lessons in this course wing first (they're your map), then walk the halls in order — parsing, CSS, pipeline — before branching into whatever hurts your pages most.",
      ],
    },
    {
      kind: "quiz",
      heading: "Check your understanding",
      questions: [
        {
          prompt: "Why does Chromium run each *site* in its own renderer process?",
          options: [
            "It makes JavaScript run faster by using more CPU cores",
            "Security: a compromised or malicious site can't read memory belonging to another site",
            "It reduces total memory usage compared to one shared process",
            "HTML parsing requires a dedicated process per document",
          ],
          answer: 1,
          explanation:
            "Site isolation is a security boundary. Each renderer is sandboxed and holds only one site's data, so even a renderer fully compromised by an exploit — or leaking memory via Spectre-style attacks — has nothing cross-site to steal. It costs *more* memory, not less; that price is paid deliberately.",
        },
        {
          prompt:
            "Your JavaScript blocks the main thread for 500 ms. Which of these most likely keeps working smoothly during that time?",
          options: [
            "A click handler on a button in the same page",
            "A `setTimeout` callback scheduled for 100 ms from now",
            "A CSS `transform` animation on an element with its own compositor layer",
            "A style recalculation triggered by a class change",
          ],
          answer: 2,
          explanation:
            "Compositor-driven animations (transform/opacity on their own layer) run on the compositor thread, which doesn't wait for the main thread. Clicks, timers and style recalc all queue behind the blocked main thread — exactly what the frame-budget experiment above demonstrates.",
        },
        {
          prompt:
            "On a first-ever visit to a site, which step must complete before a TCP connection can even be attempted?",
          options: [
            "HTML parsing",
            "The TLS handshake",
            "DNS resolution of the hostname to an IP address",
            "Rasterizing the first frame",
          ],
          answer: 2,
          explanation:
            "TCP connects to an IP address, so the hostname must first be resolved via DNS (browser cache → OS cache → resolver). TLS then runs *inside* the established TCP connection, and parsing can only start once HTTP bytes arrive.",
        },
        {
          prompt: "Which of these does the renderer's main thread NOT do?",
          options: [
            "Run your page's JavaScript",
            "Compute styles and layout",
            "Record paint display lists",
            "Issue the final GPU draw calls that put the frame on screen",
          ],
          answer: 3,
          explanation:
            "Parsing, JS, style, layout and paint recording all share the renderer's main thread. The final draw happens in the GPU process (fed by the compositor thread) — which is why a busy main thread doesn't necessarily freeze scrolling or compositor animations.",
        },
      ],
    },
  ],
};
