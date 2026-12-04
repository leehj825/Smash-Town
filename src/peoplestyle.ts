import type { Look } from './characters';

/**
 * What a built-in person looks like beyond the four colours of a Look: hair, hat, glasses, beard, clothes, bag and scarf, face and build. It is worked out from the
 * look (the same look always gives the same person), and the town's named people and the gangs have their own (a fisherman in a straw hat, a surfer in shorts).
 */
export interface Style {
  /** 0 bald, 1 short, 2 long, 3 ponytail, 4 bob, 5 curly, 6 bun, 7 spiky, 8 swept quiff. */
  hair: number;
  /** 0 none, 1 cap (the police cap), 2 beanie, 3 straw hat, 4 hard hat, 5 fedora. */
  hat: number;
  hatCol: number;
  /** 0 none, 1 glasses, 2 sunglasses. */
  glasses: number;
  /** 0 none, 1 beard, 2 moustache. */
  beard: number;
  /** 0 tee, 1 hoodie, 2 jacket, 3 apron, 4 suit and tie, 5 skirt, 6 shorts, 7 uniform (long sleeves). */
  outfit: number;
  /** The jacket's, apron's, skirt's and tie's colour. */
  accent: number;
  /** 0 none, 1 backpack, 2 shoulder bag, 3 shopping bag. */
  bag: number;
  scarf: boolean;
  phones: boolean;
  /** 0 calm, 1 smiling, 2 grumpy. */
  face: number;
  belly: boolean;
  /** Height as a share of the usual (a tall guard, a small grandmother). */
  h: number;
}

export const ACCENTS = [0x2f3a4f, 0x7a2a2a, 0x3a5a3a, 0xc9a24a, 0x5a4a7a, 0x8a8f99, 0x202228, 0xd8d2c4, 0x2a6b8a, 0xb5651d];
const HAT_COLS = [0x23386b, 0x7a2a2a, 0x2f3a4f, 0x3a5a3a, 0x202228, 0xc9a24a, 0x6b4f3a];

const hash = (n: number): number => { let h = (n ^ 0x9e3779b9) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
const hashStr = (s: string): number => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; };

/** A key for a look (what it is made of): when it changes, the style is made again. */
export function lookKey(l: Look): number {
  return hash(l.shirt * 31 + l.pants * 17 + l.skin * 7 + l.shoe * 3 + (l.cap ? 1 : 0) + hashStr(l.model ?? ''));
}

const base = (): Style => ({ hair: 1, hat: 0, hatCol: 0x23386b, glasses: 0, beard: 0, outfit: 0, accent: 0x2f3a4f, bag: 0, scarf: false, phones: false, face: 0, belly: false, h: 1 });

/** The named people (and the gangs, police and crowd archetypes) by the model key their look carries. */
const OWN: Record<string, Partial<Style>> = {
  player: { hair: 8, outfit: 1, face: 1 },
  police_officer: { hair: 1, outfit: 7, hat: 1, face: 2, h: 1.03 },
  mr_park: { hair: 1, outfit: 2, glasses: 1, accent: 0x8a8f99, face: 0 },
  donna: { hair: 6, outfit: 3, accent: 0xf4a7b9, face: 1 },
  mechanic: { hair: 1, outfit: 7, hat: 1, hatCol: 0x2a4a8a, beard: 2, face: 0 },
  rosa: { hair: 3, outfit: 7, face: 1 },
  old_pete: { hair: 0, outfit: 2, hat: 3, beard: 1, accent: 0x6b4f3a, face: 0, h: 0.96 },
  jay: { hair: 7, outfit: 1, phones: true, face: 1 },
  bonnie: { hair: 4, outfit: 4, glasses: 2, accent: 0x14141f, face: 2, h: 1.06 },
  kane: { hair: 1, outfit: 2, hat: 5, hatCol: 0x202228, beard: 2, accent: 0x23262f, face: 2 },
  captain_lou: { hair: 1, outfit: 7, hat: 1, hatCol: 0xf2f2f2, beard: 1, face: 0, belly: true },
  grandma_may: { hair: 6, outfit: 5, glasses: 1, scarf: true, bag: 2, accent: 0x6b4f8a, face: 1, h: 0.93 },
  kai: { hair: 2, outfit: 6, face: 1, h: 1.04 },
  leo: { hair: 2, outfit: 2, hat: 2, hatCol: 0x7a2a2a, accent: 0x3a3a44, face: 1 },
  ranger_ted: { hair: 1, outfit: 7, hat: 5, hatCol: 0x4a5a2a, beard: 2, bag: 1, face: 0, h: 1.04 },
  hale: { hair: 1, outfit: 4, glasses: 1, accent: 0x1a2a4a, face: 0 },
  mayor_bigsby: { hair: 0, outfit: 4, beard: 2, accent: 0x2f3a4f, belly: true, face: 1 },
  wealthy_bodyguard: { hair: 1, outfit: 4, glasses: 2, accent: 0x14141f, face: 2, h: 1.08 },
  street_brawler: { hair: 7, outfit: 1, beard: 2, face: 2, h: 1.03 },
  paramedic: { hair: 1, outfit: 7, face: 0 },
  firefighter: { hair: 1, outfit: 7, hat: 4, hatCol: 0xf2c230, face: 0 },
  student_girl: { hair: 3, outfit: 5, bag: 1, face: 1 },
};

/** The person for a look. */
export function styleFor(look: Look): Style {
  const key = look.model ?? '';
  const h = lookKey(look);
  let s = h;
  const r = (n: number): number => { s = hash(s + 0x6d2b79f5); return s % n; };
  const chance = (p: number): boolean => r(1000) < p * 1000;
  const st = base();
  st.accent = ACCENTS[r(ACCENTS.length)]; st.hatCol = HAT_COLS[r(HAT_COLS.length)];
  st.face = [0, 0, 1, 1, 1, 2][r(6)];
  st.h = 0.97 + r(7) * 0.01;
  const own = OWN[key];
  if (own) { Object.assign(st, own); }
  else if (key.startsWith('gang')) {
    // the gangs: hoodies (their colour), beanies and shades, a scowl
    Object.assign(st, { hair: [1, 7, 5, 0][r(4)], outfit: 1, hat: chance(0.5) ? 2 : 0, glasses: chance(0.4) ? 2 : 0, beard: chance(0.3) ? 2 : 0, face: 2, h: 1 + r(8) * 0.01 });
  } else {
    // the crowd: a woman, a man, a student, a commuter
    const f = key === 'ped_female' || key === 'student_girl' ? true : key === 'ped_male' || key === 'civic' || key === 'dave' ? false : r(2) === 0;
    if (f) {
      st.hair = [2, 3, 4, 6, 5, 1, 2, 3][r(8)];
      st.outfit = [0, 1, 2, 5, 5, 3, 0, 5][r(8)];
      if (chance(0.12)) st.hat = [2, 3][r(2)];
      st.glasses = chance(0.15) ? 1 : 0; st.scarf = chance(0.18);
      st.bag = [0, 1, 2, 2, 3, 0][r(6)];
      st.phones = chance(0.07);
    } else {
      st.hair = [1, 1, 5, 7, 0, 1, 2][r(7)];
      st.outfit = [0, 0, 1, 2, 6, 7, 1, 0][r(8)];
      st.beard = chance(0.22) ? 1 + r(2) : 0;
      if (chance(0.14)) st.hat = [2, 3, 5][r(3)];
      st.glasses = chance(0.14) ? (chance(0.4) ? 2 : 1) : 0; st.scarf = chance(0.1);
      st.bag = [0, 0, 1, 2, 3, 0][r(6)];
      st.phones = chance(0.08); st.belly = chance(0.16);
    }
    if (key === 'taxi_passenger') st.bag = 3;
  }
  if (look.cap && st.hat === 0) { st.hat = 1; st.hatCol = 0x23386b; }
  if (look.cap) st.hat = 1;
  return st;
}
