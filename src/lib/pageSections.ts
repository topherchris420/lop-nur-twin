/**
 * The heading of the structures table on `/analysis`. A link that promises the
 * table opens at it: the page's own top is ten screens above.
 */
export const STRUCTURE_TABLE_ID = "table-heading";

/**
 * Which section of a long page is being read: the last one whose heading has
 * passed the reading line. The final sections of a page can be too short for
 * their headings ever to reach that line, so at the end of the page it is the
 * last one. `undefined` above the first heading, where the page's own
 * introduction is still what is on screen.
 */
export function currentSection(
  headings: readonly { id: string; top: number }[],
  { line, atEnd }: { line: number; atEnd: boolean },
): string | undefined {
  if (atEnd) return headings[headings.length - 1]?.id;
  return headings.filter((heading) => heading.top <= line).pop()?.id;
}
