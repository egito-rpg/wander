/**
 * The three Sheets API calls the adapter uses, behind one small interface so the tests
 * can swap in an in-memory spreadsheet (fake.ts) for the real one.
 *
 * Every write is one spreadsheets.batchUpdate: the requests in it apply together or not
 * at all, so a new row and the table growing to hold it never come apart.
 */

export interface GridRange {
  startRowIndex: number;
  endRowIndex: number;
  startColumnIndex: number;
  endColumnIndex: number;
}

export interface SheetInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  /** The Table on this tab (Wander Data has one per tab). */
  table: { tableId: string; range: GridRange } | null;
}

export type CellValue = string | number | boolean | null;

/** A cell to write: a plain value, or a formula (only the Translations cache uses them). */
export type CellInput = CellValue | { formula: string };

export type Request =
  | { updateCells: { start: { sheetId: number; rowIndex: number; columnIndex: number }; rows: { values: object[] }[]; fields: 'userEnteredValue' } }
  | { updateTable: { table: { tableId: string; range: GridRange & { sheetId: number } }; fields: 'range' } }
  | { deleteDimension: { range: { sheetId: number; dimension: 'ROWS'; startIndex: number; endIndex: number } } }
  | { appendDimension: { sheetId: number; dimension: 'ROWS'; length: number } };

export interface SheetsTransport {
  /** Each tab's cells as typed values (numbers stay numbers, checkboxes booleans). */
  getValues(tabs: string[]): Promise<CellValue[][][]>;
  sheets(): Promise<SheetInfo[]>;
  batchUpdate(requests: Request[]): Promise<void>;
}

/** The CellData the API expects for a value. */
export function cellData(value: CellInput): object {
  if (value === null || value === '') return {};
  if (typeof value === 'object') return { userEnteredValue: { formulaValue: value.formula } };
  if (typeof value === 'number') return { userEnteredValue: { numberValue: value } };
  if (typeof value === 'boolean') return { userEnteredValue: { boolValue: value } };
  // stringValue is stored as text even when it starts with "=", so typed content can't
  // become a formula.
  return { userEnteredValue: { stringValue: value } };
}

/** The real thing: each call is an action of the wander-sheets function, which answers with the Sheets API's own JSON. */
export function sheetsTransport(call: <T>(action: string, args?: object) => Promise<T>): SheetsTransport {
  return {
    async getValues(tabs) {
      const data = await call<{ valueRanges: { values?: CellValue[][] }[] }>('values', { tabs });
      return data.valueRanges.map((range) => range.values ?? []);
    },
    async sheets() {
      const data = await call<{ sheets: { properties: { sheetId: number; title: string; gridProperties: { rowCount: number } }; tables?: { tableId: string; range: Partial<GridRange> & Pick<GridRange, 'endRowIndex' | 'endColumnIndex'> }[] }[] }>(
        'sheets',
      );
      return data.sheets.map((s) => ({
        sheetId: s.properties.sheetId,
        title: s.properties.title,
        rowCount: s.properties.gridProperties.rowCount,
        // The API leaves out fields that are 0, so a Table starting at A1 has no start indexes.
        table: s.tables?.[0] ? { tableId: s.tables[0].tableId, range: { ...s.tables[0].range, startRowIndex: s.tables[0].range.startRowIndex ?? 0, startColumnIndex: s.tables[0].range.startColumnIndex ?? 0 } } : null,
      }));
    },
    async batchUpdate(requests) {
      await call('write', { requests });
    },
  };
}
