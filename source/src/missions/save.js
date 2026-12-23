// Checkpoints and records, kept in the browser. Storage can be blocked, then they last until the page is closed.
const STORE = 'ww-battles';

export function createSave() {
  let data = { steps: {}, records: {} };
  try { const d = JSON.parse(localStorage.getItem(STORE)); if (d?.steps && d?.records) data = d; } catch { /* fine */ }
  const write = () => { try { localStorage.setItem(STORE, JSON.stringify(data)); } catch { /* fine */ } };
  const key = (...parts) => parts.join('|');
  return {
    step: (battle, side, difficulty) => data.steps[key(battle, side, difficulty)] || null,
    setStep(battle, side, difficulty, value) { const k = key(battle, side, difficulty); if (value) data.steps[k] = value; else delete data.steps[k]; write(); },
    won: (battle, side) => !!data.won?.[key(battle, side)],
    setWon(battle, side) { (data.won ||= {})[key(battle, side)] = 1; write(); },
    record: (battle, difficulty) => data.records[key(battle, difficulty)] || null,
    // Returns true when it is a new best.
    setRecord(battle, difficulty, value) {
      const old = data.records[key(battle, difficulty)];
      if (old && (old.attacks > value.attacks || (old.attacks === value.attacks && old.seconds >= value.seconds))) return false;
      data.records[key(battle, difficulty)] = value; write();
      return true;
    },
  };
}
