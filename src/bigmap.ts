import type { Game } from './game';
import { bi, t } from './i18n';
import { Pickups } from './pickups';

const DOT = (c: string, label: string) => `<i style="background:${c}"></i><span>${label}</span>`;

/** Full-screen city map: your position, the story goal and road route, garages, jobs, golden stars and the chapter checklist. */
export class BigMap {
  readonly el: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private side: HTMLElement;
  private t = 0;
  private zs = 1; private zx = 0; private zy = 0;
  private labels: { en: string; ko: string; x: number; z: number }[] = [];

  constructor(private game: Game) {
    this.el = document.createElement('div');
    this.el.id = 'bigmap';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div id="bigmap-wrap"><canvas id="bigmap-canvas"></canvas>
        <div id="bigmap-zoom"><button type="button" data-z="in">+</button><button type="button" data-z="out">&minus;</button><button type="button" data-z="me">&#9678;</button><button type="button" data-z="all">&#9635;</button></div></div>
      <div id="bigmap-side"></div>`;
    document.body.appendChild(this.el);
    this.canvas = this.el.querySelector('#bigmap-canvas')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.side = this.el.querySelector('#bigmap-side')!;
    this.labels = this.districtLabels();
    const mm = game.world.minimap.canvas;
    this.canvas.width = mm.width;
    this.canvas.height = mm.height;
    this.bindZoom();
  }

  private applyZoom(): void {
    this.zs = Math.max(1, Math.min(8, this.zs));
    const wrap = this.canvas.parentElement!, W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    if (this.zs === 1) { this.zx = this.zy = 0; }
    else { const lim = (n: number, d: number) => Math.max(-(d * this.zs - d) / 1, Math.min(0, n)); this.zx = lim(this.zx, W); this.zy = lim(this.zy, H); }
    void wrap;
    this.canvas.style.transformOrigin = '0 0';
    this.canvas.style.transform = `translate(${this.zx}px, ${this.zy}px) scale(${this.zs})`;
  }

  /** Zoom by a factor about a point of the canvas box (css px from its top left, before the transform). */
  private zoomAt(f: number, px: number, py: number): void {
    const ns = Math.max(1, Math.min(8, this.zs * f)), r = ns / this.zs;
    this.zx = px - (px - this.zx) * r; this.zy = py - (py - this.zy) * r; this.zs = ns;
    this.applyZoom();
  }

  /** Mouse wheel, buttons (+ - me all), drag to pan and a two-finger pinch. */
  private bindZoom(): void {
    const c = this.canvas, wrap = c.parentElement!;
    const box = () => { const r = wrap.getBoundingClientRect(), cr = c.getBoundingClientRect(); return { l: cr.left - this.zx, t: cr.top - this.zy, r, w: c.clientWidth, h: c.clientHeight }; };
    wrap.addEventListener('wheel', (e) => { e.preventDefault(); const b = box(); this.zoomAt(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - b.l, e.clientY - b.t); }, { passive: false });
    this.el.querySelectorAll<HTMLButtonElement>('#bigmap-zoom button').forEach((btn) => btn.addEventListener('click', () => {
      const b = box(), k = btn.dataset.z;
      if (k === 'in') this.zoomAt(1.6, b.w / 2, b.h / 2);
      else if (k === 'out') this.zoomAt(1 / 1.6, b.w / 2, b.h / 2);
      else if (k === 'all') { this.zs = 1; this.applyZoom(); }
      else this.centerOnMe(4);
    }));
    const pts = new Map<number, { x: number; y: number }>();
    let last = 0;
    wrap.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).closest('#bigmap-zoom')) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); wrap.setPointerCapture(e.pointerId); last = 0; });
    wrap.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 2) {
        const [a, b2] = [...pts.values()]; const d0 = Math.hypot(a.x - b2.x, a.y - b2.y);
        p.x = e.clientX; p.y = e.clientY;
        const [a1, b1] = [...pts.values()]; const d1 = Math.hypot(a1.x - b1.x, a1.y - b1.y);
        if (d0 > 8 && d1 > 8) { const bx = box(); this.zoomAt(d1 / d0, (a1.x + b1.x) / 2 - bx.l, (a1.y + b1.y) / 2 - bx.t); }
        return;
      }
      this.zx += e.clientX - p.x; this.zy += e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; last++;
      this.applyZoom();
    });
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); };
    wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  }

  /** Zoom in and put the player in the middle of the view. */
  centerOnMe(z: number): void {
    const g = this.game, w = g.world, reg = w.out?.mini ?? null, city = w.minimap;
    const MM = reg ? reg.scale : city.scale, ox = reg ? reg.x0 : -city.pad, oz = -city.pad;
    const cx = (g.focusX - ox) * MM / this.canvas.width * this.canvas.clientWidth, cy = (g.focusZ - oz) * MM / this.canvas.height * this.canvas.clientHeight;
    this.zs = z;
    this.zx = this.canvas.clientWidth / 2 - cx * z; this.zy = this.canvas.clientHeight / 2 - cy * z;
    this.applyZoom();
  }

  /** One name per district, placed at the middle of its biggest cluster of lots. */
  private districtLabels(): { en: string; ko: string; x: number; z: number }[] {
    const names: Record<string, [string, string]> = {
      beach: ['SUNSET BEACH', '선셋 비치'], oldtown: ['OLD TOWN', '올드타운'], downtown: ['DOWNTOWN', '시내'], harbor: ['HARBOR', '항구'],
      suburb: ['SUBURBS', '교외'], park: ['PARK', '공원'], plaza: ['PLAZA', '광장'], forest: ['FOREST', '숲'],
    };
    const out: { en: string; ko: string; x: number; z: number }[] = [];
    for (const [d, [en, ko]] of Object.entries(names)) {
      const lots = this.game.world.lots.filter((l) => l.district === d);
      if (!lots.length) continue;
      const mid = (l: { x0: number; x1: number; z0: number; z1: number }) => ({ x: (l.x0 + l.x1) / 2, z: (l.z0 + l.z1) / 2 });
      let best = lots[0], bn = -1;
      for (const a of lots) {
        const ma = mid(a);
        const n = lots.filter((b) => { const mb = mid(b); return Math.hypot(mb.x - ma.x, mb.z - ma.z) < 130; }).length;
        if (n > bn) { bn = n; best = a; }
      }
      const mb = mid(best);
      const near = lots.filter((l) => { const m = mid(l); return Math.hypot(m.x - mb.x, m.z - mb.z) < 130; });
      out.push({ en, ko, x: near.reduce((s, l) => s + mid(l).x, 0) / near.length, z: near.reduce((s, l) => s + mid(l).z, 0) / near.length });
    }
    return out;
  }

  get isOpen(): boolean { return !this.el.hidden; }

  open(): void { this.el.hidden = false; this.zs = 1; this.applyZoom(); this.buildSide(); this.draw(0); }
  close(): void { this.el.hidden = true; }

  private buildSide(): void {
    const g = this.game;
    const list = g.story.checklist();
    const goal = g.goal;
    const li = (x: { state: string }, text: string) => `<li class="${x.state}">${text}</li>`;
    this.side.innerHTML = `
      <button id="bigmap-close" type="button">${t('ui.map.close')}</button>
      <h2>${t('ui.map')}</h2>
      <div id="bigmap-goal">${goal ? `➤ ${goal.label}` : g.story.done ? bi('Story complete!', '스토리 완료!') : bi('Follow the conversation', '대화를 따라가요')}</div>
      <div><h3>${bi('CHAPTERS', '챕터')}</h3><ul>${list.chapters.map((c) => li(c, c.title)).join('')}</ul></div>
      ${list.steps.length ? `<div><h3>${bi('THIS CHAPTER', '이번 챕터')}</h3><ul>${list.steps.map((s) => li(s, s.text)).join('')}</ul></div>` : ''}
      <div id="bigmap-explore">${bi('Explorer', '탐험')}: ${bi('Treasure', '보물')} ${g.explore.found}/${g.explore.total} · ${bi('Scenery', '풍경')} ${g.explore.seen}/${g.explore.vistaTotal}</div>
      <div id="bigmap-legend">
        ${DOT('#ffd23a', bi('Story goal (gold line = road route)', '스토리 목표 (금색 선 = 길)'))}
        ${DOT('#3dff8a', bi('Garage', '차고'))}
        ${DOT('#ff9a3d', bi('Side jobs', '부업'))}
        ${DOT('#b084ff', bi('Shops (walk in on foot)', '상점 (도보로 입장)'))}
        ${DOT('#4dd2ff', bi('Rooftop Dash', '옥상 대시'))}
        ${DOT('#ffe27a', bi('Golden star', '황금 별'))}
        ${DOT('#ffb23d', bi('Burger stand / health / armor', '버거 가게 / 체력 / 방탄'))}
      </div>`;
    this.side.querySelector('#bigmap-close')!.addEventListener('click', () => this.close());
  }

  /** Redraw (called every frame while open so the arrow and goal pulse). */
  draw(dt: number): void {
    if (!this.isOpen) return;
    this.t += dt;
    const g = this.game, w = g.world, g0 = g;
    // one map for everything: the city, the tunnel, the valley and the country side by side
    const reg = w.out?.mini ?? null;
    const city = w.minimap;
    const minis = w.out?.minis ?? [];
    const MM = reg ? Math.min(reg.scale, 0.85) : city.scale, PAD = city.pad;
    const ox = reg ? reg.x0 : -PAD, oz = reg ? Math.min(-PAD, ...minis.map((m) => m.z0)) : -PAD;
    const cityW = city.canvas.width / city.scale, cityH = city.canvas.height / city.scale;
    const xMax = reg ? Math.max(cityW - PAD, ...minis.map((m) => m.x0 + m.canvas.width / m.scale)) : 0, zMax = reg ? Math.max(cityH - PAD, ...minis.map((m) => m.z0 + m.canvas.height / m.scale)) : 0;
    const wantW = reg ? Math.ceil((xMax - ox) * MM) : city.canvas.width, wantH = reg ? Math.ceil((zMax - oz) * MM) : city.canvas.height;
    if (this.canvas.width !== wantW || this.canvas.height !== wantH) { this.canvas.width = wantW; this.canvas.height = wantH; }
    // zoomed in, the writing and the dots shrink with it, so there is more room to read the map
    const k = (reg ? this.canvas.width / city.canvas.width : 1) / Math.min(8, Math.max(1, this.zs) ** 1.3);
    const c = this.ctx;
    const X = (x: number) => (x - ox) * MM, Z = (z: number) => (z - oz) * MM;
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (reg) {
      c.fillStyle = '#4f8f4a'; c.fillRect(0, 0, this.canvas.width, this.canvas.height);
      for (const m of minis) c.drawImage(m.canvas, X(m.x0), Z(m.z0), m.canvas.width * MM / m.scale, m.canvas.height * MM / m.scale);
      // the road and the tunnel between the city and the valley
      c.strokeStyle = '#8c9096'; c.lineWidth = 13 * MM; c.lineCap = 'butt';
      c.beginPath(); c.moveTo(X(-PAD), Z(w.out!.tz)); c.lineTo(X(-300), Z(w.out!.tz)); c.stroke();
      c.strokeStyle = '#555a63'; c.lineWidth = 5 * MM; c.beginPath(); c.moveTo(X(-40), Z(w.out!.tz)); c.lineTo(X(-300), Z(w.out!.tz)); c.stroke();
      c.drawImage(city.canvas, X(-PAD), Z(-PAD), city.canvas.width * MM / city.scale, city.canvas.height * MM / city.scale);
      g0.explore.drawFog(c, X, Z, MM);
      c.save(); c.textAlign = 'center'; c.lineWidth = 5 * k; c.strokeStyle = 'rgba(0,0,0,.4)'; c.fillStyle = 'rgba(255,255,255,.75)'; c.font = `800 ${30 * k}px sans-serif`;
      for (const [en, ko, x, z] of [['TUNNEL', '터널', -170, w.out!.tz - 22], ['PINEWOOD HEIGHTS', '솔숲마을', -610, 180], ['WILLOW COUNTRY', '버들 들판', -1450, 135], ['PINE PASS', '솔고개', -945, w.out!.tz - 40], ['MIRROR LAKE', '거울 호수', -1800, 330], ['REDROCK DESERT', '붉은바위 사막', 373, -400], ['EASTFIELD AIRFIELD', '이스트필드 공항', 1120, 330], ['CORAL ISLES', '산호 섬', 520, 900]] as [string, string, number, number][]) { c.strokeText(bi(en, ko), X(x), Z(z)); c.fillText(bi(en, ko), X(x), Z(z)); }
      c.restore();
    } else c.drawImage(city.canvas, 0, 0);
    const dot = (x: number, z: number, r: number, color: string) => {
      c.fillStyle = color; c.strokeStyle = '#000'; c.lineWidth = 3 * k;
      c.beginPath(); c.arc(X(x), Z(z), r * k, 0, Math.PI * 2); c.fill(); c.stroke();
    };
    c.save();
    c.textAlign = 'center'; c.font = `800 ${30 * k}px sans-serif`; c.lineWidth = 5 * k; c.strokeStyle = 'rgba(0,0,0,.35)'; c.fillStyle = 'rgba(255,255,255,.6)';
    for (const l of this.labels) { const text = bi(l.en, l.ko); c.strokeText(text, X(l.x), Z(l.z)); c.fillText(text, X(l.x), Z(l.z)); }
    c.restore();
    const R = 9;
    for (const s of w.garages) dot(s.x, s.z, R, '#3dff8a');
    for (const m of g.roofDash.markers()) dot(m.x, m.z, R, '#4dd2ff');
    for (const r of g.interiors.rooms) { if (r.story) continue; dot(r.door.x, r.door.z, R - 1, r.css); c.fillStyle = '#fff'; c.font = `700 ${15 * k}px sans-serif`; c.textAlign = 'center'; c.strokeStyle = '#000'; c.lineWidth = 3 * k; c.strokeText(bi(r.en, r.ko), X(r.door.x), Z(r.door.z) - 12 * k); c.fillText(bi(r.en, r.ko), X(r.door.x), Z(r.door.z) - 12 * k); }
    for (const m of g.gigs.markers) if (m.cooldown <= 0) dot(m.x, m.z, R - 1, '#ff9a3d');
    g.pickups.forEach((type, x, z) => { if (type !== 'cash') dot(x, z, R - 4, Pickups.color(type)); });
    for (let i = 0; i < g.collectibles.total; i++) if (!g.collectibles.isCollected(i)) { const s = g.collectibles.spot(i); dot(s.x, s.z, R - 3, '#ffe27a'); }

    if (g.route && g.goal) {
      c.lineJoin = 'round'; c.lineCap = 'round';
      const trace = () => { c.beginPath(); g.route!.pts.forEach((p, k) => { if (k === 0) c.moveTo(X(p.x), Z(p.z)); else c.lineTo(X(p.x), Z(p.z)); }); c.stroke(); };
      c.strokeStyle = 'rgba(20,20,30,.9)'; c.lineWidth = 11 * k; trace();
      c.strokeStyle = '#ffd23a'; c.lineWidth = 6 * k; trace();
      const pulse = 1 + 0.25 * Math.sin(this.t * 6);
      c.strokeStyle = '#ffd23a'; c.lineWidth = 4;
      c.beginPath(); c.arc(X(g.goal.x), Z(g.goal.z), 22 * pulse, 0, Math.PI * 2); c.stroke();
      dot(g.goal.x, g.goal.z, 13, '#ffd23a');
    }

    // you: an arrow pointing the way you face
    const f = g.followable;
    const th = Math.atan2(Math.cos(f.heading), Math.sin(f.heading)) + Math.PI / 2;
    c.save();
    c.translate(X(g.focusX), Z(g.focusZ));
    c.rotate(th);
    c.fillStyle = '#fff'; c.strokeStyle = '#1a1a24'; c.lineWidth = 3;
    c.scale(k, k); c.beginPath(); c.moveTo(0, -20); c.lineTo(14, 16); c.lineTo(0, 8); c.lineTo(-14, 16); c.closePath(); c.fill(); c.stroke();
    c.restore();
    c.fillStyle = '#fff'; c.font = `800 ${22 * k}px sans-serif`; c.textAlign = 'center';
    c.strokeStyle = '#000'; c.lineWidth = 4 * k;
    c.strokeText(bi('YOU', '나'), X(g.focusX), Z(g.focusZ) - 28 * k); c.fillText(bi('YOU', '나'), X(g.focusX), Z(g.focusZ) - 28 * k);
  }
}
