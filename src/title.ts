/**
 * The choices on the title screen: mode, difficulty and save slot. It only stores the choice and needs no game code, so it works before
 * anything has been loaded.
 */
import { bi } from './i18n';
import { MODE_KEY, DIFF_KEY, SLOT_KEY, currentMode, currentDifficulty, currentSlot, slotSaveKey } from './mode';

function store(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* ignore */ }
}
function button(box: HTMLElement, selected: boolean, html: string, pick: () => void): void {
  const b = document.createElement('button');
  b.className = selected ? 'sel' : '';
  b.innerHTML = html;
  b.addEventListener('click', () => { if (!selected) pick(); });
  box.appendChild(b);
}

/** Draw the three rows. `onPick` runs after a new choice has been stored. */
export function buildTitle(onPick: () => void): void {
  const modes = document.getElementById('modes')!, diffs = document.getElementById('diffs')!, slots = document.getElementById('slots')!;
  const mode = currentMode(), sandbox = mode === 'sandbox';

  modes.innerHTML = '';
  const defs: [string, string, string][] = [
    ['story', bi('STORY', '스토리'), bi('start with nothing, grow', '맨몸으로 시작해 성장')],
    ['sandbox', bi('FREE SANDBOX', '프리 샌드박스'), bi('everything unlocked, not saved', '모두 해금, 저장 안 됨')],
  ];
  for (const [id, name, sub] of defs) {
    button(modes, (id === 'sandbox') === sandbox, `${name}<small>${sub}</small>`, () => { store(MODE_KEY, id); onPick(); });
  }

  // difficulty: only for the story
  diffs.innerHTML = '';
  diffs.style.display = mode === 'story' ? '' : 'none';
  const label = document.createElement('span');
  label.textContent = bi('Difficulty', '난이도');
  diffs.appendChild(label);
  [bi('Easy', '쉬움'), bi('Normal', '보통'), bi('Hard', '어려움')].forEach((name, i) => {
    button(diffs, i === currentDifficulty(), name, () => { store(DIFF_KEY, String(i)); onPick(); });
  });

  // the three save slots and how far each one has got
  slots.innerHTML = '';
  slots.style.display = sandbox ? 'none' : '';
  for (let n = 1; n <= 3; n++) {
    let info = bi('New game', '새 게임');
    try {
      const raw = localStorage.getItem(slotSaveKey(n));
      if (raw) { const s = JSON.parse(raw); info = `$${Math.floor(Number(s.cash) || 0).toLocaleString('en-US')}`; }
    } catch { /* unreadable slot */ }
    button(slots, n === currentSlot(), `${bi('Slot', '슬롯')} ${n}<small>${info}</small>`, () => { store(SLOT_KEY, String(n)); onPick(); });
  }
}
