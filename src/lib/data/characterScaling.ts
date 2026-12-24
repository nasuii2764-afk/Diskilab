// 캐릭터가 주로 의존하는 스탯 묶음.
// 버프가 이 스탯을 올리면 파티원이 실제로 이득을 본다.

export type ScalingGroup = 'atk' | 'crit' | 'anomaly' | 'hp' | 'def' | 'impact' | 'universal';

const ROLE_DEFAULT: Record<string, ScalingGroup[]> = {
  '강공': ['atk', 'crit'],
  '명파': ['hp', 'def', 'atk'],
  '이상': ['anomaly'],
  '단조': ['def', 'crit'],
  '격파': ['impact'],
  '지원': ['universal'],
  '방어': ['universal'],
};

const OVERRIDES: Record<string, ScalingGroup[]> = {
  'astra': ['universal'],
  'rina': ['universal'],
  'norma': ['impact'],
  'remiel': ['anomaly'],
  'phoenix': ['anomaly'],
  'sunbringer': ['universal'],
  'claret': ['universal'],
  'roxy': ['impact'],
  'robin': ['universal'],
  'nicole': ['universal'],
  'soukaku': ['universal'],
  'lucy': ['universal'],
  'yuzuha': ['universal', 'anomaly'],
  'lucia': ['universal', 'hp'],
  'caesar': ['universal'],
  'lycaon': ['impact'],
  'lighter': ['impact'],
  'trigger': ['impact', 'crit'],
  'jufufu': ['impact', 'crit'],
  'dialyn': ['impact', 'crit'],
  'yanagi': ['anomaly'],
  'miyabi': ['anomaly', 'crit'],
  'alice': ['anomaly', 'crit'],
  'vivian': ['anomaly', 'crit'],
  'jane': ['anomaly', 'crit'],
  'piper': ['anomaly'],
  'burnice': ['anomaly'],
  'grace': ['anomaly'],
  'yixuan': ['hp', 'def'],
  'anton': ['atk', 'crit'],
  'zhu-yuan': ['atk', 'crit'],
  'koleda': ['impact'],
  'ye-shining': ['atk', 'crit'],
  'harumasa': ['atk', 'crit'],
  'ellen': ['atk', 'crit'],
  'hugo': ['atk', 'crit'],
  'evelyn': ['atk', 'crit'],
  'suna': ['universal'],
  'zhao': ['universal'],
  'secillia': ['universal'],
  'nangong-wu': ['universal'],
  'aria': ['universal'],
  'kafka': ['universal'],
  'qingyi': ['impact'],
  'promia': ['universal'],
  'hugie': ['hp', 'crit'],
};

export function scalingOf(characterId: string | undefined, role: string | undefined): ScalingGroup[] {
  if (characterId && OVERRIDES[characterId]) return OVERRIDES[characterId];
  return ROLE_DEFAULT[role ?? ''] ?? ['universal'];
}
