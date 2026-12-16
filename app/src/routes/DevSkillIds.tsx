/**
 * Development only, one time: moves every skill from its discipline ID (FOG-03) to a
 * permanent one (HAB-0042) on the real Wander Data, in one write (planSkillIds). Preview
 * first, then rewrite, then every check reads the sheet again. Delete this page, the
 * route and app/src/dev/skillIds.ts once it has run.
 */
import { useState } from 'react';
import type { Row, TabName, Tables } from '@wander/content';
import { sheetsAdapter, sheetsToken } from '../adapters/sheets/session.ts';
import { planSkillIds, skillIdColumns, type SkillIdPlan } from '../dev/skillIds.ts';

type Line = { ok: boolean; text: string };
const text = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim());
const TABS: TabName[] = ['Skills', 'Translations', 'Disciplines', ...new Set(skillIdColumns().map((c) => c.tab))];

/** Every skill ID the sheet holds outside the Skills id column, with where it is. */
function skillReferences(t: Tables) {
  const refs = skillIdColumns().flatMap(({ tab, column }) => t[tab].map((r) => ({ tab, column, value: text((r as Row)[column]) })));
  return [...refs, ...t.Translations.filter((r) => text(r.table) === 'Skills').map((r) => ({ tab: 'Translations' as TabName, column: 'id', value: text(r.id) }))].filter((r) => r.value);
}

export function DevSkillIds() {
  const [lines, setLines] = useState<Line[]>([]);
  const [plan, setPlan] = useState<SkillIdPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [mapping, setMapping] = useState('');
  const log = (ok: boolean, line: string) => setLines((all) => [...all, { ok, text: line }]);

  async function connect() {
    try {
      await sheetsToken.get();
      log(true, 'Connected to Google Sheets');
    } catch (e) {
      log(false, `Connect failed: ${(e as Error).message}`);
    }
  }

  async function preview() {
    setLines([]);
    try {
      const next = planSkillIds(await sheetsAdapter.readAll());
      setPlan(next);
      const perTab = Object.entries(Object.groupBy(next.edits, (e) => `${e.tab}.${e.column}`)).map(([k, v]) => `${k} ${v!.length}`).join(', ');
      log(true, `${next.mapping.size} skills would be renumbered. Cells: ${perTab}`);
      log(true, `Config: set ${JSON.stringify(next.config.set)}, remove ${next.config.remove.join(', ') || 'nothing'}`);
      log(next.dangling.length === 0, next.dangling.length ? `References to skills that don't exist (left as they are): ${next.dangling.map((d) => `${d.tab}.${d.column} ${d.value}`).join(', ')}` : 'No reference points at a missing skill');
      setMapping([...next.mapping].map(([a, b]) => `${a}\t${b}`).join('\n'));
    } catch (e) {
      log(false, `Preview failed: ${(e as Error).message}`);
    }
  }

  async function rewrite() {
    if (!plan || !window.confirm(`Renumber ${plan.mapping.size} skills on the real Wander Data?`)) return;
    setBusy(true);
    const check = (ok: boolean, line: string) => {
      log(ok, line);
      if (!ok) throw new Error(line);
    };
    try {
      const before = await sheetsAdapter.readAll();
      const done = await sheetsAdapter.rewrite(TABS, planSkillIds);
      setMapping([...done.mapping].map(([a, b]) => `${a}\t${b}`).join('\n'));
      log(true, `Wrote ${done.edits.length} cells in one batch`);

      const after = await sheetsAdapter.readAll();
      const fresh = new Set(done.mapping.values());
      const old = new Set(done.mapping.keys());
      check(after.Skills.length === before.Skills.length && after.Skills.every((r) => !text(r.id) || fresh.has(text(r.id))), `All ${after.Skills.length} skills have their new ID`);
      const left = skillReferences(after).filter((r) => old.has(r.value));
      check(left.length === 0, left.length ? `Old IDs still in: ${left.slice(0, 10).map((r) => `${r.tab}.${r.column} ${r.value}`).join(', ')}` : 'No column holds an old skill ID');
      const changed = (Object.keys(before) as TabName[]).filter((tab) => tab !== 'Config' && tab !== 'Validation' && before[tab].length !== after[tab].length);
      check(changed.length === 0, changed.length ? `Row counts changed in ${changed.join(', ')}` : 'Every tab kept its rows');
      const config = new Map(after.Config.map((r) => [text(r.key), r.value]));
      check(config.get('next_id_HAB') === done.mapping.size + 1 && done.config.remove.every((k) => !config.has(k)), `Config: next_id_HAB is ${String(config.get('next_id_HAB'))}, discipline counters gone`);
      check(after.Validation.length === before.Validation.length, `Validation shows ${after.Validation.length} rows, as before (${before.Validation.length})`);
      log(true, 'Done. Keep the old → new list below if you need it.');
    } catch (e) {
      log(false, `Stopped: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ padding: 16, maxWidth: 900 }}>
      <h1>Skills: move to permanent IDs</h1>
      <p>One time. Preview reads the sheet and writes nothing. Rewrite renumbers every skill and everything pointing at it in one write, then checks the sheet.</p>
      <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" onClick={connect}>Connect Google Sheets</button>
        <button type="button" onClick={preview} disabled={busy}>Preview</button>
        <button type="button" onClick={rewrite} disabled={busy || !plan}>Rewrite the sheet</button>
      </p>
      <ol>
        {lines.map((line, i) => <li key={i} style={{ color: line.ok ? 'var(--color-good)' : 'var(--color-bad)' }}>{line.text}</li>)}
      </ol>
      {mapping && (
        <label style={{ display: 'grid', gap: 4 }}>
          Old → new
          <textarea readOnly rows={12} value={mapping} style={{ fontFamily: 'monospace' }} />
        </label>
      )}
    </main>
  );
}
