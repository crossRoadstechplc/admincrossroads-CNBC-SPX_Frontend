import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Fonts, Spacing } from '@/constants/theme';

import { AppText } from './ui/text';
import { webRole } from './ui/web-role';

type Block = { type: 'heading' | 'paragraph' | 'quote'; text: string } | { type: 'list'; items: string[] };

/** Splits the text into blocks. Anything that is not one of the documented marks stays as plain text. */
function parse(body: string): Block[] {
  const blocks: Block[] = [];
  let open = null as Block | null;
  for (const raw of body.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) {
      open = null;
    } else if (line.startsWith('## ')) {
      blocks.push({ type: 'heading', text: line.slice(3).trim() });
      open = null;
    } else if (line.startsWith('- ')) {
      if (open?.type !== 'list') blocks.push((open = { type: 'list', items: [] }));
      open.items.push(line.slice(2).trim());
    } else {
      const type: 'quote' | 'paragraph' = line.startsWith('> ') ? 'quote' : 'paragraph';
      const text = type === 'quote' ? line.slice(2).trim() : line;
      if (open?.type === type) open.text += `\n${text}`;
      else blocks.push((open = { type, text }));
    }
  }
  return blocks;
}

/** **bold**, or [text](https://...). Other addresses do not match, so they are shown as they were typed. */
const MARK = /\*\*([^*\n]+)\*\*|\[([^[\]\n]+)\]\((https:\/\/[^\s()<>"]+(?:\([^\s()<>"]*\)[^\s()<>"]*)*)\)/;

function inline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let rest = text;
  for (let match = MARK.exec(rest); match; match = MARK.exec(rest)) {
    if (match.index > 0) parts.push(rest.slice(0, match.index));
    const [whole, bold, label, url] = match;
    parts.push(
      bold ? (
        <Text key={parts.length} {...webRole('strong')} style={styles.bold}>
          {inline(bold)}
        </Text>
      ) : (
        <Link key={parts.length} href={url as Href} target="_blank" rel="noopener noreferrer" style={styles.link}>
          {label.replaceAll('**', '')}
        </Link>
      ),
    );
    rest = rest.slice(match.index + whole.length);
  }
  if (rest) parts.push(rest);
  return parts;
}

/** The text of an article, with the formatting described at Article.body in src/lib/types.ts. Never HTML. */
export function ArticleBody({ body }: { body: string }) {
  return (
    <View style={styles.body}>
      {parse(body).map((block, index) => {
        if (block.type === 'heading') {
          return (
            <AppText key={index} variant="heading" level={2} style={index > 0 && styles.heading}>
              {inline(block.text)}
            </AppText>
          );
        }
        if (block.type === 'list') {
          return (
            <View key={index} role="list" style={styles.list}>
              {block.items.map((item, i) => (
                <View key={i} role="listitem" style={styles.item}>
                  <View style={styles.bullet} />
                  <AppText style={styles.itemText}>{inline(item)}</AppText>
                </View>
              ))}
            </View>
          );
        }
        if (block.type === 'quote') {
          return (
            <View key={index} {...webRole('blockquote')} style={styles.quote}>
              <AppText style={styles.quoteText}>{inline(block.text)}</AppText>
            </View>
          );
        }
        return (
          <AppText key={index} {...webRole('paragraph')}>
            {inline(block.text)}
          </AppText>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: Spacing.md + 2 },
  heading: { marginTop: Spacing.sm },
  // No size: nested text takes that of the text around it.
  bold: { fontFamily: Fonts.bold },
  link: { color: Colors.link, textDecorationLine: 'underline' },
  list: { gap: Spacing.sm },
  item: { flexDirection: 'row', gap: 12 },
  bullet: { width: 6, height: 6, marginTop: 10, backgroundColor: Colors.primary },
  itemText: { flex: 1 },
  quote: { borderLeftWidth: 4, borderLeftColor: Colors.accent, paddingLeft: Spacing.md, paddingVertical: Spacing.xs },
  quoteText: { fontFamily: Fonts.medium, fontSize: 20, lineHeight: 30, color: Colors.primary },
});
