/**
 * Requirement rows carry a group number: rows sharing one are alternatives ("or"), and
 * every group is needed ("and"). The form shows the groups as boxes instead of asking
 * for the numbers, so these helpers turn rows into boxes and pick the number a new row
 * gets. Numbers are never renumbered, so editing one group never rewrites another.
 */
import type { ChildRow } from '../adapters/sheets/adapter.ts';

/** A row's group. A missing or non-number group reads as 1, as the rules package does. */
export function groupOf(row: ChildRow): number {
  return typeof row.group === 'number' ? row.group : 1;
}

/** The rows' positions per group, ordered by group number, rows in their list order. */
export function requirementGroups(rows: ChildRow[]): { group: number; indices: number[] }[] {
  const groups = new Map<number, number[]>();
  rows.forEach((row, i) => groups.set(groupOf(row), [...(groups.get(groupOf(row)) ?? []), i]));
  return [...groups.entries()].sort(([a], [b]) => a - b).map(([group, indices]) => ({ group, indices }));
}

/** The number for a new group, one past the highest in use. */
export function nextGroup(rows: ChildRow[]): number {
  return rows.reduce((max, row) => Math.max(max, groupOf(row)), 0) + 1;
}
