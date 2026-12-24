import type { Metadata } from 'expo-router/server';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Saved, Tag } from '@/components/cms/bits';
import { ListEnd } from '@/components/cms/list-end';
import { MemberDialog, type MemberAction } from '@/components/cms/member-dialog';
import { CmsPage } from '@/components/cms/page';
import { useReloadOnFocus } from '@/components/cms/use-admin-data';
import { Button } from '@/components/ui/button';
import { Choice } from '@/components/ui/choice';
import { Field } from '@/components/ui/field';
import { StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { APP_NAME, Colors, Spacing } from '@/constants/theme';
import { formatDate, plural } from '@/hooks/format';
import { usePaged } from '@/hooks/use-paged';
import { useSession } from '@/hooks/use-session';
import { api } from '@/lib/api';
import type { Member, MemberFilter } from '@/lib/types';

export function generateMetadata(): Metadata {
  return { title: `Users | ${APP_NAME}`, robots: { index: false } };
}

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'admins', label: 'Admins' },
  { value: 'banned', label: 'Stopped from commenting' },
] as const satisfies readonly { value: MemberFilter; label: string }[];
const ROLES = { member: 'Member', admin: 'Admin', superadmin: 'Superadmin' } as const;
const LOGINS = { google: 'Google', password: 'Password' } as const;
const SEARCH_DELAY_MS = 300;

/** The server refuses everybody else on its own. This keeps their browser from even asking. */
export default function UsersScreen() {
  const { account } = useSession();
  if (account?.isSuperAdmin) return <Users ownId={account.id} />;
  return (
    <CmsPage title="Users">
      <StateBlock title="No access" message="Only a superadmin can manage users." />
    </CmsPage>
  );
}

function Users({ ownId }: { ownId: string }) {
  const { refresh } = useSession();
  const [search, setSearch] = useState('');
  /** The search as the server gets it, a moment after the typing stops. */
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<MemberFilter>('all');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchPage = useCallback(
    (cursor?: string) => api.adminListMembers({ search: query || undefined, filter, cursor }),
    [query, filter],
  );
  const { items, status, error, hasMore, loadingMore, loadMore, reload, setItems } = usePaged(fetchPage);
  useReloadOnFocus(reload);

  const [asking, setAsking] = useState<{ action: MemberAction; member: Member } | null>(null);
  /** Said beside the person it is about, or above the list when that person is gone. */
  const [message, setMessage] = useState<{ id: string | null; text: string } | null>(null);
  const deleted = useRef(false);
  const top = useRef<ComponentRef<typeof View>>(null);

  function start(action: MemberAction, member: Member) {
    setMessage(null);
    setAsking({ action, member });
  }

  function finished(member: Member, updated: Member | null, text: string) {
    deleted.current = !updated;
    // Somebody who no longer fits the filter stays until the next search, so that a slip can be corrected.
    setItems((list) =>
      updated ? list.map((m) => (m.id === member.id ? updated : m)) : list.filter((m) => m.id !== member.id),
    );
    setMessage({ id: updated ? member.id : null, text });
  }

  const narrowed = Boolean(query) || filter !== 'all';
  return (
    <CmsPage title="Users" intro="Everybody with an account, newest first.">
      <Field
        label="Search by name or email"
        value={search}
        onChangeText={setSearch}
        autoCorrect={false}
        autoCapitalize="none"
        inputMode="search"
        maxLength={100}
      />
      <Choice label="Which users to show" options={FILTERS} value={filter} onChange={setFilter} />
      <View ref={top} tabIndex={-1} style={!message || message.id ? styles.silent : null}>
        <Saved>{message && !message.id ? message.text : null}</Saved>
      </View>
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && (
        <StateBlock title="Users could not be loaded" message={error ?? undefined} onRetry={() => void reload()} />
      )}
      {status === 'ready' && items.length === 0 && (
        <StateBlock
          title={narrowed ? 'No users match' : 'No users yet'}
          message={narrowed ? 'Try another filter or other words.' : undefined}
        />
      )}
      {status === 'ready' && items.length > 0 && (
        <View role="list">
          {items.map((member) => (
            <Row
              key={member.id}
              member={member}
              own={member.id === ownId}
              message={message?.id === member.id ? message.text : null}
              onAsk={(action) => start(action, member)}
            />
          ))}
        </View>
      )}
      <ListEnd
        ready={status === 'ready'}
        error={error}
        count={items.length}
        narrowed={false}
        hasMore={hasMore}
        loading={loadingMore}
        onMore={() => void loadMore()}
      />
      <MemberDialog
        asking={asking}
        onDone={finished}
        onClose={(refused) => {
          setAsking(null);
          // Perhaps this account is no longer a superadmin. Then the page says so.
          if (refused) void refresh();
        }}
        onClosed={() => {
          // The button that had the focus is gone together with its row.
          if (deleted.current) top.current?.focus();
          deleted.current = false;
        }}
      />
    </CmsPage>
  );
}

function Row({
  member,
  own,
  message,
  onAsk,
}: {
  member: Member;
  own: boolean;
  message: string | null;
  onAsk: (action: MemberAction) => void;
}) {
  const { displayName, email, role, isBanned, logins, commentCount, createdAt } = member;
  const admin = role === 'admin';
  const fixed = own || role === 'superadmin';
  const note = own
    ? 'This is your own account, so you cannot change it here.'
    : fixed
      ? 'Superadmins cannot be changed here.'
      : admin
        ? 'To stop their comments or delete the account, remove the admin role first.'
        : isBanned
          ? 'To make this person an admin, allow comments first.'
          : null;
  // The first two keep their key when their wording changes, so the keyboard focus stays on them.
  return (
    <View role="listitem" style={styles.row}>
      <View style={styles.main}>
        <View style={styles.text}>
          <AppText variant="headlineSmall" level={2}>
            {displayName}
          </AppText>
          <AppText variant="small" color={Colors.text}>
            {email}
          </AppText>
          <View style={styles.tags}>
            {own && <Tag tone="sample">You</Tag>}
            <Tag tone={role === 'member' ? 'quiet' : 'good'}>{ROLES[role]}</Tag>
            {isBanned && <Tag tone="warning">Stopped from commenting</Tag>}
          </View>
          <AppText variant="meta">
            {logins.length > 0 && `Logs in with: ${logins.map((login) => LOGINS[login]).join(', ')} · `}
            {plural(commentCount, 'comment')} · Joined {formatDate(createdAt)}
          </AppText>
        </View>
        {!fixed && (
          <View style={styles.actions}>
            {(admin || !isBanned) && (
              <Button
                key="role"
                label={admin ? 'Remove admin' : 'Make admin'}
                variant="secondary"
                compact
                aria-label={`${admin ? 'Remove admin' : 'Make admin'}: ${displayName}, ${email}`}
                onPress={() => onAsk(admin ? 'removeAdmin' : 'makeAdmin')}
              />
            )}
            {!admin && (
              <Button
                key="comments"
                label={isBanned ? 'Allow comments again' : 'Stop from commenting'}
                variant="secondary"
                compact
                aria-label={`${isBanned ? 'Allow comments again' : 'Stop from commenting'}: ${displayName}, ${email}`}
                onPress={() => onAsk(isBanned ? 'allow' : 'stop')}
              />
            )}
            {!admin && (
              <Button
                key="delete"
                label="Delete account"
                variant="ghost"
                compact
                aria-label={`Delete account: ${displayName}, ${email}`}
                onPress={() => onAsk('delete')}
              />
            )}
          </View>
        )}
      </View>
      {note && <AppText variant="small">{note}</AppText>}
      <Saved>{message}</Saved>
    </View>
  );
}

const styles = StyleSheet.create({
  // Stays in the page for screen readers, without the gap an empty row would leave.
  silent: { position: 'absolute' },
  row: { borderBottomWidth: 1, borderBottomColor: Colors.border, paddingVertical: Spacing.md, gap: Spacing.sm },
  main: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 280, minWidth: 0, gap: 4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  actions: { flexShrink: 1, maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
});
