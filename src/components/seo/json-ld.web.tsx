/** What could end the script or be read as something else than text. JSON reads the replacements as the same letters. */
const UNSAFE = /[<>&\u2028\u2029]/g;
const escape = (letter: string) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`;

/** Describes the page for search engines, invisibly. */
export function JsonLd({ data }: { data: (object | null)[] }) {
  return data
    .filter((item) => item !== null)
    .map((item, index) => (
      <script
        key={index}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(item).replace(UNSAFE, escape) }}
      />
    ));
}
