import type { Nfa } from './nfa';

export interface Step {
  /** Characters consumed so far. */
  index: number;
  active: ReadonlySet<number>;
  /** Indexes of the edges that consumed the latest character. */
  fired: ReadonlySet<number>;
  accepting: boolean;
}

function closure(nfa: Nfa, seeds: Iterable<number>, out: number[][]): Set<number> {
  const seen = new Set(seeds);
  const stack = [...seen];
  while (stack.length) {
    const s = stack.pop()!;
    for (const i of out[s]) {
      const edge = nfa.edges[i];
      if (!edge.test && !seen.has(edge.to)) {
        seen.add(edge.to);
        stack.push(edge.to);
      }
    }
  }
  return seen;
}

/** Tracks every reachable state at once, so there is no backtracking. */
export function simulate(nfa: Nfa, input: string): Step[] {
  const out: number[][] = nfa.states.map(() => []);
  nfa.edges.forEach((e, i) => out[e.from].push(i));

  let active = closure(nfa, [nfa.start], out);
  const steps: Step[] = [{ index: 0, active, fired: new Set(), accepting: active.has(nfa.accept) }];

  for (let k = 0; k < input.length && active.size; k++) {
    const fired = new Set<number>();
    const next: number[] = [];
    for (const s of active) {
      for (const i of out[s]) {
        const edge = nfa.edges[i];
        if (edge.test?.(input[k])) {
          fired.add(i);
          next.push(edge.to);
        }
      }
    }
    active = closure(nfa, next, out);
    steps.push({ index: k + 1, active, fired, accepting: active.has(nfa.accept) });
  }
  return steps;
}

/** True when the whole input matches the pattern. */
export function matches(nfa: Nfa, input: string): boolean {
  const last = simulate(nfa, input).at(-1)!;
  return last.index === input.length && last.accepting;
}
