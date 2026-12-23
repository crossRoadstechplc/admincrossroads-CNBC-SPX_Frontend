import { useBreakpoint } from '@/hooks/use-breakpoint';
import type { ArticleSummary } from '@/lib/types';

import { Band } from '../screen';
import { Grid } from '../stories';
import { LinkButton } from '../ui/button';
import { SectionTitle } from '../ui/section-title';
import { VoiceCard } from '../voice-card';

/** Opinion. */
export function Voices({ articles }: { articles: ArticleSummary[] }) {
  const breakpoint = useBreakpoint();
  const columns = breakpoint === 'phone' ? 1 : breakpoint === 'tablet' ? 2 : 3;
  return (
    <Band label="Voices">
      <SectionTitle action={<LinkButton href="/opinion" label="All opinion" variant="secondary" compact />}>
        Voices
      </SectionTitle>
      <Grid columns={columns}>
        {articles.slice(0, columns === 1 ? 3 : 6).map((article) => (
          <VoiceCard key={article.id} article={article} />
        ))}
      </Grid>
    </Band>
  );
}
