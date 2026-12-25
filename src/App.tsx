import { useEffect, useMemo, useState } from 'react';
import Graph from './Graph';
import { compile } from './engine/nfa';
import { parse, RegexSyntaxError } from './engine/parser';
import { simulate } from './engine/simulate';

const EXAMPLES = [
  { name: 'Alternation and star', pattern: '(a|b)*abb', input: 'aababb' },
  { name: 'Hex color', pattern: '#[0-9a-f]+', input: '#1f6feb' },
  { name: 'Simple email', pattern: '\\w+@\\w+\\.(edu|com)', input: 'lp@school.edu' },
  { name: 'Backtracking trap', pattern: '(a|a)*b', input: 'aaaaaaaaaaaaaaaaaaaaaaaaaa' },
];

function fromHash() {
  const q = new URLSearchParams(window.location.hash.slice(1));
  return { pattern: q.get('p') ?? EXAMPLES[0].pattern, input: q.get('s') ?? EXAMPLES[0].input };
}

export default function App() {
  const [{ pattern, input }, setQuery] = useState(fromHash);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);

  const compiled = useMemo(() => {
    try {
      return { nfa: compile(parse(pattern)), error: null };
    } catch (e) {
      if (e instanceof RegexSyntaxError) return { nfa: null, error: e };
      throw e;
    }
  }, [pattern]);
  const steps = useMemo(() => (compiled.nfa ? simulate(compiled.nfa, input) : []), [compiled, input]);

  const last = Math.max(steps.length - 1, 0);
  const at = Math.min(position, last);
  const step = steps[at];
  const finished = at === last;
  const matched = finished && step?.index === input.length && step.accepting;

  useEffect(() => {
    if (!playing) return;
    if (finished) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setPosition(at + 1), 700);
    return () => window.clearTimeout(timer);
  }, [playing, finished, at]);

  const update = (next: Partial<{ pattern: string; input: string }>) => {
    const query = { pattern, input, ...next };
    setQuery(query);
    setPosition(0);
    setPlaying(false);
    try {
      window.history.replaceState(null, '', `#${new URLSearchParams({ p: query.pattern, s: query.input })}`);
    } catch {
      /* Sandboxed previews may block history updates. */
    }
  };

  const status = !step
    ? ''
    : !finished
      ? `Read ${step.index} of ${input.length}: ${step.active.size} states active`
      : matched
        ? 'Match'
        : 'No match';

  return (
    <main>
      <header>
        <h1>Regex Visualizer</h1>
        <p>A regular expression engine built from scratch. Watch it follow every path at once.</p>
      </header>

      <div className="examples" role="group" aria-label="Examples">
        {EXAMPLES.map((ex) => (
          <button key={ex.name} type="button" aria-pressed={ex.pattern === pattern && ex.input === input}
            onClick={() => update(ex)}>
            {ex.name}
          </button>
        ))}
      </div>

      <div className="fields">
        <label>
          Pattern
          <input value={pattern} spellCheck={false} autoCapitalize="off" aria-invalid={!!compiled.error}
            aria-describedby={compiled.error ? 'error' : undefined}
            onChange={(e) => update({ pattern: e.target.value })} />
        </label>
        <label>
          Test string
          <input value={input} spellCheck={false} autoCapitalize="off" maxLength={200}
            onChange={(e) => update({ input: e.target.value })} />
        </label>
      </div>

      {compiled.error && (
        <div id="error" role="alert" className="error">
          {compiled.error.message} (position {compiled.error.position + 1})
          <pre aria-hidden="true">{pattern}{'\n'}{' '.repeat(compiled.error.position)}^</pre>
        </div>
      )}

      {compiled.nfa && step && (
        <>
          <div className="tape" aria-hidden="true">
            {[...input].map((c, i) => (
              <span key={i} className={i === step.index - 1 ? 'now' : i < step.index ? 'done' : ''}>
                {c === ' ' ? '␣' : c}
              </span>
            ))}
          </div>

          <Graph nfa={compiled.nfa} step={step} />

          <div className="controls">
            <button type="button" onClick={() => { setPlaying(false); setPosition(0); }} disabled={at === 0}>Reset</button>
            <button type="button" onClick={() => { setPlaying(false); setPosition(at - 1); }} disabled={at === 0}>Back</button>
            <button type="button" className="primary"
              onClick={() => { if (finished) setPosition(0); setPlaying(!playing); }} disabled={last === 0}>
              {playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" onClick={() => { setPlaying(false); setPosition(at + 1); }} disabled={finished}>Step</button>
            <input type="range" min={0} max={last} value={at} aria-label="Step"
              onChange={(e) => { setPlaying(false); setPosition(Number(e.target.value)); }} />
          </div>

          <p className={`status ${finished ? (matched ? 'yes' : 'no') : ''}`} aria-live="polite">{status}</p>
        </>
      )}

      <footer>
        Supports literals, <code>.</code> <code>|</code> <code>*</code> <code>+</code> <code>?</code> <code>( )</code>{' '}
        <code>[a-z]</code> <code>[^a-z]</code> <code>\d \w \s</code>. A match must cover the whole string.
      </footer>
    </main>
  );
}
