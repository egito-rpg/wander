/**
 * The filters, sorting and grouping of each content type. Every type keeps its own, across
 * tabs of the Editor and visits, in this browser.
 */
import { useMemo, useState } from 'react';
import type { ContentType, Tables } from '@wander/content';
import { validFilters, type Filters } from './filters.ts';
import { useStableCallback } from './hooks.ts';
import { remember, remembered } from './remembered.ts';

const KEY = 'wander-editor-filters';

function savedFilters(): Record<string, unknown> {
  try {
    return Object(JSON.parse(remembered(KEY) ?? '{}'));
  } catch {
    return {};
  }
}

export function useFilters(type: ContentType, tables: Tables) {
  const [byType, setByType] = useState(savedFilters);
  const saved = byType[type.id];
  const filters = useMemo(() => validFilters(type, tables, saved), [type, tables, saved]);
  const setFilters = useStableCallback((next: Filters) => {
    const all = { ...byType, [type.id]: next };
    setByType(all);
    remember(KEY, JSON.stringify(all));
  });
  return [filters, setFilters] as const;
}
