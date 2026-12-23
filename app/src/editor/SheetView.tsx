/**
 * The sheet view: every row of the current type as a line, every field as a column, and
 * every cell editable. Edited cells are marked and wait for "Salvar" (or Ctrl+S), which
 * writes them all at once.
 *
 * It works like a spreadsheet. A click selects a cell, and a second click, Enter or
 * typing edits it. Enter goes down, Tab goes right, the arrows move, Escape gives up,
 * Delete empties the cell, Ctrl+Z takes back, Ctrl+C and Ctrl+V copy a cell's value.
 * Child rows (requirements, levels, modifiers) open in a dialog with the form's controls.
 *
 * Only the cell being edited has a control in it. The others are text, so hundreds of
 * rows stay fast.
 */
import { Fragment, memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { validate, type ContentType, type Row, type Tables } from '@wander/content';
import { Icon, Spoken, StatText, useLanguage } from '@wander/ui';
import type { ChildRow } from '../adapters/sheets/adapter.ts';
import type { CellValue } from '../adapters/sheets/transport.ts';
import { SelectAll, SelectedActions } from './bulk.tsx';
import { toggled } from './CardFrame.tsx';
import type { CardViewProps } from './CardsView.tsx';
import { draftFrom } from './draft.ts';
import { editChildren, editValue, mergeEdits, type Edits, type RowEdit } from './edits.ts';
import { ChildrenEditor, FieldControl } from './fields.tsx';
import { arrange } from './arrange.ts';
import { filterRows } from './filters.ts';
import { GroupTitle } from './GroupTitle.tsx';
import { useSettled, useStableCallback } from './hooks.ts';
import { ListTools } from './ListTools.tsx';
import { isLong, optionsFor } from './options.ts';
import { cellPieces, pasted, problemsByCell, rowLines, sheetColumns, storedIn, tablePieces, untranslated, type Column, type Piece } from './sheetCells.ts';
import { SheetTip } from './SheetTip.tsx';
import { sheetWidths } from './sheetWidths.ts';
import { useMeasure } from './textMeasure.ts';
import type { EditActions } from './useEdits.ts';
import styles from './editor.module.css';

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));

interface Cell {
  id: string;
  key: string;
}

export interface SheetViewProps extends Omit<CardViewProps, 'notes'> {
  edits: Edits;
  actions: EditActions;
}

/** The width of a cell for a text this wide: plus its own padding and line. */
const css = (width: number, cells = 1) => `calc(${width}px + ${cells} * var(--cell-edges))`;

/** What a row goes by in the page's language: its first column, else what that stands for while it's empty. */
const nameOf = (type: ContentType, column: Column, tables: Tables, row: Row, edit?: RowEdit) =>
  text(edit?.values[column.key] ?? row[column.key]) || untranslated(tables, type, row, column) || text(row.id);

/** Edits settle once typing pauses, except when there are none left (saved or discarded). */
const typing = (_: Edits, next: Edits) => next.size > 0;

export const SheetView = memo(function SheetView({ type, tables, problems, filters, onFilters, checked, onChecked, edits, actions, onOpen, onCreate, onBulkDone }: SheetViewProps) {
  const { language, t } = useLanguage();
  const columns = useMemo(() => sheetColumns(type, language), [type, language]);
  // Filtered, sorted and grouped by what's saved, so a row stays where it is while it's being changed.
  const groups = useMemo(() => arrange(type, tables, filterRows(type, tables, filters), filters, language), [type, tables, filters, language]);
  const rows = useMemo(() => groups.flatMap((g) => g.rows), [groups]);
  const rowIds = useMemo(() => rows.map((r) => text(r.id).trim()), [rows]);
  // From what's saved and not from the filters, so the columns stay put while typing and searching.
  const measure = useMeasure();
  const widths = useMemo(() => sheetWidths(type, columns, tables, language, measure), [type, columns, tables, language, measure]);
  const settled = useSettled(edits, 400, typing);
  const problemCells = useMemo(
    () => problemsByCell(type, columns, tables, settled.size ? validate(mergeEdits(tables, type, settled)) : problems),
    [type, columns, tables, settled, problems],
  );

  const [active, setActive] = useState<Cell | null>(null);
  const [editing, setEditing] = useState(false);
  /** The child rows open in the dialog. */
  const [opened, setOpened] = useState<Cell | null>(null);
  const table = useRef<HTMLTableElement>(null);
  /** The active cell takes the focus after the next render: it was moved to, not clicked. */
  const takeFocus = useRef(false);
  /** Whether the click under way started on the cell that was already selected. */
  const wasActive = useRef(false);

  const element = (cell: Cell) => table.current?.querySelector<HTMLElement>(`tr[data-id="${CSS.escape(cell.id)}"] > td[data-key="${cell.key}"]`);
  const cellAt = (target: EventTarget): (Cell & { td: HTMLElement; column: Column }) | null => {
    const td = (target as Element).closest<HTMLElement>('td[data-key]');
    const id = td?.parentElement?.dataset.id;
    const column = columns.find((c) => c.key === td?.dataset.key);
    return td && id && column ? { id, key: column.key, td, column } : null;
  };
  const isActive = (cell: Cell) => active?.id === cell.id && active.key === cell.key;

  useLayoutEffect(() => {
    if (!active) return;
    const td = element(active);
    if (editing) {
      const control = td?.querySelector<HTMLElement>('input, select, textarea, [role="listbox"]');
      control?.focus();
      if (control instanceof HTMLSelectElement) {
        // Opens the list right away. A browser may refuse, and then it opens with a click.
        try { control.showPicker(); } catch { /* still focused */ }
      } else if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) control.setSelectionRange(control.value.length, control.value.length);
    } else if (takeFocus.current) td?.focus();
    takeFocus.current = false;
  }, [active, editing]);

  const goTo = (cell: Cell) => {
    takeFocus.current = true;
    setEditing(false);
    // A new object even for the same cell, so its focus comes back after editing.
    setActive({ id: cell.id, key: cell.key });
  };
  /** Moves by rows and columns. False when there's no cell there. */
  const move = (from: Cell, down: number, right: number) => {
    const row = rowIds[rowIds.indexOf(from.id) + down];
    const column = columns[columns.findIndex((c) => c.key === from.key) + right];
    if (row === undefined || !column) return false;
    goTo({ id: row, key: column.key });
    return true;
  };

  const savedRow = (id: string): Row => rows.find((r) => text(r.id).trim() === id) ?? {};
  /** The field a cell reads and writes, by what's saved, so it stays the same while the cell is being changed. */
  const fieldIn = ({ id, key }: Cell) => storedIn(columns.find((c) => c.key === key)!, savedRow(id), tables[type.tab]);
  const valueOf = (cell: Cell): CellValue => edits.get(cell.id)?.values[fieldIn(cell)] ?? savedRow(cell.id)[fieldIn(cell)] ?? '';
  const set = (cell: Cell, value: CellValue) => actions.change((now) => editValue(now, type, tables, cell.id, fieldIn(cell), value));
  /** A change made in one go (emptied, pasted, checked), with its own undo step. */
  const setOnce = (cell: Cell, value: CellValue) => {
    actions.remember();
    set(cell, value);
  };

  const edit = (cell: Cell & { column: Column }) => {
    if (cell.column.isTable) {
      actions.remember();
      setOpened({ id: cell.id, key: cell.key });
    } else if (cell.column.field.type === 'boolean') setOnce(cell, valueOf(cell) !== true);
    else {
      actions.remember();
      setActive({ id: cell.id, key: cell.key });
      setEditing(true);
    }
  };

  const onMouseDown = (e: MouseEvent) => {
    const cell = cellAt(e.target);
    wasActive.current = !!cell && isActive(cell);
    // A click outside the cell being edited ends the edit, even on something that takes no focus.
    if (!wasActive.current) setEditing(false);
  };
  const onClick = (e: MouseEvent) => {
    const cell = cellAt(e.target);
    if (!cell || (editing && isActive(cell))) return;
    if (wasActive.current || cell.column.field.type === 'boolean') edit(cell);
  };
  const onFocus = (e: FocusEvent) => {
    const cell = cellAt(e.target);
    if (!cell || cell.td !== e.target || isActive(cell)) return;
    setEditing(false);
    setActive({ id: cell.id, key: cell.key });
  };
  const onBlur = (e: FocusEvent) => {
    // Only when the focus went somewhere else: a control that disables itself while it
    // saves (a new category) loses the focus to nothing.
    if (editing && e.relatedTarget && !cellAt(e.target)?.td.contains(e.relatedTarget)) setEditing(false);
  };

  /** Keys while a cell's control has the focus. */
  const onEditorKey = (e: KeyboardEvent, cell: Cell) => {
    const target = e.target as HTMLElement;
    // Used by the control itself (a tag being typed), or meant for a button or a new name's fields.
    if (e.defaultPrevented || target.closest(`button, .${styles.quickCreate}`)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      actions.cancel();
      goTo(cell);
    } else if (e.key === 'Enter') {
      if (target instanceof HTMLTextAreaElement && e.shiftKey) return;
      e.preventDefault();
      if (target instanceof HTMLTextAreaElement && (e.altKey || e.ctrlKey || e.metaKey)) document.execCommand('insertText', false, '\n');
      else if (!move(cell, 1, 0)) goTo(cell);
    } else if (e.key === 'Tab' && move(cell, 0, e.shiftKey ? -1 : 1)) e.preventDefault();
  };

  /** Keys while a cell is selected. */
  const onCellKey = (e: KeyboardEvent, cell: Cell & { column: Column }) => {
    const { field, isTable } = cell.column;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      actions.undo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const arrows: Record<string, [down: number, right: number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (arrows[e.key]) {
      e.preventDefault();
      move(cell, ...arrows[e.key]);
    } else if (e.key === 'Tab') {
      // At the end of a line Tab leaves the sheet, so the keyboard is never stuck in it.
      if (move(cell, 0, e.shiftKey ? -1 : 1)) e.preventDefault();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      goTo({ id: cell.id, key: columns.at(e.key === 'Home' ? 0 : -1)!.key });
    } else if (e.key === 'Enter' || e.key === 'F2' || (e.key === ' ' && field.type === 'boolean')) {
      e.preventDefault();
      edit(cell);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      if (!isTable) setOnce(cell, field.type === 'boolean' ? false : '');
    } else if ((e.key.length === 1 || e.key === 'Dead') && !isTable && field.type !== 'boolean') {
      // Typing replaces the text. The control has the focus before the browser handles
      // the key, so the letter goes into it, accents and all.
      flushSync(() => {
        edit(cell);
        if (!optionsFor(field, tables, language) && field.type !== 'tags') set(cell, '');
      });
    }
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const cell = cellAt(e.target);
    if (!cell) return;
    if (cell.td === e.target) onCellKey(e, cell);
    else onEditorKey(e, cell);
  };

  /** The selected cell a copy or paste is for, unless the control inside it, or a text selection, takes it. */
  const clipboardCell = (e: ClipboardEvent) => {
    const cell = cellAt(e.target);
    return cell && cell.td === document.activeElement && !cell.column.isTable ? cell : null;
  };
  const onCopy = (e: ClipboardEvent) => {
    const cell = clipboardCell(e);
    if (!cell || !document.getSelection()?.isCollapsed) return;
    e.preventDefault();
    e.clipboardData.setData('text/plain', text(valueOf(cell)));
  };
  const onPaste = (e: ClipboardEvent) => {
    const cell = clipboardCell(e);
    if (!cell) return;
    e.preventDefault();
    setOnce(cell, pasted(cell.column.field, e.clipboardData.getData('text/plain')));
  };

  // One identity for the rows, which redraw only when their own cells change.
  const onCell = useStableCallback((id: string, column: Column, value: CellValue) => {
    set({ id, key: column.key }, value);
    // Picking from a dropdown finishes the cell. Text goes on until Enter, Tab or a click elsewhere.
    const options = optionsFor(column.field, tables, language);
    if (options && !isLong(options) && column.field.type !== 'tags') goTo({ id, key: column.key });
  });
  const onCheck = useStableCallback((id: string) => onChecked(toggled(checked, id)));

  // Tab reaches one cell of the sheet: the selected one, else the first.
  const stop = active && rowIds.includes(active.id) && columns.some((c) => c.key === active.key) ? active : { id: rowIds[0], key: columns[0].key };
  const openedColumn = opened && columns.find((c) => c.key === opened.key);

  return (
    <section className={styles.cardsView}>
      <div className={styles.cardTools}>
        <div className={styles.cardToolsMain}>
          <ListTools type={type} tables={tables} filters={filters} onFilters={onFilters} count={rows.length} onCreate={onCreate} />
          <SelectAll rowIds={rowIds} onChecked={onChecked} />
        </div>
        <SelectedActions type={type} tables={tables} checked={checked} onChecked={onChecked} trash={filters.trash} onBulkDone={onBulkDone} />
      </div>
      <div className={styles.sheet} style={{ '--id-text': `${widths.id}px`, '--name-text': `${widths.columns[0]}px` } as CSSProperties} onMouseDown={onMouseDown}>
        <table
          ref={table}
          role="grid"
          aria-label={type.label.plural[language]}
          style={{ width: `calc(var(--id-width) + ${css(widths.columns.reduce((sum, n) => sum + n), columns.length)})` }}
          onClick={onClick}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          onCopy={onCopy}
          onPaste={onPaste}
        >
          <colgroup>
            <col style={{ width: 'var(--id-width)' }} />
            {/* Descriptions and notes share what the window has left over, at least the width measured for them. */}
            {columns.map((c, i) => <col key={c.key} style={c.field.type === 'richtext' ? undefined : { width: css(widths.columns[i]) }} />)}
          </colgroup>
          <thead>
            <tr>
              <th scope="col">ID</th>
              {columns.map(({ key, field }) => (
                <th key={key} scope="col" {...(field.short && { 'aria-label': field.label[language], 'data-tip': field.label[language] })}>{(field.short ?? field.label)[language]}</th>
              ))}
            </tr>
          </thead>
          {/* One flat list, so a row that a save moves to another group is moved and not made again, and keeps the focus. */}
          <tbody>
            {groups.flatMap((g) => [
              filters.group && (
                <tr key={`group ${g.value}`} className={styles.sheetGroup}>
                  <th scope="colgroup" colSpan={columns.length + 1}><GroupTitle type={type} group={filters.group} value={g.value} tables={tables} /></th>
                </tr>
              ),
              ...g.rows.map((row) => {
                const id = text(row.id).trim();
                return (
                  <SheetRow
                    key={id}
                    id={id}
                    type={type}
                    columns={columns}
                    tables={tables}
                    row={row}
                    edit={edits.get(id)}
                    problems={problemCells.get(id)}
                    checked={checked.has(id)}
                    stop={stop.id === id ? stop.key : null}
                    active={active?.id === id ? active.key : null}
                    editing={editing && active?.id === id}
                    onCell={onCell}
                    onCheck={onCheck}
                    onOpen={onOpen}
                  />
                );
              }),
            ])}
          </tbody>
        </table>
      </div>
      {!editing && !opened && (
        <SheetTip>
          {(id, key) => {
            const column = columns.find((c) => c.key === key);
            return column && <CellContent column={column} value={valueOf({ id, key })} rows={edits.get(id)?.children[key] ?? draftFrom(type, tables, id).children[key]} type={type} row={savedRow(id)} tables={tables} />;
          }}
        </SheetTip>
      )}
      {opened && openedColumn && (
        <ChildDialog
          title={`${nameOf(type, columns[0], tables, savedRow(opened.id), edits.get(opened.id))} · ${openedColumn.field.label[language]}`}
          column={openedColumn}
          id={opened.id}
          rows={edits.get(opened.id)?.children[opened.key] ?? draftFrom(type, tables, opened.id).children[opened.key] ?? []}
          tables={tables}
          problems={problemCells.get(opened.id)?.get(opened.key)}
          onChange={(next) => actions.change((now) => editChildren(now, type, tables, opened.id, opened.key, next))}
          onClose={() => {
            goTo(opened);
            setOpened(null);
          }}
          closeLabel={t('sheet.done')}
        />
      )}
    </section>
  );
});

const SheetRow = memo(function SheetRow({ id, type, columns, tables, row, edit, problems, checked, stop, active, editing, onCell, onCheck, onOpen }: {
  id: string;
  type: ContentType;
  columns: Column[];
  tables: Tables;
  row: Row;
  edit?: RowEdit;
  problems?: Map<string, string[]>;
  checked: boolean;
  /** The cell of this row that Tab reaches, if it's here. */
  stop: string | null;
  /** The selected cell, if it's here. */
  active: string | null;
  editing: boolean;
  onCell: (id: string, column: Column, value: CellValue) => void;
  onCheck: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  const { language, t } = useLanguage();
  const controlId = useId();
  const saved = useMemo(() => draftFrom(type, tables, id).children, [type, tables, id]);
  const name = nameOf(type, columns[0], tables, row, edit);
  return (
    <tr data-id={id} aria-selected={checked}>
      <th scope="row">
        <div className={styles.sheetHead}>
          <input type="checkbox" checked={checked} onChange={() => onCheck(id)} aria-label={t('editor.select', { name })} />
          <button type="button" className={styles.linkButton} onClick={() => onOpen(id)} aria-label={`${t('editor.edit')} ${name}`}>{id}</button>
        </div>
      </th>
      {columns.map((column) => {
        const { key, field } = column;
        const stored = storedIn(column, row, tables[type.tab]);
        const value = edit?.values[stored] ?? row[stored] ?? '';
        const wrong = problems?.get(key);
        return (
          <td
            key={key}
            data-key={key}
            data-active={active === key || undefined}
            data-editing={(editing && active === key) || undefined}
            data-edited={(edit && (stored in edit.values || key in edit.children)) || undefined}
            aria-invalid={wrong ? true : undefined}
            title={wrong?.join('\n')}
            tabIndex={stop === key ? 0 : -1}
          >
            {field.type === 'boolean'
              ? <input type="checkbox" checked={value === true} readOnly tabIndex={-1} aria-label={field.label[language]} />
              : <div className={styles.cellText} data-cut><CellContent column={column} value={value} rows={edit?.children[key] ?? saved[key]} type={type} row={row} tables={tables} /></div>}
            {editing && active === key && (
              <div className={styles.cellEditor}>
                <FieldControl
                  id={controlId}
                  compact
                  inCell
                  field={field}
                  value={value}
                  tables={tables}
                  placeholder={untranslated(tables, type, row, column)}
                  onChange={(v) => onCell(id, column, v)}
                />
              </div>
            )}
          </td>
        );
      })}
    </tr>
  );
});

const Pieces = ({ pieces }: { pieces: Piece[] }) =>
  pieces.map((p, i) => (typeof p === 'string' ? p : <Fragment key={i}><Icon name={p.icon} size="text" tip={p.name} /><Spoken>{p.name}</Spoken></Fragment>));

/** What a cell reads as while it isn't being edited. An empty English cell shows what the cards do in its place, muted. */
function CellContent({ column, value, rows, type, row, tables }: { column: Column; value: CellValue; rows?: ChildRow[]; type: ContentType; row: Row; tables: Tables }) {
  const { language } = useLanguage();
  const { field } = column;
  if (field.type === 'subtable' && field.linePerRow) {
    return rowLines(field, rows ?? [], tables, language).map(({ row: child, pieces }, i) => (
      <span key={i} className={styles.cellLine} data-characteristic={child.characteristic_id} data-value={child.value}><Pieces pieces={pieces} /></span>
    ));
  }
  if (column.isTable) return <Pieces pieces={tablePieces(field, rows ?? [], tables, language)} />;
  const pieces = cellPieces(field, value, tables, language);
  if (!pieces.length && column.translates) return <span className={styles.muted}><StatText text={untranslated(tables, type, row, column)} /></span>;
  if (field.type === 'richtext') return <StatText text={text(value)} />;
  return <Pieces pieces={pieces} />;
}

/** A row's child rows, with the same controls the form has. Changes go to the unsaved cells as they're made. */
function ChildDialog({ title, column, id, rows, tables, problems, onChange, onClose, closeLabel }: {
  title: string;
  column: Column;
  id: string;
  rows: ChildRow[];
  tables: Tables;
  problems?: string[];
  onChange: (rows: ChildRow[]) => void;
  onClose: () => void;
  closeLabel: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className={`${styles.dialog} ${styles.childDialog}`} aria-label={title} onClose={onClose}>
      <p className={styles.dialogMessage}>{title}</p>
      <ChildrenEditor fields={[column.field]} parentId={id} children={{ [column.key]: rows }} tables={tables} problems={problems} onChange={(children) => onChange(children[column.key])} />
      <div className={styles.dialogActions}>
        <button type="button" className={styles.primary} onClick={() => dialog.current?.close()}>{closeLabel}</button>
      </div>
    </dialog>
  );
}
