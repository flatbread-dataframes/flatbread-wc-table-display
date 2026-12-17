/**
 * Marks the position where rows or columns were cut from a truncated view.
 *
 * Placed in values, index values and column values by `Data.createTrimmedView`,
 * so axis spans, index rowspans and sections break at the cut. Rendered as
 * `options.truncation.separator` by the builders.
 */
export const SEPARATOR = Object.freeze({ kind: "separator" })

export const isSeparator = value => value === SEPARATOR
