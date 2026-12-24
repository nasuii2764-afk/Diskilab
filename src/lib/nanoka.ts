// 엔진 기본 스탯 계산. 캐릭터·엔진·세트 데이터는 모두 src/lib/data에 내장되어 있고,
// 앱은 실행 중에 네트워크를 쓰지 않는다.
import type { BaseStats } from './types';

export interface NanokaEngineSecondary {
  name: string;
  format: string;
  value: number;
}

export interface NanokaEngineBase {
  id: string;
  name: string;
  /** 기본 공격력. 단조 전용 엔진은 기본 방어력이다(baseStat: 'def'). */
  baseAtk: number;
  /** 기본 스탯 종류. 없으면 공격력이다. */
  baseStat?: 'atk' | 'def';
  secondary: NanokaEngineSecondary;
  randRate: number;
  /** 아직 출시되지 않은 베타 엔진. 수치와 패시브가 바뀔 수 있다. */
  beta?: boolean;
}

export function applyEngineToBase(base: BaseStats, engine: NanokaEngineBase): BaseStats {
  const next: BaseStats = { ...base };
  if (engine.baseStat === 'def') next.def = (next.def ?? 0) + engine.baseAtk;
  else next.atk = (next.atk ?? 0) + engine.baseAtk;

  const isPercent = engine.secondary.format.includes('%');
  const finalSecondary = Math.round(engine.secondary.value * (1 + engine.randRate / 10000));

  switch (engine.secondary.name) {
    case 'CRIT Rate':
      next.critRate = (next.critRate ?? 0) + (isPercent ? finalSecondary / 100 : finalSecondary);
      break;
    case 'CRIT DMG':
      next.critDmg = (next.critDmg ?? 0) + (isPercent ? finalSecondary / 100 : finalSecondary);
      break;
    case 'PEN Ratio':
      next.penRate = (next.penRate ?? 0) + (isPercent ? finalSecondary / 100 : finalSecondary);
      break;
    case 'Energy Regen':
      next.energyRegen = isPercent
        ? (next.energyRegen ?? 0) * (1 + finalSecondary / 10000)
        : (next.energyRegen ?? 0) + finalSecondary;
      break;
    case 'Anomaly Mastery':
      // 데이터의 value는 기준점(basis point)이라 %로 환산해 기본값에 곱한다.
      next.anomalyMastery = Math.round((next.anomalyMastery ?? 0) * (1 + finalSecondary / 10000));
      break;
    case 'Anomaly Proficiency':
      next.anomalyProficiency = (next.anomalyProficiency ?? 0) + finalSecondary;
      break;
    case 'HP':
      if (isPercent) next.hp = Math.round((next.hp ?? 0) * (1 + finalSecondary / 10000));
      else next.hp = (next.hp ?? 0) + finalSecondary;
      break;
    case 'ATK':
      if (isPercent) next.atk = Math.round((next.atk ?? 0) * (1 + finalSecondary / 10000));
      else next.atk = (next.atk ?? 0) + finalSecondary;
      break;
    case 'DEF':
      if (isPercent) next.def = Math.round((next.def ?? 0) * (1 + finalSecondary / 10000));
      else next.def = (next.def ?? 0) + finalSecondary;
      break;
    case 'Impact':
      if (isPercent) next.impact = Math.round((next.impact ?? 0) * (1 + finalSecondary / 10000));
      else next.impact = (next.impact ?? 0) + finalSecondary;
      break;
    default:
      break;
  }

  return next;
}
