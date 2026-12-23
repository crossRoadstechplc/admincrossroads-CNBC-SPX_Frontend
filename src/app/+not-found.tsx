import { Screen } from '@/components/screen';
import { LinkButton } from '@/components/ui/button';
import { StateBlock } from '@/components/ui/notice';

export default function NotFoundScreen() {
  return (
    <Screen title="Page not found" width="reading">
      <StateBlock title="Page not found" message="The link may be wrong, or the page may have moved.">
        <LinkButton href="/" label="Go to the homepage" variant="secondary" />
      </StateBlock>
    </Screen>
  );
}
