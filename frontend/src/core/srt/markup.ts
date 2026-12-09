export type Mark = 'i' | 'b' | 'u';
export interface TextRun {
  text: string;
  marks: Mark[];
}

/** A deliberately small SRT markup grammar. Attributes and executable HTML are rejected. */
export function textRuns(text: string): TextRun[] {
  const stack: Mark[] = [];
  const runs: TextRun[] = [];
  let offset = 0;
  for (const match of text.matchAll(/<[^>]*>/g)) {
    if (match.index > offset)
      runs.push({ text: text.slice(offset, match.index), marks: [...stack] });
    const tag = /^<(\/?)([ibu])>$/i.exec(match[0]);
    if (!tag)
      throw new Error(
        'Unsupported formatting. Only <i>, <b>, and <u> without attributes are supported.',
      );
    const mark = tag[2].toLowerCase() as Mark;
    if (tag[1]) {
      if (stack.pop() !== mark)
        throw new Error(
          'Formatting tags must be balanced and correctly nested.',
        );
    } else {
      stack.push(mark);
    }
    offset = match.index + match[0].length;
  }
  if (offset < text.length)
    runs.push({ text: text.slice(offset), marks: [...stack] });
  if (stack.length) throw new Error('Formatting tags must be closed.');
  return runs;
}

export function plainText(text: string): string {
  return textRuns(text)
    .map((run) => run.text)
    .join('');
}

export function serializeRuns(runs: TextRun[]): string {
  return runs
    .map(({ text, marks }) =>
      text
        ? marks.map((mark) => `<${mark}>`).join('') +
          text +
          [...marks]
            .reverse()
            .map((mark) => `</${mark}>`)
            .join('')
        : '',
    )
    .join('');
}

/** Slice by visible UTF-16 offsets while keeping markup balanced on both sides. */
export function sliceMarkup(text: string, start: number, end: number): string {
  let offset = 0;
  return serializeRuns(
    textRuns(text).map((run) => {
      const value = run.text.slice(
        Math.max(0, start - offset),
        Math.max(0, end - offset),
      );
      offset += run.text.length;
      return { ...run, text: value };
    }),
  );
}

export function normalizeMarkup(text: string): string {
  const normalized = serializeRuns(
    textRuns(text).map((run) => ({
      ...run,
      text: run.text.replace(/\s+/g, ' '),
    })),
  );
  const plain = plainText(normalized);
  return sliceMarkup(
    normalized,
    plain.length - plain.trimStart().length,
    plain.trimEnd().length,
  );
}

export function providerHtml(text: string): string {
  return serializeRuns(
    textRuns(text).map((run) => ({
      ...run,
      text: run.text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;'),
    })),
  );
}

/** Decode entities once, after transport. Validation/rendering never executes HTML. */
export function decodeEntities(text: string): string {
  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: '\u00a0',
  };
  return text.replace(
    /&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,
    (whole, entity: string) => {
      if (!entity.startsWith('#')) return named[entity.toLowerCase()] ?? whole;
      const value =
        entity[1].toLowerCase() === 'x'
          ? parseInt(entity.slice(2), 16)
          : Number(entity.slice(1));
      return value > 0 &&
        value <= 0x10ffff &&
        !(value >= 0xd800 && value <= 0xdfff)
        ? String.fromCodePoint(value)
        : whole;
    },
  );
}

const MUSIC_SYMBOL = /^[♪♫]$/u;

function musicCount(text: string): number {
  return plainText(text).match(/[♪♫]/gu)?.length ?? 0;
}

/** Remove one ♪/♫ at `index`, leaving one space between the words around it. */
function removeSymbolAt(text: string, index: number): string {
  const left = text.slice(0, index).replace(/[ \t]+$/, '');
  const right = text.slice(index + 1).replace(/^[ \t]+/, '');
  return left && right ? `${left} ${right}` : left + right;
}

/**
 * Google sometimes drops or moves the ♪ at the start or end of a song line:
 * - "♪ 'Nother girl falls in love ♪" came back without its closing ♪ (dropped);
 * - "♪ I believe that every river... ♪" came back as
 *   "♪ Гол мөрөн бүр... ♪ гэдэгт би итгэдэг": Mongolian puts the verb last, so
 *   the closing ♪ landed mid-line (moved).
 * A dropped edge symbol is added back; a moved one (same count as the source)
 * is taken out of the middle and put back at the edge. Both happen inside any
 * <i>/<b>/<u> tags. Anything else, such as a lost [bracket], still fails
 * validation.
 */
export function restoreMusicEdges(source: string, translated: string): string {
  const original = plainText(source).trim();
  if (!original || !plainText(translated).trim()) return translated;
  const expected = musicCount(source);
  let text = translated;
  const first = original[0];
  if (
    MUSIC_SYMBOL.test(first) &&
    !MUSIC_SYMBOL.test(plainText(text).trim()[0])
  ) {
    if (musicCount(text) >= expected)
      text = removeSymbolAt(text, text.search(/[♪♫]/u));
    const start = /^(?:\s|<[^>]*>)*/.exec(text)![0].length;
    text = `${text.slice(0, start)}${first} ${text.slice(start)}`;
  }
  const last = original.at(-1)!;
  if (
    original.length > 1 &&
    MUSIC_SYMBOL.test(last) &&
    !MUSIC_SYMBOL.test(plainText(text).trim().at(-1)!)
  ) {
    if (musicCount(text) >= expected)
      text = removeSymbolAt(
        text,
        Math.max(text.lastIndexOf('♪'), text.lastIndexOf('♫')),
      );
    const end = text.length - /(?:\s|<[^>]*>)*$/.exec(text)![0].length;
    text = `${text.slice(0, end)} ${last}${text.slice(end)}`;
  }
  return text;
}
