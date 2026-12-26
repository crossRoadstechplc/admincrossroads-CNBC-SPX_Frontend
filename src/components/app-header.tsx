import { usePathname, useRouter, type Href } from 'expo-router';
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

import { CnbcAfricaLogo, SpxLogo } from './brand-logo';
import { SiteSearch, useSiteSearch } from './search/site-search';
import { SectionRule } from './ui/section-title';
import { Button, LinkButton } from './ui/button';
import { Dialog } from './ui/dialog';
import { FollowLink } from './ui/follow-link';
import { Icon } from './ui/icon';
import type { IconProps } from './ui/icon-types';
import { AppText } from './ui/text';

type Follow = (href: Href) => (event: { preventDefault(): void }) => void;
interface NavProps {
  pathname: string;
  /** Runs before a link is followed. See FollowLink. */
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
  const breakpoint = useBreakpoint();
  const phone = breakpoint === 'phone';
  const narrow = useWindowDimensions().width < Breakpoints.tabletWide;
  const { ready, account } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The page the menu was opened on, so that going to another page closes it. */
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const search = useSiteSearch(pathname);
  const close = () => {
    setOpenOn(null);
    search.close();
  };
  const openSearch = {
    expanded: search.open,
    onHoverIn: search.prepare,
    onPressIn: search.prepare,
    onFocus: search.prepare,
    onPress: () => {
      setOpenOn(null);
      search.show();
    },
  };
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
  const replace = /^\/admin\/(homepage$|new$|(articles|videos|review)\/.)/.test(pathname);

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
  const logOut = () => (unsaved.ask ? unsaved.ask(() => void signOut()) : void signOut());
  const name = account && (account.displayName || account.email || '');
  // Until it is known who is here, "Log in" keeps its place without being seen, so that "Search" does not jump.
  const showLogIn = !account && pathname !== '/login';

  return (
    <View ref={root} role="banner" style={[styles.header, { paddingTop: insets.top }]}>
      <View style={[styles.masthead, phone && styles.mastheadPhone]}>
        <FollowLink href="/" replace={replace} label={`${APP_NAME} home`} onFollow={follow('/')}>
          <Pressable style={styles.brand}>
            <SpxLogo />
          </Pressable>
        </FollowLink>
        <View style={phone && styles.partnerPhone}>
          <CnbcAfricaLogo />
        </View>
        {phone && (
          <View style={styles.tools}>
            <IconButton icon="search" label="Search" {...openSearch} />
            <IconButton
              ref={opener}
              icon={open ? 'close' : 'menu'}
              label={open ? 'Close menu' : 'Open menu'}
              expanded={open}
              onPress={toggle}
            />
          </View>
        )}
      </View>
      {phone ? (
        <SectionRule />
      ) : (
        <View {...ON_NAVY} style={styles.nav}>
          <View style={styles.navRow}>
            <View role="navigation" aria-label="Main" style={styles.navLinks}>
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
                <FollowLink key={href} href={href} replace={replace} onFollow={follow(href)}>
                  <NavItem label={label} current={currentFor(href, pathname)} />
                </FollowLink>
              ))}
              <View style={styles.push} />
              <NavItem label="Search" icon="search" iconFirst iconOnly={narrow && account?.isAdmin} lit={search.open} {...openSearch} />
            </View>
            {account && (
              <View role="group" aria-label={`Account of ${name}`} style={styles.account}>
                {/* Left out where the links need the room. */}
                {(breakpoint === 'desktop' || !(narrow || account.isAdmin)) && (
                  <AppText variant="small" color={Colors.onPrimary} numberOfLines={1} style={styles.name}>
                    {name}
                  </AppText>
                )}
                {account.isAdmin && (
                  <FollowLink href="/admin" replace={replace} onFollow={follow('/admin')}>
                    <NavItem label="Admin" />
                  </FollowLink>
                )}
                <NavItem role="button" label="Log out" aria-busy={busy || undefined} disabled={busy} onPress={logOut} />
              </View>
            )}
            {showLogIn && (
              <View aria-hidden={!ready || undefined} style={[styles.account, !ready && styles.waiting]}>
                <FollowLink href={loginHref(pathname)} onFollow={follow(loginHref(pathname))}>
                  <NavItem label="Log in" tabIndex={ready ? undefined : -1} />
                </FollowLink>
              </View>
            )}
          </View>
        </View>
      )}
      {open && !phone && <TopicPanel {...nav} />}
      {open && phone && (
        <PhoneMenu {...nav}>
          {account && (
            <View style={styles.menuAccount}>
              <AppText variant="small" numberOfLines={1} style={styles.push}>
                {name}
              </AppText>
              {account.isAdmin && (
                <FollowLink href="/admin" replace={replace} onFollow={follow('/admin')}>
                  <Button label="Admin" variant="ghost" compact role="link" />
                </FollowLink>
              )}
              <Button label="Log out" variant="secondary" compact loading={busy} onPress={logOut} />
            </View>
          )}
          {showLogIn && ready && (
            <View style={styles.menuAccount}>
              <LinkButton href={loginHref(pathname)} label="Log in" compact />
            </View>
          )}
        </PhoneMenu>
      )}
      <SiteSearch search={search} go={{ follow, replace }} />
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
            <FollowLink href={topicHref(topic)} replace={replace} onFollow={follow(topicHref(topic))}>
              <PanelLink
                label={topic.name}
                text={topic.intro}
                current={pathname === `/topic/${topic.slug}` ? 'page' : undefined}
              />
            </FollowLink>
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
          <FollowLink
            key={topic.slug}
            href={topicHref(topic)}
            replace={replace}
            onFollow={follow(topicHref(topic))}>
            <PanelLink label={topic.name} row current={pathname === `/topic/${topic.slug}` ? 'page' : undefined} />
          </FollowLink>
        ))}
        <AppText variant="small" style={styles.menuTitle}>
          More
        </AppText>
        {MENU.map(({ href, label }) => (
          <FollowLink key={href} href={href} replace={replace} onFollow={follow(href)}>
            <PanelLink label={label} row current={currentFor(href, pathname)} />
          </FollowLink>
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

function NavItem({
  label,
  icon,
  iconFirst,
  iconOnly,
  flipped,
  current,
  lit,
  expanded,
  ...rest
}: PressProps & {
  label: string;
  icon?: IconProps['name'];
  iconFirst?: boolean;
  /** The label is only read out. */
  iconOnly?: boolean;
  flipped?: boolean;
  current?: 'page' | 'true';
  /** Looks chosen while what it opened is over the page. */
  lit?: boolean;
  expanded?: boolean;
}) {
  const attributes = { 'aria-current': current, ...(iconOnly && { 'aria-label': label }) };
  return (
    <Pressable
      role={expanded === undefined ? undefined : 'button'}
      aria-expanded={expanded}
      {...rest}
      {...attributes}
      style={(state) => [
        styles.link,
        iconOnly && styles.linkIcon,
        iconFirst && styles.linkReversed,
        (lit || isActive(state)) && styles.linkHovered,
      ]}>
      {!iconOnly && (
        <AppText variant="label" color={Colors.onPrimary} style={styles.linkText}>
          {label}
        </AppText>
      )}
      {icon && <Icon name={icon} size={iconOnly ? 20 : 16} color={Colors.onPrimary} flipped={flipped} />}
      {(current || lit) && <View style={styles.underline} />}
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
    paddingLeft: Spacing.md,
    paddingRight: Layout.logoEdge,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mastheadPhone: { height: Layout.mastheadPhone, paddingRight: Spacing.xs },
  // In the middle between the SPX logo and the search icon, whose button is 10 wider than the icon on each side.
  partnerPhone: { flex: 1, alignItems: 'center', marginRight: -10 },
  brand: { flexShrink: 0, minHeight: Layout.touch, justifyContent: 'center' },
  tools: { flexDirection: 'row', alignItems: 'center' },
  iconButton: { width: Layout.touch, height: Layout.touch, alignItems: 'center', justifyContent: 'center' },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
    borderLeftWidth: 1,
    borderLeftColor: Colors.borderOnPrimary,
  },
  waiting: { opacity: 0 },
  name: { maxWidth: 200, flexShrink: 1, minWidth: 0, marginLeft: 12, marginRight: Spacing.xs },
  nav: { backgroundColor: Colors.primary },
  // Lines the first and the last label up with the logos above them.
  navRow: {
    width: '100%',
    maxWidth: Layout.wide,
    alignSelf: 'center',
    flexDirection: 'row',
    paddingLeft: Spacing.md - 12,
    paddingRight: Layout.logoEdge - 12,
  },
  navLinks: { flexDirection: 'row', flexGrow: 1, flexShrink: 0 },
  push: { flex: 1 },
  link: {
    minHeight: Layout.touch,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  linkIcon: { minWidth: Layout.touch, justifyContent: 'center' },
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
