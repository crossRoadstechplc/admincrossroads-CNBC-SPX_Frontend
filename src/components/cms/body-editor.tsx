import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type TextInput } from 'react-native';

import { ArticleBody } from '@/components/article-body';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/text';
import { Colors, Fonts, Layout, Radius, Spacing } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';

import { FormDialog } from './form-dialog';
import { changeFormat, insertLink, isWebAddress, type Format, type TextChange } from './format-text';

const TOOLS: readonly { format: Format; label: string }[] = [
  { format: 'heading', label: 'Heading' },
  { format: 'bold', label: 'Bold' },
  { format: 'list', label: 'List' },
  { format: 'quote', label: 'Quote' },
];

/** The article's text with buttons for its few formats, and how it will look beside it or below it. */
export function BodyEditor({
  value,
  onChange,
  error,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  disabled?: boolean;
}) {
  const desktop = useBreakpoint() === 'desktop';
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const selection = useRef({ start: 0, end: 0 });
  const [link, setLink] = useState<{ start: number; end: number; label: string } | null>(null);

  const area = () => (Platform.OS === 'web' ? (input.current as unknown as HTMLTextAreaElement | null) : null);

  function chosen() {
    const element = area();
    return element ? { start: element.selectionStart, end: element.selectionEnd } : selection.current;
  }

  function apply({ from, to, insert, select }: TextChange) {
    const element = area();
    if (element) {
      element.focus();
      element.setSelectionRange(from, to);
      // Typed in by the browser itself, so that Ctrl+Z can take it back.
      if (!document.execCommand(insert ? 'insertText' : 'delete', false, insert)) {
        onChange(value.slice(0, from) + insert + value.slice(to));
      }
      element.setSelectionRange(...select);
      return;
    }
    onChange(value.slice(0, from) + insert + value.slice(to));
    selection.current = { start: select[0], end: select[1] };
    input.current?.focus();
  }

  function format(kind: Format) {
    const { start, end } = chosen();
    apply(changeFormat(value, start, end, kind));
  }

  function askLink() {
    const { start, end } = chosen();
    setLink({ start, end, label: value.slice(start, end) });
  }

  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  return (
    <View style={styles.columns}>
      <View style={styles.column}>
        <View role="toolbar" aria-label="Text format" style={styles.bar}>
          {TOOLS.map((tool) => (
            <Tool key={tool.format} label={tool.label} disabled={disabled} onPress={() => format(tool.format)} />
          ))}
          <Tool label="Link" disabled={disabled} onPress={askLink} />
        </View>
        <Field
          ref={input}
          label="Text"
          hint={`${words.toLocaleString('en-GB')} words. Leave an empty line between paragraphs.`}
          error={error}
          value={value}
          onChangeText={onChange}
          onSelectionChange={(event) => {
            selection.current = event.nativeEvent.selection;
          }}
          maxLength={60_000}
          lines={desktop ? 22 : 14}
          editable={!disabled}
        />
      </View>
      <View style={styles.column}>
        <View style={styles.previewTitle}>
          <AppText variant="label">How it will look</AppText>
        </View>
        <ScrollView style={[styles.preview, desktop && styles.previewDesktop]} contentContainerStyle={styles.previewText}>
          {value.trim() ? <ArticleBody body={value} /> : <AppText variant="small">Your text appears here as you write.</AppText>}
        </ScrollView>
      </View>
      {link && <LinkForm start={link.start} end={link.end} label={link.label} onInsert={apply} onClose={() => setLink(null)} />}
    </View>
  );
}

function Tool({ label, disabled, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      disabled={disabled}
      onPress={onPress}
      style={(state) => [
        styles.tool,
        ((state as { hovered?: boolean }).hovered || state.pressed) && styles.toolOver,
        disabled && styles.toolOff,
      ]}>
      <AppText variant="label" color={Colors.primary} style={label === 'Bold' && styles.bold}>
        {label}
      </AppText>
    </Pressable>
  );
}

function LinkForm({
  start,
  end,
  label: initial,
  onInsert,
  onClose,
}: {
  start: number;
  end: number;
  label: string;
  onInsert: (change: TextChange) => void;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(initial);
  const [url, setUrl] = useState('https://');
  const [tried, setTried] = useState(false);
  const labelError = label.trim() ? null : 'Enter the words to click on.';
  const urlError = isWebAddress(url) ? null : 'Enter a full address that starts with https://';
  return (
    <FormDialog
      title="Add a link"
      dirty={false}
      confirmLabel="Add link"
      onClose={onClose}
      save={async () => {
        setTried(true);
        if (labelError || urlError) return false;
        // After the dialog has given the focus back.
        setTimeout(() => onInsert(insertLink(start, end, label, url.trim())), 50);
        return true;
      }}>
      <Field label="Words to click on" value={label} onChangeText={setLabel} error={tried ? labelError : null} />
      <Field
        label="Web address"
        value={url}
        onChangeText={setUrl}
        error={tried ? urlError : null}
        inputMode="url"
        autoCapitalize="none"
        autoCorrect={false}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  column: { flexGrow: 1, flexShrink: 1, flexBasis: 380, minWidth: 0, maxWidth: '100%', gap: 6 },
  bar: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, backgroundColor: Colors.surface, borderRadius: Radius, padding: Spacing.xs },
  tool: { minHeight: Layout.touch, minWidth: 52, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center', borderRadius: Radius },
  toolOver: { backgroundColor: Colors.border },
  toolOff: { opacity: 0.55 },
  bold: { fontFamily: Fonts.bold },
  // As high as the format bar and the label together, so the two boxes start on one line.
  previewTitle: { minHeight: Layout.touch + Spacing.xs * 2 + 6 + 20, justifyContent: 'flex-end' },
  preview: { maxHeight: 420, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius },
  previewDesktop: { maxHeight: 548, minHeight: 548 },
  previewText: { padding: Spacing.md },
});
