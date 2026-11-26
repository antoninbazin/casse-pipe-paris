// The saved game: one JSON object in localStorage, with a version number and a migration hook.
// Where storage is refused (private mode, embedded preview) the game simply runs without saving.
export function makeSave(key, blank, migrate) {
  const data = blank(); let has = false;
  try { const s = JSON.parse(localStorage.getItem(key) || 'null'); if (s) { for (const k in s) data[k] = s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && data[k] && typeof data[k] === 'object' ? Object.assign(data[k], s[k]) : s[k]; has = true; } } catch (e) { /* no storage */ }
  if (has && migrate) migrate(data); data.v = blank().v;
  return {
    data, get has() { return has; },
    save() { has = true; try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) { /* ignore */ } },
    reset(keep = {}) { const b = blank(); for (const k in data) delete data[k]; Object.assign(data, b, keep); has = false; },
    wipe() { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } },
  };
}
