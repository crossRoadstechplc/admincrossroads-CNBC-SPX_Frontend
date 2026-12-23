import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { plural } from '@/hooks/format';
import { api } from '@/lib/api';
import type { Term } from '@/lib/types';

import { ItemTags, Saved, Toggle } from './bits';
import { DeleteDialog } from './delete-dialog';
import { FormDialog } from './form-dialog';
import { matches } from './formats';
import { useAdminData } from './use-admin-data';

const load = () => api.listTerms();
const sorted = (terms: Term[]) => [...terms].sort((a, b) => a.term.localeCompare(b.term));

/** The words that Learn and the articles explain. */
export function WordList() {
  const { data, error, retry, setData } = useAdminData(load, { onFocus: true });
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Term | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Term | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  if (error && !data) return <StateBlock title="The word list could not be loaded" message={error} onRetry={retry} />;
  if (!data) return <StateBlock loading />;

  const shown = sorted(data).filter((t) => matches(search, t.term, t.meaning));
  return (
    <View style={styles.box}>
      <View style={styles.top}>
        <View style={styles.search}>
          <Field label="Search" value={search} onChangeText={setSearch} autoCorrect={false} inputMode="search" />
        </View>
        <Button label="Add a word" onPress={() => setEditing('new')} />
      </View>
      <Saved>{message}</Saved>
      {data.length === 0 ? (
        <StateBlock title="No words yet" message="Add the first one, such as Inflation." />
      ) : shown.length === 0 ? (
        <StateBlock title="No words match" />
      ) : (
        <View>
          <AppText variant="meta">{plural(shown.length, 'word')}</AppText>
          {shown.map((term) => (
            <View key={term.id} style={styles.row}>
              <View style={styles.text}>
                <AppText variant="headlineSmall">{term.term}</AppText>
                <AppText variant="small">{term.meaning}</AppText>
                <ItemTags isSample={term.isSample} />
              </View>
              <View style={styles.actions}>
                <Button label="Edit" variant="secondary" compact aria-label={`Edit ${term.term}`} onPress={() => setEditing(term)} />
                <Button label="Delete" variant="ghost" compact aria-label={`Delete ${term.term}`} onPress={() => setDeleting(term)} />
              </View>
            </View>
          ))}
        </View>
      )}
      {editing && (
        <WordForm
          term={editing === 'new' ? null : editing}
          others={data}
          onClose={() => setEditing(null)}
          onSaved={(term) => {
            setData((list) => [...list.filter((t) => t.id !== term.id), term]);
            setMessage(`"${term.term}" saved.`);
          }}
        />
      )}
      <DeleteDialog
        item={deleting}
        title="Delete this word?"
        message={(term) => `"${term.term}" will be removed from the word list and from every article that uses it. This cannot be undone.`}
        onDelete={async (term) => {
          await api.adminDeleteTerm(term.id);
          setData((list) => list.filter((t) => t.id !== term.id));
          setMessage(`"${term.term}" deleted.`);
        }}
        onClose={() => setDeleting(null)}
      />
    </View>
  );
}

function WordForm({
  term,
  others,
  onSaved,
  onClose,
}: {
  term: Term | null;
  others: Term[];
  onSaved: (term: Term) => void;
  onClose: () => void;
}) {
  const [initial] = useState({ term: term?.term ?? '', meaning: term?.meaning ?? '', isSample: term?.isSample ?? false });
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const word = form.term.trim().toLowerCase();
  const taken = others.some((t) => t.id !== term?.id && t.term.toLowerCase() === word);
  const wordError = !word ? 'Enter the word.' : taken ? 'This word is already in the list.' : null;
  const meaningError = form.meaning.trim() ? null : 'Explain the word.';
  return (
    <FormDialog
      title={term ? 'Edit word' : 'Add a word'}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      onClose={onClose}
      save={async () => {
        setTried(true);
        if (wordError || meaningError) return false;
        onSaved(await api.adminSaveTerm(term?.id ?? null, { ...form, term: form.term.trim(), meaning: form.meaning.trim() }));
        return true;
      }}>
      <Field label="Word" value={form.term} maxLength={100} error={tried || taken ? wordError : null} onChangeText={(text) => setForm({ ...form, term: text })} />
      <Field
        label="Meaning"
        hint="One or two plain sentences."
        value={form.meaning}
        maxLength={1000}
        lines={4}
        error={tried ? meaningError : null}
        onChangeText={(meaning) => setForm({ ...form, meaning })}
      />
      <Toggle label="This is a sample" hint="Shows a Sample label to visitors." value={form.isSample} onChange={(isSample) => setForm({ ...form, isSample })} />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.md },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: Spacing.md },
  search: { flexGrow: 1, flexShrink: 1, flexBasis: 220 },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 12,
  },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 240, gap: 3 },
  actions: { flexDirection: 'row', gap: Spacing.sm },
});
