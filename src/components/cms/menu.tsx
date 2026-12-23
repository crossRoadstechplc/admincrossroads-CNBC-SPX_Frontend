import { Link, usePathname, useRouter, type Href } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { AppText } from '@/components/ui/text';
import { Colors, Fonts, Layout, Spacing } from '@/constants/theme';
import { unsaved } from '@/hooks/unsaved';
import { useBreakpoint } from '@/hooks/use-breakpoint';

const MENU = [
  { title: null, links: [{ href: '/admin', label: 'Overview' }] },
  {
    title: 'Content',
    links: [
      { href: '/admin/homepage', label: 'Homepage' },
      { href: '/admin/articles', label: 'Articles' },
      { href: '/admin/videos', label: 'Videos' },
      { href: '/admin/learn', label: 'Learn' },
      { href: '/admin/market-data', label: 'Market data' },
    ],
  },
  {
    title: 'Set up',
    links: [
      { href: '/admin/topics', label: 'Topics' },
      { href: '/admin/writers', label: 'Writers' },
    ],
  },
  { title: 'Readers', links: [{ href: '/admin/moderation', label: 'Reported comments' }] },
] as const satisfies readonly { title: string | null; links: readonly { href: Href; label: string }[] }[];

const isCurrent = (pathname: string, href: string) =>
  href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

/** The admin pages: down the left side on desktop, behind one button above the page on smaller screens. */
export function CmsMenu() {
  const desktop = useBreakpoint() === 'desktop';
  const pathname = usePathname();
  const router = useRouter();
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

  const list = MENU.map((group) => (
    <View key={group.title ?? 'top'} style={styles.group}>
      {group.title && (
        <AppText variant="meta" color={Colors.mutedOnPrimary} style={styles.groupTitle}>
          {group.title}
        </AppText>
      )}
      {group.links.map(({ href, label }) => (
        <Link key={href} href={href} replace={inside} onPress={(event) => follow(event, href)} asChild>
          <MenuLink label={label} current={!isCurrent(pathname, href) ? undefined : href === pathname ? 'page' : 'true'} />
        </Link>
      ))}
    </View>
  ));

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
        aria-label={`Admin menu. Current page: ${current?.label ?? 'none'}`}
        onPress={() => setOpenAt(open ? null : pathname)}
        style={styles.toggle}>
        <AppText variant="label" color={Colors.onPrimary}>
          Admin menu
        </AppText>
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

/** Link drops style functions given to its direct child, so the hover style lives one level down. */
function MenuLink({
  label,
  current,
  ...rest
}: ComponentProps<typeof Pressable> & { label: string; current?: 'page' | 'true' }) {
  const attributes = { 'aria-current': current };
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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  side: { width: 216, backgroundColor: Colors.primary, borderTopWidth: 1, borderTopColor: Colors.borderOnPrimary },
  sideList: { paddingVertical: Spacing.md, gap: Spacing.md },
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
  groupTitle: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xs, fontFamily: Fonts.semibold },
  link: {
    minHeight: Layout.touch,
    paddingHorizontal: Spacing.md - 4,
    borderLeftWidth: 4,
    borderLeftColor: 'transparent',
    justifyContent: 'center',
  },
  linkOn: { backgroundColor: Colors.primaryPressed },
  linkCurrent: { borderLeftColor: Colors.accent },
  bold: { fontFamily: Fonts.bold },
});
