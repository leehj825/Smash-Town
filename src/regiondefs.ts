/**
 * The open-world regions around the city, as a plain list. Adding a region = one entry here plus a builder in newregions.ts.
 * (The three western regions behind the tunnels - valley, country, Frostpeak - are older and are still found by x position in outskirts.ts.)
 * Coordinates are world metres; the city itself is x 0..605, z 0..579 and the sea lies south of it.
 */
export type RegionId = 'desert' | 'airfield' | 'isles';

export interface RegionDef {
  id: RegionId;
  en: string; ko: string;
  x0: number; x1: number; z0: number; z1: number;
  /** Save flag set the first time you arrive. */
  flag: string;
  welcome: [string, string];
}

export const REGIONS: RegionDef[] = [
  { id: 'desert', en: 'Redrock Desert', ko: '붉은바위 사막', x0: -20, x1: 900, z0: -800, z1: -12, flag: 'reachedDesert',
    welcome: ['Redrock Desert - canyons, cacti and a dusty time trial', '붉은바위 사막 - 협곡, 선인장, 먼지 나는 타임 트라이얼'] },
  { id: 'airfield', en: 'Eastfield Airfield', ko: '이스트필드 공항', x0: 617, x1: 1500, z0: 60, z1: 600, flag: 'reachedAirfield',
    welcome: ['Eastfield Airfield - a runway, hangars and the cargo yard', '이스트필드 공항 - 활주로, 격납고, 화물 터미널'] },
  { id: 'isles', en: 'Coral Isles', ko: '산호 섬', x0: 140, x1: 900, z0: 620, z1: 1320, flag: 'reachedIsles',
    welcome: ['Coral Isles - a causeway, three islands and a boat race', '산호 섬 - 둑길, 섬 세 개, 보트 경주'] },
];

export function regionAt(x: number, z: number, margin = 0): RegionDef | null {
  for (const r of REGIONS) if (x >= r.x0 - margin && x <= r.x1 + margin && z >= r.z0 - margin && z <= r.z1 + margin) return r;
  return null;
}

/** Distance from a point to a region's rectangle (0 inside). */
export function regionDist(r: RegionDef, x: number, z: number): number {
  const dx = Math.max(r.x0 - x, 0, x - r.x1), dz = Math.max(r.z0 - z, 0, z - r.z1);
  return Math.hypot(dx, dz);
}

/** The causeway to the isles leaves the city's south ring at this x; the desert road leaves the north ring there; the airfield road leaves the east ring at this z. */
export const GATE = { north: 373, east: 364, south: 373 };
