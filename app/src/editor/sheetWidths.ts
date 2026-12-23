/**
 * How wide each column of the sheet view is: just enough for its longest text on one line, so
 * as many columns as possible are in sight. Texts past a limit are cut short, and hovering
 * over them shows them whole (SheetTip.tsx).
 */
import type { ContentType, Field, Tables } from '@wander/content';
import type { Language } from '@wander/rules';
import { draftFrom } from './draft.ts';
import { cellPieces, rowLines, tablePieces, untranslated, type Column, type Piece } from './sheetCells.ts';
import type { Measure } from './textMeasure.ts';

/** The most px a column's text takes. Names and characteristics are never cut short. */
const MOST: Partial<Record<Field['type'], number>> = { richtext: 260, url: 80, subtable: 200 };
const MOST_OTHERS = 160;
/** A symbol inside a text, and a checkbox. */
const SYMBOL = 26;

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));

/** How wide a text is on one line. */
export const lineWidth = (pieces: Piece[], measure: Measure, strong = false) =>
  pieces.reduce((sum, piece) => sum + (typeof piece === 'string' ? measure(piece, strong) : SYMBOL), 0);

/** The width of the IDs, and of each column's text, in px. */
export function sheetWidths(type: ContentType, columns: Column[], tables: Tables, language: Language, measure: Measure): { id: number; columns: number[] } {
  const rows = tables[type.tab].map((row) => ({ row, id: text(row.id).trim() }));
  const children = columns.some((c) => c.isTable) ? rows.map(({ id }) => draftFrom(type, tables, id).children) : [];
  return {
    id: Math.ceil(Math.max(0, ...rows.map(({ id }) => measure(id, true)))),
    columns: columns.map((column, at) => {
      const { key, field, isTable, shares = [] } = column;
      const linePerRow = field.type === 'subtable' && field.linePerRow;
      if (field.type === 'richtext') return MOST.richtext!;
      const header = measure((field.short ?? field.label)[language], true);
      if (field.type === 'boolean') return Math.ceil(Math.max(header, SYMBOL));
      const isName = at === 0;
      const lines = rows.flatMap(({ row }, i): Piece[][] => {
        if (linePerRow) return rowLines(field, children[i][key] ?? [], tables, language).map((line) => line.pieces);
        if (isTable) return [tablePieces(field, children[i][key] ?? [], tables, language)];
        const pieces = [key, ...shares].map((k) => cellPieces(field, row[k], tables, language));
        return pieces.some((p) => p.length) ? pieces : [[untranslated(tables, type, row, column)]];
      });
      const longest = lines.reduce((most, pieces) => Math.max(most, lineWidth(pieces, measure, isName)), 0);
      const most = isName || linePerRow ? Infinity : MOST[field.type] ?? MOST_OTHERS;
      return Math.ceil(Math.max(header, Math.min(most, longest)));
    }),
  };
}
