import { describe, expect, test } from 'vitest';
import { nextGroup, requirementGroups } from './groups.ts';

describe('requirement groups', () => {
  test('rows sharing a number form one group, groups ordered by number', () => {
    const rows = [{ group: 2, stat: 'INS' }, { group: 1, stat: 'INF' }, { group: 2, stat: 'SEN' }];
    expect(requirementGroups(rows)).toEqual([{ group: 1, indices: [1] }, { group: 2, indices: [0, 2] }]);
  });

  test('a new group goes past the highest number, gaps left alone', () => {
    expect(nextGroup([])).toBe(1);
    expect(nextGroup([{ group: 1 }, { group: 3 }])).toBe(4);
  });

  test('a hand-typed group that is not a number reads as group 1', () => {
    expect(requirementGroups([{ group: 'um' }, { group: 1 }])).toEqual([{ group: 1, indices: [0, 1] }]);
  });
});
