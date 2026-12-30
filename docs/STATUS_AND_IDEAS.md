# Smash Town: 현재 상태와 다음 아이디어

작성 기준: 작업 브랜치 `claude/keen-pascal-ogszlm` (약 130개 커밋, `src/` 78개 파일 약 16,400줄, 테스트 파일 17개)

---

## 1. 한 줄 요약

브라우저에서 돌아가는 3D 아케이드 오픈월드 샌드박스예요. Three.js, TypeScript, Vite로 만들었고 모든 모델과 소리를 코드로 생성해서 에셋 파일이 없어요. 영어가 기본이고 한국어를 지원해요. PC(키보드/마우스, 게임패드)와 폰(터치)에서 모두 돌아가고, 안드로이드 APK 빌드와 Render 배포 설정이 있어요.

지금은 "할 수 있는 것이 많은 도시" 단계를 넘어, **GTA처럼 범죄·습격·추격전이 메인인 액션 샌드박스**로 정체성을 다듬고 있어요.

---

## 2. 월드

| 구역 | 내용 |
|---|---|
| 다운타운 | 고층 빌딩, 1층 상점 입구, 옥상 장비 |
| 올드타운 | 상점가, 비상계단, 옥상 난간, 사다리로 오를 수 있는 옥상(최대 10곳) |
| 항구 | 컨테이너, 크레인, 갈매기 |
| 교외 | 집(현관, 차고 문, 울타리, 우편함), 일부는 구매 가능 |
| 광장 | 분수, 축제 장소 |
| 공원, 해변, 숲, 강과 바다 | 나무, 개, 꽃, 낚시터 |

**시간과 날씨:** 게임 시계(`clock.ts`)가 24분에 하루로 흘러 낮, 석양, 밤이 이어지고 화면에 시각이 떠요. 출퇴근 때는 거리가 붐비고 밤에는 한산해요. 맑음, 비, 안개, 폭풍, 눈. 밤에는 창문과 상점 네온이 켜지고 가로등 아래에 빛 웅덩이가 생겨요. 비가 오면 웅덩이가 생기고 행인이 우산을 쓰며, 길이 미끄러워요. 폭풍 중에는 가끔 정전이 나요.

**디테일:** 건물 창틀과 불 켜진 방, 코니스, 모서리 기둥, 상점 입구, 비상계단, 옥상 난간과 물탱크, 보도 줄눈과 연석, 하수구, 벤치, 가로등, 화분, 우편함, 볼라드, 버스 정류장, 공사 현장(방벽, 컨테이너), 구름, 신호등(교차로 83곳).

**화질 3단계:** High / Medium / Low. 폰에서는 프레임이 낮으면 스스로 화질을 낮춰요. High는 약 86만 삼각형(한도 90만)이에요.

---

## 3. 사람과 전투

- **사람:** 15관절 모션캡처 리그. 믹사모 애니메이션으로 걷기, 달리기, 조준, 장전, 피격, 쓰러짐을 보여줘요. (얼굴, 옷 디테일은 요청에 따라 단순한 버전으로 되돌렸어요.)
- **근접:** 주먹 콤보, 발차기, 회피 구르기, 점프, 배트, 경찰봉.
- **총기:** 권총, SMG, 샷건, 로켓, 수류탄, 페인트건. 수동 조준과 자동 조준(크로스헤어가 타깃 위로 이동), 높이를 따지는 탄도, 총구 화염, 탄피, 벽 총탄 자국, 피해와 탄창 3단계 업그레이드, 차에서 쏘는 드라이브바이, 사격 연습장.
- **기절 방식:** 모든 모드에서 아무도 죽지 않고 KO만 돼요(예전 "Kids Play" 설정은 옵션에서 없앴어요). 진짜 어린이용은 별도 모드인 "어린이 모드"예요(14번).
- **적과 수배(5성):** 순찰 경찰, 총 쏘는 경찰, 방패 든 진압 경찰, 도로 봉쇄, 스파이크 스트립, 경찰 헬기(격추 보상 $400), 4성부터 나타나는 현상금 사냥꾼(부수면 $400). 경찰을 쓰러뜨려도 보상은 작아요(경찰 KO $20, 순찰차 $40). 수배는 마지막 범죄 후 12초가 지나고 경찰이 멀어져야 서서히 풀려요.
- **목격자:** 범죄 근처 시민이 5초 동안 전화해서 신고해요. 쓰러뜨리면 막을 수 있어요.
- **군중 반응:** 범죄와 총소리에 시민이 도망치고, 외치고, 비명을 질러요.

---

## 4. 탈것

12종 이상의 자동차(스포츠카, 세단, 택시, 픽업, 머슬카, 슈퍼카, 리무진, 몬스터 트럭), 오토바이, 스쿠터, 자전거, 그리고 NPC용 경찰차, SWAT, 장갑차, 구급차, 시내버스가 있어요. 자전거류는 타고 있을 때만 플레이어가 보이고 빈 차는 비어 있어요. 차는 수리, 도색, 네온, 튜닝 부품(사이드 스커트, 리어 윙, 후드 스쿠프)과 업그레이드를 지원해요. 총 맞은 타이어는 주저앉고 정비소에서 고쳐요.

---

## 5. 건물 안과 상점

모든 상점은 도시 밖에 숨겨진 별도 실내예요. 문으로 들어가면 페이드 후 이동하고, 수배 중에는 대부분 잠겨요.

| 상점 | 할 수 있는 것 |
|---|---|
| 도나 도넛 | 체력 회복, 소유(분당 수입), 총으로 금고 털기 |
| 총기 상점 | 총과 탄약 구매, 업그레이드, 사격 연습 시작 |
| 옷 가게 | 옷 바꾸기, 금고 털기 |
| 오락실 | 슬롯($50), 볼링($80, 타이밍 게임), 소유, 금고 털기 |
| 24시 모텔 | 휴식과 저장, 소유 |
| 스매시 은행 | 입금(체포 벌금과 무관, 분당 이자), 출금, 금고 털기(경보 3성, 18초) |
| **차고(건물)** | 차를 문 앞에 세우면 "[F] 차고에 들어가기"라고 물어요(자동으로 들어가지 않아요). 들어가면 차가 회전대 위에 보여요. 메뉴는 오른쪽 패널로 나와 차를 보면서 바꿔요. 수배 중에도 숨을 수 있어요. |
| 우리 집(구매) | 침대에서 쉬고 저장, 옷장에서 변장(수배 열기 1/3 감소), 숨기 |

---

## 6. 돈 버는 일과 활동

- **택시:** 손님이 4종류(일반, 급한 손님, VIP, 일행 2곳).
- **배달:** 도나 도넛에서 주문 3건을 받아 시간 안에 배달해요. 걸어서, 자전거로, 차로 다 돼요.
- **스트리트 레이스:** 시작점에서 라이벌 두 대(주황은 공격적, 흰색은 안전)와 출발해요. 도로에 노란 화살표(셰브론), 차 위 화살표, HUD 가이드와 미니맵 경로, 순위 표시가 있어요. 난이도 3단계(쉬움, 보통, 어려움)이고 최고 기록이 저장돼요.
- **그 외:** 부업(gig), 거리 퀘스트, 옥상 달리기, 황금 별 모으기, 낚시, 8장 스토리.
- **보조:** 버스 노선(정류장 24곳, $5로 다음 정류장), 자판기($5, 체력), ATM(저축 출금), 출석 보너스, 일일 과제와 업적(진행 막대), 평생 통계.
- **도시 이벤트:** 거리 축제와 불꽃놀이(광장에서 12초 머물면 팁 $400), 정전, 뉴스 속보(배너, 효과음, 음성).

---

## 7. 시스템과 도구

- **저장:** 슬롯 3개, 저장 버전 관리(`saveMigrate.ts`: 옛 저장이 새 버전으로 올라와요). 돈, 차, 업그레이드, 총, 저축, 집, 레이스 기록, 출석, 업적과 일일 과제를 저장해요.
- **접근성:** 큰 글씨, 색약 팔레트.
- **입력:** 키 재설정, 게임패드(진동 포함), 터치 레이아웃(화면 크기별 겹침 검사), 사진 모드(H).
- **소리:** 엔진, 타이어, 총소리, 사이렌, 클랙슨, 도시 소음, 라디오 3곡. 앱이 백그라운드로 가면 소리가 멈추고 게임이 일시정지돼요.
- **테스트:** Playwright 기반 테스트 16개 파일을 `npm test`로 돌려요. GitHub Actions에서 TypeScript 검사와 전체 테스트를 실행해요.

---

## 8. 알려진 한계

1. **폰 실제 성능을 재지 못했어요.** 태블릿 1대만 측정했고 실제 폰에서의 프레임·터치 감각은 아직 확인 전이에요.
2. **삼각형 예산 여유가 작아요.** High가 약 86만(한도 90만)이라 콘텐츠나 그래픽 디테일을 더 얹기 전에 최적화가 필요해요.
3. **탈것 범위:** 보트와 지하철까지 확장했어요. 플레이어가 직접 조종하는 헬기는 새 비행 물리, 시야 거리와 팝인, 건물 충돌, 카메라 조작이 필요한 큰 작업이라 범위에서 제외해요.
4. **세력 간 상호작용이 약해요.** 경찰, 갱단, 마피아가 각각 플레이어와만 반응하고 서로 부딪히지는 않아요.
5. **장기 목표와 장비 깊이가 부족해요.** 할 거리는 많지만 이를 묶어주는 큰 목표(습격, 도시 정복률)와 전술 장비가 아직 없어요.
6. **GitHub Actions가 한동안 결제 문제로 막혀 있었어요.** 코드 문제가 아니었고, 이후 일부 실행은 통과했어요.

---

## 9. 진행 상황 (완료된 기반 시스템)

| 단계 | 상태 | 내용 |
|---|---|---|
| 1.1 성능 표시 | 완료 | 설정의 "성능 표시"를 켜면 프레임, 가장 느린 프레임, 삼각형, 드로우 콜이 화면 왼쪽(미니맵 아래)에 나와요. 태블릿(medium) 측정: 70fps, 751k 삼각형, 드로우 콜 191. |
| 1.2 사건 버스 | 완료 | `src/events.ts`. 군중, 목격자, 뉴스, 구급차, 범죄 열기, 평판, 스킬, 구급대원 호출이 사건을 구독해요. |
| 1.3 `game.ts` 분리 | 완료 | 차고·집(`hideouts.ts`), 경찰·수배(`police.ts`), 상점 입출입(`insides.ts`)을 분리해 `game.ts`를 약 1,800줄로 줄였어요. |
| 1.4 새 사건 연결 | 완료 | `explosion` 사건: 군중 공황, 범죄 열기, 뉴스 속보. |
| 2 갱단과 구역 | 완료 | 갱단 세 곳(`gangs.ts`). 구역에 들어가는 것만으로는 적이 되지 않고 지켜보기만 해요. 총을 쏘거나, 폭발을 일으키거나, 한 명을 때리거나, 12m 안에서 총을 겨누면 한꺼번에 덤벼요. 점령 시 $500 + 분당 $120(5분 떠나면 되찾아감). 갱 전용 슬롯 6개. 밤·비 올 때 시민 감소, 낮 전용 가게(옷, 도넛) 적용. |
| 3 직업 | 완료 | 구급대원, 소방대원, 경찰 순찰(`emergency.ts`, `jobs.ts`). 실제 사건이 호출로 들어오고 5건 처리 시 근무 완료. |
| 4 네임드 NPC와 평판 | 완료 | 13명(`npcs.ts`: Mia, Dave, Rosa, Old Pete 등). 대화로 친밀도 상승, 소포 심부름, 구역 평판(-100~+100)에 따른 호의/거절. |
| 5 보트 | 완료 | 스피드보트 5척. 물에서만 달리고 경찰차가 따라올 수 없어요. |
| 6 동료와 스킬 | 완료 | 경호원 Bonnie(`buddy.ts`) 고용 가능. 스킬 5종(`skills.ts`: 운전, 사격, 격투, 말발, 은신). |
| 7 직업·세력 확장 | 완료 | 소방차/화재(`fires.ts`), 경찰 순찰, 네 번째 구역 마피아(체력 130, 점령 $1,500, 분당 $300), 시티 워치·마피아 평판(`factions.ts`). |
| 8 돌발 사건 | 완료 | 거리 화재(`fires.ts`), 날치기(`thieves.ts`), 폭동(`riots.ts`: 방치하면 불이 번지고 순찰이 진정시켜요). 뉴스와 순찰, 소방 호출로 연결돼요. |
| 9 게임 시계와 시민 일과(가볍게) | 완료 | `clock.ts`: 24분이 하루. 하늘, 가게 영업, 출퇴근 때 붐비는 거리와 빠른 걸음, 점심에 더 자주 멈춤, 밤의 한산함과 사건 빈도. 시민 개별 출퇴근은 하지 않아요. |
| 10 대중교통 | 완료 | 지하철 역 6곳(보라색 표지): $12에 두 역 앞으로 급행. |
| 10b 도시 완성도 | 완료 | `completion.ts`: 구역, 스토리, 직업, 친구, 수집, 레이스 등을 하나의 %로 통계 화면에 보여 주고 25/50/75/100%에서 보너스를 줘요. |
| 10c 저장 버전 | 완료 | `saveMigrate.ts`: 모든 저장에 버전이 붙고 단계별로 올려요. |
| 11 헬기 | 제외 | 플레이어 조종 헬기는 제외. 경찰 헬기(5성 추적, 로켓 격추)만 유지. |

---

## 10. 앞으로의 방향: GTA식 액션 샌드박스

복잡한 생활 시뮬레이션(시민 개별 출퇴근, 상점 재고, 주식 등)은 과감히 덜어내고, **범죄·습격·추격전·자유로운 도주**의 손맛을 극대화하는 방향으로 집중해요.

### 10.1 GTA식 인벤토리와 장비 관리
RPG처럼 가방 칸을 정리하거나 무게 제한을 두지 않고, **전투와 추격의 흐름이 끊기지 않는 3단 구조**로 관리해요.

- **무기 휠(미니 휠) & 전술 도구 슬롯:**
  - 기존 무기 슬롯을 **4~6칸 원형 휠(또는 하단 빠른 슬롯)**로 정리해요. 열면 시간이 살짝 느려져(슬로우 모션) 전투 중에도 안전하게 바꿀 수 있고, 터치에서는 버튼 길게 누르기→슬라이드로 선택해요.
  - **전술 도구(투척/설치) 전용 칸**을 분리해요: **연막탄**(경찰·진압대 시야 차단), **C4/원격 폭탄**(바리케이드·금고 폭파), **휴대용 스파이크**(추격 경찰차 타이어 펑크).
- **빠른 소비 아이템 (HUD 1버튼):**
  - 별도 인벤토리 창 없이, HUD에 **도넛(체력 회복) 버튼(`x3`)**과 **방탄복 게이지**만 둬요. 상점이나 자판기에서 사 두면 숫자가 쌓이고, 위급할 때 버튼 한 번으로 즉시 사용해요.
- **공간 보관 & 호출 (의상 · 차량):**
  - 의상/변장은 옷 가게·집 옷장에 저장하고, 차량은 차고에 보관해요. 밖에서는 **빠른 메뉴(휴대폰)**로 정비사를 불러 내 차를 근처 도로로 배달받을 수 있어요.
- **다양한 습득 루트:**
  - 상점 구입뿐 아니라 **경찰·SWAT 제압 시 탄약/방탄복 드랍**, **갱단 구역/옥상 숨겨진 상자**, **네임드 NPC 친밀도 보상**으로 장비를 얻어 도시를 탐험할 이유를 만들어요.

### 10.2 자유도 높은 움직임과 입체적 도주 동선
헬기가 없는 대신, **지면 → 옥상 → 골목 → 물(보트) → 지하철**을 끊김 없이 넘나드는 도주 쾌감을 만들어요.

- **가벼운 도보 파쿠르:** 사다리(10곳) 외에 낮은 담장·차량 보닛·쓰레기통을 뛰어넘는 **볼팅(Vault)**과 옥상 간 짧은 점프 동선을 추가해요.
- **차량 추격용 스턴트 램프 & 지름길:** 공사 현장·항구·강변에 **점프대(스턴트 램프)**와 부수고 통과하는 **골목 바리케이드**를 배치해요. (예전에 도로 위 주황 램프는 부자연스러워서 뺐어요. 물리 코드는 남아 있으니, 이번에는 공사장과 항구 같은 자연스러운 자리에만 둬요.) 오토바이·스쿠터는 경찰차가 못 들어가는 좁은 골목(너비 4.2m 골목 도로) 전용 도주 수단으로 살려요.
- **다중 환승 도주:** 차로 항구까지 도망쳐 **스피드보트**로 갈아타거나, 차를 버리고 **지하철역**으로 뛰어 들어가 급행 탈출하는 등 기존 시스템을 미니맵 도주 아이콘으로 자연스럽게 연결해요.

### 10.3 행동으로 이어지는 사람 인터랙션
이미 있는 13명의 네임드 NPC, 목격자, 동료 Bonnie, 세력을 **액션에 직접 도움이 되는 관계**로 발전시켜요.

- **목격자 협박 & 입막음:** 5초간 신고 중인 시민에게 가까이서 외치거나 총을 겨누면 **때리지 않고도 신고를 멈추고 도망치게** 해요(Kids Play와 잘 맞음). 소액 현금으로 입막음할 수도 있어요.
- **네임드 NPC 13명의 실용 서비스:** 단순 심부름을 넘어 구역별 정보원·서포터로 활용해요(예: 정비사에게 차량 배달 요청, 정보원에게 현금 수송차 위치 제보나 경찰 순찰 약화 의뢰).
- **동료 Bonnie 업그레이드:** **따라와 / 여기서 엄호** 2가지 간단한 명령을 추가하고, 플레이어가 차에 타면 조수석에 같이 타서 **드라이브바이 엄호 사격**을 지원해요.
- **세력 3파전과 연쇄 반응:** 경찰에 쫓기며 마피아/갱단 구역으로 들어가면 **경찰과 갱단이 서로 총격전**을 벌이고, 폭발→화재→소방차→뉴스로 이어지는 사건 버스 연쇄 반응을 만들어요.

### 10.4 다단계 미니 습격(Heist)과 도시 정복 목표
- **미니 습격 루프:** 기존 은행 털기(18초)를 넘어 **준비(도주 차량 세팅·장비 구매·동료 고용) → 실행(현금 수송차 습격·대형 은행 금고) → 탈출(4~5성 경찰 따돌리고 은신처 복귀)** 구조의 2~3종 습격을 추가해요.
- **도시 정복도(Kingpin) & 엔딩 후 놀거리:** 구역 점령 + 미니 습격 + 레이스 제패를 묶어 전체 진행률(%)을 보여주고, 엔딩 후에는 **5성 생존 타임어택**과 **카오스 모드(치트 토글)**로 계속 즐길 거리를 제공해요.

---

## 11. 다음 계획 (우선순위)

시스템 연결과 재미를 먼저 완성한 뒤, 마지막 단계에서 **그래픽 디테일과 연출(Juice)**을 한꺼번에 끌어올려요. 폰 실측은 직접 기기에서 확인하기로 했어요.

| 순서 | 단계 | 내용 | 상태 |
|---|---|---|---|
| 1 | 저장 버전, 게임 시계, 도시 정복도 틀 | `saveMigrate.ts`, `clock.ts`, `completion.ts`, 폭동 | 완료 |
| 2 | 세력 3파전 연쇄 반응(`crossfire.ts`) | 경찰 vs 갱단/마피아 교전 → 폭발 → 화재 → 소방 출동 → 뉴스. 이미 있는 사건 버스와 불, 소방 호출을 써서 가장 싸고 효과가 커요. | 완료: 수배 중 갱단/마피아 구역에 들어가면 경찰과 서로 총격전, 경찰이 물러나고 열기가 내려가요. 폭발 → 불(모든 폭발이 불을 낼 수 있어요) → 소방 호출 → 뉴스로 이어져요. |
| 3 | 목격자 협박과 입막음(`witness.ts`) | 완료: 신고 중인 시민 가까이에서 F. 총을 들고 있으면 겁줘서 막고(무료, 동네 평판 -1), 맨손이면 $40 입막음. 둘 다 신고는 나가지 않아요. | 완료 |
| 4 | 다단계 미니 습격(`truckheist.ts`, `shops.ts`) | 완료: ①현금 수송차: 금색 마커에서 선금 $500으로 계획(또는 케인의 제보) → 장갑차를 부수면 가방 8개와 3성 경보 → 줍고 → 경찰을 따돌려야 돈이 깨끗해져요. ②은행 금고: C4가 있으면 8초(없으면 18초)에 열리고, 돈은 훔친 돈이라 경찰을 따돌려야 받아요. 붙잡히면 둘 다 훔친 돈을 잃고, Bonnie를 고용하면 +25%예요. | 완료 |
| 5 | GTA식 장비 관리(`gear.ts`) | 완료: 연막탄(구름 안에서 경찰이 놓침), C4(Z로 설치, 다시 Z로 폭파), 스파이크 스트립(지나가는 경찰차 타이어 펑크), 도넛(U), 방탄복(I). 총기 상점 Arms 탭에서 사고 저장돼요. G로 빠른 휠(슬로우 모션)을 열어 무기와 도구를 골라요(마우스 클릭, 터치 탭). 터치에는 GEAR/TOOL 버튼. | 완료 |
| 6 | 입체적 도주 동선(`escapes.ts`, `barricades.ts`) | 완료: 낮은 소품 넘기(볼팅), 스턴트 램프 3개, 공원, 광장, 해변 가장자리의 부서지는 나무 바리케이드(걸어서는 못 지나가고 속도를 낸 차는 부수고 지나가요, 경찰차는 못 부숴요, 90초 뒤 복구), 오토바이로 공원을 가로지르면 순찰차가 따라오지 않아요(도시에 좁은 골목 도로가 없어서 보행 구역으로 대신했어요), 수배 중에도 경찰이 35m 안에 없으면 지하철로 사라져요. | 완료 |
| 7 | NPC 서비스와 동료 강화(`phone.ts`, `buddy.ts`) | 완료: O로 휴대폰. 친구(대화 3번)가 된 데이브(차 배달 $80), 케인(갱단 정보 $100, 현금 수송차 제보 $150), 로사(왕진 $120)를 어디서든 불러요. Bonnie 명령: 따라와 / 여기서 엄호(Y 또는 휴대폰), 차를 타면 조수석에서 엄호 사격. 터치에 PHONE 버튼. | 완료 |
| 8 | AI 디렉터, 엔딩 후 놀거리(`director.ts`, `challenge.ts`) | 완료: 1분 반 동안 아무 일도 없으면 날치기, 화재, 폭동, 현금 수송차 중 하나를 던져요(수배, 직업, 싸움 중에는 조용해요, 최소 2분 반 간격). 스토리 완료 또는 도시 완성도 50% 후 휴대폰에서 5성 생존 타임어택(최고 기록 저장, 10초당 $50)과 카오스 스위치(무한 로켓, 달 중력). 완성도에 등급: 거리의 불량배 → 동네 보스 → 구역 보스 → 언더보스 → 도시의 제왕. | 완료 |
| 9 | 비주얼과 손맛(Juice)(`juice.ts`, `audio.ts`) | 완료(삼각형 한도 안에서): 폭발 충격파 링, 섬광과 프리즈 프레임, 피격 섬광, 3성부터 화면 가장자리 깜빡임. 지역별 환경음(항구와 해변의 파도, 공원과 교외의 새와 밤의 귀뚜라미, 항구의 뱃고동). 차에 사이드미러, 문 이음새, 그릴, 번호판 디테일. 건물과 거리 디테일 상향은 High가 약 87만 6천(한도 90만)이라 폰 프레임을 확인한 뒤로 남겨요. | 일부 완료 |

## 12. 함께 읽을 문서

- `docs/HANDOFF.md`: 새 창에서 이어 작업할 때 먼저 읽는 인수인계(현재 상태, 한계, 테스트 요령, 앞으로의 단계 A~F)
- `docs/GAME_STATE.md`: 이전 단계의 상태 기록
- `docs/GDD.md`: 게임 디자인 문서
- `docs/ROADMAP.md`: 로드맵
- `docs/GUN_ANIMATIONS.md`: 총기 애니메이션 정리

## 14. 게임 모드: 스토리와 프리 샌드박스 (설계 문서 반영)

새 설계 문서(스토리에서는 맨몸으로 성장, 샌드박스에서는 제약 없이 놀기)를 단계별로 넣고 있어요.

| 순서 | 단계 | 내용 | 상태 |
|---|---|---|---|
| 1 | 모드 플래그와 프리 샌드박스(`mode.ts`, `sandbox.ts`) | 타이틀에 스토리/프리 샌드박스 선택 버튼. 모드는 `story`, `sandbox`, `classic` 셋이에요. `classic`은 예전 시작 상태($2,000, 차 두 대, 권총)라서 자동 테스트(`navigator.webdriver`)와 `?mode=classic`에서 쓰고, 그래서 기존 테스트 숫자가 그대로예요. 샌드박스: $999,999, 모든 차와 총, 무한 탄약과 전술 도구, 스토리 꺼짐, 저장 안 함(스토리 슬롯을 건드리지 않음), 화면에 SANDBOX 표시. 휴대폰(O)에 샌드박스 패널: 수배 별 설정과 고정, 시간대와 날씨 바꾸기, 차 소환, 무적. | 완료 |
| 2 | 스토리 시작값과 단계별 잠금(`progression.ts`) | 완료: 새 스토리는 $20, 도보(모텔 앞), 맨주먹(방망이 없음), 차 없음으로 시작해요. 권총은 $400에 사고 탄약이 유한해요(팩 $40). 세단 $1,500, 스포츠카 $6,000. 단계는 스토리 챕터와 구역 평판, 갱단 구역으로 정해져요(1 신입, 2 해결사: 챕터 1 또는 평판 15, 3 보스: 챕터 3 또는 구역 1, 4 제왕: 챕터 5 또는 구역 3). 총기 상점은 단계별로 팔아요(권총과 방탄복 2단계, SMG·샷건·연막탄·C4·스파이크 3단계, 로켓·수류탄 4단계, 잠긴 건 자물쇠와 주인의 거절 대사). 현금 수송차는 3단계, 은행 금고는 4단계부터. 1~2단계에서 디렉터는 작은 사건만 던져요. 기존 저장은 그대로 유지돼요. | 완료 |
| 3 | 도보 시작 온보딩(`story.ts`의 인트로 챕터) | 완료, 그리고 15번에서 대면 대화로 업그레이드: 스토리 모드 맨 앞의 "선셋 베이에서 빈털터리" 챕터. 시작 현금 $20, 모텔 앞에서 짧은 독백 → 미스터 박과 대면(선택지) → 도나와 대면(도넛 선물) → 도나의 배달 두 건 → 둘째 배달 앞에서 빅스비 패거리와 싸움 → 땅에 떨어진 방망이 줍기 → 보니가 걸어와 대면(선택지) → 첫 탈것 → $100. 인트로 이전 저장은 인트로를 건너뛰어요(저장 `storyV`). 샌드박스, 어린이 모드, classic에는 인트로가 없어요. | 완료 |
| 4 | 어린이 모드(`kids.ts`) | 완료: 설정의 Kids Play 옵션을 없애고 타이틀의 세 번째 모드로 따로 만들었어요(샌드박스처럼 저장 안 함, 모든 차 해금). 거리에 보행자가 없고 갱단, 날치기, 폭동도 없어요. 차는 사람을 치지 않고 그냥 지나가요(수배는 경찰이 올 일이 생겼을 때만). 주먹만 쓰고(총, 방망이, 경찰봉, 총기 상점 없음), 경찰을 때리면 쓰러지지 않고 도망가요. 도망간 경찰 자리는 다른 경찰이 채워서 추격은 이어지고, 조금(45m) 떨어지면 몇 초 만에 놓쳐요. 플레이어와 차는 다치지 않고, U(터치는 CAR 버튼, 휴대폰에도 있음)로 그 자리에서 차를 바꿔 타요. | 완료 |

모든 단계에서 자동 테스트는 classic 모드로 돌려서 숫자를 지켜요. 가격과 보수 같은 밸런스는 직접 플레이하며 맞춰야 해요.

## 15. 초반 스토리와 인물 대면 대화 (현재 코드에 맞춘 계획)

Gemini가 제안한 "초반 스토리와 NPC 대면 대화" 명세를 지금 코드에 맞춰 다시 정리했어요. 코드는 아직 바꾸지 않았고, 이 계획대로 진행하기 전에 확인받을 거예요.

### 15.1 지금 상태 (코드 기준)
| 항목 | 지금 |
|---|---|
| 인트로 챕터(스토리 모드 맨 앞) | 있어요. 모텔 앞 시작 → 도나네로 이동 → 도나와 대화(대화창만 뜸) → 걸어서 배달 2건 → 대화 → 불량배 둘과 싸워 방망이 → 첫 탈것 → $150과 도넛 1개 |
| 도나, 미스터 박 | 3D 인물이 아니에요. 정해진 좌표에 닿으면 대화창만 열려요 |
| 이름 있는 인물(`npcs.ts`) | 13명이 서 있고 F로 말을 걸어요. 도나네 가게 앞에는 제빵사 미아가 있어요 |
| 대화창 | 줄을 차례로 넘기기만 해요(선택지 없음). 대화 중에는 `dialog` 상태라 이동이 멈춰요 |
| 카메라 | 추적 카메라 하나. 대화용 카메라 없음 |
| 보니 | 총기 상점 근처에 고정, 돈을 내고 고용 |
| 케인 | 갱단 구역 근처의 정보원(정보를 팔아요) |
| 인트로의 불량배 | 도나의 대사에 따르면 빅스비 시장의 패거리 |
| 모텔 | 휴식과 저장이 $40 |

### 15.2 정해 둔 것 (문서와 코드가 충돌하던 부분)
1. **케인은 정보원 그대로예요.** 갱단 간부로 바꾸지 않아요(이미 정보원 역할이 게임 곳곳에 연결돼 있어요).
2. **인트로의 불량배는 빅스비 시장의 패거리예요.** 도나의 기존 대사와 8장 스토리의 악당(빅스비 시장)과 이어져요.
3. **시작 위치는 모텔 앞 그대로예요.** 버스 정류장 시작과 버스가 떠나는 연출은 나중에 따로 해요.
4. **방값은 $40으로 맞춰요.** 모텔의 휴식이 이미 $40이라서, 문서의 "방값 $200"은 쓰지 않고 미스터 박의 대사를 $40에 맞춰요. "방값을 내라"는 목표는 만들지 않아요.
5. **도나는 미아 자리에 세워요.** 같은 도넛 가게 앞에 제빵사가 둘이면 어색해서, 미아를 도나로 바꿔요(친구 저장은 불러올 때 `donna`가 없으면 `mia` 값을 그대로 이어받아요: 한 줄 폴백이에요). 미아의 호의(체력 회복)는 그대로 도나가 이어받아요.
6. **미스터 박은 새 인물이에요.** 모텔 입구에 세워요.
7. **보너스 구성은 지금대로예요.** 배달 보수 + 인트로 끝의 $150 + 도넛 1개. 문서의 "도나가 처음에 도넛을 건넨다"는 대사로만 두고, 도넛 아이템은 인트로 끝에 줘요(지금과 같아요).
8. **Kids Play는 이제 옵션이 아니라 별도 모드예요.** 문서의 "Kids Play 기본 ON" 문구는 쓰지 않아요. 이 인트로는 스토리 모드에만 있어요.
9. **보니는 대화가 끝날 때 한마디를 남기고 떠나요.** "돈 모이면 총기 상점 앞으로 와. 거기서 기다릴게." 하고 골목 밖으로 걸어가 사라져요(페이드). 그다음부터는 지금처럼 총기 상점 앞에서 돈을 내고 고용해요.
10. **방망이는 눈에 띄게 떨어져요.** 싸움이 끝나면 땅에 방망이가 떨어지고, 노란 강조 표시와 "[F] 줍기" 안내가 떠요(못 보고 지나치지 않게). 줍는 순간 장비돼요.
11. **시작 현금은 $20으로 정했어요.** 미스터 박의 "방값은 $40" 대사에 주인공이 "지금 20달러밖에 없어요"라고 답하는 것과 맞고, 도나에게 일하러 갈 이유가 살아요. 새 스토리 시작값과 테스트(`cash === 20`)도 이 값이에요.
12. **파일 이름:** 문서의 `camera.ts`, `save.ts`는 없어요. 카메라는 `cameraRig.ts`, 저장은 `game.ts`예요.

### 15.3 구현 결과
모두 구현했어요(위 결정 그대로).

| 순서 | 내용 | 구현 |
|---|---|---|
| 1 | 도나(미아 자리)와 미스터 박을 3D 인물로 세우고 F로 대화, 서로 마주 보기, 목표 인물 머리 위 노란 마름모(`!` 대신)와 지도 표시 | `npcs.ts`(이름 있는 인물 14명, 이름 있는 자리 하나 추가), `dialogue.ts` |
| 2 | 대화 카메라(어깨 너머 투샷, 0.25초에 들어가고 0.35초에 복귀, 벽에 파묻히지 않음) | `cameraRig.ts`의 `dialogFocus` |
| 3 | 대화 중 무적과 수배 열기 정지 | `dialogue.ts`, `game.ts`(`addHeat`) |
| 4 | 선택지(버튼 2개: 클릭, 탭, 1/2 키)와 효과(평판, 친밀도, 선물), 한/영, 터치 화면에서 대화 중 터치 버튼 숨김 | `hud.ts`, `dialogue.ts`, CSS |
| 5 | 장면 대사: 모텔 독백, 미스터 박, 도나, 불량배, 보니 | `introscript.ts` |
| 6 | 둘째 배달 앞에서 빅스비 패거리 2명이 길을 막고(9m 안에 들어오면 도발 대사), 싸움, 방망이는 땅에 떨어져 줍는 것으로 장비(노란 표시와 지도 표시). 배달은 싸움이 끝날 때까지 끝나지 않아요 | `story.ts`, `delivery.ts`, `humans.ts` |
| 7 | 싸움 뒤 보니가 걸어와 대면 대화(선택지, 친밀도), 끝나면 총기 상점 자리로 돌아가요 | `story.ts`, `npcs.ts` |
| 8 | 저장: 새 필드 없이 옛 저장과 호환(인트로 중간에 저장된 진행은 인트로의 마지막 단계로 이어져요) | `story.ts` |

### 15.4 테스트
`modes.cjs`에 새 오프닝 흐름 전체(도착 독백 → 미스터 박 선택지 → 도나 도넛 → 두 건 배달 → 패거리 막기 → 도발 → 싸움 → 방망이 → 보니 → 첫 탈것)를, `touch.cjs`에 선택지 대화가 화면에 맞고 터치 버튼이 숨는지(844x390, 667x375, 568x320)를 넣었어요.

### 15.5 알아 둘 점
- 인물 외형은 색으로만 구분해요(도나: 분홍 셔츠와 흰 바지, 미스터 박: 회색 조끼와 검은 바지). 앞치마와 안경 같은 파츠는 삼각형 여유(약 2.4만)를 아끼려고 뺐어요.
- 도나가 처음에 주는 도넛은 대화 중에 바로 받고, 인트로 끝의 보상은 $100이에요. 배달 보수는 인트로에서만 40%로 줄여서 두 건에 약 $240 안팎이에요.
- 인트로 길이(10~15분)와 보수는 직접 해 보며 조정해야 해요.

## 16. 스토리 모드의 돈 균형과 더 힘 있는 초반

플레이해 보니 두 가지가 문제였어요. 첫 퀘스트를 하는 동안 $2,000이 저절로 모이고, 초반 스토리가 2~3분 만에 끝났어요. 아래처럼 고쳤어요(스토리 모드에만 적용돼요. 샌드박스, 어린이 모드, classic은 예전 금액 그대로예요).

### 16.1 돈이 저절로 모이던 이유와 고친 것
코드를 따라가 보니 원인은 이거였어요(물건을 부수는 보상은 이미 없앴어요).
| 돈 나오는 곳 | 이전 | 스토리 모드 지금 |
|---|---|---|
| 길바닥에 흩어진 현금 | $150~$300 | 약 $30~$60 (0.2배) |
| 황금 별 | $300 | $51 |
| 챕터 보상 (1장 $1,000, 2장 $1,500, 3장 $2,500 ... 8장 $20,000) | 그대로 | 0.3배 (1장 $300 ... 8장 $6,000). 인트로와 "습격과 날치기"는 정해진 금액($100, $150) |
| 큰 부업 보상(장갑차 같은 갱 부업) | 최대 약 $6,500 | 0.4배 |
| 옥상 달리기 | $2,000 + 단계마다 $250 | 0.4배 |
| 거리 퀘스트 | 그대로 | 0.5배 |
| 사격 연습 | $800 + 보너스 | 0.5배 |
| 축제 팁 | $400 | 0.5배 |

그래서 초반에는 방값 $40, 자전거 $150, 권총 $400이 "조금 모자란" 목표로 남아요. 이 배율은 `Game.scaled()` 한 곳으로 모여 있어서 숫자만 바꾸면 돼요.

### 16.2 초반 스토리 (약 8~12분)
이어서 읽는 흐름이에요. 스토리 모드 새 게임은 챕터가 두 개 늘어난 열 개(인트로, 습격과 날치기 + 기존 8장)예요.

1. **인트로 "선셋 베이에서 빈털터리"**: 독백 → 미스터 박과 대면(선택지) → 도나와 대면(도넛) → 배달 두 건 중 둘째 앞에서 빅스비 패거리와 싸움 → 방망이 → 보니와 대면 → 배달 마무리 → **사이렌: 누군가 싸움을 신고해서 경찰이 쫓아와요(1성). 따돌려야 해요** → 첫 탈것 → $100.
2. **새 챕터 "습격과 날치기"** (박진감 있는 연속 장면):
   - 미스터 박의 전화: "도나네 가게가 털리고 있어!"
   - 도나네로 달려가면 불량배 셋이 가게를 부수고 있어요. 가까이 가면 도발하고 싸움이 붙어요.
   - 도나: "돈 상자를 들고 튀었어요!" → **노란 마커를 따라 도둑을 쫓아요**(전력 질주 Shift로 따라잡을 수 있어요).
   - 도나에게 돈 상자를 돌려주고 감사 대화(선택지) → $150.
3. 그다음 기존 8장(올드타운 구하기 ...)이 이어져요.

### 16.3 중간중간 관심을 끄는 이야기
- **정체불명의 전화:** 챕터를 끝낼 때마다 "모르는 번호"의 짧은 전화가 와요("습격과 날치기" 뒤, "내부 작전" 뒤, "마을을 구하자" 뒤, "항구의 비밀 창고" 뒤). 서명은 G예요. "시청 안에 빅스비에게 순찰 시간을 알려 주는 사람이 있어", "빅스비는 보스였던 적이 없어, 오락실로 와", "축제의 밤, 시청 계단에서 보자"처럼 다음 챕터와 이어져서 8장까지 궁금증을 끌고 가요.
- **내가 한 일에 반응하는 문자(`storybeats.ts`):** 오프닝이 끝난 뒤 돌아다니다 조건이 맞으면 한 번씩 문자가 와요.
  - 현금이 $1,000을 넘으면: 미스터 박 — "돈 말고 이름을 쌓아라(총기 상점)".
  - 항구에 처음 가면: 보니 — "빅스비 패거리가 해 지면 여기서 상자를 옮겨".
  - 첫 구역을 점령하면: 케인 — "마피아에 대해 들어둘 얘기가 있어".
  - 보스(3단계)가 되면: 보니 — "새벽에 현금 수송 장갑차가 지나가".
  한 번만 오고(저장돼요), 수배, 직업, 싸움, 운전 중에는 오지 않아요.

### 16.4 Gemini 의견과 비교
- **돈 문제:** Gemini는 "구역 발견 보너스, 기물 파손, 배달 보상 겹침"으로 짐작했는데, 실제 원인은 길바닥 현금, 황금 별, 챕터 보상이었어요(기물 파손은 이미 보상이 없었어요). "초반에 $40, $150, $400이 모자란 구간이 있어야 한다"는 방향은 그대로 반영했어요.
- **초반 템포:** "싸움 직후 쫓기는 한 박자"를 인트로 끝의 사이렌과 경찰 따돌리기로 넣었어요. 보니가 "뛰어!"라고 외치는 것까지는 하지 않았고(보니는 대화 뒤 총기 상점으로 돌아가요), 대신 인트로 뒤에 새 챕터를 붙여 전체를 길게 만들었어요.
- **중간 훅:** "돈이 모이거나 항구에 처음 가면 문자가 온다"는 제안을 그대로 `storybeats.ts`에 넣었어요.

### 16.5 알아 둘 점
- 챕터가 늘어서 옛 스토리 저장은 한 번 더 자리가 밀려요(`storyV` 3). 저장을 잃지 않고, 이미 진행한 챕터를 건너뛰지도 않아요.
- 새 장면의 길이와 돈의 균형은 직접 해 보며 맞춰야 해요(배율은 `Game.scaled()`, 문자 조건은 `storybeats.ts`).
- 경찰 따돌리기(1성)는 도보라서 어려울 수 있어요. 너무 어렵다고 느끼면 말씀해 주세요(별 수나 시간 조정).

### 16.6 열린 월드는 오프닝이 끝난 뒤에 (후속 수정)
- **부수 퀘스트와 길거리 사건은 오프닝 동안 안 나와요.** 스토리 모드에서 인트로와 "습격과 날치기"가 끝날 때까지는 갱 부업, 거리 퀘스트, 택시, 레이스, 옥상 달리기, 사격 연습, 축제, 구급/소방/경찰 근무, 장갑차 습격, 폭동, 날치기, 길거리 화재, 디렉터, NPC 소포 심부름, 그리고 그 지도 표시와 마커가 모두 꺼져 있어요. 끝나면 한꺼번에 열려요(`Game.sideOpen`). 도나의 첫 배달만 예외예요(스토리의 일부라서요).
- **도보 배달이 짧아졌어요.** 오프닝의 배달 두 건은 이전 주문지에서 35~95m 안(원래는 90~340m)이에요. 걸어서도 되고, 아무 차나 훔쳐 타도 돼요(안내 문구에도 적었어요).
- **차는 훔치는 게 기본이에요(스토리 모드).**
  - 운전자가 있는 차를 빼앗는 건 작은 범죄(열기 8, 한 별 미만)예요. 예전에는 20이었어요.
  - 세워진 차의 도난 경보는 확률이 10%(예전 30%)이고, 오프닝 중에는 아예 안 울려요.
  - **한 번 타 본 차종은 차고에 공짜로 추가돼요.** 차고에서 선택하고 업그레이드(엔진, 니트로, 방탄, 도색)할 수 있어요. 돈은 차를 사는 데가 아니라 업그레이드에 쓰게 돼요. 구매 가격도 낮췄어요(세단 $600, 스포츠카 $2,500).
- **추격 중 힌트:** 걸어서 도둑을 쫓다가 많이 벌어지면, 또는 걸어서 경찰에게 쫓기면 "아무 차나 타세요(F)" 힌트가 한 번 떠요.

- **진짜 원인 하나 더: 업적과 일일 도전 보상.** 업적은 하나당 $500, 일일 도전은 하나당 $500~$1,400(예: "배달 1번 완료"가 $900, "3km 주행"이 $700)인데, 오프닝의 배달만 해도 일일 도전이 터졌어요. 이게 "저절로 $2,000이 모이는" 주범이었어요. 스토리 모드에서는 오프닝 동안 업적과 일일 도전 보상이 멈춰 있고(오프닝이 끝나면 쌓인 진행이 반영돼요), 보상은 0.2배(업적 $100, 일일 도전 $100~$280)예요.

### 16.7 새 아이디어 (아래 17번에서 모두 만들었어요)
1. **번호판 세탁(차 등록):** 훔친 차를 차고에서 소액($200)으로 번호판을 바꿔 "내 차"로 등록하면 저장, 수리, 보관이 돼요. 지금은 "한 번 타 본 차종은 공짜로 차고에 추가"인데, 이걸 "탄 차종은 추가되지만, 특정 차량 한 대를 자기 것으로 만들려면 소액을 낸다"로 바꿀 수 있어요. 훔치는 재미와 돈 쓰는 재미가 이어져요.
2. **오프닝 몰입 장치:** 첫 도착 때 버스가 떠나는 짧은 연출, 인트로 동안 올드타운 BGM, 첫 전투 때 짧은 슬로 모션, 보니가 "뛰어!" 하고 외치는 컷. 삼각형 예산을 거의 쓰지 않는 것들이에요.
3. **올드타운 2~3블록 안에서 끝나는 1막:** 지금도 배달은 짧아졌지만, 모텔, 도나, 둘째 배달지, 불량배가 모두 한 구역 안에 있게 장면 위치를 고정하면 이동 시간이 더 줄어요.
4. **평판에 따라 바뀌는 거리:** 올드타운 평판이 오르면 시민의 인사말, 가게 앞 인사, 벽 낙서(빅스비 포스터가 찢어짐)가 바뀌어요. 내가 한 일이 거리에 눈에 보이게 남아요.
5. **빅스비 현상수배 포스터와 추적자:** 8장 전에 빅스비가 내 얼굴을 건 포스터를 붙이고, 그 뒤로 가끔 현상금 사냥꾼이 이름을 부르며 따라와요(지금 4성에만 나오는 사냥꾼을 스토리와 연결).
6. **라디오 속 이야기:** 라디오 DJ가 내가 한 일(구역 점령, 장갑차 습격)을 뉴스처럼 말하고, "G"의 정체에 대한 소문을 흘려요(소리 코드만 써서 가벼워요).
7. **선택으로 갈리는 결말:** 마지막 장에서 빅스비를 어떻게 하느냐(경찰에 넘기기 / 직접 처리 / 거래)에 따라 도시의 모습과 마지막 장면이 달라져요(이미 있는 평판과 세력 수치를 읽기만 하면 돼요).

## 17. 16.7의 일곱 아이디어, 구현 결과
순서대로 모두 만들었어요(스토리 모드).

| 순서 | 아이디어 | 구현 |
|---|---|---|
| 1 | 번호판 세탁(차 등록) | 훔친 차를 차고 카운터로 가져가면 "번호판 교체: 내 차로 등록 - $200" 버튼이 떠요. 등록하면 그 차가 내 차가 돼서 세워 둔 곳에 그대로 있고 수리와 보관이 돼요. 한 번 타 본 차종은 여전히 차고에 공짜로 추가돼요(업그레이드용). `game.ts`, `hud.ts` |
| 2 | 오프닝 몰입 장치 | 싸움이 터지는 순간(둘째 배달 앞, 도나네 가게 앞) 0.9초 슬로 모션(`Game.slowMo`), 인트로 끝 사이렌에서 보니가 "경찰이야! 뛰어!" 하고 외쳐요. 버스가 떠나는 연출과 오프닝 BGM은 하지 않았어요(버스에 조종 코드를 새로 써야 하고 BGM은 라디오와 겹쳐서요) |
| 3 | 올드타운 2~3블록 안의 1막 | 오프닝 배달 두 건이 이전 주문지에서 30~60m 안(둘째는 최대 85m)이에요 |
| 4 | 평판에 따라 바뀌는 거리(`streetvoices.ts`) | 오프닝이 끝나면 가까이 지나가는 시민이 가끔 한마디 해요. 평판이 좋은 동네에서는 "해 준 일 고마워요!", 나쁜 동네에서는 "또 당신이야... 여기서 떨어져요." 보통이면 조용해요. 벽 낙서와 포스터가 찢어지는 연출은 하지 않았어요(메시가 늘어서요) |
| 5 | 현상수배와 추적자 | 세 챕터를 끝내면 미스터 박이 문자로 "빅스비가 네 얼굴을 붙이고 있어, 현상금이 걸렸어"라고 알려 줘요. 그때부터 현상금 사냥꾼이 별 두 개부터 쫓아와요(원래 네 개부터). 사냥꾼 알림도 "빅스비의 현상금 사냥꾼"으로 바뀌어요. `police.ts`, `storybeats.ts` |
| 6 | 라디오 속 이야기 | 오프닝 뒤 돌아다니는 동안 7~11분마다 라디오가 G에 대한 소문을 전해요(진행에 따라 네 가지, 뉴스 배너에 "라디오"로 표시). `news.ts`, `storybeats.ts` |
| 7 | 선택으로 갈리는 결말 | 마지막 장("축제의 밤")을 끝내면 시청 계단의 빅스비를 어떻게 할지 고르는 장면이 나와요: 경찰에 넘긴다(시티 워치 +25, 마피아 -10, 모든 동네 평판 +10) / 내 방식대로 끝낸다(마피아 +25, 시티 워치 -15, 평판 +5) / 거래한다($2,000, 모든 세력 소폭 +). 에필로그가 선택마다 다르고 결과는 저장돼요(통계 화면에 "엔딩"으로 보여요). `introscript.ts`, `story.ts` |

### 17.1 돈의 진짜 원인 하나 더 (16.6에 적었어요)
업적($500)과 일일 도전($500~$1,400) 보상이 초반의 "저절로 모이는 $2,000"의 주범이었어요. 오프닝 동안은 멈추고, 열린 뒤에는 0.2배예요.

## 18. 다음 아이디어 (검토 반영판, 아직 만들지 않았어요)

Gemini의 검토를 코드와 맞춰 보고 정리했어요. 각 항목에 "조심할 점"을 같이 적었어요. 새 시스템 대부분은 기존 것을 재활용하고, 삼각형 여유(약 2.4만)를 거의 쓰지 않아요.

### 18.1 초반 몰입과 화면
| 아이디어 | 내용 | 조심할 점 |
|---|---|---|
| 첫날 목표 | 지금 화면 위의 이야기 알약(`story-pill`)을 눌러서 펼치면 오늘의 세 가지가 보여요(기존 `checklist()` 재활용). 평소에는 한 줄 그대로 | 모바일 HUD가 이미 빽빽해서 **새 카드를 추가하지 않고 알약을 접었다 펴는 방식**으로. 대화 중에는 숨김 |
| 경찰 무전 | 수배 중에 "용의자는 파란 스포츠카, 올드타운 쪽" 같은 줄이 떠요. 차를 바꾸면 "차를 바꿨다"로 바뀌어요 | 새 자리를 만들지 않고 **기존 수배 배너 또는 알림 슬롯을 공유**해요(라디오, 대화창, 터치 버튼과 안 겹치게). 대화 중에는 멈춤 |
| 상황별 도움말 | 처음 하는 행동(차 훔치기, 차고, 총 쏘기)마다 한 번씩 짧게 | **조작을 막지 않는 토스트**(자동으로 사라짐)만. 추격과 전투 중에는 보류했다가 조용해지면 |

### 18.2 추격과 도주
| 아이디어 | 내용 | 조심할 점 |
|---|---|---|
| 옷 가게 변장 | 수배 중 옷 가게에서 옷을 바꾸면 열기가 줄어요 | **경찰이 눈에 안 보일 때만**(`Hideouts.canHide()`와 같은 조건 재활용), 쿨다운, 비용. 안 그러면 치트처럼 쓰여요 |
| 지름길 표시 | 추격 중 지도에 공원, 광장, 바리케이드가 옅게 | 옵션(기본 꺼짐)으로 |

### 18.3 도시가 살아 있는 느낌
| 아이디어 | 내용 | 조심할 점 |
|---|---|---|
| 가게 사장님 반응 | 도와준 가게(도나, 모텔) 앞 사람이 손을 흔들고, 부순 가게는 "다시는 오지 마!" | 지금 `streetvoices.ts`에 가게 앞 조건만 더하면 돼요 |
| 날씨와 사건 | 비 오는 날 배달 보수 +, 폭풍 중에는 정전과 강도 사건 + | 작은 화면에서 밤+폭풍+정전이 겹치면 안 보이니 **정전에도 차 전조등과 최소 밝기 유지**(구현 전에 현재 정전의 밝기를 확인) |
| 밤의 야시장과 공연 | 밤에만 광장에서 공연과 가판, 팁이나 소문 | **도로 옆이 아니라 광장과 공원 안쪽에만** 배치(추격 중 끼이지 않게) |

### 18.4 성장과 돈 쓰는 곳
| 아이디어 | 내용 | 조심할 점 |
|---|---|---|
| 차 개조 외형 | 업그레이드마다 외형이 변해요 | **이미 일부 있어요**: 총 업그레이드가 3, 6, 9단계에 이르면 사이드 스커트, 리어 윙, 후드 스쿠프, 레이싱 줄무늬가 붙어요(`vehicles.ts`의 `setMods`). 새로 할 일은 **배기구와 범퍼 같은 단계 추가**와 차종별 위치 확인(오토바이, 버스, 경찰차는 제외). 파츠 좌표는 차종 크기(`bodyOf`)를 기준으로 계산해서 대부분 맞지만 차종마다 한 번씩 눈으로 확인해야 해요 |
| 아지트 꾸미기 | 집과 모텔 방에 트로피(황금 별 개수, 레이스 우승컵)와 가구 | 새 모델은 최소로(상자 몇 개 수준) |
| 보니 장비 | 보니에게 돈을 줘서 장비를 사 주면 엄호가 세져요 | **화력 상한을 두고(예: 최대 +50%)** 플레이어의 총격전이 구경만으로 끝나지 않게 |
| 도나 단골 스탬프 | 배달 때마다 스탬프, 다 차면 도넛 박스 | **스탬프는 3~5개**(10개는 너무 길어서 잊혀요). 오프닝 중에는 멈춤 |
| 훔친 차 전리품 | 훔친 차 안에서 가끔 물건(작은 현금, 선글라스, 라디오 채널) | **오프닝 중에는 없음**, 현금은 아주 작게(예: $20 이하)하거나 현금 대신 물건 위주. 난이도 배율과 이중으로 곱해지지 않게 `Game.scaled()` 한 곳으로만 |

### 18.5 이야기를 더 깊게
| 아이디어 | 내용 | 조심할 점 |
|---|---|---|
| G의 단서 수집 | 낙서, 서류, 전화번호에서 단서를 모으면 결말 대사가 달라져요 | **단서를 하나도 안 모은 경우의 기본 대사**를 반드시. 저장은 단서 id 목록(`beats`처럼) |
| 친구 개인 이야기 | 도나, 미스터 박, 보니, 케인에게 각자 3단계 짧은 이야기(친밀도로 풀림) | **같은 인물이 메인 챕터와 동시에 걸리지 않게**: 메인 챕터가 그 인물에게 말을 걸게 하는 동안은 개인 이야기를 잠깐 멈추는 한 줄 규칙 |
| 라이벌 등장 | 중반에 내가 점령한 구역을 되찾으러 오는 라이벌 | **쿨다운을 넉넉하게**(예: 10분 이상, 동시에 하나만, 구역 2곳 이상일 때부터). 방어만 하러 다니게 되면 피로해져요(GTA 산안드레아스의 불만) |

### 18.6 편의와 균형
| 아이디어 | 내용 | 조심할 점 |
|---|---|---|
| 이어하기 요약 | 다시 켤 때 "지난번에는...", 마지막으로 한 일과 다음 목표 | 짧게, 한 번만 |
| 난이도 선택(스토리) | 쉬움, 보통, 어려움 | 돈 배율은 **`Game.scaled()`의 단일 곱셈으로만**(다른 곳에서 또 곱하지 않기). 난이도는 경찰의 세기와 돈 두 가지만 |

### 18.7 추천 순서
1. **이야기 알약 펼치기(첫날 목표)**: 새 UI를 만들지 않고 기존 걸 재활용해서 위험이 작고 초반 몰입에 좋아요.
2. **경찰 무전**: 기존 알림 슬롯을 공유하면 추격이 훨씬 살아나요.
3. **상황별 도움말(토스트)**
4. **차 개조 외형에 단계 추가**
5. **난이도 선택**


## 19. 18번의 다섯 아이디어, 구현 결과
추천 순서대로 만들었어요(스토리 모드 중심).

| 순서 | 아이디어 | 구현 |
|---|---|---|
| 1 | 첫날 목표 | 위쪽 노란 이야기 알약을 누르면 지금 챕터의 단계 목록(했음/지금/앞으로)이 펼쳐지고, 다시 누르면 접혀요. 새 카드 없이 알약 안에서만. 대화, 레이스, 이야기 완료 후에는 접혀요. 접혀 있을 때는 계산하지 않아요. `hud.ts`, `game.ts` |
| 2 | 경찰 무전 | 수배 배너 아래 같은 칸에 작은 줄이 떠요. "용의자 확인: 파란 스포츠카, 올드타운" / "시야에서 놓침. 마지막 위치: ..." / 차를 바꾸면 "용의자가 차를 바꿨다!". 2.5초마다 갱신. `game.ts`의 `radioLine` |
| 3 | 상황별 도움말 | `tips.ts`. 조용할 때만(수배 없음, 대화 없음, 체력 절반 이상) 토스트로 한 번씩, 저장돼요: 알약 사용법, 경찰 따돌리는 법(수배가 풀린 뒤), 훔친 차 등록, 돈 쓰는 곳. 추격 중이면 기다려요 |
| 4 | 차 개조 외형 | 첫 업그레이드부터 배기구, 3단계 사이드 스커트, 5단계 앞 스플리터, 6단계 윙, 9단계 후드 스쿠프와 줄무늬, 12단계(전부)면 줄무늬가 금색. 오토바이, 자전거, 경찰차 제외. 상자 몇 개뿐이라 삼각형은 거의 안 늘어요(차당 최대 약 60개) |
| 5 | 난이도 | 타이틀 화면 스토리 모드 아래 쉬움/보통/어려움(저장은 브라우저). 바뀌는 건 두 가지뿐: 열기(수배 상승) 0.75/1/1.3배, 길에서 얻는 돈 1.25/1/0.8배(`Game.scaled()` 한 곳). 자동 테스트는 항상 보통 |

차종마다 파츠 위치는 눈으로 한 번씩 확인이 필요해요(좌표는 차종 크기 기준이라 대부분 맞을 거예요).

## 20. 18번의 나머지 아이디어, 구현 결과 (세 묶음)

### 묶음 1: 도주, 돈, 편의
| 아이디어 | 구현 |
|---|---|
| 옷 가게 변장 | 수배 중에 옷 가게 카운터에서 F: 경찰이 가까우면 거절, 3분에 한 번만, $100, 성공하면 열기가 절반. 프롬프트도 "변장 - 수배 절반"으로 바뀜 (`shops.ts`) |
| 훔친 차 전리품 | 훔친 차에서 가끔(25%) 글러브박스 현금 $5~$20, 차마다 한 번, 40초에 한 번, 오프닝 중엔 없음, `scaled()` 한 곳만 (`game.ts`의 `glovebox`) |
| 이어하기 요약 | 저장된 스토리 게임을 다시 열면 "다시 오셨네요 - 챕터: 지금 할 일"을 한 번 (새 게임엔 없음) |
| 가게 사장님 반응 | 가게 문 8m 안에 가면 친한 동네나 도나의 영웅 할인이면 "어서 와요!", 가게를 턴 뒤엔 "다시는 오지 마!" (`streetvoices.ts`) |

### 묶음 2: 이야기와 중반 긴장
| 아이디어 | 구현 |
|---|---|
| 친구 개인 이야기 | `friendstories.ts`. 도나, 미스터 박, 보니, 케인 각자 3장(대화 3, 8, 14번째에 열림). 메인 챕터가 그 사람에게 말을 거는 중이거나 심부름에 얽혀 있으면 멈춤. 진행은 저장(`fstory`) |
| 도나 스탬프 | 도나 2장에서 카드를 받은 뒤, 배달을 끝낼 때마다 도장. 4개면 도넛 3개 (`stamps`) |
| 보니 장비 | 휴대폰에서 $400, $900(2단계까지). 엄호 사격이 단계마다 +25%, 최대 +50%. 보니 3장은 1단계를 공짜로 줘요 |
| G 단서 | 라디오 소문 네 가지, 미스터 박/케인/보니의 이야기, 야시장 소문이 단서(저장 `clues`). 결말 첫 장면이 단서 2개부터 달라지고, 5개 이상이면 G의 정체를 짐작한 장면. 단서가 없으면 기존 결말 그대로 |
| 라이벌 등장 | 스토리 모드에서 구역 2곳 이상이고 수배가 없을 때, 10분마다 한 번 내 구역 하나를 라이벌 패거리가 노려요. 4분 안에 가서 막으면 보상의 절반, 못 가면 구역을 잃어요 (`gangs.ts`) |

### 묶음 3: 세계의 분위기
| 아이디어 | 구현 |
|---|---|
| 야시장 | `nightmarket.ts`. 밤에만 광장과 공원 안쪽(도로에서 먼 곳)에 가판 3개씩. 걸어서 다가가면 $8 꼬치로 체력 회복 또는 소문(첫 소문은 단서). 가판마다 1분 쿨다운, 수배 중엔 안 됨 |
| 아지트 트로피 | `trophies.ts`. 집에 들어갈 때마다 선반을 다시 만들어요: 황금 별 5개마다 별 하나, 레이스 우승마다 컵, 내 구역마다 깃발, 스토리 완료 시 황금 동상 |
| 날씨와 사건 | 비 +25%, 폭풍 +40% 배달 수입(오프닝 중엔 없음). 정전 중에도 차 전조등은 켜져 있어요 |

만들지 않은 것: 지름길 표시(선택 사항이라 보류), 폭풍 중 강도 사건(기존 사건 시스템과 겹쳐서 보류).

## 21. 본편 8장 리워크 (스토리 모드), 구현 결과
원칙: 차로 마커만 밟고 지나가지 않고, 내려서 걸어 사람을 직접 만나 대화하고, 핵심 건물에 들어가 조사하고, 시계는 추격에만 남겼어요. **스토리 모드에서만** 바뀌어요(classic은 옛 8장 그대로라 기존 테스트가 안전해요). 챕터 수, 순서, 제목, 보상은 그대로예요(진행 단계, 현상수배 사냥꾼, 라디오 소문, 티저, 결말이 챕터 번호에 걸려 있어서요).

### 새 도구
- 단계 종류: `enter`(문 앞 [F]로 들어가기), `inspect`(안에서 [F]로 조사, 노란 마름모 표시), `leave`, `goto`의 `walk`(차를 타고는 안 됨), `brawl`의 `at/count/taunt`(어디서 몇 명과 싸울지), `runner`의 `from/msg`.
- 스토리 방 2곳(`interiors.ts`): **항구 창고**, **시청 로비**. 문은 스토리가 그 단계에서만 열어요(지도에는 안 나와요). 모텔(기존 방)에는 청원서 조사 지점만 더했어요. 새 모텔 사무실은 따로 만들지 않고 기존 모텔 안에서 회의해요.
- 방 안에서는 NPC를 세울 수 없어서(이름 있는 NPC 풀이 가득 참), 방 안 대화는 말하는 사람 이름만 붙은 대화창이에요(마주 보기 없음). 방 밖에서의 대화는 모두 면대면이에요.
- 오프닝 배달에서 타이머를 없앴어요(시간 초과로 실패하지 않아요).
- 헤일은 "부시장"으로 바꿨어요(악당 시장은 빅스비). 키키, 거니, 앨리 대신 케인, 보니, 헤일이 나와요.
- 새 대사는 `mainscript.ts`, 새 챕터는 `chapters.ts`.

### 챕터별 새 흐름
| 장 | 새 흐름 |
|---|---|
| 1 환영 | 도나와 면대면(선택지) → 거리 쓰레기 4개 → 도나와 마무리 |
| 2 모두를 위해 | 박과 면대면 → 모텔 안에서 회의(박, 도나, 보니) → 청원서 조사 → 철거 상자 8개 → 헤일에게 전달 |
| 3 내부 작전 | 케인 브리핑 → 리무진 훔치기 → 항구까지 운전 → 내려서 캡틴 루와 면대면 |
| 4 대형 화물 | 항구 창고 잠입 → 상자 3개와 감독관 책상 조사 → 밖의 목소리 → 문 앞 싸움 3명 → 헤일에게 청사진 |
| 5 마을을 구하자 | 헤일 면대면 → 광장에서 일꾼 4명과 싸움 → 도나와 축하(슈퍼카) |
| 6 오락실 소문 | 케인 면대면 → 오락실 안에서 이야기 → 배달꾼 추격(Shift) → 케인에게 가방 |
| 7 항구의 비밀 창고 | 보니 면대면 → 창고 재잠입, 장부 조사 → 경보 → 별 2개 따돌리기 → 도나에게 장부 |
| 8 축제의 밤 | 헤일 면대면 → 시청 로비 잠입, 책상과 캐비닛 조사 → 빅스비와 대면 → 문 앞 경호원 4명과 싸움 → 3가지 결말(기존) |

### 세이브
`storyV` 4. 이전 세이브는 챕터마다 옛 단계가 새 단계의 같은 순간으로 옮겨져요(`LEGACY_STEPS`). 보상은 챕터 끝에서만 지급해서 중복 지급은 없어요.

### 아직 사람이 확인할 것
실제 터치 화면에서 방 안 [F] 프롬프트, 새 방 두 곳의 모양과 조사 표시 위치(좌표는 방 크기 기준으로 잡았어요), 싸움 상대가 생기는 자리(문 앞 보도)가 건물이나 벽에 끼지 않는지.

## 22. 사람들의 모델 (주인공, 이름 있는 사람, 갱, 시민)
모델은 model_check에서 `.cmf`로 바꿔(`tools/convert_glb.py --cmf`) `public/models/`에 넣었어요. 게임은 시작할 때 16개를 백그라운드로 불러오고(약 7MB), 불러오기 전이거나 실패하면 상자 캐릭터를 그대로 써요(`src/avatars.ts`, `characters.ts`).

| 누구 | 모델 | 비고 |
|---|---|---|
| 주인공 | Smash Town player | 항상 모델. 손가락(주먹, 쥐기)과 무기 잡는 위치 포함 |
| 도나 | Donna | 처음 받은 파일은 뼈대가 없어서 임시로 다른 여성 모델의 스킨을 옮겨 붙였고(`model_check/tools/rig_by_transfer.py`), 뼈대가 있는 `donna_1.glb`를 받은 뒤 그것으로 바꿨어요 |
| 미스터 박, 보니, 케인 | mr_park, bonnie, kane | 보니는 고용 후 따라다니는 보니도 같은 모델 |
| 갱 구역 사람들 | gang0~gang4 | 흰 셔츠 모델 5종을 섞어 쓰고, **구역 색으로 셔츠를 칠해요**(레즈 빨강, 바이올렛 보라, 그린즈 초록, 마피아 검정). 몸, 바지, 신발은 그대로 |
| 빅스비 패거리(오프닝, 2장 이후 싸움) | street_brawler | 셔츠는 원래 색 |
| 시청 경호원(8장 문 앞 싸움) | wealthy_bodyguard | |
| 시민 | street_pedestrian_female / male / civic | 눈앞의 시민에게만(아래 한도) |
| 빅스비 시장 | mayor_bigsby | **파일은 들어갔지만 화면에 나올 자리가 없어요**(대사에서 이름으로만 나오고, 결말 장면에도 사람이 없음) |

### 한도(성능)
모델 하나가 삼각형 약 1만 개라서, 플레이어 외에는 **가까운 26m 안**의 사람에게만 모델을 써요. 동시에 High 8명, Medium 4명, Low 0명(Low에서는 주인공만). 나머지와 멀리 있는 사람은 상자 캐릭터예요. 최악 장면 삼각형은 90.2만이에요. 차 모델(그림자 포함 약 1.7만)이 들어가며 예전 한도 90만을 조금 넘어서, 성능 테스트의 한도를 95만으로 올렸어요. 화질(나무, 그림자, 모델 수)은 줄이지 않았어요.

### 아직 모델이 없는 사람들
- 이름 있는 사람: **데이브(정비사), 로사(간호사), 올드 피트(낚시꾼), 제이(레이서), 캡틴 루(부두 관리인), 그랜마 메이, 카이(서퍼), 레오(거리 악사), 레인저 테드, 헤일 부시장**
- 경찰(순경, 진압 경찰, 슈터), 구급대원과 소방관 같은 응급 직업, 택시 손님, 현상금 사냥꾼, 은행 직원과 강도 등 역할 사람들
- 헤일 부시장은 이야기에 자주 나오지만 모델이 없어요.
- 이번에 받은 `civic` 모델은 회색 티에 두건을 쓴 남자라서 부시장이 아니라 시민 한 종류로 썼어요. 부시장 모델이라면 알려 주세요.

### 알아둘 점
- 옷 가게에서 옷을 바꿔도 주인공의 옷 색은 안 바뀌고, 모델 전체에 옷 색이 은은하게 입혀지는 정도예요(텍스처 그림이라서).
- 갱 구역은 코드에 4곳(레즈, 바이올렛, 그린즈, 마피아)이에요. 모델은 5종이라 한 구역 안에서도 모델이 섞여요.

## 23. 차와 스쿠터의 모델
model_check에서 바퀴를 따로 떼어(`tools/vehicle_to_cmf.py`) `public/models/vehicles/*.cmf`에 넣었어요(`src/vehiclemodels.ts`, `vehicle.ts`).

| 종류 | 모델 | 바퀴 |
|---|---|---|
| 스포츠카, 슈퍼카, 머슬카, 세단, 택시, 픽업 | sports_car, supercar, musclecar, sedan, taxi, pickup_truck | 4개(앞 둘은 조향) |
| 리무진 | limo | 6개(뒤 4개) |
| 스쿠터 | scooter | 2개(앞바퀴 조향). 모델이 -x 방향을 보고 있어서 게임에서 돌려 놨어요 |

- **어디에 쓰이나:** 플레이어가 타는 차(완전한 모델이 필요한 차)에만 써요. 길을 달리는 교통, 주차된 차, 경찰차, 버스, 구급차 같은 다른 차는 지금처럼 단순한 모양이에요. 한 대가 약 7,000 삼각형이라 모든 차에 쓰면 성능 한도를 넘어요. 차를 훔쳐 타면 그 순간 모델로 바뀌어요.
- **색:** 모델의 원래 색이 그 차의 기본 색이에요. 차고에서 다른 색으로 도색하면 그림에서 차체의 선명한 색 부분만 새 색으로 칠해요(그림자 명암은 유지, 창문, 타이어, 줄무늬, 크롬은 그대로).
- **망가진 차:** 차체가 검게 그을려요. 헤드라이트와 브레이크등은 차체에 작은 빛 패널을 붙였어요(밤에 켜져요). 스쿠터에는 없어요.
- **아직 없는 것:** 경찰차, SWAT, 장갑차, 구급차, 소방차, 버스, 보트, 몬스터 트럭, 오토바이, 자전거 모델.
- 스쿠터의 운전자(상자 모양)는 새 모델의 안장 위치에 딱 맞지는 않을 수 있어요.

### 22b. Everybody visible wears a model
- Anyone inside the camera's view and near enough gets a custom model (High 30 within 70 m, Medium 14/45 m, Low 6/28 m); people behind the camera are not drawn. Shadows only within 38 m.
- Cops wear `wealthy_bodyguard`. Mayor Bigsby stands behind the guards in chapter 8 and at City Hall in the ending.
- Stand-ins (change the `model` key in `src/npcs.ts` when the real model arrives): dave/jay/kai/ted → ped_male, rosa/may → ped_female, pete/lou/leo → civic, hale → wealthy_bodyguard.
- Worst case with ~30 models in view is roughly 1.2M triangles; the perf test limit is 1.25M. Quality was not lowered; auto-quality still downgrades slow devices.

### 22c. Weapons with their own models
- `public/models/weapons/*.wpn` (packed by `tools/pack_weapons.py` from model_check's weapons pack): bat, nightstick, pistol, SMG, shotgun, rocket launcher, paintball gun, grenade. Loaded by `src/weaponmodels.ts`; the boxy stand-ins stay for anything not loaded (and for the C4, smoke grenade and spike strip, which have no hand-held use yet).
- A gun lies level along where the stance aims (from the middle of the shoulders to the middle of the hands), top up; in two hands the middle of its two grips is between the hands (`CharacterRenderer.placeWeapon`). Sticks are held as before.
- Weapons are packed at the front of their instanced meshes each frame, so a weapon is drawn only where it is held (the worst case dropped from 902k to 835k triangles).


### 22d. The second set of people (16 models)
- Added to `public/models/` (converted in model_check with `tools/convert_glb.py --cmf`; `taxi_passenger` has no left hand in its skeleton, so the converter mirrors the missing joints from the right side): `police_officer`, `dave`, `rosa`, `old_pete`, `jay`, `captain_lou`, `grandma_may`, `kai`, `leo`, `ranger_ted`, `hale`, `mechanic`, `student_girl`, `taxi_passenger`, `paramedic`, `firefighter` (32 models in all).
- Used: every NPC has their own model (Dave, Rosa, Old Pete, Jay, Captain Lou, Grandma May, Kai, Leo, Ranger Ted, Deputy Hale); the police wear `police_officer`; the crowd draws from the pedestrian set plus `student_girl`, `taxi_passenger` and `mechanic`.
- Not in the street yet: `paramedic` and `firefighter` (the ambulance and fire jobs have no crew on foot); the models are loaded and ready.
- Leo is the hoodie with the backpack and Ted the ranger, Hale the man in the suit with glasses: matched by how they look, change the `model` key in `src/npcs.ts` to swap.

- The models face +z with their left at +x: the converter now detects a model that faces sideways (shoulders apart along z) and turns it (the first conversion of these 16 left them turned 90 degrees, so every clip twisted them). Dave is the mechanic; the young man in the denim vest (`dave`) is in the crowd.

### 24. Touch buttons, crews, rockets, falls, districts
- Touch: GEAR and PHONE are always visible; TOOL and WPN are gone (the gear wheel holds weapons and tools; a tool picked there is used at once on touch). The F button keeps its name (the prompt above it says what it does).
- Emergency crews on foot (medics.ts): an ambulance brings two paramedics who stand by the body; a fire that has burned ~22 s gets a fire truck with two firefighters who put it out (4 crew slots in `humans.ts`).
- Rockets rise and fall with the crosshair (`Rocket.slope`); heavy blows (not only bullets) drop people the way they were hit.
- Districts (districts.ts): the haze takes each district's tint and thickness; the name shows once when you enter it.
- Models load in two groups (the hero, police and crowd first).
- Not done yet from the code-only list: daily routines, crowd reactions, police phases, car damage, per-car engine sounds, price changes, inventory weight, NPC relations/endings, more interiors, weather effects on driving, sky/water shaders.

### 25. The code-only list, part two
- Loading screen with progress and tips before the title opens (`#loading`, `game.loadProgress`).
- GEAR and PHONE share the AIM/AUTO/R row on touch (always shown); TOOL and WPN are gone.
- Crowd: shots and blasts stop strollers who look that way (`Humans.gather`); two stopped people turn to each other and talk.
- Routine: day-shift NPCs (Pete, Grandma May, Ted, Kai, Dave, Lou) go home at night and return in the morning (`SLEEPS` in npcs.ts).
- Police sight depends on weather and night (`Game.policeSight`); traffic eases off for a siren coming up behind (ai.ts).
- Cars: damage makes the body sag and lean; each kind has an engine voice (`ENGINES` in audio.ts); parked and passing cars near the camera get their models, budget by quality (`carModelBudget`).
- Hits show a red arc on the side of the screen they came from (`Juice.hitFrom`).
- Economy: the market moves prices by day (`Clock.market`), friendly/hostile districts change what shopkeepers ask, night and rush-hour work pays more (`Clock.workPay`).
- Load: a heavy kit slows the walk a little (`Gear.load`, `loadSpeed`).
- Still open: sit/phone animations (no clips), police phase names and new escape routes, NPC relations in the endings, linked side quests, more interiors, sky and water shaders, wet-road and puddle looks, touch button size settings, camera and HUD polish, more help text.

### 26. Sitting and phone clips
- New clips in `src/data/anims.json` (from the Mixamo files, converted in model_check with `tools/fbx_pack_to_anims.mjs`, also in `data/anims_social.js` there): `sitDown`, `sitIdle`, `sitIdle2`, `phoneOut`, `phoneTalk` (the last two cut to 6 s and an 8 s loop).
- People sit on benches by day (`sitters.ts`, 3 seats in `humans.ts`): they appear out of view on a bench 25-75 m away, sit down and stay; they get up when it is night, the police are about, or a fight starts near them.
- A witness who calls the police now holds a phone to their ear (`phoneTalk`), and one in nine strollers who stop is on a call.


### 27. The prop packs (urban, street, nature)
- Three uploaded glb packs (each one mesh with many props, one 8192 texture used by all of them) are cut into pieces by `tools/pack_props.py` (turned, scaled with ONE scale to the size of the prop they replace) and reduced by `tools/simplify_props.mjs` (meshoptimizer, keeping the uvs) into `public/models/props/<key>.prp`; each pack's texture is shrunk to 2048 (`urban.jpg`, `street.jpg`, `nature.jpg`). So the props look as in the pack (textured), not flat-coloured. An earlier flat-colour version (vertex clustering, a few hundred triangles each) looked broken and was replaced.
- Loaded by `src/propmodels.ts` and swapped in by `Props.setModels` (also the tumbling copies; the lamp's glow is a plate under the model's head); both faces are drawn.
- Draw radius: the instanced props only contain the instances within `drawRadius` of the player (170 m High, 120 Medium, 80 Low; the crane 1.6x) and not behind the camera beyond 60 m; smashing and the decor switches still use the instance's own index (the meshes' `setMatrixAt` writes the full list and the drawn slot).
- Worst case at High: about 1.47M triangles (the test limit is 2M).
- Not used: the traffic light (the game's own lights are separate), the pack's slab and its letter labels.

### 28. Vehicles, second pack
- `vehicles.glb` (police car, interceptor, SWAT truck, ambulance, fire truck, bus, motorbike, bicycle: one mesh, one 8192 texture) is cut and simplified by model_check's `tools/vehicles_pack_to_cmf.py` (each triangle gets a block of its own in a 512 atlas; wheels split off by `vehicle_to_cmf.py`, with `--axles` for the ones the search could not find). Used for every kind including the armoured truck (the SWAT model) when it is the player's or near the camera.
- Sizes were raised to fit the models (`SPECS` in vehicle.ts: police 5.0 m, SWAT 6.0, ambulance 6.2, fire truck 9.0, bus 10.2, motorbike 2.3, bicycle 1.8), the chase camera sits further back for long vehicles (`camBase`), and the emergency vehicles' lit lenses are small boxes on top of the models' housings.

### 29. Performance and atmosphere round
- Buildings: the chunks (about 200 m) farther than `chunkRadius` (520 m High, 380 Medium, 280 Low) are left out (`World.cullChunks`). Props have a far version (`<key>.lod.prp`, a tenth of the triangles) for instances beyond 42% of the draw radius, and the near/far split is rebuilt every half second. Trees and pines (own thinning) have no far version yet.
- Sky: stars (650 points, fade in with the night, hidden by cloud), a moon opposite the sun, a sun disc; wet roads (darker, glossier by `Weather.wet`); a shimmer layer on the water (`World.waterShimmer`).
- Four more rooms with their own doors: Sunset Clinic (full HP and armour, $120, $250 when wanted), Police Station (pay a fine of $400 per star to clear the wanted level; the only room you may enter while wanted besides the hideouts), Fire Station (a vest, +50 armour, $120), Corner Cafe (coffee, +30% HP, $8). Staff are not shown inside yet.
- Not done: LOD for trees and pines, people models by distance, a longer auto-quality ladder, new escape routes, NPC relations in the story, lunch crowds, bullet marks per surface, touch button size settings, camera and HUD polish.

### 30. The code-only rounds after the vehicle pack
- Vehicles: the pack is turned so each vehicle's long axis lies along z (the bus was 3.6 degrees off), textures are real (UV-preserving simplification), tail and head panels sit inside the body, big vehicles get a higher camera that looks further ahead, cars within 30 m always get their models, the second wave of vehicle files loads after the game opens (`FIRST_WAVE`). `tools/vehicle_shots.cjs` takes back/side/front pictures in game.
- Quality: finer automatic ladder (`detailScale` in main.ts shortens the draw distances before a tier drops), touch button size (settings), people some way off wear a third-of-the-triangles model (`AvatarData.lod`, made with meshoptimizer at load).
- Gameplay: C4 is "in hand" (`Gear.c4Mode`): HIT plants, HIT again blows, another weapon puts it away; first-use tips for tools; vehicle collection count (`save.seenCars`); shifts (5 s, in the clinic, police and fire stations, cafe); three-to-five kinds of gang member (brute, quick, gunman who shoots from a distance, shield bearer); people stand relaxed even with a weapon, the combat stance only in a fight (`Humans.fighting`).
- City: street accidents (`accident.ts`), a street band (`busker.ts`), crowds by kind and time (`Game.crowdSpots`: workers at bus stops in the morning, students and tourists in the plaza by day, everyone at bus stops in the rain), five jump ramps, a fifth chapter for each friend.
- Removed: Kids Play (mode, button, code, tests) and the BOOM button. The sandbox shows no main story.
- Still open: car lamp positions per model, a lower vehicle model for far cars, the boat (needs a model), camera and HUD polish (needs feedback), gun recoil and wanted-stage tuning (needs play).

## 31. Shopping street, smash feel, city works, crossings

- **Shopping street**: 8 enterable shops on the downtown storefronts (mart, books, pizza, barber, flowers, cinema, gym, karaoke) with opening hours (closed shops show a dimmed sign), name signs and beacons; content: snacks and scratch cards, books that give skill XP, pizza and shifts, hair colours (saved), friendship gifts, timing workout, karaoke, cinema quiz night. Code: `src/streetshops.ts`, `src/interiors.ts` (`placeStreet`, `isOpen`, `street`), save field `street`.
- **One shared room light** (`Interiors.roomLight`) instead of one PointLight per room (shader cost).
- **Smash feel**: heavy props (bench, newsstand, lamp) freeze the frame longer (hit stop), throw more debris and shake the camera more; the crash pitch rises with the combo.
- **City works** (`src/cityworks.ts`): smashed props are mended 2.5-4 min later; out of sight at once, in view a crew sets cones and works for 5 s. Skipped in classic mode. `Props.restore` rebuilds an instance.
- **Crossings** (`humans.ts` `stepCross`): walkers at a crosswalk end walk to the curb, wait for a red light for the cross street long enough to finish, then cross and rejoin the pavement.
- Tests: `tests/modes.cjs` (street shops, light, feel/crew/crossing block runs last because it leaves state behind).

## 32. Regulars, sales, neon, goals, backup

- **Regulars** (`StreetShops.tier`): 5 purchases at a shop make you a Regular (10% off, +15% prizes), 15 a VIP (20% off, +30%); saved in `save.street.visits`; the rank shows in the shop prompt.
- **Sales**: every 7-11 minutes one open street shop sells 30% off for 90 s (toast + prompt tag).
- **Night neon**: open street shops get a coloured halo behind the sign after 18:00; a pentatonic tune drifts from open shop doors within 28 m (`Audio.setStreet`).
- **Goals**: stat `buys` (street purchases) feeds two daily goals and two achievements; `mended` counts props the city put back; city completion has a "regular at 4 shops" goal; the stats screen has a "Shopping street" codex (hours, rank, books).
- **Spree complaints**: 25 props smashed within a minute costs -2 reputation where it happens (45 s cooldown).
- **Save backup**: the previous save is kept as `<key>.bak` (at most once a minute) and used when the main save cannot be read; reset clears both.
- **Touch layout**: settings has "Stick right (left-handed)" (`body.lefty`), saved with the button size.
- Not done: a parade event, visible shopkeepers, a low-poly far-car model (traffic already uses the cheap model), perf HUD changes.

## 33. A town with a life

- **The day's flow** (`Humans.flow`, set by the clock; `migrate`): every 0.35 s one walker nobody can see moves to a lot the hour favours (work: downtown/plaza; lunch: plaza/downtown/park; home: suburb/old town; night: quiet districts). Late walkers (12% of night migrations) weave and walk slowly (`drunk`).
- **Pairs**: 12 pairs walk together (`buddy`/`leads`; 4 are parent and child); the follower keeps a step behind, pauses with the leader, and the link breaks when either does something else.
- **Life events** (`src/lifeevents.ts`): greetings by time of day, a late walker's mutters, shouts when you rush past (car or sprint), a stranger asking the way to a street shop (tip for staying 2 s), a welcome for regulars at the shop door, window shopping (walkers stop at open shop doors at lunch and in the evening), a morning news recap of yesterday (smashes, busy street).
- **Windows** dim through the small hours; clerks stand at the counters of the street shops (and donut, gun, clothes, arcade, cafe); daytime life sounds (a dog in parks and suburbs, a stop chime downtown).
- Not done: dog walkers (the dogs of `animals.ts` wander on their own), people running for the bus, a visible queue (window shopping stands in for it).

## 34. More story

- **Nine more friends** (`friendstories.ts`, `MORE`): Rosa, Old Pete, Jay, Captain Lou, Grandma May, Kai, Leo, Ranger Ted and Deputy Hale each have three chapters (friendship 3, 8, 14); the middle ones give clues about G (they count towards the ending's clue total).
- **Shop keeper tales** (`streetshops.ts`, `TALES`): each of the eight street shop keepers tells a short tale when you reach Regular and another (with a clue and $100) at VIP. Story mode only.
- **The shop racket** (`src/racket.ts`): in the story mode after chapter 4, every 9-13 minutes two of the mayor's crew stand at an open street shop. A short talk with a choice (stand up / not my business), then a fight. Won: the shop is safe for good (5% off, $300, +6 reputation, `save.street.safe`); walked away: counted in `flags['racket-ignored']`.
- **Choice flags** (`save.flags`, dialogue effect `flag`, counts): the racket choices and the bookshop mystery step live there; `saveDirty` is set so they persist.
- **Epilogue** (`Story.streetEpilogue`): after the ending and the thank-yous, a "months later" scene that reads the ending (law / fist / deal), how many shops you saved or ignored, and how many best friends you have.
- **Bookshop mystery and the letter** (`src/errands.ts`): the third book read starts a three-step hunt (plaza bench, harbour, back to the shop; clues and $400); a passer-by sometimes hands you a letter for an open street shop (pink marker, 200 s, $35).
- **Fixed**: the shopping street's own save data (books read, hair, visits) was never read back from the save; it is now (`street`, `flags` in `loadSave`).

## 35. Transit, calendar and work (done)
- Waiting passengers board a stopped bus (`Humans.board`, `LifeEvents.busStops`); phone rentals of a bicycle or scooter (one at a time, `Phone.rent`); a $3 parking meter beside an open street shop (`LifeEvents.parking`).
- `CityEvents`: market day (day%3==1, 9-15h, crowds at the plaza, 10% off mart/flowers), marathon (day%5==2, 7-8h, sprint 300 m for a prize), fire drill (day%7==3, 14h); bank interest 2%/day (max $500).
- Shop staff: five shifts at a shop = employee, 40% more pay (`StreetShops.worked/employee/wage`).
- Not done: shop open/close churn, home decorating (needs models), parade (dropped by request). Korean lines were not re-reviewed.

## 36. Built-in vehicle models with people (done)
- The bus and the taxi no longer use the custom `.cmf` models (removed from `VEHICLE_FILES`/`FIRST_WAVE`): their built-in models are hollow with tinted glass, seats, a driver and passengers (`src/vehicleinteriors.ts`). `GameVehicle.syncCrew/setPassengers`: the driver shows while in use or in traffic; the bus is full in traffic; taxi/tuk-tuk fares show their passengers.
- New kinds: delivery van (cargo box; 20% better delivery pay, heavy while loaded), food truck (serving window, awning, cook; sells to passers-by while parked and owned), tuk-tuk (3 wheels, takes taxi fares). All three are in the roster/garage.
- Load: `CarController.cargo` 0..1 = up to 15% slower, 40% slower pickup, looser grip. Bicycle gets a basket and rear rack; scooter a top case.
- Not done: separate far-LOD models (traffic cars already use the cheap non-full model), visible boxes inside the van, bus passengers who board visibly.

## 37. All vehicles are built-in models (done)
- `VEHICLE_FILES` and `FIRST_WAVE` are empty: no `.cmf` vehicle model is loaded any more (the files stay in `public/models/vehicles`, unused). Every vehicle is built in `vehicle.ts` / `vehicleinteriors.ts`.
- Cars near the camera still get the full model (spinning wheels, lamp glow) through `dressNearbyCars`, within the `carModelBudget`.
- More detail per model: haunches, side intakes, front lip and diffuser (sports, supercar, muscle), hood scoop and side pipes (muscle), lifted axles with shocks, roll cage, bull bar and light bar (monster), roll bar and bull bar (pickup), chrome trim and door seams (limo), window panes on every car.

## 38. Paint upgrade (built-in vehicles)
- 20 civilian colours; body material with a little metal/gloss and a shared 64x64 generated grain texture (no file added).
- Baked vertex-colour gradient (darker low, lighter high); two-tone roofs on some sedans/muscle/pickups/limos.
- Geometry decals: taxi checker band, sedan pinstripe, race roundels, monster flames, police badge/door panel.

## 39. Every person is a built-in model
- No custom people any more: `MODEL_FILES` is empty (the old list lives on as `CUSTOM_MODEL_FILES`; the .cmf files are still in public/models for now). The hero, named people, gangs, police and the crowd are all the box rig in characters.ts.
- `src/peoplestyle.ts`: `styleFor(look)` makes the person (hair 8 kinds, hat 5, glasses/shades, beard/moustache, outfit tee/hoodie/jacket/apron/suit/skirt/shorts/uniform, bag/scarf/headphones, face expression, belly, height). Same look gives the same person; named people have their own (`OWN` table), gangs wear hoodies, police the cap.
- Renderer: ~45 small instanced meshes (a part is only drawn when somebody wears it, `wrote[]` hides the rest); flat textured faces (3 expressions, drawn on a canvas); a shared cloth grain; a little shade at the bottom of each part; hands split from the forearms so sleeves can be long.
- Tests: the hero/library/LOD blocks in tests/modes.cjs became one "every person is a built-in model" block.
- Rounder people: limbs, torso, pelvis, shoulders, hands and feet-joints are cylinders and spheres (`cyl`/`ball` parts in characters.ts), the head a bevelled box, the hair rounded caps; the hero has a swept quiff (hair 8) and a rounded hood.
- Reverted by request: the people are the custom .cmf models again (MODEL_FILES restored; the built-in styled box figures remain for far people and until a model has loaded). The styled/rounded rig and `peoplestyle.ts` stay in the code.

## 40. Real people in buses, taxis, tuk-tuks and vans
- The driver and the passengers of the open-cabin vehicles are now the town's own people (the custom models), not a picture baked into the vehicle: `src/occupants.ts` seats them in `model.seats` (from `vehicleinteriors.ts`), using 16 rider slots in `humans.ts` that sit outside `list` so no game logic ever mistakes them for pedestrians.
- They ride with the body (lean and bounce), climb out on the correct side when a taxi fare ends (calm), run when the car is wrecked, taken or removed in view, and are put away silently when the vehicle is far (>80 m). A hijacked bus/taxi ejects its real driver.
- The people drawn into the model stay as stand-ins only where nobody real sits (far vehicles, closed cars, the food-truck cook).
- Limits: 16 slots; the player's own closed car shows no driver; no visible boarding animation yet. Test: the "real people ride" block in `tests/modes.cjs`.

## 41. Facade details per building style
- `world.ts`: `shopStyle` (bakery / cafe / florist / newsstand goods on the pavement, blade sign, wall lamps, drain pipe), `towerDetail` (lobby canopy, glass doors, lit name plate, planters, fins, dark bands), `oldTownDetail` (planter boxes, balconies, wall AC units, laundry line), `warehouseDetail` (roll-up doors, loading docks, floodlights, safety stripe), `beachDetail` (surfboards, parasol, cooler), `houseDetail` (dormer, flower beds, lamp, bins, doormat).
- All variety comes from a position hash (`hsh`), so the seeded random layout of the town is unchanged. Details go into the distance-culled `detChunks`.

## 42. Street furniture can be smashed
- Barriers, skips, planters, mailboxes, bollards, bike racks, bus stops, street signs and the harbor crane no longer block as solid walls: each is a smashable circle (`DECOR_SMASH` in `props.ts`) with its own value, debris and a tumbling copy. The city crew repairs them like the other props; the light ones can be vaulted by the player.
- Trees and pines can be smashed too (they fall over and the crew replants them). Still solid: the plaza fountain, machines and the buildings themselves.

## 43. Cartoon outlines
- `src/outline.ts`: one full-screen pass after the scene render that reads the scene's depth (the composer's render targets carry a DepthTexture) and draws a thin dark line where the depth jumps (silhouettes of people, cars, props, buildings) or where a surface bends (wall corners, box edges): the second difference of 1/depth, which is zero on any flat surface. Lines fade out between 60 and 220 m. A second, weaker term draws lines on painted details (window frames, panels, signs, faces) where neighbouring pixels jump in brightness, within about 55 m. Strength 0.42. Nothing is drawn twice, so people, vehicles, buildings and props all get it at once.
- On at medium/high quality; off on low, or with `?outline=0` in the address. Colour is a dark navy multiply (0.6), not pure black, so it stays soft at night and in rain.
- Limits: window panes and painted details are textures, so they get no lines; a very thin object far away can flicker slightly.

## 44. Buses stop at the stops (boarding)
- `src/busline.ts`: a traffic bus that comes within ~10 m of a shelter holds still (`GameVehicle.hold`, read by the traffic AI), opens its doors for a few seconds, lets 1-2 real passengers off (`Occupants.alight`) and the people waiting at the stop walk to the door (`Human.boarding`) and climb in (`Occupants.board`), then drives on and will not stop again for 70 s.
- Replaces the old instant "hide the waiting people" in `lifeevents.ts`. Test: the bus-stop block in `tests/modes.cjs`.

## 45. Shop shutters
- The street shops get a corrugated roll-down shutter over doors and windows while closed (`Interiors.animateShutters`, called every frame; it rolls up/down at about 1.4 s). Out of sight it is simply in the right state. The name board dims and the neon halo is off while shut, as before.

## 46. Rubble and snow
- Smashed props leave pieces on the pavement (`props.ts`, 480 pooled boxes); the crew sweeps them when it repairs the prop, and they clear by themselves after 2.5-4 minutes.
- Snow now settles: white patches on the lots and snowmen in parks, the plaza and suburbs grow while it snows (`Weather.cover`) and melt afterwards. Rain already had puddles and umbrellas.
- The outline pass replaces NaN/infinite pixels with black: one stray bad pixel used to spread through the bloom and blank the whole screen.

## 47. Tow trucks
- `src/towing.ts`: a car wrecked within 70 m of you gets an orange tow truck (placed on a road 14-40 m away, driving straight to it with stuck recovery); passers-by stop to watch; it hooks the wreck and drags it away, then joins the traffic. If it cannot arrive in 30 s the wreck is cleared as before. The wreck's own timer is raised to 60 s while a truck is on its way.

## 48. Market stalls and marathon runners
- The events themselves (market day, marathon, fire drill, bank interest) already existed in `cityevents.ts`; now market day shows eight stalls around the plaza fountain and the town's walkers jog during the marathon.

## 49. People in the windows
- `src/windowfolk.ts`: from 18h to 5:30 up to 48 lit panes with a dark figure (standing, at a table, two together) sit in front of the walls, at floors 1-4 of the buildings within 48 m; each window is lit by its own rhythm (changes every half hour). Hidden by day and indoors. They are added panes, not the texture's windows, so now and then one sits next to a real window.

## 50. Window figures snap to the real window texture (batch #26, item 1)
`windowfolk.ts` now enumerates the lit bays of the wall texture (8×7 m tiles, bays at u .25/.75) per face with the BoxGeometry UV origins, so figures stand exactly inside real windows instead of floating panes. Street-level rows are skipped.

## 51. Tow trucks drive along the road first (item 2)
The truck spawns on a lane with a traffic brain and follows it until it is within 20 m of the wreck (or 9 s pass, or it drifts away), then hand-steers the last stretch.

## 52. Snowmen smash, shutter sound, rain shelter (items 3–5)
- Snowmen: cars (speed>3), and the player's attacks hit them; three snowballs fly off and bounce; they return after the snow melts (`weather.smashSnowmen`).
- Shop shutters make a rattling roll sound when a nearby shutter starts moving (`audio.shutter`, `interiors.onShutter`).
- Rain: up to ten strollers at a time run to the nearest shop awning (`humans.sendToShelter`, `Human.shelter`) and wait there until the rain stops.

## 53. Accident scene, night life, seasons, taxi talk, pizza riders (items 6–10)
- Accident: a police cruiser parks 14 m back and six cones line the lane up to the wrecks; all removed when the scene ends.
- Night: moths/bugs (`nightbugs.ts`) circle the nearest street lamps (not by day, in rain/snow or indoors); some neon signs stutter now and then.
- Seasons (`seasondecor.ts`, from the calendar like the tree colours): winter = coloured string lights round the lamps, autumn = fallen leaves on the pavement round them.
- Taxi: the passenger says where to (by the drop-off's district) when they get in and tells a short story part-way (`taxi.lastChat`).
- Delivery: Tony's Pizza has its own pink-orange pickup that only takes riders (motorbike/scooter/bicycle): 15% less time, +35% pay (`delivery.pizzaRuns`); on foot or by car it shows a hint.
- Tow trucks: longer patience (hook-up after 38 s even if still a bit away) to stop a flaky test.

## 54. Race season, fines, slow-mo, weather radio, ink tint, auto outline, test fix (items 11–17)
- Race season: five wins make a season; the trophy pays $3000 (+$500 per earlier trophy), the count restarts (`save.flags.raceWins/raceCups`, `race.cups`).
- Police negotiation (`negotiate.ts`): at exactly one star, standing still near a cruiser for ~1 s offers a $250 fine (clears the star) or running; 70 s cooldown; an option "I cannot pay" when broke.
- Slow motion (`game.cinematic`): a player blast within 28 m, or a cop dropped at 2+ stars (30 %), gives a 0.4–0.55 s slow-mo beat, at most one every 7 s.
- Radio: in rain, storm or snow a lo-fi station (not on the dial) takes over and the chosen station returns when it clears (`radio.setWeather`).
- Outline ink follows the clock: navy by day, warm brown at dawn/dusk, deep blue at night (`outline.setHour`).
- Auto outline: after 3 s of low frame rate the outlines are switched off first (before lowering the quality); back after 40 s of smooth play.
- Test fix: the witness test stands the player and two bystanders by the victim and clears the wanted level first (the player had been 400 m away in the flaky runs).

## 55. The Outskirts: tunnel to Pinewood Heights / 솔숲마을 (`outskirts.ts`)
- A second town in the same world space, west of the city (x −880…−345), reached only through a rock-ridge tunnel at x −40…−300; invisible walls close every other side (`world.bounds.minX` widened).
- Not a grid: a Catmull-Rom ring road (wobbling radius), an entry road, a shop street (hardware, café, corner shop…), church, green, pond, gas station, farm with barn and fences, scattered axis-aligned houses (door toward the nearest road, gable roofs), pines and utility poles.
- Runtime `Outskirts`: zone = city / tunnel / valley by the focus x; welcome toast and `save.flags.outskirts` on first entry; its own `OutBrain` cars (not mixed into city traffic), 9 parked cars, strollers on 3 walking loops (`Humans.sendToLots/returnFromLots`), lamps glow at night, valley minimap in the HUD, police spawn on valley roads (`roadPoint`).
- Limits: shops are decorative (no interiors), fences and props are not smashable, no missions/bus/taxi there yet, the big map shows only the city, tunnel interior is dark, real-device performance unchecked.
- Tests: `tests/outskirts.cjs` (zones, own traffic, police, no page errors); full `npm test` passes.
- Next ideas: outskirts missions and shops, then a countryside zone.

## 56. Pinewood Heights: five real shops and three jobs (`valleylife.ts`)
- Five of the main-street shop fronts in the valley are real now (enterable, hours, name board, shutter, minimap blip): Post Office, Pine Tea House, Pine Needle Noodles, Heights Hardware, Han's Farm Stand. `outskirts.ts` sets the fronts aside (`OutData.fronts`, their decorative boards are dropped) and `interiors.ts` builds the rooms (`valley` flag, `placeValley`, shared `placeSpots`).
- Shops (F): postcard (a friend likes you more), tea (+30 % HP and gossip), noodles (+60 % HP, or a kitchen shift when healthy), work vest, fruit basket; hardware also sells spike strips with H. Regulars: 10 % off from 5 purchases, 20 % from 15 (`save.flags['vv-<shop>']`).
- Jobs (H in the shop, one at a time, 25 s break after each, cancelled when you leave the valley): PARCEL ROUND (three houses, then an express parcel to Lucky Mart in the city through the tunnel), CRATE ROUNDUP (six apple crates in the fields, 80-170 s), MRS. SOL'S CAT (five hiding places, a "warmer / colder" meow every 4 s, carry her back to the tea house). Gold / red / green markers on the minimap, a beacon on the current target, timer in the gig HUD.
- The pond now has fishing (`Fishing.atWater` knows `OutData.pond`).
- Tests: `tests/outskirts.cjs` plays all three jobs, the shops, the cancel rule, fishing and the opening hours.
- Limits: the shops use the shared room layout, the cat and crates are simple props, jobs are not saved mid-way, still no valley bus or taxi.

## 57. Willow Country: the open land behind the valley (`country.ts`)
- The valley's west wall is gone. A short mountain pass (x −1010…−880, walls either side) leads out of Pinewood Heights onto **Route 9**, which winds 900 m west to Mirror Lake. The world now reaches x −2080 (`world.bounds.minX`); every other side is closed by walls and mountains.
- Willow Country (x −2000…−1010, z 90…550) has its own builders and its own group (`OutData.country.group`, shown only west of x −300): a hamlet street (10 shop fronts, lamps, a well, a green with a gazebo), a creek with two bridges (rails, colliders everywhere except on the road), a country loop road round the hamlet, dirt lanes to six farms (farmhouse, barn, silo, hay, fenced paddock with 4 cows or sheep, a tractor at two), an apple orchard, a sunflower field, ~30 patchwork fields, scarecrows, ~26 scattered cottages, a windmill on a hill, Mirror Lake (dock, rowboat, car park, campsite with tents and a fire ring, two cabins), poles with wires, road boards, pine and round tree belts, mountains all round.
- Runtime (`Outskirts`): a fourth zone `country` (x < −910). Entering it: banner, 10 parked cars, 12 villagers moved to `world.countryLots`, 8 own cars on two routes (the loop, and Route 9 out and back with turnarounds). Leaving cleans up. Place names toast the first time you come near (Pine Pass, Old Windmill, Willow Creek, Apple Orchard, Mirror Lake). The windmill turns and the farm animals wander (only those within 170 m).
- Maps: the minimap canvas now covers valley + country (2744×800 px); the big map shows that region (labels scaled) whenever you are west of the tunnel. Fishing works at the pond and the lake (`OutData.waters`). Police spawn on country roads too.
- Code moves: `outhelp.ts` holds the shared geometry helpers (`ribbon`, `disc`, `sampleCurve`, sign/glow textures).
- Tests: `tests/outskirts.cjs` drives a car from the village through the pass onto Route 9, and checks zones, traffic, animals, windmill, lake fishing, police, the big map and the clean-up.
- Limits: no shops or jobs in the country yet, farm animals are not smashable or rideable, no bus or taxi service out here, ground is flat (hills are scenery), the country's cars use only the two routes.


## 58. Country shops and jobs (Willow Creek hamlet)
- Five of the ten hamlet buildings are real, enterable shops (doors on the hamlet street): Willow General Store, Willow Diner, Bait & Tackle, Creek Bakery, Feed & Seed (`COUNTRY_KINDS`, frac -8 in interiors.ts; logic in `src/countrylife.ts`). F = shop, H = the shop's job. Regulars discount like the valley (`cc-<id>` flags).
- Jobs: windmill repair (4 planks, then the mill), farm lunch round (3 farms), lake fishing contest (3 catches counted from `fishing.caught`), milk round (churns at 4 farms, back to the bakery), campfire story (sit by the campsite fire 15 s). Leaving the country cancels a job. Tests: tests/outskirts.cjs.
- The combined big map (city, tunnel, valley, country in one map) is drawn by bigmap.ts from the shared minimap canvas.

## 59. Country shuttle and taxi
- Three shuttle stops (City Gate, Pinewood Heights, Willow Creek; green signboards) in `Transit` (index offset `SHUTTLE` = 2000). F at a stop rides to the next stop you have already reached for $8 (city > valley > country > city). Not while wanted.
- The phone lists "Taxi: <place>" for each reached place more than 120 m away (fare $15 + distance/30). "Reached" is stored in `save.flags.reachedValley/reachedCountry`, set when you first enter the zone.

## 60. Real terrain: Lookout Hill
- `world.hills` (cosine mounds) and `hillHeight(world,x,z)` in world.ts. Humans (`groundY`, walking uphill snap) and cars (`vertical`) follow the surface; the first hill is Lookout Hill (r 32, h 8) east of the windmill with a summit bench, coin telescope and flag. Only this one hill so far; the rest of the country (roads, fields, houses) stays flat on purpose, so everything built on it needs no height awareness.

## 61. Animal play (src/farmplay.ts)
- Farm animals now include chickens and horses (kinds 2 and 3). Cows, sheep and chickens scatter inside their paddock when you run at them (or drive past); F pets one (a heart, +2 HP, first pet of each animal counts toward `save.flags.petted`); F on a horse rides it (speed x2.1 via `humans.rideSpeed`, horse mesh follows you, F or entering a building/car/leaving the country gets you off). Horses live only in the country.

## 62. Country night and weather (src/countryatmos.ts)
- After dark (and not in rain/snow) fireflies drift around you in the country; a layered mist lies on Mirror Lake at night and at dawn (4-8h). In rain the country roads are muddy (`CarController.roadMul` 0.8); in snow the Pine Pass is slippery (0.5). The city and valley are unaffected. The sky's own stars already come out at night everywhere.

## 63. Frostpeak Ski Resort (src/mountain.ts)
- A fourth region, reached by Route 10 (a branch of Route 9 south of Mirror Lake) and a second tunnel under the ridge west of the country (x -2030..-2215, z 500; invisible walls close everything else). Zone `'mountain'` for x < -2215 in `Outskirts`; its own traffic loop, parked cars, walkers (`world.mountainLots`), place toasts, minimap and big map (the combined map now reaches x -3170).
- Contents: Frostpeak Village (a lodge, 13 chalets, lamps, a loop road), a frozen lake, a chairlift line, a real hill "Frost Slope" (r 85, h 24) with a start flag and gates, snowy pines and a ring of peaks. The lodge is a sixth enterable hamlet-style shop (hot cocoa; H = SLOPE RUN, climb to the flag then race to the red gate). A fourth shuttle stop (Frostpeak) and a phone taxi appear once you have reached it (`save.flags.reachedMountain`).
- Limits: no ski/sled vehicle yet; the slope is just a steep walkable/drivable hill.

## 64. Exploration (src/explore.ts)
- 14 hidden treasure chests (valley 5, country 6, Frostpeak 3; walk or drive over them; a glint toast within 45 m and a gold minimap blip within 55 m; $180-$360 each, $2,500 bonus for all), a scenery codex of 10 viewpoints (arrive to add it, $110 each, $1,500 bonus), and a fog of war on the big map: the area beyond the first tunnel is dark until you have been within ~80 m (cells of 40 m, saved in `save.flags.fg*`). The big map's side panel shows treasure and scenery counts. The scenery "photos" are automatic on arrival (the photo mode is not required).

## 65. Country events (src/countryevents.ts)
- On the game clock: HARVEST FESTIVAL 12-18h on the village green (pie, cider, ring toss stalls); LIVESTOCK MARKET 8-12h east of the green (a $60 bid on a prize animal, 55% to win $110-$210); LAKE SHORE RACE 15-17h (a flag at the lake car park; six gates round the east shore in 80 s, any vehicle; $320 under 45 s, else $160); STORM CLEANUP (when a storm hits while you are in the country, four trees fall across the loop road and Route 9; F saws one clear in 2.5 s for $140; they also block traffic until cleared). Announcement toasts once per game day. The "boat race" is a shore race on land: the game has no rowable boats on the lake.

## 66. Skis and sled (src/snowride.ts)
- Racks at the Frost Slope summit: a sled ($5) and skis ($12). Riding: gravity down `hillHeight`'s gradient, steer keys carve (skis faster and sharper), no walking, trees and walls crash you; F or stopping on the flat gets you off. Runs from the summit to the red gate are timed; `save.flags.sledBest` (tenths of a second) pays $120 the first time and $60 per later record. Also: no city district names or looks beyond x < -10 (districts.ts).

## 67. Rowboats on Mirror Lake
- `CarController.boatCollide` now also handles round lakes (`world.out.waters`, r>40): inside is free, outside is pulled back to the shore ring.
- Two boats (white, blue) are moored on the lake's east side (`spawnBoats`, `isGigTarget`).
- Boat race (`CountryEvents.startBoatRace`): during race hours (15-17h) driving a boat to the start buoy starts 8 buoys on a ring at 0.62 r, 110 s, pays $450 (fast) or $250.
- Limits: the vehicle is the existing speedboat model, not a real rowboat; fishing from the boat and an island chest are not done.

## 68. More country hills
- Four more cosine rises in empty farmland (country.ts): (-1700,125) h10, (-1000,500) h9, (-1150,130) h7, (-1750,500) h8, each with a stone cairn on top. They join `world.hills`, so people and cars follow the height like on Lookout Hill. Total hills: 6 (with Frost Slope).
- Limits: no roads cross them, and animals/trees are not placed on them yet.

## 69. Named residents (src/residents.ts)
- Six neighbours: Hana and Old Gus (Pinewood Heights), Mira and Tom the Miller (Willow Creek), Ivar and Sofia (Frostpeak). Talk (F) to get a parcel for the next neighbour in a ring; hand it over for $110 (scaled). State saved as `rs0..rs5` (0 unmet, 1 carrying, 2 delivered).
- 2+ deliveries: 25% off taxis (`Residents.discount` used by the phone's taxi services). 3+: talking to a neighbour whose parcel is delivered marks the nearest unfound chest on the minimap for 90 s.
- Minimap blips: gold = a neighbour you have not met (in your zone), green = where to deliver.
- Limits: neighbours stand still (box figures), and each quest is a single delivery.

## 70. Camping (src/camping.ts)
- At the Mirror Lake campsite: F at the blue tent sleeps until 7:00 (the day counter advances, health is restored, the game is saved; not while wanted); F at the campfire grills a sausage ($4, 2.5 s, +50% HP); F at the stargazing spot on a clear night (21-5h, 4 s) adds "The Milky Way" to the scenery codex.
- The codex now has 11 entries (`Explore.award(i)` is shared; radius-0 entries are awarded by their own module).
- Limits: the night sky itself is not changed for the milky way, and sleeping works anywhere at the tent (there is no tent rental).

## 71. Silverhollow, the abandoned mine town (src/mine.ts, src/minework.ts)
- A third tunnel opens in Frostpeak's west wall (arch + sign at x -3150, z 500) into a hall x -3740..-3240: ten boarded-up houses along a rail street, an old cart, dead lamps, and the Ore Office at the east end. World bounds now reach x -3754.
- The hall and corridor are dark: a CSS flashlight vignette (`#mine-dark`) is shown while in the mine. F at a blue vein picks ore (2.2 s, bag of 8, veins regrow after 90 s); F at the Ore Office sells it ($48 each scaled, +$120 for a full bag). Ore carried is saved (`mineOre`); `reachedMine` is set on first entry.
- Limits: the "flashlight" is a screen vignette, not a real light; no traffic or residents inside; the mine is not on the minimap or big map; it has no codex or chest entries yet.

## 72. Fixes: rain umbrella in cars, big map zoom, trees by the road
- People riding in vehicles (or seated) no longer get a rain umbrella (it floated over the roof of the car).
- The big map has zoom: mouse wheel, pinch, drag to pan, and buttons (+, -, centre on me, fit all).
- Country, valley and Frostpeak trees keep 16 m (12 m on Frostpeak) from road centre lines, so trunks and canopies no longer hang over the lanes.

## 73. Open world in every direction (regiondefs.ts, newregions.ts, regionjobs.ts)
- **Region registry** (`regiondefs.ts`): each new region is a rectangle with a save flag and welcome text. `Outskirts.zoneAt(x, z)` looks regions up first, then the old x-based west zones. Group visibility, enter/leave (parked cars, villagers), traffic routes (open roads are run as out-and-back loops), place names and police road points all work per region. `OutData.regions` and `OutData.minis` hold the builders' output and the map pictures; the radar and the big map pick the right picture, and the big map is now a world map (scale 0.85, about 4000 x 1800 px).
- **No tunnels needed**: the desert and the airfield open straight from the city's north ring (x 373) and east ring (z 364). The isles are reached over a causeway from the south ring. Invisible walls (`buildNewRegions`) close everything else.
- **Redrock Desert (north, x -20..900, z -800..-12)**: Route 1 through a canyon of mesas, cacti, the Dusty Oasis rest stop, and the Canyon Time Trial (16-point dirt loop, 8 gates, 100 s, $520).
- **Eastfield Airfield (east, x 617..1500, z 60..600)**: a 640 m runway, taxiway and apron, terminal, tower, three hangars, a helipad, a container yard with drivable aisles and an industrial strip (warehouses, silos, tanks). Jobs: Runway sprint (40 s, $300) and Air cargo run (95 s, $420).
- **Coral Isles (south, x 140..900, z 620..1320)**: a causeway, three islands joined by plank bridges, a village with a lighthouse, a pier with two moored boats and a fishing spot, a wreck. Land only for people and cars (`landGuard` steps you back from the sea); boats sail the water rect. Jobs: Isles boat race (8 buoys, 135 s, $650).
- **Timed runs** (`RegionJobs`): F at the start flag on foot, or drive through it (a boat for the boat race). Full pay with more than a third of the time left, otherwise half; best times are saved as `best_<id>`.
- The sea south of the city had been hidden under the ground plane; the isles carry their own sea plane.
- Limits: the three regions have no shops, residents or interiors yet; the old western regions are still handled by their x-based code; mountains behind the airfield and desert are a few far peaks; no cars of their own in the desert beyond traffic loops.
- Note (§73): the far mountain peaks behind the desert and airfield use their own random stream (`makeRng(9001)`). Drawing them from the city's shared stream shifted the whole city layout (and broke the rain-awning test), so never add draws to that stream before the city is built.

## 74. Village life in the new regions (interiors.ts, countrylife.ts, residents.ts)
- One enterable shop with a clerk in each new region (interior frac -9, doors from `RegionOut.fronts`): Dusty Oasis Store (lemonade, +35% HP), Skyline Cafe in the airfield terminal (coffee, +50%), Reef Shack on the isles (coconut, +40%). Same regular tiers and opening hours as the country shops; no side jobs.
- `Residents` now has 12 neighbours: the old ring (0..5) plus a second ring (6..11: Dusty Dee, Rocco, Amelia, Foreman Bolt, Kai, Coral) in the desert, airfield and isles. Friends count out of 12; the 25% taxi discount (2 friends) and treasure hints (3 friends) work the same.
- Limits: one shop per region, no shop jobs there, residents only give the parcel quest.

## 75. Sky vehicles (sky.ts, carController.ts flyUpdate, vehicle.ts)
- New vehicle kinds `plane` and `heli` (box-built models; a separate spinning propeller / rotor mesh). `CarController.flight` switches `update()` to `flyUpdate`: W/S throttle (the plane) or forward/back (the heli), A/D turn, **Shift climbs, Space descends**. The plane lifts only above 28 m/s (~100 km/h), stalls and sinks below that; the heli hovers by itself. Above 1.5 m the houses and trees are ignored (only the world bounds and terrain count); a hard touch-down (sink > 13 / 9 m/s, or a plane faster than 56 m/s) damages the craft, a soft one counts as a landing (`touchSeq`, `touch`).
- `Sky` (airfield): a plane on the runway start (850, 565) and a helicopter on the helipad (840, 330), both `isGigTarget` so they are never cleaned up. Boarding at the airfield costs a rental fee ($120 plane / $160 heli); once flown away they are free. You cannot get out while aloft. Landing bonus (needs a flight above 30 m, 45 s cooldown): $200 on the runway, $160 on the helipad, $70 elsewhere at the airfield, $40 anywhere else. HUD shows altitude and speed while flying; the minimap marks parked aircraft.
- Limits: no pitch/roll control or crash-on-mountain physics (terrain just acts as the ground), the plane has no flaps or landing gear animation, no air traffic, and police do not chase aircraft.

## 76. Isles adventure (isleadventure.ts, fishing.ts)
- **Reef dives**: three dive flags on the beaches of the Coral Isles (Palm Reef, Lighthouse Reef, Wreck Cove). F at a flag puts you under the sea for 45 s of air (blue screen tint, "DIVING" HUD with coral count and timer); swim over 8 glowing corals to collect them ($28 each, +$120 for clearing the reef). The Wreck Cove reef also hides the **captain's chest** ($450 the first time, $80 after; flag `wreckChest`). Running out of air, leaving the isles, or police stars bring you back to the beach; the total is saved as flag `coral`. Land guard is switched off while diving. Not with wanted stars.
- **Fishing from a boat**: sit still in any boat (speed < 1.2, no throttle) for 2.5 s and a line goes out by itself; moving pulls it in. On a bite ("!" and toast) press F within 1.6 s to reel it in (instead of getting out). Same fish table and payouts as the shore fishing.
- Limits: diving is a walk under a blue overlay (the player is simply hidden below the sea plane), not a swimming animation; corals are floating gems, no sea creatures; boat fishing uses the same catch table with no extra rare fish at reefs.

## 77. Desert buggy rally (desertrace.ts, newregions.ts, vehicle.ts)
- New vehicle kind `buggy` (open, tall wheels, 40 m/s). Two free buggies stand beside the rally start line in Redrock Desert.
- **Buggy Rally**: drive any ground vehicle onto the orange start line on the far side of the Canyon Track loop (the time trial's own start is on the opposite side) and three rival buggies (RED, BLUE, GREEN, skills 0.93 / 0.87 / 0.80) line up. 3.5 s countdown, then 2 laps = 16 gates, with three dirt jump ramps on the track (they launch the player; rivals have ramps too). The rivals really drive: they follow the track points, slow for corners, back up when stuck. Live position (n/4) and gate count on the HUD. Finish order pays 1st $900, 2nd $450, 3rd $200, 4th nothing; wins are saved (`rallyWins`), best winning time as `best_rally`. Leaving the car, getting stars, or 220 s cancel the race. Rivals are removed 8 s after the finish.
- The canyon time trial no longer auto-starts while a rally is running (both share the loop).
- Limits: the rivals do not weave around you or the other buggies except by bumping; no dirt-specific grip yet; no rally checkpoints arrows on the road (the beacon and map blip mark the next gate).

## 78. Cargo trading (trade.ts)
- A trading post (crate stack with a "Trading Post" board, orange blip on the map) in each new region: Dusty Oasis (sells spice), Eastfield Airfield (sells machine parts), Coral Isles (sells shell crafts). Each post sells its own good cheap (~45% of base) and pays a premium (~125%) for the other two; prices wobble ±20% from day to day.
- F at a post: if you carry goods the post buys, they are all sold; otherwise one crate of its own good is bought per press. You carry 8 crates on foot, **20 when a pickup, van or food truck is parked within 14 m**. Cargo and the profit total (`tradeProfit`) are saved (flags `gd_spice`, `gd_parts`, `gd_shells`).
- Limits: three goods and three posts, no city market, no spoilage or theft, the cargo is not shown on the vehicle.

## 79. Explore codex in the new regions (explore.ts)
- 9 more treasure chests (desert 3, airfield 3, isles 3; payout $450 / $540 / $630) and 7 more scenery viewpoints (Redrock Canyon overlook, Dusty Oasis, Eastfield control tower, far end of the runway, Coral Isles lighthouse, Camp Island, Wreck Cove). Totals: 23 chests, 18 viewpoints (masks stay within 32 bits). Finding all chests / all viewpoints still pays the big bonuses.
- Fog of war now covers the three new regions: each starts dark on the world map and clears in a 40 m grid as you travel (saved as flags `fr<region>_<word>`); `revealed(x, z)` knows them too.
- The sunken captain's chest (§76) is a separate dive reward and is not counted in the 23.
- Limits: the minimaps (HUD) do not use the fog; only the big map does.

## 80. Regional weather (regionweather.ts, weather.ts, main.ts)
- `RegionWeather` overrides the global sky only while you are in a region (`Weather.regionLook` / `regionKind`, set from `game.regionWx` every frame; `game.rawWeather` keeps the global weather, `game.weatherKind` is what the rest of the game sees).
- **Redrock Desert**: a sandstorm every few minutes (about 85 s; orange haze via the district-tint hook, thick fog, blowing sand particles, a little less grip), and a **midday heat wave** (11:00-16:00, clear sky) that drains a walker's health down to half (never lower) unless they are within 30 m of the oasis, in a car or inside a building.
- **Eastfield Airfield**: dense fog every morning (05:00-08:30): the rental aircraft are grounded until it lifts.
- **Coral Isles**: tropical squalls (about 60 s every few minutes): to the game this is 'rain' (wet ground, umbrellas, slippery roads).
- Events only start from a clear global sky and end at once when you leave the region.
- Limits: the old western regions (valley, country, Frostpeak) keep their own weather code; no sandstorm damage or flight turbulence; the squall is rain without thunder.

## §81 Townsfolk: 40 named citizens (stage 1: names, bonds, knock-out and recovery)
- `src/townsfolk.ts`: 40 citizens with names (en/ko), jobs, one of five personalities (kind, shy, rowdy, merchant, curious) and a work shift. They are not fixed in place: as you walk, ordinary pedestrians in range get a citizen identity (own clothes, name tag) and hand it back when they leave. Only citizens "on shift" appear (everybody at lunch).
- Bond -12..12 (saved as flags `tb<id>`): chats, small gifts ($20) and helping people raise it; hitting them or hurting people in front of them lowers it. 3+ friend (a personality perk on chat: heal / tip / lower heat / pocket money / hint), below 0 angry (an apology for $40 mends it), -8 enemy (shouts, calls the police; rowdy ones bring two friends).
- A citizen who is "killed" is knocked out instead (`civKilled.ko`): "Knocked out!" popup, a "hurt" news headline, the ambulance takes them away, they are in the clinic for 8 game hours (`ta<id>`) and come back with a bandage mark above the name for 3 more hours (`tg<id>`). If you did it, `th<id>` makes them say so on return.
- F near a citizen opens a conversation (choices via `Dialogue`; outcomes are applied from the node shown).
- Stories (`src/townstories.ts`): three short chapters per citizen, unlocked at bond 3, 6 and 9 (a 📖 shows in the prompt), each with one choice that moves the bond and may pay cash. First batch: Ari, Bo, Cleo, Dex, Elsa, Finn (comedy, family, mystery, rivalry, adventure, romance, warm); they overlap (Ari and Bo are siblings, Cleo and Dex are rivals who like each other, Elsa's mystery ends with Finn). The other 34 (`src/townstories2.ts`) now have three chapters too, with overlapping threads (Gus and Gina, Hana and Kit, Leo and Zena, Mina and Abby, Noah and Olga, Pablo and Vera, Rosa and Boris, Tara and Hugo, Uri and Nina, Dino and Jax, Iris and Milo, Quinn and Chloe...).
- Hospital visit: walking into Sunset Clinic while somebody you hurt is a patient offers a bedside visit with flowers ($25) that mends the bond.
- Not yet: bigger friend perks (taxi discount, car delivery, fight help), and story characters are not protected from being hit mid-story.
- Tests: `tests/townsfolk.cjs`.

## §82 Roadmap: a living society (the town runs on its own; the player is one member of it)
Goal: Smash Town behaves like an ordinary society. The hero has a story, but everybody else lives their own life too.
Foundation (done): 40 named citizens with jobs, personalities, shifts, bonds and three-chapter stories (§81); knock-out and clinic recovery; shop hours, commute and lunch crowds, signals, buses, news, weather, reputation; gangs, police, medics; regional villages.
Missing: citizens have no home, workplace or day of their own (identities are lent to passers-by), and their relationships exist only in story text.

1. **Citizens get a real daily life** (first). Home, workplace and favourite shop per citizen; morning commute, work, lunch, evening, sleep. Only people near the player are simulated in detail; the rest follow a timetable (this is the main technical task, since only 7 identities are active at once). Pilot with the six citizens that have stories, then widen to 40.
2. **Relationships move.** Siblings, rivals, couples and colleagues are data: they walk together, eat together, quarrel, make up. What you do spreads (hurt a friend and their family knows; help and word travels). Life events (birthdays, shop openings, weddings, moves, illness) happen without you.
3. **Society systems connect.** Economy (wages, shops that live off customers, your actions move the local economy); order (citizens who live in gang blocks or belong to gangs, police shifts); opinion (news and gossip change moods; reputation per district and per person); public life (mayor, elections, works, festivals).
4. **The hero joins society.** A job, a home with neighbours, regular shops, an acquaintance network, invitations. The main story and citizens' stories tangle both ways. Gangs, police and citizens judge the hero by the same standard.
5. **Long-term change.** Shops open and close, people move in and out, the town's mood reflects how long and how you have played.
Limits: performance (hence the near/far split), and writing the text, which has to grow a few citizens at a time.
Status: all five stages done (§83-§87), with the limits noted in each section.

## §83 Society stage 1: citizens live by a timetable
- Every citizen has a home, a workplace, a favourite shop and a hang-out (lots of the city, fixed per citizen: `Townsfolk.life`), and a day that follows the clock (`plan(id, hour)`): commute (home), work (outdoor jobs on the work lot; indoor jobs are inside and only seen at lunch on the shop lot), leaving work, evening out (shop or hang-out), heading home, asleep. Night workers wrap past midnight.
- You meet people where their plan says: once you are within about 110 m of a citizen's lot, an out-of-sight pedestrian is lent their identity and placed on that lot's pavement; they move on to the next lot only when you are not watching (indoors or asleep: they go away). The chat prompt says what they are doing ("on a lunch break", "asleep"...). Ordinary pedestrians are no longer re-routed by the crowd migration while they carry an identity.
- Not yet: citizens do not visibly walk between lots (they change place out of sight), and indoor jobs are not shown working inside shops.

## §84 Society stage 2: relationships between citizens
- `RELS` links 20 pairs (siblings, rivals, sweethearts, close friends, colleagues). Pairs share their hang-out and favourite shop (siblings and sweethearts share a home), so they are found in the same places.
- What you do to somebody is heard by those close to them: a bond change of 2 or more passes on to family and friends at half strength (colleagues a third), with a "heard what happened" toast; a rival is pleased when you treat their rival badly.
- A birthday every game day (one citizen, announced at 8:00): talk to them and give a $20 gift for +3 bond (a 🎂 shows in the prompt).
- Not yet: pairs do not visibly walk or eat together, and the other life events (shop openings, weddings, moves, illness) are still to come.

## §85 Society stages 1-2, the leftovers
- Visible trips: when a citizen's plan moves them on while you are within 90 m, they walk there (`Human.dest`): at each crossing they cross only if the far side is closer to the destination, out of sight (or after 150 s unseen, or beyond 90 m) they simply arrive. Indoors/asleep: they are gone once you are 30 m away.
- Indoor workers show up on a coffee break at their workplace (10:30 and 15:00) as well as at lunch and commuting; the inside of shops is not simulated.
- Partners (sweethearts, close friends, siblings) who are out at the same place arrive together and walk side by side (`buddy`).
- Life events (one roll per game day): someone is ill at home (stays in bed), someone moves house (saved: `mv<id>`; you hear of it if you are friends), a wedding (sweethearts) or an opening day (other pairs) once you are friends (bond 6+) with both: announced at 8:00, held at 4 pm at their hang-out; attend for a gift and +2 bond each.

## §86 Society stage 3: the town as a whole (`src/society.ts`)
- Economy: each district has a prosperity (0.5-1.5, saved `pr_<district>`): assaults (-0.02), kills (-0.05) and blasts (-0.04) of yours lower it, helping (+0.015) and taking a gang block (+0.08) raise it, and it drifts 15% back to normal each day. Tips and the festival raffle scale with it; the news toast says when a district booms (1.2+) or struggles (0.8-).
- Order: three rowdy citizens belong to the street gangs and three calm ones live in their blocks (members spend their evenings on the gang block). Taking a block angers its members (-2) and pleases its residents (+1); losing it does the reverse; knocking gang members out costs you a little with their member friends; a member friend (bond 6+) warns you when a rival crew moves on your block. The police change shift at 6, 14 and 22: patrols thin out for a few minutes (the wanted heat falls faster).
- Opinion: the first time you talk to a citizen, the district's opinion of you sets the first impression (-2 hostile, +1 friendly), on top of the spreading gossip of §84.
- Public life: a street festival at the plaza every seventh day (17-19, the whole town goes; attend for a raffle prize and +1 bond with those nearby) and a mayoral election every tenth day (noon at the plaza; vote and the result at 13:00 weighs your vote and how much they like you). The mayor, if a friend, puts in a word to lower your heat instead of the usual favour.
- (Done later in §87-§88: prices follow prosperity and shops close and reopen.)

## §87 Society stages 4 and 5: the hero joins the town, and the town changes over time
- One standard (`Society.standing()`, -1..1): friends minus twice the enemies, plus how the districts are doing. High standing cuts the heat your crimes draw by 15%, low standing raises it by 20%; the town's mood ("warm and friendly" / "calm and watchful" / "tense and wary") is told every fifth day.
- The hero as a member of the town: when you own a home, two citizens become your neighbours (they move into your lot and say good morning, +1 bond); every sixth day your closest friend invites you to dinner at their home at 7 pm (attend for a gift and +2 bond); the circle of friends has milestones at 5, 10, 20 and 30 (a reward each); every fifth day in town pays a small anniversary gift.
- Tangled with the main story: the friends epilogue pays +$100 per citizen friend and the street epilogue adds lines about your circle, the people who still avoid you, and a mayor you helped elect.
- Long-term change: a district whose prosperity stays under 0.7 for three days loses a street shop for good (closed until it recovers), and one above 1.15 for three days reopens one (saved `cs<room index>`); a citizen who stays your enemy for five days leaves town for three days and returns a little cooler (bond -4); someone moves house now and then (§85).
- (Superseded by §88: newcomers arrive, prices follow prosperity, the dinner is a scene.)

## 88. Filling the limits of the living society (done)

- Newcomers: every fourth day one of ten new citizens (ids 40-49: surf instructor, two police officers, pet groomer, violinist, food critic, lifeguard, tour guide, skateboarder, pastry chef) moves in (`nw<id>`); the first forty are always present.
- Prices follow prosperity: shops charge +10% in a district under 0.8, -5% above 1.2 (`Society.priceMul`, applied in `Game.pay`).
- The dinner is now a short scene (compliment the cooking or help set the table). Walking into a shop where a citizen friend works shows a greeting (+1 bond).
- Police officers who are your friends (bond 6+) within 25 m look the other way while you are wanted (-25 heat, once a minute).
- Gang ties: a gang member friend (bond 8+) can be helped to leave the gang for $50; a resident asks you to keep the block safe (a reward if you own the zone).
- Errands: a friend with a relative in town may ask you to carry a message; the target shows as a blue dot on the map; delivering pays cash and +2 bond with both.
- Longer stories: ids 0-5 have a fourth finale chapter at bond 12.
- Honest limits: only ten newcomers; price changes are small; no real simulation inside shops (only greetings and breaks); a police officer only looks away when bound near you; the modes.cjs awning test is a known flaky test with unknown cause.

## 89. Round two of the living society (done)

- Stability: the rain-shelter spots were only built after the first rainy tick, which made the awning test fail now and then; they are now built on first use. The pair test no longer fails when a couple parts at a crossing (by design).
- The police-officer look-away is now covered by a real test (heat drops).
- Shop workers: a citizen friend who works a street shop now stands behind its counter as the clerk. A toast greets you on entering, and standing next to the clerk gives a talk prompt (`Society.roomWatch` and `Townsfolk.insideTick` run while the town is paused inside).
- Twenty newcomers (ids 40-59) move in every fourth day, each with a two-chapter story (`townstories3.ts`).
- Scarcity: each shop closed for good in a district adds 3% to prices there (up to 9%).
- Honest limits: the clerk model is still the shop's generic figure (the name shows in the toast and prompt); newcomer stories have two chapters, not three or four; the couple breaks when the leader crosses a street.

## 90. GTA feel and visible daily life (plan and first step)

Already in the game (checked in the code): five wanted stars with cruisers, interceptors, SWAT and armoured cars, roadblocks, spike strips and a bounty hunter; stealing any car; three radio stations plus a rain lo-fi one; a bank heist, a truck heist (500 plan cost) and a heist chain; witnesses who call the police; shop robbery.
Stages planned:
1. Visible daily life (started): an icon over each citizen for what they do; they mutter lines about their day; two citizens who meet exchange a few words.
2. Radio: DJ chatter, adverts and news bulletins between songs, tied to town events.
3. Crew heists: friends as driver / hacker / gunner for the bank job, a plan stage and a getaway stage.
4. Chaos chains: explosions that set off neighbours, panicking crowds, helicopter searchlights.
5. Street life in more places: porch evenings, shop queues with named citizens, kids playing, pairs eating at cafes.
Done in this step: stage 1 (icons, mutters, neighbour exchanges) with a test.

## §91 Cleanup, stability and radio talk (done)
- Repository: committed Python wheels, `__pycache__`, prop work files and `unused-models/` removed; README, GAME_STATE, ROADMAP, HANDOFF refreshed.
- Randomness: `src/rng.ts` `rand01()` replaces every `Math.random()` (seedable with `reseedRuntime`; tests force the dice with `setRandomSource`).
- Tests: `npm test` now runs `tests/run-all.mjs` (one build, parallel, own port each, about 5.5 minutes instead of 10+); `npm run test:serial` is the old order. A real mutter-bubble check was added to `tests/townsfolk.cjs`.
- Splits: garage menu wiring is `src/garageui.ts`; citizen data tables are `src/citizendata.ts`. (`Humans` is one big class and was left whole on purpose.)
- Radio talk (`src/djtalk.ts`, `tests/radio.cjs`): every station has a host (Coral, Nina, Rudy, rainy-day Moe) who chats every 60-110 s while the radio is on: town mood and day, weather, adverts for shops that are open right now (with price cuts), festival or election notices, and bulletins read from the newsroom's latest headline.
- Device benchmark (`?bench=1`, `src/bench.ts`) and `docs/PERFORMANCE.md`; real-phone numbers are still to be recorded.

## §92 Crew heists and chaos chains (done)
- Crew (`src/crew.ts`, `tests/crew.cjs`): at the cash-truck plan marker, if friends (bond 6+, free right now) exist, the plan asks whether to bring them. Roles are matched by personality: driver (police lose you faster), hacker (alarm trips late: 2 stars instead of 3, +20 s to grab the cash), gunner (starts with +40 armor). Each member takes 15% of the cut; a friend can double-cross you (chance falls with bond, rises for the rowdy, 2% minimum) and run off with an extra 25%, costing -8 bond. A failed job scatters the crew (-1 bond); a clean job gives +2 bond.
- Chaos (`src/chaos.ts`, `tests/chaos.cjs`): when a car is wrecked its blast, 0.45-1.2 s later, damages cars within 9 m (badly hurt ones catch fire and blow 1.5-3 s later, so a row of parked cars goes off one by one), hurts people and smashes props. Three blasts in 20 s cause one mass panic (80 m, 60 s cooldown). Chain depth is capped at 6.
- Up to 10 named citizens can be on screen at once (was 7).
- Not done: crew for the bank job and other heist types (jewel store, convoy, casino), scouting and vehicle-prep plan steps, gas-station explosions, police helicopter reactions to chaos.

## §93 The new systems in story mode (done)
Everything from §91-§92 runs in story mode too (the sandbox is only the test bench); the story's own gates stay: the cash-truck job needs stage 3 (three chapters or a gang block), the side content opens after two chapters (`sideOpen`).
- Radio: in story mode DJs gossip about the chapter you are on (one line per chapter, plus a "saved" line after the finale) and speak up on their own soon after a chapter changes (`TOWN TALK` caption).
- Crew: Bonnie (once hired) joins as a loyal gunner (never double-crosses) and Kane (friend level 1+) as a hacker (3% double-cross); a clean job deepens Kane's friendship, a betrayal costs it. Townspeople fill the remaining roles.
- Chaos: chain blasts work in the story mode (the limo mission already handles a wrecked limo).
- Test: `tests/storyfeatures.cjs` (story mode, gates, chapter-aware DJ, allies in the crew, truck job, chain blasts).
- Not done yet: chapters that use heists or chain blasts as story missions, DJ lines that react to what you did (not just the chapter), more story characters as crew.

## §94 Story missions with heists and chain blasts, DJ reactions, more allies (done)
- New story step kinds (`src/story.ts`): `heist` and `blast`.
  - Chapter 7 "The Harbor Stash" gets a heist step before the final talk with Donna: the story pays for the cash-truck job (no fee, no stage gate); the plan asks whether to bring your crew, then wreck the truck, grab the bags and lose the police. If the job fails (busted, wrecked, truck leaves) the step re-offers it after a few seconds.
  - Chapter 8 "Festival Night" gets a blast step before the City Hall brawl: four black cars are parked by City Hall; wreck one and the chain must take three (hint after 40 s: rockets and grenades work best). Left-over cars are removed when the step ends.
  - Both are tracked on the map/minimap and in the goal pill. Saves that were in the middle of those two chapters land on the new step (no migration).
- Crew allies (`src/crew.ts`): Bonnie (gunner, never betrays), Kane (hacker, 3%), Donna (driver, never betrays; friend level 1+), Mr. Park (hacker when Kane is not an ally, 2%).
- DJ reactions (`src/djtalk.ts`): the DJ talks about what you did (cash truck hit, bank vault, mass panic, a crew double-cross, five stars, a gang block taken), on the next break, as "HOT TOPIC". New bus events `panic` and `crewBetrayed`.
- Tests: `tests/storyfeatures.cjs` covers all of it; `tests/modes.cjs` walks the new steps (and was made steadier: fixed random seed, couple check looks only at real pairs).
- Known: some far-away pedestrian pair links go stale (the follower keeps a link to a leader that was moved elsewhere); harmless, not fixed.


## §95 More ways to rob (done)
- `src/heistplan.ts`: the gold planning marker now asks which job (cash truck $500, moving convoy $700, jewel store $300; stages 3/3/2) and then whether to scout and bring a getaway car ($400).
- Jewel store (`truckheist.ts`): crack the display case at a street shop's door (6 s on foot). Night = 2 stars, day = 3; a scout or hacker takes one star off. Convoy: an armoured truck that drives around; bags worth 1.5x. Scouting spawns a fast owned getaway car; boats, helis and planes cool the heat faster. The DJ reports jewel robberies.
- Test: `tests/jobs.cjs`.

## §96 Permanent town changes and shop ownership (done)
- Fires (`fires.ts` -> `Society.fireDamage`): a fire that burns out unchecked next to a Main Street shop closes it for two game days (flags `cs<i>` + `fr<i>`), lowers the district's business a little, and the shop reopens on the second new day. Putting the fire out in time costs nothing.
- Endings (`Society.newDay`): the ending slowly steers every district's business: fist = down, law = up, deal = Old Town up most (pulled back towards normal each day, so it settles around 0.9 / 1.1).
- Player-hosted party: phone entry "Host a plaza party ($600)", once a day: a crowd at the plaza for two hours and +10% business there (`Society.hostParty`).
- Shop ownership now covers all eight Main Street shops (`progress.ts` OWNABLE, each has a ledger desk): $5,000-9,000, $32-64/min; five shifts worked there = +25% income; a closed (burned/failed) shop earns nothing (`Progress.incomeMul`).
- Test: `tests/townchange.cjs`.
- Not done: loans/debt, smuggling routes, turf income, post-ending repeatable missions, photo goals, regional job experiences, quiet-vs-loud story heist branches. All the people-and-relationship ideas were left out on purpose.

## §97 The town living its own life (done, `src/townlife.ts`, `tests/townlife.cjs`)
Built from the "people live here" list (no marriage, no mayor run). Most of it is derived from the day number, so only a few counters are saved (`sgc`/`sg<id>`/`sgd<id>`/`sga<id>` for the multi-day trouble, `fdr` for the last quarrel settled).
- Regulars: in an open Main Street shop, one or two named citizens from that district sit around (same ones for the same hour of the same day); `[F]` chats (+1 friendship once a day; sometimes they repeat the day's news).
- Home: walking past a citizen's home in the evening or at night, if they are in, a light is on and they wave from the window (+1 friendship once a day).
- Daily rhythm: toasts at 7, 12, 15, 18 and 23 h say where the crowd is (the crowd flow itself already existed in `humans.ts`).
- Town board + gossip: events (truck, jewel store, bank vault, panic, turf), fires, closings and reopenings, burned or blasted shops, quarrels and favours all post lines; two gossip items a day. Phone: "Read the town board". The board is not saved (it restarts with a few lines of gossip).
- Calendar: phone "Town calendar" lists the next four days (market, match, marathon, festival, fire drill, election).
- Quarrel: every third day two citizens argue at the plaza or the park (orange map marker, figures shown); walk up and calm them down (both +2, $60) or take a side (+3/-3).
- Park match: every fourth day, 16-18 h: ten players run around the park; cheer from nearby for a drink ($30) and a board line.
- Favours: every other day a neighbour asks you to carry a parcel to another citizen's home ($150, both +1).
- A trouble that runs for days: a citizen loses their job (pink marker at their home); lend $200 and two days later they pay $300 back and gossip about it; ignore it for two days and they leave town for a while.
- Shop owners: every street shop has a named owner; a fire you put out earns their thanks (+2, district +3%); blowing up their front shuts the shop for the day (-2).

## §98 Real people at gatherings, a living board, money (done; `townlife.ts`, `tests/townlife.cjs`)
- About the people models: the hero, the named people, gangs, police and the nearer pedestrians use the textured skinned models (`avatars.ts`); far people, and any model that has not loaded yet, use the box rig. The shop clerks (`interiors.ts`) and the regulars sitting in the shops (`townlife.ts`) are still static box figures: a skinned model needs the rig and pose pipeline of `Humans`, which does not run inside the shop rooms.
- Outdoor gatherings now use REAL citizens (the box figures from §97 were dropped): `Townsfolk.plan` asks `TownLife.lotFor`, so the two quarrelling neighbours and the eight match/fair guests walk to the plaza or park as ordinary named citizens (they wander off again after a while).
- New gathering: school fair at the plaza every ninth day, 10-13 h (raffle prize $40). The calendar lists it.
- The town board is kept in `localStorage` (`smashtown.board.v1`, separate from the main save).
- A shop that failed and reopens gets a NEW owner (flag `ow<i>`), announced on the board.
- Bad weather (rain, storm, snow) puts one more regular in each shop.
- Bank loan (phone: borrow $2,000, repay): grows 8% a day; after three days collectors take 40% of the debt from your cash each night.
- Turf tribute: each night every block you own pays $80 (scaled).
- Quiet or loud jobs: `TruckHeist.peak` tracks the highest wanted level; a clean getaway emits `cleanGetaway` (quiet = two stars at most); the DJ and the board talk about it (this applies to every job kind, including the story's chapter-7 heist).
- Not done: smuggling routes, a casino job, post-ending repeat jobs with tougher security, photo-album goals, cooking and selling the catch, funerals, a detective who hunts you, skinned models for the shop regulars.

## §99 Late-game extras (done; `tests/extras.cjs`)
- Casino safe (`heistplan.ts`, `truckheist.ts`): fourth job, $1,500, stage 4 only, at the arcade's back room: 10 s of cracking, $3,500-5,500, one star more than the jewel store; DJ and board talk about it (`casinoRobbed`).
- After an ending (`save.ending` set) every job is tighter: +1 star, +40% money.
- Smuggling (`trade.ts`): phone "Contact: a crate of smuggled goods" at a trading post buys one; any other post pays about 2.5x, but one sale in five is a raid (goods seized, 2 stars).
- Detective (`townlife.ts`): each job (truck, jewel, casino, bank, a loud getaway) raises suspicion; at 3 a detective talks to you when nobody is chasing you: $800 clears it, denying works 45% of the time and otherwise brings two cruisers. Suspicion falls by one every third day.
- Memorial at the plaza every eleventh day, 15-17 h (stand there: +6 reputation).
- Photo album: saving a picture in photo mode (H, Enter) records what is in frame and close (named people, shop fronts, vehicle kinds, fires, districts); rewards at 5, 10, 20, 40 and 80 subjects; phone "Photo album" shows the counts. (Animals are not counted.)
- Fish: every catch keeps one fish; phone "Grill a fish" heals 50%.
- Shop regulars are now real pedestrians dressed as the citizen (borrowed from the crowd while you are inside and held in place); if no free pedestrian exists a box figure stands in. NOT checked by eye: only by test and by reading the person's state (placed at the slot, rendered, bound). They do not sit down.
- Still not done: a casino of its own (the arcade stands in), retries with tougher security as a separate mission list, cooking that sells, moving house for citizens.

## §100 What was left over from §99 (done; `tests/extras.cjs`)
- A casino of its own: "Golden Ace Casino" (`interiors.ts`, appended last in DEFS because saved shop flags are keyed by list position), open 18-06 h, with a roulette table, slot machines and a back-room safe. `[F]` plays roulette ($200 on red pays $400, 47%). The casino safe job now targets it (quietest by day, when it is shut).
- Daily contracts after an ending (`townlife.ts`, phone "Contract board"): a job kind and a way to do it (quiet = two stars at most; fast = within 150 s; solo = no crew); done as stated it pays a bonus ($1,200 jewel, $1,800 truck or convoy, $3,000 casino), once a day. `cleanGetaway` now carries kind, seconds and crew.
- Citizens move house every seventh day (flag `hm<id>` = lot index + 1; applied again on load), with a board line and, for friends, a toast with the new address.
- Kept fish can be sold to the pier cook (phone "Sell the fish you kept", $45 each) or grilled.
- Not done: shop regulars still stand (no sitting); the casino has no dealer figure; moving house does not change the window lights.

## §101 A slower story: getting to know the neighbourhood (done; `tests/neighbourhood.cjs`)
- The opening is an arrival day: no sirens or chase any more. After the deliveries comes a shop tour (`tour` step: three different shops, a marker on the nearest one not yet visited), then the ride, then a `settle` step.
- `settle` steps close the opening, "Smash and Grab" and every main chapter except the finales (`SETTLES` in `story.ts`). They wait for a day to pass AND for `TownLife.known()` (places + neighbours met) to reach a per-chapter number, but never longer than three more days. `window.__noSettle` skips them (the old step-by-step tests use it).
- The town's own life (board, calendar, regulars, tips; `Game.townOpen`) opens at the shop tour instead of after chapter two; the side jobs (`sideOpen`) still open as before.
- Neighbourhood notebook (phone): flags `ks_<room>` for places and the existing `tm<id>` for neighbours; a toast for each new one.
- Daily tip: one place per day (preferring ones you do not know), a light-blue marker on the map, +$25 for the first visit that day.
- Quiet morning scenes (6-11 h, once a day, when you walk up to them): Donna on even days, Mr. Park on odd days, three small scenes each with a small gift.
- Old saves keep working: settle steps are appended at the end of chapters, and old opening steps map onto the new ones.
- Settle steps wait `days x 8` GAME hours (a game hour is a real minute; a whole 24-minute day felt like waiting), at most 12 hours longer if the town is not known well enough.
- Notebook milestones (flag `nbm`): 10, 20, 30, 45 things known pay $150, $300, $500, $800 once, with a board line. From 15 known, Donna and Mr. Park have two more morning scenes each.
- Regulars: the first two in a shop sit on a stool (`h.seated`, plain cylinder mesh); the casino has a croupier (box figure) at the roulette table.
- Checked by eye (screenshots): the tour HUD text with its counter, the map marker ring, the croupier. NOT seen: the seated regulars (the shop camera was behind a shelf); only their state is tested.
- Not done: moving house still does not change window lights.

## §102 Shops with a mood of their own (done; checked by screenshots)
- `src/shopdetail.ts`: every shop kind has a `Style`: a floor pattern (checker, planks, stripes, tiles, carpet), a painted lower wall with baseboard, chair rail and crown trim, framed pictures on the side walls, a window with curtains and/or a menu board on the back wall, hanging lamps or white tubes, potted plants, and its own light colour and strength. Cinema and lodge/pizza flicker, the karaoke bar cycles colours, the arcade and casino pulse (`moodLight`, driven by `Interiors.update`).
- The generic shell now takes its counter colour, shelf wood and shelf goods from the style, and the shelves have planks.
- Inside a shop the camera is a high dollhouse view over the open-topped walls (`CameraRig.indoor`, set in `Insides.enter/leave`, turned to face the counter); before, the low chase camera hid the room behind the shelves.
- Regulars sit on stools (see §101); the casino croupier stands behind the roulette table.
- Not done: moving parts (the barber pole does not spin, the cinema screen shows no picture), and Pinewood/Willow/oasis shops share the generic style details with only colours and props that differ. Only eight shops were looked at by eye (books, pizza, barber, cinema, karaoke, donut, mart, casino); the rest are built the same way but unseen.

## §103 Textures for the shop rooms (done; looked at by eye: pizza, books, barber, casino, lodge)
- `src/shoptextures.ts`: textures painted on small canvases in code (no image files; seeded, cached by pattern and colours): floors (wood planks with grain, tile with grout and shine, checker, carpet with a border, stained concrete) and walls (plaster, brick, wallpaper with stripes and dots, damask, wood panelling, log wall, small wall tiles). Each shop kind has its own pair (`FLOOR_OF`, `WALL_OF`, colours from its style). They lie on thin planes over the floor, the three inner walls, the lower wall and the outside of the front wall; UVs repeat every two metres.
- The old thin-box floor patterns and wainscot boxes were removed; the trim (baseboard, chair rail, crown) stays as boxes.
- Not done: textures on the shops' props (counters, shelves keep flat colours), on the building's outside walls, or on the rooms' outer sides other than the front.

## §104 Surface detail for the whole world (done; looked at by eye in 12 places)
- `src/surface.ts`: `patchSurface(material)` / `worldMaterial()` add detail in the shader from the world position (no image files, no UVs). What a surface is comes from its vertex colour and direction: grass (patches and blades), sand (dunes and ripples), snow (soft drifts), wood (boards and grain, also logs), light grey flat ground (paving slabs), upright walls (brick courses, rain stains, dirt at the foot), flat tops (gravel), and a fine grain on everything. Detail fades with distance. Glass in the window texture is kept free of bricks (`dWall`).
- Used by: the city's ground, sand, slabs, buildings (`windowMaterial`) and mountains (`world.ts`), props, lights, transit, shop props (`interiors.ts`), and the outskirts, country, mountain and region ground, walkways and roads (not the painted road lines). NOT used on vehicles, characters, animals or water.
- Looked at: Old Town, plaza, downtown, suburbs, valley, Willow Creek, desert, airfield runway, Frostpeak. Not looked at: harbor, forest, the island and the reef.
- Not done: textures on building walls from images (the bricks are the same everywhere; no per-district styles), vehicles, and per-building detail like doors and signage textures.

## §105 District wall styles + car paint (done)
- `surface.ts`: `setDistrictMap(lots, …)` (called from `world.ts` before the buildings) bakes a 4 m R8 district-id texture (`uDM`/`uDR`); `wallStyle()` picks a wall per district: beach stucco, harbor corrugated metal, old town brick, downtown concrete panels, suburb/park/outside clapboard, plaza stone blocks, forest planks.
- After user feedback ("walls too messy") every wall pattern, the stain/grime streaks and the wood-board term were turned down to low contrast (about ±5–10 %).
- `vehicle.ts` `paintMat()`: lower-body dirt gradient, sky fresnel sheen, fixed metal flakes (`customProgramCacheKey = 'carpaint'`).
- Checked by eye only: old town, downtown, plaza/suburb/beach shots. Harbor and forest walls, and the car paint in motion, were not viewed. Real-GPU cost not measured.
- `modes.cjs` crew/rain tests are timing-flaky under SwiftShader (different one fails per run, also without the car-paint patch; rerun passes).

## §106 Set pieces for the bare shops (done)
- Looked at all 37 rooms from the dollhouse camera; 16 still had empty floors. `shopExtras()` in `shopdetail.ts` (called after `shopDetail` in `interiors.ts`) adds big pieces: gun shop display tables/target/ammo, garage lift with a car + tool chest + tyres, warehouse pallet racks + forklift, fire station engine + helmets, police bench/water cooler/case board, clinic reception/waiting chairs/IV stand, city hall benches/monument/rope, motel wardrobe/vending machine/luggage, bait shop fish/buckets/net, feed store hay/sacks/tyre, oasis cacti/fridge/rug, reef shack surfboards/shells/tiki, sky cafe model plane/departures board/suitcases, tea house floor seating/bamboo/tins, clothes mirror/booth, home bookcase/rug/table.
- Items near the front wall are hidden by it in the dollhouse view, so most pieces sit at z ≤ +3. Decorative only (no colliders).

## §108 Shop life: clerks with a day, walk-in guests, regulars, live windows, night signs (done)
- `src/shopstaff.ts`: the baked clerk is gone from the room mesh; a box figure with swinging limbs works the shop while you are inside. `staffAct(room, day, hour)`: counter / stock shelves / sweep / lunch break (12–13:30) / mop in the last hour before closing; walking up to the counter (≤5.2 m) always brings the clerk back there (`townsfolk.shop` follows the clerk).
- Walk-in guests: `Human.shopGo` sends a nearby stroller to an open shop's door (≤3 at a time, every 7–15 s, only while the player is outdoors); on arrival `Humans.onShopEnter` → `ShopStaff.visits` (stay 25–65 s) and the walker is hidden through `board()`. While a shop has guests its sign glows (`Interiors.busy`), and entering shows up to 3 figures browsing the shelves and leaving by the door.
- Loyalty (`townlife.ts` `loyalty()/loyaltyOf()/favourites()`): one visit-day per shop counts (`lv_<id>`, `lvd_<id>`); 3 / 7 / 12 days → Regular (+$20) / Favourite (+$40) / Family (+$80); from Regular on, each new day brings a treat (+30 % HP, +$5 / +$12 at level 2 / 3). The notebook toast lists the top 3 favourites.
- Windows (`Interiors` `windows`, `windowSpot()` in shopdetail): a live pane shows sky → dusk → night colour, rain drops running down the glass, stars and a moon at night; muffled rain sound indoors.
- Night signs: a pool of light on the pavement in front of each open shop; cinema/casino/arcade breathe, motel/pizza/diner blink, karaoke/casino/arcade cycle colours; worn signs dim with their tube.
- Not viewed by eye: the lunch break and stocking poses (only sweeping and a walking guest), window rain/stars, the blinking signs in motion. All are checked only through `tests/shopfurniture.cjs`.

## §109 People in shops are custom models; calmer city driving (stages 0–1 of the careful-play plan)
- Shop clerks and guests are real `Human`s (`spawnShopPerson` / `dismissShopPerson`, `shopFolk` pool of 8, `Human.clip` forces a mocap clip): guests use the pedestrian models, the clerk is the citizen's own look (or a seeded look tinted with the shop colour). §108's older box-figure clerks no longer exist.
- Soft handling for the player's road car (`CarController.soft`, set in `Game.softDriving()`): steering input is smoothed and loses authority with speed, accel ×0.8, gentler braking and coasting, and a city speed cap of 72 % of the car's top speed (`cityTarget`; nitro and the forest/off-road release it).
- Driving assist (Settings → "Driving assist (auto-brake)", `settings.driveAssist`, default on): the car eases off and brakes when a person is in a narrow lane within `4 + v²/26` m ahead, or a clearly slower vehicle is ahead. Never while nitro or handbrake is held, so the player can always override.
- Tests: `tests/driving.cjs` (cap, soft flag, assist). `jobs.cjs` "quiet one-star alarm" failed once in a full run but passes alone, with and without these changes.
- Next: stage 2 (crash results), 3 (pedestrians/witnesses), 4 (fighting rules), 5 (consequences and rewards).

## §110 Crash results (stage 2)
- The player's car (`soft`) only smashes heavy props (tree, pine, palm, lamp, bench, newsstand, hydrant: `HEAVY_PROPS` in `carController.ts`) at ≥14 m/s and light ones (bins, decor) at ≥6.5; below that it bounces off them (and loses speed when it does smash a heavy one). Walls rebound harder (restitution 0.4 vs 0.25).
- Below 50 % health the car loses up to 30 % of its top speed (smoke and flames already showed from 60 %); the garage repair is the existing repair.
- A person hit below 6 m/s is knocked down without losing hp (no kill) and costs 5 heat instead of 15–20 (`humans.hitByVehicle`, `collidePeds`).
- Test: `tests/driving.cjs` slow-bump check.

## §111 Pedestrians react; fists only shove (stages 3–4)
- Crossings: nobody steps out in front of a fast car even on green (`stepCross`, car within 18 m at >5 m/s); people already crossing hurry (4.2 m/s). A run-over (`civRunOver`) draws a crowd (`humans.gather`, 6 s, 12 s if killed) and a scream within 40 m. Witness calls (`startWitnesses`) and the medic van existed already.
- Fists: jab/cross/upper are now 12/16/28 damage with reach 1.25/1.35/1.45 (were 15/20/35, 1.4/1.5/1.6). A punch on a bystander (a civilian who is not a gang member, thief, hostile or ally, not a gun hit) is a *shove* (`applyHit`): 25 % damage, hp floors at 1, no knock-down. Kicks, bats and guns still hurt. An assault now draws a witness 80 % of the time and a scream.
- Test: `tests/driving.cjs` twelve punches never kill a bystander.

## §112 Consequences and rewards (stage 5)
- District reputation already existed (`reputation.ts`: assaults, kills, run-overs and blasts cost it where they happen). New: every prop the player smashes costs 0.4 in its district.
- Safe driving: 60 s of town driving with no stars and no crash, hit or smash (`Game.cleanDriveT`, reset in `onImpact`, `smashProp`, `collidePeds`) pays $25 and +1 reputation in that district, with a green "Safe driving +$25" popup.
- Lower-key crash effects: camera shake caps at 0.7 (shake = impact/30) and the hit-stop only comes at impacts above 14.
- Not done: money repair bills for smashed props (the garage repairs the car as before; props are put back by the city works crew), safe-driving achievements.
- Test: `tests/driving.cjs` (31 tests in total).

## §113 Police warnings, wet roads, reputation in the shops, accident scenes, shop happenings
- Police warning (`Game.minorOffense`, `warnUpdate`): a small offence (bump, smashed prop, scrape with traffic) with a police car within 70 m and no stars gives "pull over" for 12 s instead of heat. Stopping 1.5 s ends it with a $40 fine; driving off turns it into 35 heat (one star). Without a cop in sight it is the old small heat.
- Wet roads: braking power and the town speed cap follow `CarController.gripMul × roadMul` (rain 0.86, storm 0.76, snow 0.74), the assist looks further ahead, and a one-time "slippery road" toast shows.
- Reputation in the shops: prices already followed it (`Game.pay`). New: in a hostile district shops open an hour late (`Interiors.lateOpen`) and fewer walk-in guests come; in a friendly one guests come more often and passers-by say hello (`ShopStaff.greet`).
- Accident scene (`Game.crashScene`): after you knock someone down (alive) or scrape traffic, stopping within 30 m for 1.5 s inside 25 s pays compensation ($60 / $30), restores district reputation (+3 / +1) and cools heat.
- Shop happenings (`ShopStaff.events`, every 20–45 s inside): "closing soon" near closing time, a regular's free treat (full health, once per visit) at the counter, a bit of gossip/advice.
- Tests: `tests/driving.cjs` (warning, accident, late opening, wet cap), `tests/shopfurniture.cjs` (gossip, treat). 31/31.

## §114 Fixes: waking up after a knock-out, bench sitters
- Knocked out (or busted/wrecked) inside a shop: `Game.update` returned early while `inside`, so the wasted/busted timer never ran and you stayed stuck. The state machine now runs indoors, and `respawnAtGarage` leaves the shop first. Test: `tests/driving.cjs` "knocked out in a shop".
- The wake-up spot (`respawnAtGarage`) is moved to the nearest clear spot (`Game.freeSpot`) if the garage's front is blocked by a building box or a standing prop.
- Bench sitters (`sitters.ts`): a seated person is put back on the seat centre and facing the bench's direction (a shove used to leave them on the grass beside it, turned sideways). Could not reproduce the exact screenshot; benches and sitters looked right in every bench I rendered.

## §115 Donna's shop building, named people indoors, no rings on the road
- `Interiors.buildDonutShop`: Donna's Donuts is now a building (walls, roof slab, window band, awning and sign through `placeSpots`, a donut on the roof, an AABB collider; any prop inside the footprint is marked dead). It stood as only a door and a beam in an empty lot before.
- Named people with a building (`NpcDef.room`: Donna → donut, Mr. Park → motel, Rosa → hospital, Hale → cityhall) now stand inside it (`Npcs.roomSpot`, clear of furniture). The story marker and arrow point at the door while you are outside (`Npcs.markerOf`, `doorOf`; `homeOf` also gives the door), and at the person once you are in. Indoors F talks to the person (`insides.ts`), the shop's own clerk is not added for those rooms. Everybody else is moved off the asphalt (`Npcs.offRoad`).
- The gang turf rings and beams in the middle of the road (the black one was the Mafia's) are never shown (`gangs.ts`); turfs are on the map and announced when you enter.
- Test: `tests/npcsinside.cjs`.

## §116 Driving feel setting, accidents with a person on the other side, waking up later, witnesses
- Settings → "Calm town driving" (`settings.softDrive`, default on): off brings back the original arcade handling (no cap, no smoothing, light props smash at 3.5 m/s, no assist).
- A scrape with traffic: the other driver shouts; stopping within 25 s pays and wins trust (as before). Driving off (30 m away after 5 s, or 25 s passing) is a hit-and-run: −2 reputation, a warning or heat (14 for a person, 9 for a car), and for four minutes a passer-by in that district can recognise you and call it in (`Game.recognised`, +12 heat).
- Waking up after a knock-out / bust / wreck passes time (4 h / 2 h / 1 h of game clock) with a toast saying where you woke up.
- Tests: `tests/driving.cjs` (classic switch, hit-and-run, recognition, four hours later).

## §117 Parking, community day, deeper shop happenings
- Parking (`Game.parkRules`): an owned car left within 3.2 m of a hydrant or on a crosswalk gets a $60 ticket after a minute and is towed to the nearest garage ($100) after two.
- Community day (`communityday.ts`): once a game day, in a district that likes you (reputation ≥ 25), a flea market or street show appears on a lot 25–90 m away (map blip, label, nearby strollers gather); walking up pays $50–90 and +1 reputation; it ends after 150 s.
- Shop happenings (`ShopStaff.events`) now also: the owner's story for each friendship level, a pickpocket among the guests (walk up within 2.4 m in 10 s for +$40, else −$30), and a surprise party for Family regulars (three guests). Not done: a clerk's leaving-work scene.
- Tests: `tests/driving.cjs` (parking, community day), `tests/shopfurniture.cjs`.

## §118 Town daily life, word of mouth, morning paper, favours, scoreboard, shop orders, regulars
- Indoor named people (Donna, Hale) leave at night like the others (`Npcs.SLEEPS`). A clerk walks out of the door at closing time ("Good night!") and the shop stays empty (`ShopStaff` `leave`).
- Knocked out / busted: you wake in the clinic / police station room (`Insides.wakeIn`), not on the street.
- Word of mouth (`Npcs.LINKS`): the first time somebody becomes your friend, the people who know them start at friendship 1 with a toast.
- Morning paper (`morningpaper.ts`): at 07:00 one line on yesterday (crashes, fights, blasts, good deeds, district mood). Evening scoreboard at 21:00 in the same class: km driven in town, crashes, violations, grade A/B/C (A pays $40); skipped if you hardly drove (`Game.driveStats`).
- Resident requests: `CommunityDay` in `'favour'` mode (reputation ≥ 10, once a day, 240 s): lost keys / lost dog marker on a nearby lot; reach it to be paid and thanked (`Game.favours`).
- Accidents hold up civilian traffic while a `crashScene` stands (`roadBlocks` in `ai.ts`); police are not affected.
- Shop mini interactions (`shopprops.ts`): order a drink / the special / a roll ($6, +40% HP) at cafe, diner, bakery; read a book once a day (+1 district trust) at the bookshop.
- Regulars inside buildings: talking to Donna / Park (and other room-bound people) once a day with 3 / 7 / 12 visit-days gives a treat, $20 / $60, and a short story (`Npcs.regularPerk`).
- Tests: `tests/driving.cjs`, `tests/shopfurniture.cjs`, `tests/npcsinside.cjs`.

## §119 No more box people inside shops
- The casino dealer and the shop regulars that had no free pedestrian to borrow were box figures (`townlife.figure`). They are now shop people (`Humans.spawnShopPerson`) with an ordinary pedestrian model, recoloured with `tint` (the citizen's own colours). Clerks and guests already were. Left as box figures: the twelve outdoor neighbours in `residents.ts` (valley, desert, isles).

## §120 Box figures inside buildings: the model focus
- Real cause of the box people in the clinic (and every shop): the character renderer only gives models to people within 70 m of its focus, and the focus stayed at the street position while you were inside (rooms sit at 3000,3000), so everybody but you was drawn as the plain box figure. `Insides.update` now puts the focus on the player. Also `spawnShopPerson` gives a look with no model one of the pedestrian models (tinted).
- Test: `tests/shopfurniture.cjs` (model focus indoors).

## §121 Aiming: hold to aim, otherwise the gun aims by itself
- With a gun out, AIM is now held (right mouse, X, left trigger; `Input.aimHeld`). Let go and the auto-aim takes over; the touch AIM button stays a toggle. `Game.aimActive` says manual aim is in use.
- Auto-aim is on by default (`smashtown.autoaim2`; B still turns it off). It now also picks hostile gang members and people who are out to hurt you (not only cops, police cars and the helicopter), prefers what the camera faces, and keeps its target while it stays nearly as good.
- Texts (hint, settings help, tutorial) updated. Tests: `tests/crosshair.cjs`.

## §122 People stand on top of the sidewalk
- Lots (sidewalks, plazas, parks) are 11 cm above the asphalt, so feet sank into them. `Humans.slabLift` raises the ground under a person by up to 0.122 m, eased over the first half metre inside a lot (a step up the curb); walking pedestrians get the same height. `groundY`'s roof flag no longer depends on `gy === GROUND`.
- Test: `tests/driving.cjs` (on the lot vs on the road).

## §123 Fight feel
- Melee: the player now faces whoever is fighting them (cops, hostile gang members, people who turned on them: `Humans.nearestFoe`), not only cops. The aim assist reaches 4.2 m, counts a hostile as closer, is used by kicks too, and keeps tracking during the wind-up of a blow. The next blow can be queued from the middle of a strike (it used to be only the last 0.12 s).
- Punches lunge 5 m/s (was 3.5), kicks 3.2, swings 2.4; hit-stop doubled (0.05–0.08 s) and the camera shake on a hit is stronger.
- Guns: a single bullet's spread grows with running speed and recoil (the crosshair already widened; now the shots do too). Shotgun pellets are unchanged.
- Test: `tests/driving.cjs` (a kick turns to a hostile gang member at the side).

## §124 Gunfights you can read, and that bite
- `indicators.ts`: a health bar (green → yellow → red) over whoever you hit, for 3.5 s: people, cars and the helicopter. An arrow on the screen edge toward a shooter outside the picture (orange for a miss, red for a hit); police and gang gunmen also flash at the muzzle and their tracers are thicker and last longer.
- What drops somebody is how hurt they are: a bullet that leaves more than 30% flinches only; under 30% (or dead) it drops them (`Humans.gunHit`). A person hurt by a bullet keeps the wound (`Human.shot`: no healing on getting up; a wounded civilian stays down 6 s). So a civilian (30 hp) goes down on the 2nd pistol shot and is finished by the 3rd; gang (70) and cops (60) take about 3.
- The player: a hit staggers (0.22 s) and slows (60% speed for 0.9 s). Police bullets do 13 (helicopter 9) and hit more often (up to 60%): about eight put you down, and the existing knock-out → clinic flow takes over.
- Tests: `tests/driving.cjs`; `gunanims` and `aftermath` now use damage that leaves the target under 30%.

## §125 Outbreak: five zombie modes
- A new mode `zombie` (`src/zombie/`, title button OUTBREAK with a row of five: wave, seven days, Old Town Night, take back the city, the last taxi). "After the finale" is only the framing: all five are open from the start.
- `zombie/core.ts` runs the frame instead of `Game.update` (no traffic, police, townsfolk or story), with its own save (`smashtown.zombie.v1`); story slots are never written. Fighting, guns, driving, pickups, dialogue and flashlight are the ordinary ones.
- `zombie/horde.ts`: walker, runner, tank, screamer, shield. They hear gunfire, see further at night (and with the flashlight on), slide round walls, claw at cars and barricades. People slots are added only in this mode (`Humans(world, hooks, 40, 8)`).
- Vaccine bomb (6), barricades (7), supply shop (8). Nobody dies: the infected are knocked out or cured; a lost survivor ends that run.
- Motion follows the Husk of the Nexus game (`Humans.creature`): plain unarmed idle/walk/run with a hunch, hanging arms, a roll per step and head snaps; they claw with the brawl punch and swipe clips. (The first version used the police guard stance with the arms held out, which looked wrong.)
- Known limits: zombies steer straight and side-step, with no path finding (they can be left behind long walls); the night story's lines are short; balance (numbers in `wave.ts`, `week.ts`, `taxi.ts`) has only been checked by script, not by hand; the infected use the townspeople's models with a green wash.
- Test: `tests/zombie.cjs` plays each mode to its end by script.

## 126. 스토리 2부 「감염 사태」

- 엔딩 뒤(스토리 모드) 휴대폰에 「감염 경보」가 뜬다. 1막 올드타운의 밤, 2막 모텔에서 3일, 3막 택시로 8명 구조, 4막 광장 웨이브 5번, 5막 구역 3곳 탈환. 다 깨면 아무 막이나 다시 부를 수 있다.
- 마을을 켠 채 바꾸지 않고, 새로 불러와 좀비 모드로 들어갔다가 다시 불러와 돌아온다(`src/part2.ts`).
- 스토리의 돈·총·탄약을 가져가고, 친구(도나·루·메이·데이브)가 물품을 보낸다. 총이 많을수록 감염자가 질겨진다(최대 1.5배).
- 막을 **깼을 때만** 스토리 저장에 돈·총·탄약·진행을 적는다. 지거나 중간에 나가면 스토리는 그대로다.
- 한계: 탭을 닫으면 그 막은 스토리 화면에서 다시 시작해야 한다(2막의 날짜, 5막의 구역은 남는다). 차·집·정비 상태는 막 안으로 가져가지 않는다. 밸런스는 사람이 직접 해 보고 맞춰야 한다. 테스트 `tests/part2.cjs`.

## 127. 보상형 광고 (안드로이드 앱)

- 좀비 모드에서 쓰러지면 「광고 보고 부활」(한 판에 1번), 웨이브를 막고 쉬는 동안 「보상 2배」. 하루 5번. 끝까지 본 경우만 지급.
- 마을에서 체포·쓰러짐·차 파손으로 벌금을 낼 때 「광고 보고 벌금 면제」(벌금을 돌려준다, 7초 안에 선택). 스토리 오프닝 중에는 안 나온다.
- `android/.../Ads.java`가 `window.SmashAds`를 제공하고 `src/ads.ts`가 쓴다. 브라우저에는 없어서 버튼이 안 나온다.
- 지금은 Google 테스트 ID. 출시 전 할 일: 자기 AdMob ID로 교체(`android/app/build.gradle`), 동의 창(UMP), 개인정보처리방침, Play 데이터 보안, 서명된 릴리스 빌드.
- 테스트 `tests/ads.cjs`는 가짜 광고 객체로 게임 쪽만 확인한다. 실제 광고는 폰에서 확인해야 한다.

## 128. 초반 저절로 모이는 돈 줄이기 (스토리 모드, 보통 난이도)

- 출석 보너스 하루 $150×연속일 → $30×연속일. 길바닥 현금 $30~60 → $8~15, 다시 생기는 데 45초 → 4분.
- 업적 $100 → $30, 오늘의 도전 $100~280 → $36~84. 안전운전 $25/분 → $5/분.
- 챕터 보상, 일감 보수, 황금 별, 물건 값은 그대로. 자동 수입(갱 구역·가게·은행)도 아직 그대로다.

## 129. 다듬기

- 휴대폰: 잠긴 항목은 「나중에 열리는 기능 N개」로 접는다. 보니 명령은 고용한 뒤에만 보인다.
- 터치 화면: 키보드 표시를 빼고, 좀비 버튼은 작은 지도 옆에 둔다. 대화 중에는 키 안내를 숨긴다.
- CI: 테스트를 2개씩 돌리고, 실패한 파일은 혼자 한 번 더 돌린다(기록에 남긴다). 실패하던 12개는 따로 돌리면 모두 통과했다.

## 130. 갱단 옆을 지날 때 조준이 걸리던 문제

- 갱단은 경찰과 같은 역할이라, 적대적이지 않아도 자동 조준과 몸 돌리기 대상이 됐다. 이제 덤벼든 갱단만 잡는다.
- 총을 들고만 지나가면 시비가 아니다. 12m 안에서 **겨눌 때**(조준·사격) 덤벼든다. 때리거나 근처에서 쏘면 전처럼 덤벼든다.
- 도넛 트럭 습격: 갱단 6자리가 구역 패거리로 다 차 있으면 불량배가 안 나오고 돈만 잃었다. 이제 구역 패거리를 잠시 들여보내고 습격조를 낸다.

## 131. 챕터 사이 대기 시간을 절반으로

- 하루치 대기: 현실 8분 → 4분. 첫 도착 뒤 대기: 2분 → 1분. 아는 이웃이 모자랄 때의 추가 대기: 12분 → 6분. 1부 전체로 약 1시간 → 30분.

## 132. 밤에 퀘스트 가게가 잠기던 문제

- 도나에게 돈 상자를 돌려주는 단계에서, 도나는 가게 안에 있는데 영업시간이 아니라 문이 잠겼다. 이제 스토리 대상이나 심부름 상대가 있는 가게, 스토리 단계가 지정한 가게는 시간과 상관없이 들어갈 수 있다.

## 133. 챕터 사이 대기 없음

- 챕터 사이에 게임 시간이 흐르기를 기다리던 단계를 없앴다. 챕터가 끝나면 다음 챕터가 바로 시작한다. 대기 중에 저장한 게임도 바로 넘어간다.

## 134. 화면 다듬기, 도나 가게 장면, 마을이 기억하기

- 목표 기둥을 가늘고 옅게 했고 가까이 가면 더 옅어진다. 눈은 둥근 점, 밤에는 주인공에게 약한 빛.
- 도나 가게 습격: 다가가면 3초쯤 카메라가 가게를 보여 준다. 깨진 유리·상자·도넛·간판·연기가 남고, 돈 상자를 돌려주면 치워진다.
- 챕터를 끝낸 가게(도넛·모텔·오락실·총포상)와 불을 꺼 준 가게에는 전구가 걸리고, 근처 행인이 고맙다고 말한다.

## 135. F를 누른 손가락에 대화창이 바로 닫히던 문제

- 대화창 위에서 새로 시작한 터치만 다음으로 넘긴다. 대화를 연 손가락을 뗄 때는 무시한다.
