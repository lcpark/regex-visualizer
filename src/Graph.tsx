import { memo, useEffect, useRef } from 'react';
import type { Edge, Nfa } from './engine/nfa';
import type { Step } from './engine/simulate';

const R = 11;

function geometry(nfa: Nfa, edge: Edge) {
  const a = nfa.states[edge.from];
  const b = nfa.states[edge.to];
  if (edge.via !== undefined) {
    const up = edge.via < a.y;
    const y = up ? a.y - R : a.y + R;
    return {
      d: `M ${a.x} ${y} C ${a.x} ${edge.via}, ${b.x} ${edge.via}, ${b.x} ${up ? b.y - R : b.y + R}`,
      lx: (a.x + b.x) / 2,
      ly: (y + 3 * edge.via) / 4 + (up ? -4 : 12),
    };
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    d: `M ${a.x + (dx / len) * R} ${a.y + (dy / len) * R} L ${b.x - (dx / len) * R} ${b.y - (dy / len) * R}`,
    lx: (a.x + b.x) / 2,
    ly: (a.y + b.y) / 2 - 6,
  };
}

function Graph({ nfa, step }: { nfa: Nfa; step: Step }) {
  const box = useRef<HTMLDivElement>(null);
  // On narrow screens, keep the furthest active state in view.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const furthest = Math.max(0, ...[...step.active].map((id) => nfa.states[id].x));
    el.scrollLeft = step.index === 0 ? 0 : furthest - el.clientWidth / 2;
  }, [nfa, step]);

  return (
    <div ref={box} className="graph" tabIndex={0} role="group" aria-label="State machine diagram, scrollable">
      <svg
        width={nfa.width}
        height={nfa.height}
        viewBox={`0 0 ${nfa.width} ${nfa.height}`}
        role="img"
        aria-label={`Automaton with ${nfa.states.length} states, ${step.active.size} active`}
      >
        <defs>
          {['arrow', 'arrow-on'].map((id) => (
            <marker key={id} id={id} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 0L8 4L0 8z" className={id} />
            </marker>
          ))}
        </defs>
        {nfa.edges.map((edge, i) => {
          const g = geometry(nfa, edge);
          const on = step.fired.has(i);
          return (
            <g key={i} className={on ? 'edge on' : edge.test ? 'edge' : 'edge eps'}>
              <path d={g.d} markerEnd={`url(#${on ? 'arrow-on' : 'arrow'})`} />
              <text x={g.lx} y={g.ly}>{edge.label}</text>
            </g>
          );
        })}
        {nfa.states.map((s) => (
          <g key={s.id} className={step.active.has(s.id) ? 'state on' : 'state'}>
            <circle cx={s.x} cy={s.y} r={R} />
            {s.id === nfa.accept && <circle cx={s.x} cy={s.y} r={R - 4} />}
            {s.id === nfa.start && <path className="start" d={`M ${s.x - 34} ${s.y} h 20`} markerEnd="url(#arrow)" />}
          </g>
        ))}
      </svg>
    </div>
  );
}

export default memo(Graph);
