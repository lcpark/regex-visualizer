import type { Node } from './parser';

export interface State { id: number; x: number; y: number }
export interface Edge {
  from: number;
  to: number;
  /** Absent for an epsilon edge, which consumes no input. */
  test?: (c: string) => boolean;
  label: string;
  /** Vertical position an arc bends through; 0-height edges are straight. */
  via?: number;
}
export interface Nfa {
  states: State[];
  edges: Edge[];
  start: number;
  accept: number;
  width: number;
  height: number;
}

interface Box { width: number; up: number; down: number; place: (x: number, y: number) => [number, number] }

const STEP = 70;
const ROW_GAP = 26;

/**
 * Thompson's construction. Each syntax node becomes a fragment with one entry and
 * one exit, and is measured first so the drawing never needs a layout library.
 */
export function compile(tree: Node): Nfa {
  const states: State[] = [];
  const edges: Edge[] = [];
  const state = (x: number, y: number) => {
    states.push({ id: states.length, x, y });
    return states.length - 1;
  };
  const eps = (from: number, to: number, via?: number) => edges.push({ from, to, label: 'ε', via });

  function measure(node: Node): Box {
    switch (node.type) {
      case 'empty':
      case 'char':
        return {
          width: STEP, up: 24, down: 24,
          place: (x, y) => {
            const a = state(x, y);
            const b = state(x + STEP, y);
            if (node.type === 'char') edges.push({ from: a, to: b, test: node.test, label: node.label });
            else eps(a, b);
            return [a, b];
          },
        };
      case 'concat': {
        const boxes = node.parts.map(measure);
        const gap = STEP / 2;
        return {
          width: boxes.reduce((w, b) => w + b.width, 0) + gap * (boxes.length - 1),
          up: Math.max(...boxes.map((b) => b.up)),
          down: Math.max(...boxes.map((b) => b.down)),
          place: (x, y) => {
            let cursor = x;
            const ends = boxes.map((box) => {
              const end = box.place(cursor, y);
              cursor += box.width + gap;
              return end;
            });
            for (let i = 1; i < ends.length; i++) eps(ends[i - 1][1], ends[i][0]);
            return [ends[0][0], ends[ends.length - 1][1]];
          },
        };
      }
      case 'alt': {
        const boxes = node.options.map(measure);
        const inner = Math.max(...boxes.map((b) => b.width));
        const total = boxes.reduce((h, b) => h + b.up + b.down, 0) + ROW_GAP * (boxes.length - 1);
        return {
          width: inner + STEP * 2, up: total / 2, down: total / 2,
          place: (x, y) => {
            const a = state(x, y);
            let top = y - total / 2;
            const ends = boxes.map((box) => {
              const end = box.place(x + STEP + (inner - box.width) / 2, top + box.up);
              top += box.up + box.down + ROW_GAP;
              return end;
            });
            const b = state(x + inner + STEP * 2, y);
            for (const [s, e] of ends) { eps(a, s); eps(e, b); }
            return [a, b];
          },
        };
      }
      case 'repeat': {
        const box = measure(node.child);
        const loops = node.op !== '?';
        const skips = node.op !== '+';
        return {
          width: box.width + STEP,
          up: box.up + (loops ? 30 : 0),
          down: box.down + (skips ? 30 : 0),
          place: (x, y) => {
            const a = state(x, y);
            const [s, e] = box.place(x + STEP / 2, y);
            const b = state(x + box.width + STEP, y);
            eps(a, s);
            eps(e, b);
            if (loops) eps(e, s, y - box.up - 22);
            if (skips) eps(a, b, y + box.down + 22);
            return [a, b];
          },
        };
      }
    }
  }

  const root = measure(tree);
  const pad = 40;
  const [start, accept] = root.place(pad, pad + root.up);
  return { states, edges, start, accept, width: root.width + pad * 2, height: root.up + root.down + pad * 2 };
}
