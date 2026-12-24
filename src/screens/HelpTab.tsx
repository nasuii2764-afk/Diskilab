import { useState } from 'react';
import { Button } from '../components/ui';
import { detectPlatform, supportsScreenShare, type Platform } from '../lib/menuMode';

function sectionsFor(platform: Platform): { title: string; body: string[] }[] {
  const screenShare = supportsScreenShare(platform);
  const readSteps = [
    '1. 읽을 탭(마이 디스크·프리셋·강화 확률)에서 디스크 읽기를 누릅니다.',
    '2. 그 기기와 탭에서 되는 방식을 고릅니다: 사진 업로드, 화면 공유, 카메라, 직접 입력(프리셋 제외).',
    platform === 'native'
      ? '3. APK는 사진 업로드와 카메라 모두 사진을 자르지 않고 전체를 정확도 우선으로 분석합니다. 속도보다 정확도를 먼저 보므로 시간이 더 걸릴 수 있습니다.'
      : '3. 화면 공유와 사진 업로드는 정해진 영역만 잘라 읽습니다. 사진 업로드로 읽지 못하면 전체 분석을 물어보고, 확인하면 사진 전체를 분석합니다.',
    ...(platform === 'native' ? [] : ['4. 카메라는 처음부터 사진 전체를 분석합니다.']),
    platform === 'native'
      ? '5. APK는 화면 공유가 어려울 수 있습니다. 디스크 읽기 정확도가 낮으므로 직접 입력을 권장합니다.'
      : '5. 화면 공유는 화질을 고르고 파란 점선 영역만 빠르게 읽습니다.',
    '6. 인식하지 못한 값은 확인 필요로 표시되며 직접 고칠 수 있습니다.',
  ];
  return [
  {
    title: '탭 안내',
    body: [
      '홈 — 사용법, 빠른 시작, 용어 설명.',
      '프리셋 — 캐릭터·엔진·디스크 6개를 한 묶음으로 저장.',
      '마이 디스크 — 사진·화면 공유·카메라로 읽거나 직접 입력한 디스크 모음.',
      '강화 확률 — 확률만 구하기와 목표 명중으로 다음 강화 결과를 확인.',
      '나의 파티 — 파티 3자리를 저장하고 공유.',
      '파티 시너지 — 추가 능력·팀 버프·피해 지수로 파티 점수 확인 (베타).',
      '디스크 시뮬 — 랜덤 뽑기와 강화 연습 (베타).',
      '피해 비교 및 추천 — 디스크 교체 전후 비교.',
      '기록/통계 — 저장된 디스크와 프리셋 통계.',
      '정보 — 기본 스탯 설명, 속성 이상 효과, 관통·방깎 효율, 에테리얼 정보.',
      '도움말 — 사용법과 용어.',
      '설정 — 테마, 메뉴 접근 방식, 자동 저장, 백업.',
    ],
  },
  {
    title: '디스크 읽기 방법',
    body: readSteps,
  },
  {
    title: '저장과 백업',
    body: [
      '이 기기 저장소(localStorage)에 자동 저장됩니다.',
      '자동 저장을 끄면 저장 버튼을 눌러야 남습니다.',
      '설정 탭에서 전체 백업 JSON 내보내기/가져오기를 사용하세요.',
      platform === 'web'
        ? '사이트 데이터를 지우면 저장된 값도 지워집니다. 중요한 값은 백업하세요.'
        : '앱 데이터를 지우거나 앱을 삭제하면 저장된 값도 지워집니다. 중요한 값은 백업하세요.',
    ],
  },
  {
    title: '프리셋 만들기',
    body: [
      '프리셋 탭 → 프리셋 제작 및 수정에서 캐릭터·엔진을 고릅니다.',
      '디스크 1~6번 세트와 주옵션·부옵션·강화 횟수를 입력합니다. 레벨은 +15, 부옵션은 4줄 고정이고 4줄 미만으로 줄일 수 없습니다.',
      '저장 버튼으로 프리셋을 저장합니다. 마이 디스크에 함께 담기는 기본값은 꺼짐입니다.',
      '프리셋 목록에서 불러오기·복제·이름 변경·삭제가 가능합니다.',
    ],
  },
  {
    title: '강화 확률',
    body: [
      '유효 옵션 선택과 직접 목표 명중 설정은 디스크를 읽는 방식과 관계없이 항상 씁니다. 유효 옵션은 강화확률 탭에만 저장됩니다.',
      '확률만 구하기를 켜면 번호·이름·주옵션을 읽지 않고 레벨과 부옵션만 읽어 빠릅니다. 대신 마이 디스크에 저장할 수 없습니다.',
      '확률만 구하기를 끄면 전체 정보를 읽고 마이 디스크에 저장할 수 있습니다.',
      '명중 = 유효 부옵션 줄 수 + 유효 부옵션 강화 횟수.',
    ],
  },
  {
    title: '직접 입력',
    body: [
      '프리셋: 들어가면 부옵션 4줄이 채워져 있고 4줄 미만으로 줄일 수 없습니다. 레벨은 +15 고정입니다. 인식 버튼을 눌러도 직접 입력은 없습니다.',
      '마이 디스크: 디스크 읽기 → 직접 입력. 부옵션 4줄, +15 고정입니다.',
      '강화 확률: 디스크 읽기 → 직접 입력. 부옵션 3줄로 시작하고 레벨을 바꿀 수 있습니다. 레벨을 3 이상으로 바꾸면 부옵션 4줄이 기본값이 됩니다. 확률만 구하기를 켜면 번호·세트·주옵션 없이 레벨과 부옵션만 고칩니다.',
      '레벨이 15가 아닌 마이 디스크·프리셋 디스크는 데이터에서 자동으로 지워집니다.',
    ],
  },
  {
    title: '마이 디스크',
    body: [
      '사진·화면 공유·카메라로 읽거나 직접 입력한 디스크가 모입니다.',
      '정렬필터에서 정렬 여부, 디스크 이름, 유효 옵션(부옵션 체크박스), 주옵션, 디스크 번호, 명중 이상을 정합니다. 정렬은 유효 옵션을 1개 이상 골라야 켜집니다.',
      '정렬필터는 목록을 정렬하거나 거르기만 하고 디스크의 유효 옵션은 바꾸지 않습니다. 저장된 유효 옵션이 있는 디스크는 그 값으로 계산하고, 없으면 정렬필터에서 고른 유효 옵션으로 계산합니다.',
      '디스크 카드의 유효 옵션 칩으로 디스크별 유효 옵션을 저장합니다. 저장하지 않은 디스크의 명중은 미설정됨으로 표시됩니다.',
      '프리셋 저장에서 마이 디스크에도 저장하기를 켜면 그 프리셋의 유효 옵션이 디스크에 함께 저장됩니다.',
      '프리셋에 넣기로 같은 번호 칸에 바로 넣습니다.',
      '피해 비교의 B 디스크로도 고를 수 있습니다.',
    ],
  },
  {
    title: '피해 비교 및 추천',
    body: [
      '딜러 4직군 프리셋을 고릅니다.',
      '프리셋의 디스크 하나를 마이 디스크로 바꿉니다.',
      '실제 전투 스탯과 강습전 피해 지수를 비교합니다.',
      '결과 복사로 A/B 스탯과 피해 지수를 한 번에 복사합니다.',
    ],
  },
  {
    title: '정보',
    body: [
      '기본 스탯 설명: HP·공격력·방어력·충격력·치명타 확률·치명타 피해·관통 수치·관통률·이상 장악력·이상 마스터리·에너지 자동 회복의 의미를 봅니다.',
      '속성 이상 효과: 물리(강타)·불(연소)·얼음(쇄빙)·전기(감전)·에테르(침식)·바람(풍화)의 효과를 봅니다.',
      '관통·방깎 효율: 적 방어력별 관통 수치의 효율을 비교합니다.',
      '에테리얼 정보: 강습전 기준 HP·공격력·방어력·그로기·이상 축적·약점·저항을 표로 봅니다.',
    ],
  },
  {
    title: '용어',
    body: [
      '프리셋 — 캐릭터·엔진·디스크 6개를 한 묶음으로 저장한 것.',
      '세트 — 같은 세트 2개 또는 4개를 끼면 발동하는 효과.',
      '주옵션 — 디스크의 가장 큰 능력치.',
      '부옵션 — 디스크에 붙는 추가 능력치. 기본값 1회에 강화 0~5회가 더해집니다.',
      '강화 횟수 — 부옵션 한 줄을 추가로 강화한 횟수. 0~5.',
      '명중 — 유효 부옵션 줄 수 + 유효 부옵션 강화 횟수.',
      '유효 부옵션 — 캐릭터에게 쓸모 있는 부옵션.',
    ],
  },
  {
    title: '다운로드',
    body: [
      '웹 (Production): https://diski-net-wd40q1.freebuff.site/',
      '웹 (Preview): https://diski-net-wd40q1-preview.freebuff.site/',
      'Windows (EXE): https://github.com/weps-nascar-10s/Diski/releases/download/v0.9.99/Diski-0.9.99-setup.exe',
      'Android (APK): https://github.com/weps-nascar-10s/Diski/releases/download/v0.9.99/Diski-0.9.99.apk',
      '모든 빌드 파일: https://github.com/weps-nascar-10s/Diski/releases',
    ],
  },
  ...(screenShare
    ? [
        {
          title: '인식 위치와 좌표',
          body: [
            '설정 → 읽기 영역에서 화질을 고르고 8개 영역의 좌표(x·y·가로·세로 px)를 직접 고친 뒤 좌표 저장을 누릅니다.',
            '기본값으로 재설정을 누르면 지금 고른 화질의 좌표가 PNG 표본에서 잰 기본값으로 돌아갑니다.',
            '화면 공유로 읽은 뒤 "인식 위치 수정"을 누르면 사진 위 상자를 드래그해 맞출 수도 있습니다. 상자 안쪽은 이동, 오른쪽 아래 모서리는 크기 조정입니다.',
            '화면 공유 방법은 읽기 창 오른쪽 위의 도움말 버튼에서 예시 사진과 함께 볼 수 있습니다.',
          ],
        },
      ]
    : []),
  {
    title: '문제 해결',
    body: [
      '카메라 미리보기는 기기 화면 비율에 맞춰 보여 주기 때문에 가장자리가 잘릴 수 있습니다.',
      screenShare
        ? '읽으려는 숫자가 화면 안쪽에 들어오게 맞추고, 그래도 잘리면 이미지 파일이나 화면 공유를 쓰세요.'
        : '읽으려는 숫자가 화면 안쪽에 들어오게 맞추고, 그래도 잘리면 이미지 파일이나 직접 입력을 쓰세요.',
      '권한이 없으면 이미지 파일이나 직접 입력을 사용하세요.',
      'Windows 앱에서 젠레스 창이 목록에 늦게 뜨면 3초마다 자동으로 다시 읽습니다. 그래도 안 뜨면 "목록 새로고침"을 누르세요.',
    ],
  },
  ];
}

export default function HelpTab({
  account: _account,
  onNavigate,
}: {
  account: any;
  onNavigate: (tab: string) => void;
}) {
  const [open, setOpen] = useState<number | null>(0);
  const sections = sectionsFor(detectPlatform());

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">사용 안내</h2>
            <p className="card-sub">Diski 사용법과 자주 묻는 내용입니다.</p>
          </div>
        </div>
        <div className="card-body">
          <div className="stack">
            {sections.map((s, i) => (
              <details
                key={s.title}
                className="disclosure"
                open={open === i}
                onToggle={(e) => {
                  if ((e.target as HTMLDetailsElement).open) setOpen(i);
                  else if (open === i) setOpen(null);
                }}
              >
                <summary>{s.title}</summary>
                <div className="disclosure-body">
                  <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
                    {s.body.map((line, idx) => (
                      <li key={idx} className="small">
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            ))}
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <Button variant="primary" onClick={() => onNavigate('disks')}>
              디스크 읽기로 이동
            </Button>
            <Button variant="ghost" onClick={() => onNavigate('home')}>
              홈으로
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
