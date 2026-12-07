/** Line breaks and spaces right inside the start or the end of a paragraph, heading or list item */
const BREAKS_AT_STARTS = /(<(?:p|h2|h3|h4|li)>)(?:\s|<br\s*\/?>)+/g;
const BREAKS_AT_ENDS = /(?:\s|<br\s*\/?>)+(<\/(?:p|h2|h3|h4|li)>)/g;
/** Empty paragraphs at the start or the end of rich text: holding nothing but spaces and line breaks */
const EMPTY_PARAGRAPHS_AT_ENDS =
  /^(?:\s*<p>(?:[\s ]|&nbsp;|<br\s*\/?>)*<\/p>)+|(?:<p>(?:[\s ]|&nbsp;|<br\s*\/?>)*<\/p>\s*)+$/g;

/**
 * Rich text as the server saves it: a line break only between text, as one at the end of a paragraph shows on the
 * site as nothing, and no empty paragraphs at its start and end, as the space they make is between the blocks
 * already. Empty paragraphs between others stay, as blank lines.
 */
export function tidyRichText(html: string): string {
  return html
    .replace(BREAKS_AT_STARTS, '$1')
    .replace(BREAKS_AT_ENDS, '$1')
    .replace(EMPTY_PARAGRAPHS_AT_ENDS, '');
}
