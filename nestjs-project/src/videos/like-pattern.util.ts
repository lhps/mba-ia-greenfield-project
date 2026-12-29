/** Escapes `\`, `%` and `_` so a user term matches literally inside a LIKE/ILIKE pattern (default `\` escape). */
export function escapeLikePattern(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}
