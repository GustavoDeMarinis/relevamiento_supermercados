import type { Group } from './groups';

/** Which groups are folded down to their header: the completed ones, except while searching. */
export function foldedGroups(groups: Group[], completed: ReadonlySet<string>, searching: boolean): boolean[] {
  return groups.map((g) => !searching && completed.has(g.category));
}
