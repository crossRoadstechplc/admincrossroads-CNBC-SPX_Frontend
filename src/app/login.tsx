import { useLocalSearchParams, useRouter } from 'expo-router';
import type { Metadata } from 'expo-router/server';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';

import { GoogleSignIn } from '@/components/google-sign-in';
import { TextLink } from '@/components/legal';
import { Screen } from '@/components/screen';
import { hiddenMeta } from '@/components/seo/meta';
import { Button } from '@/components/ui/button';
import { Choice } from '@/components/ui/choice';
import { Field } from '@/components/ui/field';
import { Notice, StateBlock } from '@/components/ui/notice';
import { SectionTitle } from '@/components/ui/section-title';
import { AppText } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { safeNext, type LoginReason } from '@/hooks/safe-next';
import { useSession } from '@/hooks/use-session';
import { api } from '@/lib/api';

export function generateMetadata(): Metadata {
  return hiddenMeta('Log in');
}

const MODES = [
  { value: 'login', label: 'Log in' },
  { value: 'create', label: 'Create account' },
] as const;
type Mode = (typeof MODES)[number]['value'];
const GOOGLE_FAILED = 'You were not logged in with Google. Try again, or use your email address.';
/** Fixed wording for the `reason` in the address, so a crafted link cannot put its own text on this page. */
function reasonText(reason: unknown, creating: boolean): string | null {
  const start = creating ? 'Create an account' : 'Log in';
  switch (reason as LoginReason) {
    case 'engage':
      return `${start} to like or comment.`;
    case 'moderate':
      return `${start} to report or block a comment.`;
    case 'expired':
      return 'You have been logged out. Log in again to continue.';
    default:
      return null;
  }
}
/** What a return from Google can leave in the address. */
const CLEAN_ADDRESS = {
  code: undefined,
  state: undefined,
  error: undefined,
  error_code: undefined,
  error_description: undefined,
  '#': undefined,
};
type Errors = { name?: string; email?: string; password?: string; form?: string };

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ next?: string; reason?: string; mode?: string; error?: string; code?: string }>();
  const { ready, account, refresh } = useSession();
  const [mode, setMode] = useState<Mode>(params.mode === 'create' ? 'create' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState<string | null>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const next = safeNext(params.next);

  // Google sends people back here with a one-time code, or with an error. The API turns the code into a session.
  const [back, setBack] = useState(() => (params.error ? 'error' : params.code ? 'code' : null));
  const [googleError, setGoogleError] = useState<string | null>(null);
  const googleMessage =
    googleError ?? (back === 'error' || (back === 'code' && ready && !account) ? GOOGLE_FAILED : null);
  const returned = Boolean(params.error || (params.code && ready));
  useEffect(() => {
    if (returned) router.setParams(CLEAN_ADDRESS);
  }, [returned, router]);

  function clearGoogle() {
    setBack(null);
    setGoogleError(null);
  }

  // Also covers people who open this page while already logged in.
  const signedIn = Boolean(account);
  useEffect(() => {
    // Goes back to the page that led here when it is still open, so it keeps its state.
    if (signedIn) router.dismissTo(next);
  }, [signedIn, next, router]);

  async function submit() {
    if (busy) return;
    clearGoogle();
    const found: Errors = {};
    if (mode === 'create' && !name.trim()) found.name = 'Enter the name to show on your comments.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = 'Enter a valid email address.';
    if (!password) found.password = 'Enter your password.';
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      if (mode === 'create') {
        const result = await api.signUp({ email: email.trim(), password, displayName: name.trim() });
        if (result.needsEmailConfirmation) {
          setCheckEmail(email.trim());
          setPassword('');
          return;
        }
      } else {
        await api.signIn({ email: email.trim(), password });
      }
      await refresh();
    } catch (error) {
      setErrors({ form: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  if (signedIn || (back === 'code' && !ready)) {
    return (
      <Screen title="Log in" width="narrow">
        <StateBlock loading />
      </Screen>
    );
  }

  if (checkEmail) {
    return (
      <Screen title="Check your email" width="narrow">
        <StateBlock title="Check your email" message={`Open the link sent to ${checkEmail}, then log in here.`}>
          <Button
            label="Back to log in"
            variant="secondary"
            onPress={() => {
              setCheckEmail(null);
              setMode('login');
            }}
          />
        </StateBlock>
      </Screen>
    );
  }

  const creating = mode === 'create';
  const reason = reasonText(params.reason, creating);
  return (
    <Screen title={creating ? 'Create account' : 'Log in'} width="narrow">
      <SectionTitle level={1}>{creating ? 'Create account' : 'Log in'}</SectionTitle>
      {reason && !googleMessage && <Notice>{reason}</Notice>}
      <Choice
        label="Log in or create an account"
        options={MODES}
        value={mode}
        disabled={busy}
        onChange={(value) => {
          setMode(value);
          setErrors({});
          clearGoogle();
        }}
      />
      {googleMessage && <Notice tone="error">{googleMessage}</Notice>}
      {/* Above both ways in, because Google can create an account in either mode. */}
      <AppText variant="small">
        By creating an account or continuing with Google, you agree to our <TextLink href="/terms">Terms of use</TextLink> and{' '}
        <TextLink href="/privacy">Privacy policy</TextLink>.
      </AppText>
      <GoogleSignIn
        next={String(next)}
        disabled={busy}
        onStart={() => {
          setErrors({});
          clearGoogle();
        }}
        onError={setGoogleError}
      />
      <View style={styles.form}>
        {creating && (
          <Field
            label="Display name"
            hint="Shown on your comments."
            value={name}
            onChangeText={setName}
            error={errors.name}
            autoComplete="name"
            maxLength={50}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailRef.current?.focus()}
          />
        )}
        <Field
          ref={emailRef}
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <Field
          ref={passwordRef}
          label="Password"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          autoComplete={creating ? 'new-password' : 'current-password'}
          secureTextEntry
          autoCapitalize="none"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        {errors.form && <Notice tone="error">{errors.form}</Notice>}
        <Button label={creating ? 'Create account' : 'Log in'} loading={busy} onPress={() => void submit()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ form: { gap: Spacing.md } });
