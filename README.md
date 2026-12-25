# Regex Visualizer

A regular expression engine written from scratch in TypeScript, with a React interface that shows it running.
Type a pattern, see its state machine, and step through a string one character at a time.

Inspired by the Regex Engine section of [build-your-own-x](https://github.com/codecrafters-io/build-your-own-x).

## How it works

1. `src/engine/parser.ts`: a recursive descent parser turns the pattern into a syntax tree.
2. `src/engine/nfa.ts`: Thompson's construction turns the tree into a nondeterministic finite automaton and positions each state.
3. `src/engine/simulate.ts`: the simulation tracks every reachable state at once, so it never backtracks.
   Time grows with (pattern size x input length), not exponentially.

The diagram is plain SVG with no graph library.

## Run it

    npm install
    npm run build      # then open index.html
    npm test
    npm run typecheck

## Testing

The engine is compared with JavaScript's built-in `RegExp` on 20,000 randomly generated cases.

## Limits

No anchors, capture groups, backreferences, lazy quantifiers or `{n,m}`. A match must cover the whole string.
