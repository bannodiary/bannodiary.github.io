// Numbers that glide: glider({ x: 0 }) gives { x, set(to), glide(to, ms), step(dt) }.
function glider(values) {
  const running = {};
  return Object.assign(values, {
    set(to) {
      for (const key of Object.keys(to)) delete running[key];
      Object.assign(this, to);
    },
    glide(to, ms) {
      for (const [key, end] of Object.entries(to)) running[key] = { from: this[key], end, ms, t: 0 };
    },
    step(dt) {
      for (const [key, r] of Object.entries(running)) {
        r.t = Math.min(1, r.t + dt * 1000 / r.ms);
        this[key] = r.from + (r.end - r.from) * r.t * r.t * (3 - 2 * r.t);
        if (r.t >= 1) delete running[key];
      }
    },
  });
}
