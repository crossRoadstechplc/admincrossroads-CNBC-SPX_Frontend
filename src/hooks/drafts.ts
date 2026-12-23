const drafts = new Map<string, string>();

/** Unposted comments, so that the text is still there after logging in. */
export function readDraft(contentId: string): string {
  return drafts.get(contentId) ?? '';
}

export function saveDraft(contentId: string, text: string) {
  drafts.set(contentId, text);
}
