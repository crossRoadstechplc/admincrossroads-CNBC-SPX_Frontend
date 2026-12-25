import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FollowLink } from '@/components/ui/follow-link';
import { Icon } from '@/components/ui/icon';
import { AppText } from '@/components/ui/text';
import { Colors, Fonts, Layout, Spacing } from '@/constants/theme';
import { unsaved } from '@/hooks/unsaved';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useSession } from '@/hooks/use-session';

import { useFold } from './panel';
import { refreshReviewCounts, useReviewCounts, waitingCount } from './review-counts';

const MENU = [
  {
    title: null,
    links: [
      { href: '/admin', label: 'Overview' },
      { href: '/admin/review', label: 'To review' },
    ],
  },
  {
    title: 'Content',
    links: [
      { href: '/admin/homepage', label: 'Homepage' },
      { href: '/admin/articles', label: 'Articles' },
      { href: '/admin/videos', label: 'Videos' },
      { href: '/admin/learn', label: 'Learn' },
      { href: '/admin/prices', label: 'Prices' },
      { href: '/admin/market-data', label: 'Market data' },
    ],
  },
  {
    title: 'Set up',
    links: [
      { href: '/admin/outlets', label: 'News outlets' },
      { href: '/admin/topics', label: 'Topics' },
      { href: '/admin/writers', label: 'Writers' },
    ],
  },
  {
    title: 'Readers',
    links: [
      { href: '/admin/moderation', label: 'Reported comments' },
      { href: '/admin/users', label: 'Users', superAdmin: true },
    ],
  },
] as const satisfies readonly {
  title: string | null;
  /** `superAdmin`: only they see it. */
  links: readonly { href: Href; label: string; superAdmin?: true }[];
}[];

const isCurrent = (pathname: string, href: string) =>
  href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

/** The admin pages: down the left side on desktop, behind one button above the page on smaller screens. */
export function CmsMenu() {
  const desktop = useBreakpoint() === 'desktop';
  const pathname = usePathname();
  const router = useRouter();
  const superAdmin = Boolean(useSession().account?.isSuperAdmin);
  const waiting = waitingCount(useReviewCounts());
  // Things arrive by themselves, so the number is asked for again on every page.
  useEffect(() => {
    void refreshReviewCounts();
  }, [pathname]);
  const [openAt, setOpenAt] = useState<string | null>(null);
  // Tied to the page it was opened on, so following a link closes it.
  const open = openAt === pathname;
  const links = MENU.flatMap((group) => [...group.links]);
  const current = links.find((link) => isCurrent(pathname, link.href));
  // An editor is replaced rather than stacked, so that it does not stay open underneath.
  const inside = Boolean(current && current.href !== pathname);

  function follow(event: { preventDefault(): void }, href: Href) {
    if (href === pathname) setOpenAt(null);
    if (!unsaved.ask) return;
    event.preventDefault();
    if (href !== pathname) unsaved.ask(() => router.replace(href));
  }

  const list = MENU.map((group) => {
    const shown = group.links
      .filter((link) => superAdmin || !('superAdmin' in link))
      .map(({ href, label }) => (
        <FollowLink key={href} href={href} replace={inside} onFollow={(event) => follow(event, href)}>
          <MenuLink
            label={label}
            count={href === '/admin/review' ? waiting : 0}
            current={!isCurrent(pathname, href) ? undefined : href === pathname ? 'page' : 'true'}
          />
        </FollowLink>
      ));
    if (!group.title) return <View key="top">{shown}</View>;
    return (
      <Group key={group.title} title={group.title} current={group.links.some(({ href }) => isCurrent(pathname, href))}>
        {shown}
      </Group>
    );
  });

  // Read by global.css for the focus ring. dataSet is web only and missing from React Native's types.
  const onNavy = { dataSet: { surface: 'navy' } };
  if (desktop) {
    return (
      <View role="navigation" aria-label="Admin" {...onNavy} style={styles.side}>
        <ScrollView contentContainerStyle={styles.sideList}>{list}</ScrollView>
      </View>
    );
  }
  return (
    <View role="navigation" aria-label="Admin" {...onNavy} style={styles.top}>
      <Pressable
        role="button"
        aria-expanded={open}
        aria-label={`Admin menu. Current page: ${current?.label ?? 'none'}.${waiting ? ` ${waiting} waiting for review.` : ''}`}
        onPress={() => setOpenAt(open ? null : pathname)}
        style={styles.toggle}>
        <AppText variant="label" color={Colors.onPrimary}>
          Admin menu
        </AppText>
        {waiting > 0 && (
          <View style={styles.count}>
            <AppText variant="meta" color={Colors.primary} style={styles.bold}>
              {waiting > 99 ? '99+' : waiting}
            </AppText>
          </View>
        )}
        <AppText variant="small" color={Colors.mutedOnPrimary} numberOfLines={1} style={styles.toggleCurrent}>
          {current?.label}
        </AppText>
        <Icon name="chevron" color={Colors.accent} flipped={open} />
      </Pressable>
      {open && (
        <ScrollView style={styles.sheet} contentContainerStyle={styles.sheetList}>
          {list}
        </ScrollView>
      )}
    </View>
  );
}

/** Opens and closes with its title. The group of the current page always stays open. */
function Group({ title, current, children }: { title: string; current: boolean; children: ReactNode }) {
  const { open, button, body } = useFold(`menu-${title.toLowerCase().replaceAll(' ', '-')}`, true, current);
  const [over, setOver] = useState(false);
  const name = (
    <AppText variant="meta" color={Colors.mutedOnPrimary} style={styles.groupText}>
      {title}
    </AppText>
  );
  return (
    <View>
      {current ? (
        <View style={styles.groupTitle}>{name}</View>
      ) : (
        <Pressable
          {...button}
          onHoverIn={() => setOver(true)}
          onHoverOut={() => setOver(false)}
          style={[styles.groupTitle, over && styles.linkOn]}>
          {name}
          <Icon name="chevron" size={16} color={Colors.mutedOnPrimary} flipped={open} />
        </Pressable>
      )}
      <View nativeID={body.nativeID} style={[styles.group, body.style]}>
        {children}
      </View>
    </View>
  );
}

function MenuLink({
  label,
  count,
  current,
  ...rest
}: ComponentProps<typeof Pressable> & {
  label: string;
  /** How many things wait there. */
  count: number;
  current?: 'page' | 'true';
}) {
  const attributes = { 'aria-current': current, 'aria-label': count > 0 ? `${label}, ${count} waiting` : undefined };
  return (
    <Pressable
      {...rest}
      {...attributes}
      style={(state) => [
        styles.link,
        (current || state.pressed || (state as { hovered?: boolean }).hovered) && styles.linkOn,
        current && styles.linkCurrent,
      ]}>
      <AppText variant="label" color={Colors.onPrimary} style={current && styles.bold}>
        {label}
      </AppText>
      {count > 0 && (
        <View style={styles.count}>
          <AppText variant="meta" color={Colors.primary} style={styles.bold}>
            {count > 99 ? '99+' : count}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  side: { width: 216, backgroundColor: Colors.primary, borderTopWidth: 1, borderTopColor: Colors.borderOnPrimary },
  sideList: { paddingVertical: Spacing.md, gap: Spacing.sm },
  // Gives way to the height of the window, so that the open list scrolls instead of running off the screen.
  top: { flexShrink: 1, backgroundColor: Colors.primary, borderTopWidth: 1, borderTopColor: Colors.borderOnPrimary, zIndex: 5 },
  toggle: {
    minHeight: Layout.touch,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  toggleCurrent: { flex: 1, textAlign: 'right' },
  sheet: { maxHeight: 460, borderTopWidth: 1, borderTopColor: Colors.borderOnPrimary },
  sheetList: { paddingVertical: Spacing.sm, gap: Spacing.sm },
  group: { gap: 2 },
  groupTitle: {
    minHeight: Layout.touch,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  groupText: { fontFamily: Fonts.semibold },
  link: {
    minHeight: Layout.touch,
    paddingHorizontal: Spacing.md - 4,
    borderLeftWidth: 4,
    borderLeftColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  linkOn: { backgroundColor: Colors.primaryPressed },
  linkCurrent: { borderLeftColor: Colors.accent },
  count: { minWidth: 24, paddingHorizontal: 6, paddingVertical: 2, alignItems: 'center', backgroundColor: Colors.accent },
  bold: { fontFamily: Fonts.bold },
});
