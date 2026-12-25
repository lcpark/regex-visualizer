export type Node =
  | { type: 'empty' }
  | { type: 'char'; label: string; test: (c: string) => boolean }
  | { type: 'concat'; parts: Node[] }
  | { type: 'alt'; options: Node[] }
  | { type: 'repeat'; op: '*' | '+' | '?'; child: Node };

export class RegexSyntaxError extends Error {
  position: number;
  constructor(message: string, position: number) {
    super(message);
    this.position = position;
  }
}

export const MAX_PATTERN_LENGTH = 100;

const isDigit = (c: string) => c >= '0' && c <= '9';
const isWord = (c: string) => /^[A-Za-z0-9_]$/.test(c);
const isSpace = (c: string) => /^\s$/.test(c);
const SPECIAL = '\\^$.|?*+()[]{}';

/** Recursive descent: alternation -> concatenation -> repetition -> atom. */
export function parse(pattern: string): Node {
  if (pattern.length > MAX_PATTERN_LENGTH) {
    throw new RegexSyntaxError(`Keep patterns under ${MAX_PATTERN_LENGTH} characters`, MAX_PATTERN_LENGTH);
  }
  let pos = 0;

  function alternation(): Node {
    const options = [concatenation()];
    while (pattern[pos] === '|') {
      pos++;
      options.push(concatenation());
    }
    return options.length === 1 ? options[0] : { type: 'alt', options };
  }

  function concatenation(): Node {
    const parts: Node[] = [];
    while (pos < pattern.length && pattern[pos] !== '|' && pattern[pos] !== ')') {
      parts.push(repetition());
    }
    if (parts.length === 0) return { type: 'empty' };
    return parts.length === 1 ? parts[0] : { type: 'concat', parts };
  }

  function repetition(): Node {
    let node = atom();
    const op = pattern[pos];
    if (op === '*' || op === '+' || op === '?') {
      pos++;
      node = { type: 'repeat', op, child: node };
      if (pattern[pos] === '*' || pattern[pos] === '+' || pattern[pos] === '?') {
        throw new RegexSyntaxError('Lazy and stacked quantifiers are not supported', pos);
      }
    }
    return node;
  }

  function atom(): Node {
    const start = pos;
    const c = pattern[pos++];
    if (c === '(') {
      const inner = alternation();
      if (pattern[pos] !== ')') throw new RegexSyntaxError('This "(" is never closed', start);
      pos++;
      return inner;
    }
    if (c === '[') return characterClass(start);
    if (c === '.') return { type: 'char', label: '.', test: (x) => x !== '\n' };
    if (c === '\\') return escape(start);
    if (c === '*' || c === '+' || c === '?') {
      throw new RegexSyntaxError(`"${c}" has nothing to repeat`, start);
    }
    if ('^${}]'.includes(c)) {
      throw new RegexSyntaxError(`"${c}" is not supported; write "\\${c}" to match it literally`, start);
    }
    return literal(c);
  }

  function literal(c: string): Node {
    return { type: 'char', label: c === ' ' ? '␣' : c, test: (x) => x === c };
  }

  function escape(start: number): Node {
    const c = pattern[pos++];
    if (c === undefined) throw new RegexSyntaxError('Pattern ends with a lone "\\"', start);
    if (c === 'd') return { type: 'char', label: '\\d', test: isDigit };
    if (c === 'w') return { type: 'char', label: '\\w', test: isWord };
    if (c === 's') return { type: 'char', label: '\\s', test: isSpace };
    if (SPECIAL.includes(c) || c === '-') return literal(c);
    throw new RegexSyntaxError(`"\\${c}" is not supported`, start);
  }

  function characterClass(start: number): Node {
    const negated = pattern[pos] === '^';
    if (negated) pos++;
    const ranges: [string, string][] = [];
    while (pos < pattern.length && pattern[pos] !== ']') {
      const lo = classChar();
      let hi = lo;
      if (pattern[pos] === '-' && pos + 1 < pattern.length && pattern[pos + 1] !== ']') {
        pos++;
        hi = classChar();
        if (hi < lo) throw new RegexSyntaxError(`Range ${lo}-${hi} is backwards`, pos - 1);
      }
      ranges.push([lo, hi]);
    }
    if (pattern[pos] !== ']') throw new RegexSyntaxError('This "[" is never closed', start);
    pos++;
    if (ranges.length === 0) throw new RegexSyntaxError('Empty character class', start);
    return {
      type: 'char',
      label: pattern.slice(start, pos),
      test: (x) => ranges.some(([lo, hi]) => x >= lo && x <= hi) !== negated,
    };
  }

  function classChar(): string {
    const c = pattern[pos++];
    if (c !== '\\') return c;
    const next = pattern[pos++];
    if (next === undefined || !(SPECIAL.includes(next) || next === '-')) {
      throw new RegexSyntaxError('Only literal escapes are supported inside [...]', pos - 2);
    }
    return next;
  }

  const tree = alternation();
  if (pos < pattern.length) throw new RegexSyntaxError('Unmatched ")"', pos);
  return tree;
}
