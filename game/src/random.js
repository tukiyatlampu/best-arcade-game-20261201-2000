// Seeded RNG (mulberry32) plus a tiny weighted picker, so a seeded run is
// exactly reproducible: the same seed always stages the same screenshot.

export function createRandom(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}

/** Pick a key from a {key: weight} table with the given RNG. */
export function weightedPick(rng, table) {
  let total = 0;
  for (const key of Object.keys(table)) total += table[key];
  let roll = rng.next() * total;
  for (const key of Object.keys(table)) {
    roll -= table[key];
    if (roll <= 0) return key;
  }
  return Object.keys(table)[0];
}
