import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../src/engine/nfa';
import { parse, RegexSyntaxError } from '../src/engine/parser';
import { matches } from '../src/engine/simulate';

const run = (pattern: string, input: string) => matches(compile(parse(pattern)), input);

test('basic operators', () => {
  assert.ok(run('(a|b)*abb', 'aababb'));
  assert.ok(!run('(a|b)*abb', 'aabab'));
  assert.ok(run('a+b?', 'aaa'));
  assert.ok(run('[^0-9]+', 'abc'));
  assert.ok(run('', ''));
});

test('syntax errors report where they happened', () => {
  for (const [pattern, position] of [['(ab', 0], ['ab)', 2], ['*a', 0], ['[z-a]', 3], ['a**', 2]] as const) {
    assert.throws(() => parse(pattern), (e) => e instanceof RegexSyntaxError && e.position === position, pattern);
  }
});

test('agrees with the built-in RegExp on 20,000 random cases', () => {
  let seed = 42;
  const rand = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const atoms = ['a', 'b', '1', '.', '[ab]', '[^a]', '\\d', '\\w'];
  const gen = (depth: number): string => {
    const k = depth > 2 ? 0 : rand(6);
    if (k === 1) return gen(depth + 1) + gen(depth + 1);
    if (k === 2) return `(${gen(depth + 1)}|${gen(depth + 1)})`;
    if (k === 3) return `(${gen(depth + 1)})${'*+?'[rand(3)]}`;
    return atoms[rand(atoms.length)];
  };
  for (let i = 0; i < 2000; i++) {
    const pattern = gen(0);
    const nfa = compile(parse(pattern));
    const native = new RegExp(`^(?:${pattern})$`);
    for (let j = 0; j < 10; j++) {
      const input = Array.from({ length: rand(7) }, () => 'ab1'[rand(3)]).join('');
      assert.equal(matches(nfa, input), native.test(input), `/${pattern}/ on "${input}"`);
    }
  }
});

test('stays fast on a pattern that makes backtracking explode', () => {
  const start = performance.now();
  assert.ok(!run('(a|a)*b', 'a'.repeat(10_000)));
  assert.ok(performance.now() - start < 1000);
});
