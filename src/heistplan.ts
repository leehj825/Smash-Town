// The planning table at the gold marker: pick the job, then decide whether to scout and bring a getaway car.
import type { Game } from './game';
import type { DScript } from './dialogue';

export type JobKind = 'truck' | 'convoy' | 'jewel' | 'casino';
export const JOB_COST: Record<JobKind, number> = { truck: 500, convoy: 700, jewel: 300, casino: 1500 };
export const PREP_COST = 400;
/** Stage (story progression) each job needs: the jewel store is the first rung, the armoured jobs come later. */
export const JOB_STAGE: Record<JobKind, 1 | 2 | 3 | 4> = { jewel: 2, truck: 3, convoy: 3, casino: 4 };
export const JOB_NAME: Record<JobKind, [string, string]> = { truck: ['Cash truck', '현금 수송차'], convoy: ['Moving convoy', '달리는 호송차'], jewel: ['Jewel store', '보석상'], casino: ['Casino safe', '카지노 금고'] };

const PLAN: [string, string] = ['The Plan', '계획'];

/** Ask which job, then whether to prepare. Calls back with the job and whether the prep package was chosen (null: cancelled). */
export function planHeist(G: Game, done: (job: { kind: JobKind; prep: boolean } | null) => void): void {
  const job: DScript = {
    start: { id: 'start', who: PLAN, text: ['Four jobs are on the table. Which one do we do?', '네 가지 일이 있어요. 어느 걸 할까요?'],
      choices: [{ label: [`Cash truck ($${JOB_COST.truck})`, `현금 수송차 ($${JOB_COST.truck})`], next: 'truck' }, { label: ['Something else...', '다른 일...'], next: 'more' }] },
    more: { id: 'more', who: PLAN, text: [`A convoy on the move pays more ($${JOB_COST.convoy}); a jewel store is quicker and quieter ($${JOB_COST.jewel}).`, `달리는 호송차는 더 벌지만 선금이 커요($${JOB_COST.convoy}). 보석상은 빠르고 조용해요($${JOB_COST.jewel}).`],
      choices: [{ label: ['Jewel store', '보석상'], next: 'jewel' }, { label: ['Something bigger...', '더 큰 일...'], next: 'bigger' }] },
    bigger: { id: 'bigger', who: PLAN, text: [`The casino safe pays the most ($${JOB_COST.casino}, only once the town has been tamed), a moving convoy pays half again ($${JOB_COST.convoy}).`, `카지노 금고가 가장 크게 벌어요($${JOB_COST.casino}, 마을이 어느 정도 길든 뒤에). 달리는 호송차는 절반 더 벌어요($${JOB_COST.convoy}).`],
      choices: [{ label: ['Moving convoy', '달리는 호송차'], next: 'convoy' }, { label: ['Casino safe', '카지노 금고'], next: 'casino' }] },
    truck: { id: 'truck', who: PLAN, text: ['A parked armoured truck. Wreck it, grab the bags, get away.', '주차된 장갑 수송차예요. 부수고 가방을 줍고 달아나요.'] },
    convoy: { id: 'convoy', who: PLAN, text: ['It never stops. Catch it, wreck it, and the bags are worth half again as much.', '멈추지 않아요. 따라잡아 부수면 가방 값이 절반 더 나가요.'] },
    casino: { id: 'casino', who: PLAN, text: ['Ten seconds at the back-room safe of the Golden Ace. Heavy security, heavy money. It is quietest by day, when the casino is shut.', '골든 에이스 뒷방 금고에서 10초. 경비도 돈도 무거워요. 카지노가 닫힌 낮이 가장 조용해요.'] },
    jewel: { id: 'jewel', who: PLAN, text: ['Crack the display case at the shop door. Quiet at night, loud by day.', '가게 문 앞 진열장을 따요. 밤엔 조용하고 낮엔 시끄러워요.'] },
  };
  G.dialogue.start(job, 'start', null, () => {
    const kind = G.dialogue.lastId as JobKind;
    if (!(kind in JOB_COST)) { done(null); return; }
    if (!G.progression.allows(JOB_STAGE[kind])) { G.progression.refuse(JOB_STAGE[kind]); done(null); return; }
    const prep: DScript = {
      start: { id: 'start', who: PLAN, text: [`Scout the place first and park a fast car nearby? ($${PREP_COST}: the alarm trips a star late, plus a getaway car.)`, `먼저 답사하고 근처에 빠른 차를 대 둘까요? ($${PREP_COST}: 경보가 별 하나 늦게 울리고 도주용 차가 대기해요.)`],
        choices: [{ label: ['Scout and prepare', '답사하고 준비한다'], next: 'yes' }, { label: ['Go in cold', '준비 없이 간다'], next: 'no' }] },
      yes: { id: 'yes', who: PLAN, text: ['Good. Eyes on the place, wheels ready.', '좋아요. 현장은 파악했고 차도 준비됐어요.'] },
      no: { id: 'no', who: PLAN, text: ['Cold it is. Do not get caught.', '그냥 가죠. 잡히지 마요.'] },
    };
    G.dialogue.start(prep, 'start', null, () => done({ kind, prep: G.dialogue.lastId === 'yes' }));
  });
}
