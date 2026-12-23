const key = (contentId: string) => `comment-draft:${contentId}`;

/** Unposted comments. Kept for this tab only, so the text is still there after logging in, even through Google. */
export function readDraft(contentId: string): string {
  try {
    return window.sessionStorage.getItem(key(contentId)) ?? '';
  } catch {
    return ''; // Storage is blocked in this browser.
  }
}

export function saveDraft(contentId: string, text: string) {
  try {
    if (text) window.sessionStorage.setItem(key(contentId), text);
    else window.sessionStorage.removeItem(key(contentId));
  } catch {
    // Storage is blocked or full: the text stays in the form.
  }
}
