/** Backslash is the escape character declared in every `ILIKE ... ESCAPE '\'`. */
export const LIKE_ESCAPE_CHAR = '\\';

/** Escapes the LIKE wildcards (`%`, `_`) and the escape char itself, so user input is literal. */
export const escapeLikePattern = (value: string): string =>
  value.replace(/[\\%_]/g, (char) => `${LIKE_ESCAPE_CHAR}${char}`);

/** `%<escaped value>%`: a literal "contains" pattern. */
export const containsPattern = (value: string): string => `%${escapeLikePattern(value)}%`;
