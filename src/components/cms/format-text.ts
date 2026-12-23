export type Format = 'heading' | 'bold' | 'list' | 'quote';

/** Replace `from`..`to` with `insert`, then select `select`. */
export interface TextChange {
  from: number;
  to: number;
  insert: string;
  select: [number, number];
}

const PREFIX = { heading: '## ', list: '- ', quote: '> ' } as const;
const ANY_PREFIX = /^(## |- |> )/;

/** Switches a format on or off for the selected text, in the marks that ArticleBody understands. */
export function changeFormat(text: string, start: number, end: number, format: Format): TextChange {
  return format === 'bold' ? bold(text, start, end) : prefix(text, start, end, PREFIX[format]);
}

function bold(text: string, start: number, end: number): TextChange {
  if (start === end) {
    const word = 'bold text';
    return { from: start, to: end, insert: `**${word}**`, select: [start + 2, start + 2 + word.length] };
  }
  if (text.slice(start - 2, start) === '**' && text.slice(end, end + 2) === '**') {
    return { from: start - 2, to: end + 2, insert: text.slice(start, end), select: [start - 2, end - 2] };
  }
  const chosen = text.slice(start, end);
  const inside = /^\*\*([^*]+)\*\*$/.exec(chosen);
  if (inside) return { from: start, to: end, insert: inside[1], select: [start, start + inside[1].length] };
  // Bold does not reach across lines, and marks do not work next to a space.
  const insert = chosen.replace(/^((?:## |- |> )?\s*)(.*?)(\s*)$/gm, (_, before: string, words: string, after: string) =>
    words ? `${before}**${words}**${after}` : before + after,
  );
  const plain = /^\*\*([^*\n]+)\*\*$/.exec(insert);
  return { from: start, to: end, insert, select: plain ? [start + 2, start + insert.length - 2] : [start, start + insert.length] };
}

function prefix(text: string, start: number, end: number, mark: string): TextChange {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  // A selection that ends at the start of a line does not include that line.
  const last = end > start && text[end - 1] === '\n' ? end - 1 : end;
  const stop = text.indexOf('\n', last);
  const to = stop === -1 ? text.length : stop;
  const lines = text.slice(from, to).split('\n');
  const written = lines.filter((line) => line.trim());
  const off = written.length > 0 && written.every((line) => line.startsWith(mark));
  const insert = lines
    .map((line) => (line.trim() || lines.length === 1 ? (off ? '' : mark) + line.replace(ANY_PREFIX, '') : line))
    .join('\n');
  const single = lines.length === 1;
  return { from, to, insert, select: single ? [from + insert.length, from + insert.length] : [from, from + insert.length] };
}

export function insertLink(start: number, end: number, label: string, url: string): TextChange {
  // Square brackets would end the label early, and a round one the address.
  const clean = label.replace(/[[\]\n]+/g, ' ').trim();
  const insert = `[${clean}](${url.replaceAll('(', '%28').replaceAll(')', '%29')})`;
  return { from: start, to: end, insert, select: [start + insert.length, start + insert.length] };
}

/** An address that visitors can open and that the article text accepts. */
export const isWebAddress = (text: string) => /^https:\/\/[^\s/?#"<>]+\.[^\s"<>]+$/i.test(text.trim());
