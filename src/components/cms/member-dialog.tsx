import { useState } from 'react';

import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/text';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';
import { ApiError, type Member } from '@/lib/types';

export type MemberAction = 'makeAdmin' | 'removeAdmin' | 'stop' | 'allow' | 'delete';

interface Words {
  title: (name: string) => string;
  message: string;
  confirm: string;
  danger?: boolean;
  /** Null when the account is gone. */
  run: (id: string) => Promise<Member | null>;
  done: (name: string) => string;
}

const ACTIONS: Record<MemberAction, Words> = {
  makeAdmin: {
    title: (name) => `Make ${name} an admin?`,
    message:
      'An admin can change and publish everything on the site, see reported comments and connect YouTube. An admin cannot manage users.',
    confirm: 'Make admin',
    run: (id) => api.adminSetMemberAdmin(id, true),
    done: (name) => `${name} is now an admin.`,
  },
  removeAdmin: {
    title: (name) => `Remove ${name} as admin?`,
    message:
      'They can no longer open the admin pages. Everything they made stays on the site, and they keep their account.',
    confirm: 'Remove admin',
    danger: true,
    run: (id) => api.adminSetMemberAdmin(id, false),
    done: (name) => `${name} is no longer an admin.`,
  },
  stop: {
    title: (name) => `Stop ${name} from commenting?`,
    message: 'They can still log in, read, watch and like, but not write comments. You can allow it again at any time.',
    confirm: 'Stop from commenting',
    danger: true,
    run: (id) => api.adminSetMemberBanned(id, true),
    done: (name) => `${name} can no longer comment.`,
  },
  allow: {
    title: (name) => `Allow ${name} to comment again?`,
    message: 'They can write comments again on every video and article.',
    confirm: 'Allow comments',
    run: (id) => api.adminSetMemberBanned(id, false),
    done: (name) => `${name} can comment again.`,
  },
  delete: {
    title: (name) => `Delete the account of ${name}?`,
    message: 'The account is deleted together with its likes and comments. This cannot be undone.',
    confirm: 'Delete account',
    danger: true,
    run: (id) => api.adminDeleteMember(id).then(() => null),
    done: (name) => `The account of ${name} has been deleted.`,
  },
};

type Asking = { action: MemberAction; member: Member };

/** Says what a change to somebody's account means before it is made, and stays open with the reason if it fails. */
export function MemberDialog({
  asking,
  onDone,
  onClose,
  onClosed,
}: {
  /** Open while there is one. */
  asking: Asking | null;
  /** Once the server has confirmed it. `updated` is null for a deleted account. */
  onDone: (member: Member, updated: Member | null, text: string) => void;
  /** `refused`: the server said that this account may not do it. */
  onClose: (refused: boolean) => void;
  onClosed: () => void;
}) {
  // Kept while the dialog fades out, so that its words do not vanish first.
  const [shown, setShown] = useState<Asking | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<{ text: string; refused: boolean } | null>(null);
  if (asking && asking !== shown) {
    setShown(asking);
    setTyped('');
    setFailed(null);
  }
  if (!shown) return null;

  const { action, member } = shown;
  const { title, message, confirm, danger, run, done } = ACTIONS[action];
  const ready = action !== 'delete' || typed.trim().toLowerCase() === member.email.toLowerCase();
  const passwordOnly = member.logins.length > 0 && !member.logins.includes('google');

  async function submit() {
    if (busy || !ready) return;
    setBusy(true);
    setFailed(null);
    try {
      onDone(member, await run(member.id), done(member.displayName));
      onClose(false);
    } catch (e) {
      setFailed({ text: errorMessage(e), refused: e instanceof ApiError && e.code === 'forbidden' });
    }
    setBusy(false);
  }

  return (
    <Dialog
      open={asking !== null}
      title={title(member.displayName)}
      message={message}
      confirmLabel={confirm}
      danger={danger}
      busy={busy}
      error={failed?.text}
      confirmDisabled={!ready}
      onConfirm={() => void submit()}
      onClose={() => onClose(failed?.refused ?? false)}
      onClosed={onClosed}>
      <AppText variant="label">{member.email}</AppText>
      {action === 'makeAdmin' && passwordOnly && (
        <AppText>The site has not checked that this email address is theirs.</AppText>
      )}
      {action === 'delete' && (
        <Field
          label="Type this email address to confirm"
          value={typed}
          onChangeText={setTyped}
          autoComplete="off"
          autoCorrect={false}
          autoCapitalize="none"
          inputMode="email"
          onSubmitEditing={() => void submit()}
        />
      )}
    </Dialog>
  );
}
