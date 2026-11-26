// A tiny publish/subscribe hub. Systems talk through it instead of calling each other:
//   bus.on('mission:done', d => …)   bus.emit('mission:done', { def, medal })
// Events in use are listed in docs/ARCHITECTURE.md.
export function makeBus() {
  const map = new Map();
  return {
    on(type, fn) { if (!map.has(type)) map.set(type, []); map.get(type).push(fn); return () => { const l = map.get(type), i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); }; },
    emit(type, data) { const l = map.get(type); if (l) for (const fn of l.slice()) fn(data || {}); },
  };
}
