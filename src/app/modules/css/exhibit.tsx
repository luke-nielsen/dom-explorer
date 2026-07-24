"use client";

import { ModuleShell } from "@/components/ModuleShell";
import { getModule } from "@/lib/registry";
import type { SourceSample } from "@/lib/types";
import { AUTHOR_CSS, CSS_FRAMES, DOC_HTML, type CssFrame } from "./data";
import { CssStage } from "./stage";

const mod = getModule("css");

const source: SourceSample[] = [
  { title: "styles.css", language: "css", code: AUTHOR_CSS },
  { title: "page.html", language: "html", code: DOC_HTML },
];

function Internals() {
  return (
    <>
      <p>
        <strong className="accent-text">CSS parsing</strong> follows the CSS Syntax Module: a
        tokenizer produces ident, function, hash, dimension and delimiter tokens; the parser
        groups them into qualified rules (selector prelude + declaration block) and at-rules.
        Unlike HTML, CSS error recovery is <em>skip-based</em>: an unparsable declaration or
        rule is dropped at the next <code>;</code> or matching <code>{"}"}</code> and parsing
        continues — that&apos;s what makes shipping tomorrow&apos;s properties to today&apos;s
        browsers safe.
      </p>
      <p>
        <strong className="accent-text">Matching in Blink</strong>: rules are indexed at
        stylesheet-parse time into a <code>RuleSet</code> — hash maps keyed by the rightmost
        compound&apos;s id, class, tag name, or attribute. Styling an element only tests rules
        from its own buckets, then runs the <code>SelectorChecker</code> right-to-left over
        combinators. Bloom filters over ancestor ids/classes/tags let most descendant-selector
        walks bail out without touching the tree.
      </p>
      <p>
        <strong className="accent-text">The cascade</strong> (CSS Cascade Level 5) sorts
        declarations by: origin &amp; importance → context → element-attached (style
        attribute) → cascade layers (<code>@layer</code>) → specificity → order of appearance.
        This exhibit shows the three sieves that matter day-to-day; layers slot in between
        origin and specificity, and inline <code>style=&quot;&quot;</code> beats any selector
        short of <code>!important</code>.
      </p>
      <p>
        <strong className="accent-text">Style recalculation</strong> is cached aggressively:
        Blink shares computed styles between siblings that match the same rules, and
        invalidation sets track which class/id/attribute changes can possibly affect which
        elements, so toggling one class doesn&apos;t re-match the world.
      </p>
      <p className="text-muted">
        Simplifications here: the UA sheet is reduced to one rule, the specificity tuple
        ignores the style attribute, and only two of the many inherited properties are shown
        flowing.
      </p>
    </>
  );
}

export function Exhibit() {
  return (
    <ModuleShell
      module={mod}
      steps={CSS_FRAMES}
      source={source}
      internals={<Internals />}
      interval={4400}
    >
      {(step, index) => <CssStage frame={CSS_FRAMES[index] as CssFrame} />}
    </ModuleShell>
  );
}
