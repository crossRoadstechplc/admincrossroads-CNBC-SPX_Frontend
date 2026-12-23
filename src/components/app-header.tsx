import { Link, usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MENU } from '@/constants/menu';
import { APP_NAME, Breakpoints, Colors, Fonts, Layout, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { loginHref } from '@/hooks/safe-next';
import { unsaved } from '@/hooks/unsaved';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useSession } from '@/hooks/use-session';
import { useTopics } from '@/hooks/use-topics';
import { api } from '@/lib/api';
import type { Topic } from '@/lib/types';

import { BrandLogo } from './brand-logo';
import { SectionRule } from './ui/section-title';
import { Button, LinkButton } from './ui/button';
import { Dialog } from './ui/dialog';
import { Icon } from './ui/icon';
import type { IconProps } from './ui/icon-types';
import { AppText } from './ui/text';

type Follow = (href: Href) => (event: { preventDefault(): void }) => void;
interface NavProps {
  pathname: string;
  /** Runs before a link is followed. */
  follow: Follow;
  replace: boolean;
}

const topicHref = (topic: Topic) => ({ pathname: '/topic/[slug]', params: { slug: topic.slug } }) as const;
const PANEL_ID = 'news-topics';
// Read by global.css. dataSet is web only and missing from React Native's types.
const ON_NAVY = { dataSet: { surface: 'navy' } };

/**
 * Nothing here floats over the page: open menus push it down, so they never cover a YouTube player.
 */
export function AppHeader() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const router = useRouter();
  const phone = useBreakpoint() === 'phone';
  const logInFits = useWindowDimensions().width >= Breakpoints.logIn;
  const { ready, account } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The page the menu was opened on, so that going to another page closes it. */
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const close = () => setOpenOn(null);
  const toggle = () => setOpenOn(open ? null : pathname);
  const root = useRef<ComponentRef<typeof View>>(null);
  const opener = useRef<ComponentRef<typeof Pressable>>(null);

  // Escape closes the menu and gives the focus back to its button. A click or the focus elsewhere closes it too.
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const inside = (target: EventTarget | null) =>
      (root.current as unknown as HTMLElement | null)?.contains(target as Node | null) ?? false;
    const onKey = (event: KeyboardEvent) => {
      // The next stop after the button is what it opened, although that comes after the rest of the bar.
      if (event.key === 'Tab' && !event.shiftKey && document.activeElement === (opener.current as unknown)) {
        const first = document.getElementById(PANEL_ID)?.querySelector('a');
        if (first) {
          event.preventDefault();
          first.focus();
        }
      }
      if (event.key !== 'Escape') return;
      setOpenOn(null);
      opener.current?.focus();
    };
    const onOther = (event: Event) => {
      if (!inside(event.target)) setOpenOn(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onOther);
    document.addEventListener('focusin', onOther);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onOther);
      document.removeEventListener('focusin', onOther);
    };
  }, [open]);

  // Replaced rather than stacked, so an abandoned editor does not stay open underneath.
  const replace = /^\/admin\/(homepage$|new$|(articles|videos)\/.)/.test(pathname);

  /** Asks about unsaved changes before following a link out of an editor. */
  const follow: Follow = (href) => (event) => {
    close();
    if (!unsaved.ask) return;
    event.preventDefault();
    unsaved.ask(() => router.replace(href));
  };

  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      await api.signOut();
      close();
      if (pathname.startsWith('/admin')) router.replace('/');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const nav = { pathname, follow, replace };
  const logOut = (
    <Button
      label="Log out"
      variant="secondary"
      compact
      loading={busy}
      onPress={() => (unsaved.ask ? unsaved.ask(() => void signOut()) : void signOut())}
    />
  );
  const logIn = ready && !account && pathname !== '/login' && (
    <LinkButton href={loginHref(pathname)} label="Log in" compact />
  );
  const adminLink = account?.isAdmin && (
    <Link href="/admin" replace={replace} onPress={follow('/admin')} asChild>
      <Button label="Admin" variant="ghost" compact role="link" />
    </Link>
  );

  return (
    <View ref={root} role="banner" style={[styles.header, { paddingTop: insets.top }]}>
      <View style={[styles.masthead, phone && styles.mastheadPhone]}>
        <Link href="/" replace={replace} aria-label={`${APP_NAME} home`} onPress={follow('/')} asChild>
          <Pressable style={styles.brand}>
            <BrandLogo />
          </Pressable>
        </Link>
        {phone ? (
          <View style={styles.tools}>
            {logInFits && logIn}
            <Link href="/search" replace={replace} onPress={follow('/search')} aria-label="Search" asChild>
              <IconButton icon="search" />
            </Link>
            <IconButton
              ref={opener}
              icon={open ? 'close' : 'menu'}
              label={open ? 'Close menu' : 'Open menu'}
              expanded={open}
              onPress={toggle}
            />
          </View>
        ) : (
          <View role="group" aria-label="Account" style={styles.account}>
            {account && (
              <AppText variant="small" numberOfLines={1} style={styles.name}>
                {account.displayName || account.email}
              </AppText>
            )}
            {adminLink}
            {account && logOut}
            {logIn}
          </View>
        )}
      </View>
      {phone ? (
        <SectionRule />
      ) : (
        <View role="navigation" aria-label="Main" {...ON_NAVY} style={styles.nav}>
          <View style={styles.navRow}>
            <NavItem
              ref={opener}
              label="News"
              icon="chevron"
              flipped={open}
              expanded={open}
              current={pathname.startsWith('/topic/') ? 'true' : undefined}
              onPress={toggle}
            />
            {MENU.map(({ href, label }) => (
              <Link key={href} href={href} replace={replace} onPress={follow(href)} asChild>
                <NavItem label={label} current={currentFor(href, pathname)} />
              </Link>
            ))}
            <View style={styles.push} />
            <Link href="/search" replace={replace} onPress={follow('/search')} asChild>
              <NavItem label="Search" icon="search" iconFirst current={currentFor('/search', pathname)} />
            </Link>
          </View>
        </View>
      )}
      {open && !phone && <TopicPanel {...nav} />}
      {open && phone && (
        <PhoneMenu {...nav}>
          {account && (
            <View style={styles.menuAccount}>
              <AppText variant="small" numberOfLines={1} style={styles.push}>
                {account.displayName || account.email}
              </AppText>
              {adminLink}
              {logOut}
            </View>
          )}
          {!logInFits && logIn && <View style={styles.menuAccount}>{logIn}</View>}
        </PhoneMenu>
      )}
      <Dialog
        open={error !== null}
        title="You are still logged in"
        confirmLabel="Try again"
        busy={busy}
        error={error}
        onConfirm={() => void signOut()}
        onClose={() => setError(null)}
      />
    </View>
  );
}

function currentFor(href: string, pathname: string): 'page' | 'true' | undefined {
  if (pathname === href) return 'page';
  return href === '/videos' && pathname.startsWith('/watch/') ? 'true' : undefined;
}

/** What "News" opens on wide screens. */
function TopicPanel({ pathname, follow, replace }: NavProps) {
  const { topics, failed, retry } = useTopics();
  const columns = useBreakpoint() === 'desktop' ? 3 : 2;
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <View id={PANEL_ID} role="navigation" aria-label="News topics" style={styles.panel}>
      {/* Scrolls when the window is too low for all the topics, as on a phone held sideways. */}
      <ScrollView
        style={[styles.panelScroll, { maxHeight: height - insets.top - Layout.masthead - Layout.touch }]}
        contentContainerStyle={styles.panelInner}>
        {!topics && <MenuProblem failed={failed} retry={retry} />}
        {topics?.map((topic) => (
          <View key={topic.slug} style={{ width: `${100 / columns}%` }}>
            <Link href={topicHref(topic)} replace={replace} onPress={follow(topicHref(topic))} asChild>
              <PanelLink
                label={topic.name}
                text={topic.intro}
                current={pathname === `/topic/${topic.slug}` ? 'page' : undefined}
              />
            </Link>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** What the menu button opens on phones. */
function PhoneMenu({ pathname, follow, replace, children }: NavProps & { children: ReactNode }) {
  const { topics, failed, retry } = useTopics();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ height: height - insets.top - Layout.mastheadPhone - 4 }}
      contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.lg }}>
      <View role="navigation" aria-label="Main">
        {children}
        <AppText variant="small" style={styles.menuTitle}>
          News
        </AppText>
        {!topics && <MenuProblem failed={failed} retry={retry} />}
        {topics?.map((topic) => (
          <Link
            key={topic.slug}
            href={topicHref(topic)}
            replace={replace}
            onPress={follow(topicHref(topic))}
            asChild>
            <PanelLink label={topic.name} row current={pathname === `/topic/${topic.slug}` ? 'page' : undefined} />
          </Link>
        ))}
        <AppText variant="small" style={styles.menuTitle}>
          More
        </AppText>
        {MENU.map(({ href, label }) => (
          <Link key={href} href={href} replace={replace} onPress={follow(href)} asChild>
            <PanelLink label={label} row current={currentFor(href, pathname)} />
          </Link>
        ))}
      </View>
    </ScrollView>
  );
}

function MenuProblem({ failed, retry }: { failed: boolean; retry: () => void }) {
  return (
    <View role="status" style={styles.problem}>
      <AppText variant="small">{failed ? 'The topics could not be loaded.' : 'Loading topics'}</AppText>
      {failed && <Button label="Try again" variant="secondary" compact onPress={retry} />}
    </View>
  );
}

type PressProps = ComponentProps<typeof Pressable>;
const isActive = (state: { pressed: boolean }) => state.pressed || Boolean((state as { hovered?: boolean }).hovered);

/* Link drops style functions given to its direct child, so the hover styles live one level down. */

function NavItem({
  label,
  icon,
  iconFirst,
  flipped,
  current,
  expanded,
  ...rest
}: PressProps & {
  label: string;
  icon?: IconProps['name'];
  iconFirst?: boolean;
  flipped?: boolean;
  current?: 'page' | 'true';
  expanded?: boolean;
}) {
  const attributes = { 'aria-current': current };
  return (
    <Pressable
      role={expanded === undefined ? undefined : 'button'}
      aria-expanded={expanded}
      {...rest}
      {...attributes}
      style={(state) => [styles.link, iconFirst && styles.linkReversed, isActive(state) && styles.linkHovered]}>
      <AppText variant="label" color={Colors.onPrimary} style={styles.linkText}>
        {label}
      </AppText>
      {icon && <Icon name={icon} size={16} color={Colors.onPrimary} flipped={flipped} />}
      {current && <View style={styles.underline} />}
    </Pressable>
  );
}

function PanelLink({
  label,
  text,
  row,
  current,
  ...rest
}: PressProps & { label: string; text?: string; row?: boolean; current?: 'page' | 'true' }) {
  const attributes = { 'aria-current': current };
  return (
    <Pressable
      {...rest}
      {...attributes}
      style={(state) => [
        styles.panelLink,
        row && styles.panelRow,
        current && styles.panelCurrent,
        isActive(state) && styles.panelHovered,
      ]}>
      <AppText variant={row ? 'label' : 'headlineSmall'} color={Colors.primary}>
        {label}
      </AppText>
      {text ? (
        <AppText variant="small" numberOfLines={2}>
          {text}
        </AppText>
      ) : null}
    </Pressable>
  );
}

function IconButton({
  icon,
  label,
  expanded,
  ...rest
}: PressProps & { icon: IconProps['name']; label?: string; expanded?: boolean }) {
  return (
    <Pressable
      role={expanded === undefined ? undefined : 'button'}
      aria-label={label}
      aria-expanded={expanded}
      {...rest}
      style={(state) => [styles.iconButton, isActive(state) && styles.panelHovered]}>
      <Icon name={icon} size={24} color={Colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: Colors.background, zIndex: 10 },
  masthead: {
    height: Layout.masthead,
    width: '100%',
    maxWidth: Layout.wide,
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  mastheadPhone: { height: Layout.mastheadPhone, paddingRight: Spacing.xs },
  brand: { flexShrink: 0, minHeight: Layout.touch, justifyContent: 'center' },
  tools: { flexDirection: 'row', alignItems: 'center' },
  iconButton: { width: Layout.touch, height: Layout.touch, alignItems: 'center', justifyContent: 'center' },
  account: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  name: { maxWidth: 220, flexShrink: 1 },
  nav: { backgroundColor: Colors.primary },
  // Lines the first label up with the logo above it.
  navRow: {
    width: '100%',
    maxWidth: Layout.wide,
    alignSelf: 'center',
    flexDirection: 'row',
    paddingHorizontal: Spacing.md - 12,
  },
  push: { flex: 1 },
  link: {
    minHeight: Layout.touch,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  linkReversed: { flexDirection: 'row-reverse' },
  linkText: { fontFamily: Fonts.bold },
  linkHovered: { backgroundColor: Colors.primaryPressed },
  underline: { position: 'absolute', left: 12, right: 12, bottom: 0, height: 4, backgroundColor: Colors.accent },
  panel: { backgroundColor: Colors.background, borderBottomWidth: 1, borderBottomColor: Colors.border },
  panelScroll: { flexGrow: 0 },
  panelInner: {
    width: '100%',
    maxWidth: Layout.wide,
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.md - 12,
    paddingVertical: 12,
  },
  panelLink: { minHeight: Layout.touch, padding: 12, gap: 2, borderLeftWidth: 4, borderLeftColor: 'transparent' },
  panelRow: { justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: Colors.border },
  panelCurrent: { borderLeftColor: Colors.accent },
  panelHovered: { backgroundColor: Colors.surface },
  menuTitle: { paddingHorizontal: Spacing.md, paddingTop: Spacing.lg, paddingBottom: Spacing.xs },
  menuAccount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
  },
  problem: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, padding: 12 },
});
