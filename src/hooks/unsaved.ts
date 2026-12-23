/**
 * While the content editor has unsaved changes, `ask` shows its "Discard your changes?" question and runs
 * `go` once the answer is yes. The header uses it for actions the router's own prevention does not cover.
 */
export const unsaved: { ask: ((go: () => void) => void) | null } = { ask: null };
