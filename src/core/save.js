// The saved game: one JSON object in localStorage, with a version number and a migration hook.
// Where storage is refused (private mode, embedded preview) the game simply runs without saving.
export function makeSave(key, blank, migrate) {
  const data = blank(); let has = false;
  try { const s = JSON.parse(localStorage.getItem(key) || 'null'); if (s) { for (const k in s) data[k] = s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && data[k] && typeof data[k] === 'object' ? Object.assign(data[k], s[k]) : s[k]; has = true; } } catch (e) { /* no storage */ }
  if (has && migrate) migrate(data); data.v = blank().v;
  return {
    data, get has() { return has; },
    ok: true,          // false once a save could not be written (private browsing, storage full): the game says so
    save() { has = true; try { localStorage.setItem(key, JSON.stringify(data)); this.ok = true; } catch (e) { this.ok = false; } return this.ok; },
    // a career about to be wiped is kept aside: « Récupérer la partie effacée » on the title screen brings it back
    backup() { try { const s = localStorage.getItem(key); if (s && Object.keys((JSON.parse(s).done) || {}).length) localStorage.setItem(key + '.bak', JSON.stringify({ t: Date.now(), s })); } catch (e) { /* no storage */ } },
    get spare() { try { const b = JSON.parse(localStorage.getItem(key + '.bak') || 'null'); return b && b.s ? { t: b.t, data: JSON.parse(b.s) } : null; } catch (e) { return null; } },
    restore() { try { const b = JSON.parse(localStorage.getItem(key + '.bak') || 'null'); if (!b || !b.s) return false; localStorage.setItem(key, b.s); localStorage.removeItem(key + '.bak'); return true; } catch (e) { return false; } },
    reset(keep = {}) { const b = blank(); for (const k in data) delete data[k]; Object.assign(data, b, keep); has = false; },
    wipe() { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } },
  };
}
