import { OCR_FUZZY_THRESHOLD, ocrSimilarity } from './ocrCorrect';

/**
 * 젠레스 존 제로 한국어 표기 카탈로그.
 *
 * - 캐릭터 이름은 공식 한국어 홈페이지/한국어 DB에서 확인한 표기를 사용한다.
 * - 세트 이름도 한국어 표기 확인분만 수록한다.
 * - 세트 태그는 2세트 효과를 보고 붙인 "추정 분류"이며, 세트 효과 수치는 저장하지 않는다.
 * - 목록에 없는 이름은 사용자가 직접 입력할 수 있다(강제 선택 아님).
 */

export const CHARACTER_ELEMENTS = ['물리', '서슬', '불', '얼음', '서리', '전기', '에테르', '현묵', '바람', '루멘', '요원'] as const;
export const CHARACTER_ROLES = ['강공', '격파', '이상', '지원', '방어', '명파', '단조'] as const;
export const CHARACTER_FACTIONS = [
  '교활한 토끼굴',
  '오볼로스 소대',
  '방위군·실버 소대',
  '빅토리아 하우스키핑',
  '칼리돈의 자손',
  '대공동 6과',
  '벨로보그 중공업',
  '형사특수팀',
  '모킹버드',
  '스타즈 오브 리라',
  '운규산',
  '괴담방',
  '도시 관리부',
  '파에톤',
  'AOD',
  '크람푸스의 검은 가지',
  '플린트 공방',
  '공역순찰국',
  '다야트 결사단',
  '외무전략국',
  '로스캘리퍼',
  '리두 타임즈',
  '알 수 없는 영역',
] as const;

export type CharacterElement = (typeof CHARACTER_ELEMENTS)[number];
export type CharacterRole = (typeof CHARACTER_ROLES)[number];
export type CharacterFaction = (typeof CHARACTER_FACTIONS)[number];

export interface CharacterCatalogEntry {
  id: string;
  name: string;
  element: CharacterElement;
  role: CharacterRole;
  faction: CharacterFaction;
  /** 검색 보조용. 화면에는 표시 이름만 노출한다. */
  aliases?: string[];
  /** 아직 출시되지 않은 베타 캐릭터. */
  beta?: boolean;
}

export const CHARACTER_CATALOG: CharacterCatalogEntry[] = [
  { id: 'nekomata', name: '네코미야 마나', element: '물리', role: '강공', faction: '교활한 토끼굴', aliases: ['네코마타', 'Nekomata'] },
  { id: 'soldier-11', name: '「11호」', element: '불', role: '강공', faction: '오볼로스 소대', aliases: ['11호', 'Soldier 11'] },
  { id: 'caesar', name: '카이사르 킹', element: '물리', role: '방어', faction: '칼리돈의 자손', aliases: ['카이사르', 'Caesar King'] },
  { id: 'miyabi', name: '호시미 미야비', element: '서리', role: '이상', faction: '대공동 6과', aliases: ['미야비', 'Miyabi'] },
  { id: 'koleda', name: '콜레다 벨로보그', element: '불', role: '격파', faction: '벨로보그 중공업', aliases: ['콜레다', 'Koleda'] },
  { id: 'lycaon', name: '본 리카온', element: '얼음', role: '격파', faction: '빅토리아 하우스키핑', aliases: ['리카온', 'Lycaon'] },
  { id: 'lighter', name: '라이터', element: '불', role: '격파', faction: '칼리돈의 자손', aliases: ['Lighter'] },
  { id: 'burnice', name: '버니스 화이트', element: '불', role: '이상', faction: '칼리돈의 자손', aliases: ['버니스', 'Burnice White'] },
  { id: 'grace', name: '그레이스 하워드', element: '전기', role: '이상', faction: '벨로보그 중공업', aliases: ['그레이스', 'Grace Howard'] },
  { id: 'ellen', name: '엘렌 조', element: '얼음', role: '강공', faction: '빅토리아 하우스키핑', aliases: ['엘렌', 'Ellen Joe'] },
  { id: 'harumasa', name: '아사바 하루마사', element: '전기', role: '강공', faction: '대공동 6과', aliases: ['하루마사', 'Harumasa'] },
  { id: 'rina', name: '알렉산드리나 세바스티안', element: '전기', role: '지원', faction: '빅토리아 하우스키핑', aliases: ['리나', 'Alexandrina Sebastiane'] },
  { id: 'yanagi', name: '츠키시로 야나기', element: '전기', role: '이상', faction: '대공동 6과', aliases: ['야나기', 'Yanagi'] },
  { id: 'zhu-yuan', name: '주연', element: '에테르', role: '강공', faction: '형사특수팀', aliases: ['주 위안', 'Zhu Yuan'] },
  { id: 'qingyi', name: '청의', element: '전기', role: '격파', faction: '형사특수팀', aliases: ['Qingyi'] },
  { id: 'jane', name: '제인 도', element: '물리', role: '이상', faction: '형사특수팀', aliases: ['제인', 'Jane Doe'] },
  { id: 'hugo', name: '휴고', element: '얼음', role: '강공', faction: '모킹버드', aliases: ['Hugo'] },
  { id: 'astra', name: '아스트라', element: '에테르', role: '지원', faction: '스타즈 오브 리라', aliases: ['아스트라 야오', 'Astra Yao'] },
  { id: 'evelyn', name: '이블린 슈발리에', element: '불', role: '강공', faction: '스타즈 오브 리라', aliases: ['이블린', 'Evelyn Chevalier'] },
  { id: 'vivian', name: '비비안', element: '에테르', role: '이상', faction: '모킹버드', aliases: ['Vivian'] },
  { id: 'trigger', name: '「트리거」', element: '전기', role: '격파', faction: '오볼로스 소대', aliases: ['트리거', 'Trigger'] },
  { id: 'yixuan', name: '의현', element: '현묵', role: '명파', faction: '운규산', aliases: ['Yixuan'] },
  { id: 'zero-anby', name: '0호·엔비', element: '전기', role: '강공', faction: '방위군·실버 소대', aliases: ['0호 엔비', '제로 앤비', 'Zero Anby'] },
  { id: 'jufufu', name: '귤복복', element: '불', role: '격파', faction: '운규산', aliases: ['Ju Fufu'] },
  { id: 'alice', name: '앨리스 타임필드', element: '물리', role: '이상', faction: '괴담방', aliases: ['앨리스', 'Alice Thymefield'] },
  { id: 'yuzuha', name: '우키나미·유즈하', element: '물리', role: '지원', faction: '괴담방', aliases: ['유즈하', 'Yuzuha'] },
  { id: 'anby', name: '엔비', element: '전기', role: '격파', faction: '교활한 토끼굴', aliases: ['앤비', '앤비 데마라', '엔비 데마라', 'Anby'] },
  { id: 'nicole', name: '니콜 데마라', element: '에테르', role: '지원', faction: '교활한 토끼굴', aliases: ['니콜', 'Nicole Demara'] },
  { id: 'corin', name: '코린 위크스', element: '물리', role: '강공', faction: '교활한 토끼굴', aliases: ['코린', 'Corin'] },
  { id: 'billy', name: '빌리 키드', element: '물리', role: '강공', faction: '교활한 토끼굴', aliases: ['빌리', 'Billy Kid'] },
  { id: 'anton', name: '앤톤 이바노프', element: '전기', role: '강공', faction: '벨로보그 중공업', aliases: ['앤톤', 'Anton Ivanov'] },
  { id: 'ben', name: '벤 비거', element: '불', role: '방어', faction: '벨로보그 중공업', aliases: ['벤', 'Ben Bigger'] },
  { id: 'soukaku', name: '소우카쿠', element: '얼음', role: '지원', faction: '대공동 6과', aliases: ['아사바 소우카쿠', 'Soukaku'] },
  { id: 'lucy', name: '루시', element: '불', role: '지원', faction: '칼리돈의 자손', aliases: ['Lucy'] },
  { id: 'seth', name: '세스 로웰', element: '전기', role: '방어', faction: '형사특수팀', aliases: ['세스', 'Seth Lowell'] },
  { id: 'piper', name: '파이퍼 휠', element: '물리', role: '이상', faction: '칼리돈의 자손', aliases: ['파이퍼', 'Piper Wheel'] },
  { id: 'pulchra', name: '펄크라 페리니', element: '물리', role: '격파', faction: '칼리돈의 자손', aliases: ['펄크라', 'Pulchra Fellini'] },
  { id: 'pan-yinhu', name: '반인호', element: '물리', role: '방어', faction: '운규산', aliases: ['Pan Yinhu'] },
  // 2.3~3.4 한국어 공식 표기/나무위키 기준 보강
  { id: 'ye-shining', name: '엽빛나', element: '서슬', role: '강공', faction: '운규산', aliases: ['엽빛나', 'Ye Shining', 'Ye Shunguang'] },
  { id: 'seed', name: '시드', element: '전기', role: '강공', faction: '오볼로스 소대', aliases: ['Seed'] },
  { id: 'sicia', name: '시시아', element: '전기', role: '강공', faction: '도시 관리부', aliases: ['Sicia'] },
  { id: 'secillia', name: '세실리아', element: '바람', role: '지원', faction: 'AOD', aliases: ['세실리야', '세실리아 로레이', 'Secilia', 'Cecilia', 'Cecilia Lorei'], beta: true },
  { id: 'pyrois', name: '피로이스', element: '에테르', role: '강공', faction: '파에톤', aliases: ['Pyrois'] },
  { id: 'aria', name: '아리아', element: '에테르', role: '이상', faction: 'AOD', aliases: ['Aria'] },
  { id: 'nangong-wu', name: '남궁우', element: '에테르', role: '격파', faction: 'AOD', aliases: ['Nangong Wu', 'Nangong Yu'] },
  { id: 'suna', name: '수나', element: '물리', role: '지원', faction: 'AOD', aliases: ['Suna'] },
  { id: 'ban-yak', name: '반악', element: '불', role: '명파', faction: '크람푸스의 검은 가지', aliases: ['Ban Yue', '半岳'] },
  { id: 'zhao', name: '자오', element: '얼음', role: '방어', faction: '크람푸스의 검은 가지', aliases: ['Zhao'] },
  { id: 'manato', name: '코마노 마나토', element: '불', role: '명파', faction: '괴담방', aliases: ['마나토', 'Manato'] },
  { id: 'dialyn', name: '다이아린', element: '물리', role: '격파', faction: '괴담방', aliases: ['Dialyn'] },
  { id: 'idhari', name: '이드하리', element: '에테르', role: '명파', faction: '괴담방', aliases: ['Idhari'] },
  { id: 'lucia', name: '루시아', element: '에테르', role: '지원', faction: '괴담방', aliases: ['Lucia'] },
  { id: 'orphie', name: '오피 & 「도깨비불」', element: '불', role: '강공', faction: '오볼로스 소대', aliases: ['오피', 'Orphie', '도깨비불'] },
  { id: 'promia', name: '프로미아', element: '얼음', role: '이상', faction: '크람푸스의 검은 가지', aliases: ['Promia', 'Promeia'] },
  { id: 'starlight-billy', name: '스타라이트·빌리', element: '물리', role: '명파', faction: '교활한 토끼굴', aliases: ['스타라이트 빌리', 'Starlight Billy'] },
  { id: 'sigrid', name: '시그리드·드라주르', element: '얼음', role: '강공', faction: '공역순찰국', aliases: ['시그리드', 'Sigrid'] },
  { id: 'norma', name: '노르마·할로웰', element: '불', role: '격파', faction: '외무전략국', aliases: ['노르마', 'Norma Hollowell'] },
  { id: 'belina', name: '벨리나·에어기드', element: '바람', role: '이상', faction: '외무전략국', aliases: ['벨리나', 'Belina Aegid', 'Velina Airgid'] },
  { id: 'remiel', name: '레미엘 댄', element: '루멘', role: '이상', faction: '다야트 결사단', aliases: ['레미엘', 'Remiel Dan', 'Remielle Dan'] },
  { id: 'roxy', name: '록시·이프리타·프라이스', element: '바람', role: '격파', faction: '플린트 공방', aliases: ['록시', 'Roxy'] },
  { id: 'phoenix', name: '피닉스 레파엘라', element: '불', role: '이상', faction: '플린트 공방', aliases: ['피닉스', 'Phoenix Raphael', 'Phoenix Reffaella'] },
  { id: 'claret', name: '클라렛·플린트', element: '전기', role: '단조', faction: '플린트 공방', aliases: ['클라렛', 'Claret Flint'] },
  { id: 'severian', name: '세베리안 로웰', element: '바람', role: '강공', faction: '크람푸스의 검은 가지', aliases: ['세베리안', 'Severian Lowell'] },
  { id: 'sunbringer', name: '태양을 가져온 자', element: '요원', role: '단조', faction: '로스캘리퍼', aliases: ['선브링어', 'Sunbringer'] },
  { id: 'kafka', name: '카프카', element: '전기', role: '이상', faction: '알 수 없는 영역', aliases: ['Kafka'] },
  { id: 'robin', name: '로빈', element: '에테르', role: '방어', faction: '알 수 없는 영역', aliases: ['Robin'] },
  { id: 'hugie', name: '휴기 허먼드', element: '얼음', role: '명파', faction: '리두 타임즈', aliases: ['휴기', 'Hugie', 'Hugie Hermond'], beta: true },
];

export interface SetCatalogEntry {
  id: string;
  name: string;
  /** 2세트 효과를 보고 붙인 추정 분류. 공식 추천/확정 효과가 아니다. */
  tags: string[];
  aliases?: string[];
  /** 아직 출시되지 않은 베타 세트. 수치와 효과가 바뀔 수 있다. */
  beta?: boolean;
}

export const SET_CATALOG: SetCatalogEntry[] = [
  { id: 'woodpecker-electro', name: '딱따구리 일렉트로', tags: ['치명'], aliases: ['Woodpecker Electro'] },
  { id: 'puffer-electro', name: '복어 일렉트로', tags: ['관통'], aliases: ['Puffer Electro'] },
  { id: 'shockstar-disco', name: '쇼크스타 디스코', tags: ['기타'], aliases: ['Shockstar Disco'] },
  { id: 'freedom-blues', name: '자유의 블루스', tags: ['이상'], aliases: ['Freedom Blues'] },
  { id: 'hormone-punk', name: '호르몬 펑크', tags: ['공격'], aliases: ['Hormone Punk'] },
  { id: 'soul-rock', name: '소울 록', tags: ['생존'], aliases: ['Soul Rock'] },
  { id: 'swing-jazz', name: '스윙 재즈', tags: ['에너지'], aliases: ['Swing Jazz'] },
  { id: 'chaos-jazz', name: '카오스 재즈', tags: ['이상'], aliases: ['Chaos Jazz'] },
  { id: 'proto-punk', name: '원시 펑크', tags: ['생존'], aliases: ['Proto Punk'] },
  { id: 'inferno-metal', name: '불지옥 메탈', tags: ['공격'], aliases: ['Inferno Metal'] },
  { id: 'chaos-metal', name: '카오스 메탈', tags: ['치명'], aliases: ['Chaos Metal'] },
  { id: 'thunder-metal', name: '썬더 메탈', tags: ['공격'], aliases: ['Thunder Metal'] },
  { id: 'polar-metal', name: '극지 메탈', tags: ['공격'], aliases: ['Polar Metal'] },
  { id: 'fanged-metal', name: '송곳니 메탈', tags: ['공격'], aliases: ['Fanged Metal'] },
  { id: 'branch-blade-song', name: '나뭇가지 검의 노래', tags: ['치명'], aliases: ['Branch & Blade Song'] },
  { id: 'astral-voice', name: '고요 속의 별', tags: ['공격'], aliases: ['Astral Voice'] },
  { id: 'shadow-harmony', name: '그림자처럼 함께', tags: ['공격', '치명'], aliases: ['Shadow Harmony'] },
  { id: 'phaethons-melody', name: '파에톤의 노래', tags: ['이상'], aliases: ["Phaethon's Melody"] },
  { id: 'yunkui-tales', name: '운규 이야기', tags: ['생존', '치명'], aliases: ['Yunkui Tales'] },
  { id: 'king-of-summit', name: '산림의 왕', tags: ['기타', '치명'], aliases: ['King of the Summit'] },
  { id: 'dawns-bloom', name: '여명의 꽃', tags: ['공격'] },
  { id: 'moonlit-knights-praise', name: '달빛 기사의 칭송', tags: ['에너지'] },
  { id: 'aqua-voice', name: '물빛 노랫소리', tags: ['공격', '치명'] },
  { id: 'aria-of-light', name: '빛의 아리아', tags: ['이상'] },
  { id: 'snow-rabbit-wonderland', name: '이상한 나라의 눈토끼', tags: ['생존'] },
  { id: 'prisoners-notes', name: '수감자 수기', tags: ['이상'] },
  { id: 'howling-salon', name: '울부짖는 살롱', tags: ['이상'] },
  { id: 'dawn-travelogue', name: '새벽녘 여행기', tags: ['치명'] },
  { id: 'oathbound-feathers', name: '깃털에 얽힌 맹세', tags: ['이상'] },
  { id: 'thorny-rose', name: '가시 돋친 장미', tags: ['생존', '치명'], aliases: ['Thorned Rose'] },
  { id: 'monument-of-the-star', name: '별의 비석', tags: ['치명', '생존'], aliases: ['Monument of the Star'] },
  { id: 'bloodwing-nocturne', name: '붉은 날개의 야상곡', tags: ['에너지', '치명'], aliases: ['Bloodwing Nocturne'] },
];

export const CATALOG_NOTE =
  '공식 한국어 홈페이지·한국어 위키/DB에서 확인한 캐릭터·엔진·세트 이름입니다(2026-12, 3.4 정식·3.5 베타 확인분). 최신 캐릭터 일부는 표기가 확인되지 않아 목록에 없을 수 있습니다. BETA 표시는 아직 출시되지 않은 항목이며, 수치와 효과가 바뀔 수 있습니다.';

export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFC')
    .replace(/[\s·「」'"().,_&+/\-]/g, '');
}

function matches(query: string, name: string, aliases: string[] = []): boolean {
  const q = normalizeSearch(query.trim());
  if (!q) return true;
  return [name, ...aliases].some((v) => normalizeSearch(v).includes(q));
}

export function filterCharacters(filter: {
  query?: string;
  element?: string;
  role?: string;
  faction?: string;
}): CharacterCatalogEntry[] {
  const { query = '', element = '전체', role = '전체', faction = '전체' } = filter;
  return CHARACTER_CATALOG.filter(
    (c) =>
      matches(query, c.name, c.aliases) &&
      (element === '전체' || c.element === element) &&
      (role === '전체' || c.role === role) &&
      (faction === '전체' || c.faction === faction),
  );
}

export function filterSets(filter: { query?: string; tag?: string }): SetCatalogEntry[] {
  const { query = '', tag = '전체' } = filter;
  return SET_CATALOG.filter(
    (s) => matches(query, s.name, s.aliases) && (tag === '전체' || s.tags.includes(tag)),
  );
}

export function findCharacterByName(name: string): CharacterCatalogEntry | undefined {
  const n = normalizeSearch(name);
  return CHARACTER_CATALOG.find((c) => normalizeSearch(c.name) === n || (c.aliases ?? []).some((a) => normalizeSearch(a) === n));
}

export function findSetByName(name: string): SetCatalogEntry | undefined {
  const n = normalizeSearch(name);
  return SET_CATALOG.find((s) => normalizeSearch(s.name) === n || (s.aliases ?? []).some((a) => normalizeSearch(a) === n));
}

/**
 * OCR(PaddleOCR)이 읽은 한 줄에서 가장 비슷한 세트 이름을 찾는다.
 * 자모 단위 유사도로 비교하므로 '딱따구리 일렉뜨로'처럼 한 글자가 틀려도 보정한다.
 */
export function findSetByNameFuzzy(
  query: string,
  threshold = OCR_FUZZY_THRESHOLD,
): { entry: SetCatalogEntry; score: number; correctedFrom?: string } | undefined {
  const q = normalizeSearch(query);
  if (q.length < 2) return undefined;
  let best: { entry: SetCatalogEntry; score: number; correctedFrom?: string } | undefined;
  for (const entry of SET_CATALOG) {
    for (const value of [entry.name, ...(entry.aliases ?? [])]) {
      const n = normalizeSearch(value);
      if (!n) continue;
      let score = 0;
      if (q.includes(n)) {
        score = 1;
      } else if (q.length >= n.length) {
        // UI 문구가 섞인 줄에서 이름 길이만큼 잘라 자모 유사도를 본다.
        for (let i = 0; i <= q.length - n.length; i += 1) {
          score = Math.max(score, ocrSimilarity(q.slice(i, i + n.length), n));
        }
      } else {
        score = ocrSimilarity(q, n);
      }
      if (score >= threshold && (!best || score > best.score)) {
        best = {
          entry,
          score,
          correctedFrom: score < 0.999 ? query.trim() : undefined,
        };
      }
    }
  }
  return best;
}
