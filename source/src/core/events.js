export function createEvents() {
  const map = new Map();
  return {
    on(name, fn) {
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(fn);
      return () => this.off(name, fn);
    },
    off(name, fn) {
      const list = map.get(name);
      const i = list ? list.indexOf(fn) : -1;
      if (i >= 0) list.splice(i, 1);
    },
    emit(name, data = {}) {
      const list = map.get(name);
      if (!list) return;
      // One broken listener must not stop the others.
      for (const fn of list.slice()) {
        try { fn(data); } catch (err) { console.error(`[event ${name}]`, err); }
      }
    },
  };
}
