const MAX_WORDS = 70;
const ID_AT_END = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The title as part of an address: "Birr falls 2%" becomes "birr-falls-2". Empty when it has no latin letters or digits. */
export function slugOf(title: string): string {
  const words = title
    .normalize('NFKD')
    // Accents, and the apostrophes inside words.
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (words.length <= MAX_WORDS) return words;
  const cut = words.slice(0, MAX_WORDS + 1);
  return cut.slice(0, cut.lastIndexOf('-') > 0 ? cut.lastIndexOf('-') : MAX_WORDS);
}

interface Named {
  id: string;
  /** Left out where only the id is known. The address works all the same. */
  title?: string;
}
const nameOf = ({ id, title }: Named) => [title && slugOf(title), id].filter(Boolean).join('-');

export const articlePath = (article: Named) => `/article/${nameOf(article)}` as `/article/${string}`;
export const watchPath = (video: Named) => `/watch/${nameOf(video)}` as `/watch/${string}`;

/** The id at the end of an address such as /article/birr-falls-2-<id>. A bare id is given back as it is. */
export function idFrom(param: string | string[] | undefined): string {
  const text = Array.isArray(param) ? (param[0] ?? '') : (param ?? '');
  return ID_AT_END.exec(text)?.[0] ?? text;
}
