import { HomeBlocks } from '@/components/home/home-blocks';
import { Notice, StateBlock } from '@/components/ui/notice';
import type { Homepage } from '@/lib/types';

import { PreviewFrame } from './preview-frame';

/** The saved draft, drawn by the same code as the real homepage and as wide as visitors see it. */
export function HomepagePreview({
  homepage,
  ...rest
}: {
  homepage: Homepage;
  canPublish: boolean;
  onPublish: () => void;
  onClose: () => void;
}) {
  return (
    <PreviewFrame
      label="Preview of the homepage"
      title="Preview of your draft"
      below={
        !homepage.stage && homepage.blocks.includes('stage') && <Notice>There is no public video for the stage yet.</Notice>
      }
      {...rest}>
      {homepage.blocks.length === 0 ? (
        <StateBlock title="Every part is hidden" message="Visitors would see an empty page." />
      ) : (
        <HomeBlocks home={homepage} />
      )}
    </PreviewFrame>
  );
}
