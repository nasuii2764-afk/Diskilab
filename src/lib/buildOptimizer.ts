// 빌드 탐색·최적화.
// 현재 빌드에서 한 번에 한 가지 변경(엔진·돌파·잠재력·4세트·주옵션·부옵션)을 바꿨을 때의
// 피해 지수 변화를 계산해 추천 목록과 목표 도달 경로를 만든다.

import { buildWithSets, defaultValid } from './account';
import { normalizeDisk, signatureEngineFor } from './build';
import { DISC_SET_EFFECTS } from './data/discSetEffects';
import { hasPotential } from './data/potential';
import { ENGINE_BASE_STATS } from './data/engineBaseStats';
import { SLOT_MAIN_STATS, SUBSTAT_IDS, mainStatLabel, substatLabel } from './defs';
import { damageForBuild, isDealerRole } from './diskCompare';
import type { DiskState, PresetBuild, SubstatId } from './types';

export type OptimizerMoveKind =
  | 'engine'
  | 'engineRank'
  | 'mindscape'
  | 'potential'
  | 'set4'
  | 'mainStat'
  | 'substatSwap'
  | 'substatUpgrade';

export interface OptimizerSuggestion {
  id: string;
  kind: OptimizerMoveKind;
  /** 짧은 변경 이름. */
  label: string;
  /** 변경 전후 설명. */
  detail: string;
  build: PresetBuild;
  damageRaw: number;
  gainRaw: number;
  gainPct: number;
}

export interface OptimizerResult {
  baseRaw: number;
  suggestions: OptimizerSuggestion[];
  /** 실제로 계산한 서로 다른 후보 빌드 수. */
  evaluated: number;
}

export interface OptimizerOptions {
  validSubstats?: SubstatId[];
  limit?: number;
}

export interface TargetSearchResult {
  baseRaw: number;
  targetRaw: number;
  finalRaw: number;
  finalBuild: PresetBuild;
  steps: OptimizerSuggestion[];
  reached: boolean;
  maxSteps: number;
}

function diskAt(build: PresetBuild, slot: number): DiskState {
  return normalizeDisk(build.disks?.[slot - 1], slot);
}

/** 현재 4세트를 이루는 디스크 슬롯. 없으면 1~4번으로 본다. */
function fourSetSlots(build: PresetBuild): number[] {
  const disks = [1, 2, 3, 4, 5, 6].map((slot) => diskAt(build, slot));
  const counts = new Map<string, number>();
  for (const disk of disks) {
    if (!disk.setId) continue;
    counts.set(disk.setId, (counts.get(disk.setId) ?? 0) + 1);
  }
  const targetSet = build.set4Id ?? [...counts.entries()].find(([, n]) => n >= 4)?.[0] ?? null;
  if (targetSet) {
    const slots = disks.filter((disk) => disk.setId === targetSet).map((disk) => disk.slot);
    if (slots.length >= 4) return slots.slice(0, 4);
  }
  return [1, 2, 3, 4];
}

/** 빌드의 계산 관련 값이 같은지 빠르게 비교하기 위한 서명. */
export function buildSignature(build: PresetBuild): string {
  const disks = [1, 2, 3, 4, 5, 6]
    .map((slot) => {
      const d = diskAt(build, slot);
      return [
        d.setId ?? '',
        d.mainStat,
        d.level,
        d.initialLines,
        d.substats.map((s) => `${s.id}:${s.rolls}`).join(','),
      ].join('/');
    })
    .join('|');
  return [
    build.engineId ?? '',
    build.engineRank ?? 1,
    build.mindscape ?? 0,
    build.coreLevel ?? 6,
    build.potential ?? 0,
    build.additionalAbility !== false ? '1' : '0',
    build.conditional !== false ? '1' : '0',
    build.elementDmgBonus ?? 0,
    build.defShred ?? 0,
    (build.buffs ?? []).map((b) => `${b.stat}:${b.value}`).join(','),
    disks,
  ].join('~');
}

function withDisks(build: PresetBuild, replace: (disk: DiskState, slot: number) => DiskState): PresetBuild {
  return {
    ...build,
    disks: [1, 2, 3, 4, 5, 6].map((slot) =>
      normalizeDisk(replace(diskAt(build, slot), slot), slot),
    ),
  };
}

function withDisk(build: PresetBuild, slot: number, nextDisk: DiskState): PresetBuild {
  return withDisks(build, (disk, s) => (s === slot ? nextDisk : disk));
}

/** 현재 빌드에서 단일 변경 후보를 평가해 개선폭이 큰 순서로 돌려준다. */
export function optimizeBuild(
  build: PresetBuild,
  role: string | null | undefined,
  enemyDef = 952.8,
  options: OptimizerOptions = {},
): OptimizerResult {
  const base = buildWithSets(build);
  if (!isDealerRole(role)) return { baseRaw: 0, suggestions: [], evaluated: 0 };
  const baseRaw = damageForBuild(base, role, enemyDef)?.raw ?? 0;
  if (!(baseRaw > 0)) return { baseRaw: 0, suggestions: [], evaluated: 0 };

  const limit = Math.max(1, options.limit ?? 8);
  const validSubstats = (options.validSubstats && options.validSubstats.length
    ? options.validSubstats
    : defaultValid(role)
  ).filter((id) => SUBSTAT_IDS.includes(id));
  const baseSig = buildSignature(base);
  const seen = new Set<string>([baseSig]);
  const candidates: OptimizerSuggestion[] = [];
  let evaluated = 0;

  const push = (id: string, kind: OptimizerMoveKind, label: string, detail: string, next: PresetBuild) => {
    const normalized = buildWithSets(next);
    const sig = buildSignature(normalized);
    if (seen.has(sig)) return;
    seen.add(sig);
    evaluated += 1;
    const raw = damageForBuild(normalized, role, enemyDef)?.raw ?? 0;
    if (!(raw > baseRaw + 1e-6)) return;
    candidates.push({
      id,
      kind,
      label,
      detail,
      build: normalized,
      damageRaw: raw,
      gainRaw: raw - baseRaw,
      gainPct: ((raw - baseRaw) / baseRaw) * 100,
    });
  };

  // 엔진 중첩과 전용 엔진.
  if (base.engineId) {
    const currentRank = base.engineRank ?? 1;
    const engineName = ENGINE_BASE_STATS.find((e) => e.id === base.engineId)?.name ?? '현재 엔진';
    for (let rank = currentRank + 1; rank <= 5; rank++) {
      push(
        `engine-rank-${rank}`,
        'engineRank',
        `엔진 중첩 R${rank}`,
        `${engineName} · R${currentRank} → R${rank}`,
        { ...base, engineRank: rank },
      );
    }
  }
  const signatureEngine = signatureEngineFor(base.characterId);
  if (signatureEngine && signatureEngine.id !== base.engineId) {
    const currentName = ENGINE_BASE_STATS.find((e) => e.id === base.engineId)?.name;
    push(
      `engine-signature`,
      'engine',
      '전용 엔진으로 변경',
      currentName ? `${currentName} → ${signatureEngine.name}` : `${signatureEngine.name} 장착`,
      { ...base, engineId: signatureEngine.id },
    );
  }

  // 돌파와 잠재력.
  const currentMindscape = base.mindscape ?? 0;
  for (let m = currentMindscape + 1; m <= 6; m++) {
    push(`mindscape-${m}`, 'mindscape', `형상 시네마 ${m}단계`, `${currentMindscape}돌 → ${m}돌`, {
      ...base,
      mindscape: m,
    });
  }
  if (hasPotential(base.characterId)) {
    const currentPotential = base.potential ?? 0;
    for (let p = currentPotential + 1; p <= 6; p++) {
      push(`potential-${p}`, 'potential', `잠재력 ${p}단계`, `${currentPotential}단계 → ${p}단계`, {
        ...base,
        potential: p,
      });
    }
  }

  // 4세트 변경: 현재 4세트를 이루는 디스크(없으면 1~4번)의 세트를 바꾼다.
  const slots4 = new Set(fourSetSlots(base));
  for (const set of DISC_SET_EFFECTS) {
    push(
      `set4-${set.id}`,
      'set4',
      `4세트: ${set.name}`,
      '4세트 디스크 세트 교체 · 나머지 유지',
      withDisks(base, (disk, slot) => (slots4.has(slot) ? { ...disk, setId: set.id } : disk)),
    );
  }

  // 4·5·6번 주옵션 변경.
  for (const slot of [4, 5, 6]) {
    const disk = diskAt(base, slot);
    const allowed = SLOT_MAIN_STATS[slot] ?? [];
    for (const mainStat of allowed) {
      if (mainStat === disk.mainStat) continue;
      const conflict = disk.substats.some((s) => s.id === mainStat);
      push(
        `main-${slot}-${mainStat}`,
        'mainStat',
        `${slot}번 주옵션 → ${mainStatLabel(mainStat)}`,
        `${mainStatLabel(disk.mainStat)} → ${mainStatLabel(mainStat)}${
          conflict ? ' · 겹치는 부옵션 제외' : ''
        }`,
        withDisk(base, slot, { ...disk, mainStat }),
      );
    }
  }

  // 부옵션 교체와 롤 추가.
  for (const slot of [1, 2, 3, 4, 5, 6]) {
    const disk = diskAt(base, slot);
    const totalRolls = disk.substats.reduce((sum, s) => sum + s.rolls, 0);
    if (totalRolls < 5) {
      disk.substats.forEach((sub, index) => {
        if (sub.rolls >= 5) return;
        const nextSubstats = disk.substats.map((s, i) =>
          i === index ? { ...s, rolls: s.rolls + 1 } : s,
        );
        push(
          `upgrade-${slot}-${sub.id}`,
          'substatUpgrade',
          `${slot}번 ${substatLabel(sub.id)} 롤 +1`,
          `롤 ${sub.rolls} → ${sub.rolls + 1} · 디스크 합계 ${totalRolls + 1}/5`,
          withDisk(base, slot, { ...disk, substats: nextSubstats }),
        );
      });
    }
    disk.substats.forEach((sub, index) => {
      if (sub.rolls <= 0) return;
      for (const nextId of validSubstats) {
        if (nextId === sub.id || nextId === disk.mainStat) continue;
        if (disk.substats.some((s, i) => i !== index && s.id === nextId)) continue;
        const nextSubstats = disk.substats.map((s, i) => (i === index ? { ...s, id: nextId } : s));
        push(
          `swap-${slot}-${index}-${nextId}`,
          'substatSwap',
          `${slot}번 부옵션 ${substatLabel(sub.id)} → ${substatLabel(nextId)}`,
          `롤 ${sub.rolls} 유지`,
          withDisk(base, slot, { ...disk, substats: nextSubstats }),
        );
      }
    });
  }

  candidates.sort((a, b) => b.gainRaw - a.gainRaw || a.label.localeCompare(b.label, 'ko'));
  return { baseRaw, suggestions: candidates.slice(0, limit), evaluated };
}

/**
 * 목표 피해 지수에 도달할 때까지 가장 개선폭이 큰 단일 변경을 차례로 적용해 경로를 찾는다.
 * 목표에 도달하지 못하면 maxSteps 안에서 도달 가능한 가장 높은 빌드를 돌려준다.
 */
export function searchTargetBuild(
  build: PresetBuild,
  role: string | null | undefined,
  enemyDef: number,
  targetRaw: number,
  options: OptimizerOptions & { maxSteps?: number } = {},
): TargetSearchResult {
  const start = buildWithSets(build);
  const maxSteps = Math.max(0, Math.min(6, Math.round(options.maxSteps ?? 4)));
  const baseRaw = isDealerRole(role) ? damageForBuild(start, role, enemyDef)?.raw ?? 0 : 0;
  let current = start;
  let currentRaw = baseRaw;
  const steps: OptimizerSuggestion[] = [];
  const target = Number.isFinite(targetRaw) ? Math.max(0, targetRaw) : 0;
  let reached = baseRaw >= target && target > 0;
  if (isDealerRole(role) && target > 0) {
    for (let i = 0; i < maxSteps && !reached; i++) {
      const result = optimizeBuild(current, role, enemyDef, {
        validSubstats: options.validSubstats,
        limit: 1,
      });
      const best = result.suggestions[0];
      if (!best) break;
      steps.push(best);
      current = best.build;
      currentRaw = best.damageRaw;
      if (currentRaw >= target) reached = true;
    }
  }
  return {
    baseRaw,
    targetRaw: target,
    finalRaw: currentRaw,
    finalBuild: current,
    steps,
    reached,
    maxSteps,
  };
}

export interface BuildVariantPatch {
  engineId?: string | null;
  engineRank?: number;
  mindscape?: number;
  coreLevel?: number;
  potential?: number;
  /** 지정하면 1~4번 디스크를 이 세트로 바꾼다. */
  set4Id?: string | null;
}

/** 프리셋에 엔진·중첩·돌파·잠재력·4세트 변경을 적용한 비교용 빌드를 만든다. */
export function createBuildVariant(base: PresetBuild, patch: BuildVariantPatch): PresetBuild {
  const next: PresetBuild = { ...base, ...patch };
  if (patch.set4Id) {
    const setId = patch.set4Id;
    const slots = new Set(fourSetSlots(base));
    next.disks = [1, 2, 3, 4, 5, 6].map((slot) => {
      const disk = diskAt(base, slot);
      return slots.has(slot) ? { ...disk, setId } : disk;
    });
  }
  return buildWithSets(next);
}
