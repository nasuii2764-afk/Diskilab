import React, { useEffect, useMemo, useState } from 'react';
import { Button, Card, Chip, Field, Modal, Segment } from '../components/ui';
import DamageSteps from '../components/DamageSteps';
import SkillContributionCard from '../components/SkillContributionCard';
import BuildOptimizerCard from '../components/BuildOptimizerCard';
import { DISC_SET_EFFECTS } from '../lib/data/discSetEffects';
import { getDiscSetImage } from '../lib/images';
import { mainStatLabel, substatLabel, SUBSTATS } from '../lib/defs';
import { normalizeDisk } from '../lib/build';
import { buildWithSets, characterById, presetDisplayName, statsForBuild, type Account, type AccountPreset, type MyDisk } from '../lib/account';
import { substatCountIssue } from '../lib/recognition';
import { ASSAULT_DEFENSES } from '../lib/data/assaultBosses';
import {
  DEALER_ROLES,
  diskSignature,
  isDealerRole,
  myDiskState,
  replacePresetDisk,
  roleOfPreset,
  townDamageForBuild,
} from '../lib/diskCompare';
import { latestDamageForBuild } from '../lib/calculator';
import { useToast } from '../lib/toast';
import type { DiskState, PresetBuild, SubstatId } from '../lib/types';

const NUM = (v: number, digits = 0) =>
  Number.isFinite(v) ? v.toLocaleString('ko-KR', { maximumFractionDigits: digits }) : '0';

type StatKey =
  | 'hp'
  | 'atk'
  | 'def'
  | 'impact'
  | 'critRate'
  | 'critDmg'
  | 'penRate'
  | 'penFlat'
  | 'anomalyMastery'
  | 'anomalyProficiency'
  | 'energyRegen';

const DIFF_ROWS: { key: StatKey; label: string; digits: number; suffix?: string }[] = [
  { key: 'hp', label: 'HP', digits: 0 },
  { key: 'atk', label: '공격력', digits: 0 },
  { key: 'def', label: '방어력', digits: 0 },
  { key: 'impact', label: '충격력', digits: 0 },
  { key: 'critRate', label: '치명타 확률', digits: 1, suffix: '%' },
  { key: 'critDmg', label: '치명타 피해', digits: 1, suffix: '%' },
  { key: 'penRate', label: '관통률', digits: 1, suffix: '%' },
  { key: 'penFlat', label: '관통 수치', digits: 0 },
  { key: 'anomalyMastery', label: '이상 장악력', digits: 0 },
  { key: 'anomalyProficiency', label: '이상 마스터리', digits: 0 },
  { key: 'energyRegen', label: '에너지 자동 회복', digits: 2 },
];

export interface CompareViewState {
  presetId: string;
  slot: number;
  replacementId: string;
  enemyDef: number;
  mode?: 'disk' | 'preset';
  presetIdB?: string;
  basis?: 'index' | 'latest';
}

interface PresetOption {
  id: string;
  name: string;
  characterName: string;
  role: string;
  build: PresetBuild;
  valid: SubstatId[];
}

const roleOrder = (role: string) => {
  const index = (DEALER_ROLES as readonly string[]).indexOf(role);
  return index < 0 ? DEALER_ROLES.length : index;
};

function presetOptions(account: Account): PresetOption[] {
  const options: PresetOption[] = [];
  const draftRole = roleOfPreset(account.draft);
  const draftCharacter = characterById(account.draft.characterId);
  if (isDealerRole(draftRole) && draftCharacter) {
    options.push({
      id: '__draft__',
      name: '현재 편집 중',
      characterName: draftCharacter.name,
      role: draftRole,
      build: account.draft,
      valid: account.valid,
    });
  }
  for (const preset of account.presets as AccountPreset[]) {
    const character = characterById(preset.characterId);
    const role = character?.role;
    if (!character || !isDealerRole(role)) continue;
    options.push({
      id: preset.id,
      name: presetDisplayName(preset, account.presets),
      characterName: character.name,
      role,
      build: preset.build,
      valid: preset.valid,
    });
  }
  return options.sort((a, b) => roleOrder(a.role) - roleOrder(b.role) || a.characterName.localeCompare(b.characterName, 'ko'));
}

function diskSubs(disk: Pick<DiskState, 'substats'>): string {
  return disk.substats.length
    ? disk.substats.map((s) => `${substatLabel(s.id)} ${s.rolls}`).join(' · ')
    : '부옵션 없음';
}

function diskDescription(disk: DiskState | null): string {
  if (!disk) return '디스크 없음';
  const set = DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? '세트 없음';
  return `${set} · +${disk.level} · ${mainStatLabel(disk.mainStat)} · ${diskSubs(disk)}`;
}

/** 마이 디스크를 고르는 목록의 이름. 같은 이름·번호·주옵션·레벨도 부옵션으로 구분한다. */
function myDiskOptionLabel(
  disk: Pick<MyDisk, 'name' | 'setId' | 'slot' | 'mainStat' | 'level' | 'substats'>,
): string {
  const title = disk.name ?? DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? `${disk.slot}번 디스크`;
  return `${title} · ${mainStatLabel(disk.mainStat)} · +${disk.level} · ${diskSubs(disk)}`;
}

function winnerLabel(kind: 'A' | 'B' | 'same'): string {
  if (kind === 'same') return '=';
  return kind;
}

export default function PerformanceCompareTab({
  account,
  initialDiskId,
  initialState,
  onStateChange,
  onApplyBuild,
  onOpenInCalculator,
}: {
  account: Account;
  initialDiskId?: string | null;
  initialState?: CompareViewState | null;
  onStateChange?: (state: CompareViewState) => void;
  onApplyBuild?: (presetId: string, nextBuild: PresetBuild, label: string) => void;
  onOpenInCalculator?: (presetId: string) => void;
}) {
  const options = useMemo(() => presetOptions(account), [account]);
  const [presetId, setPresetId] = useState<string>(initialState?.presetId ?? '__draft__');
  const [presetIdB, setPresetIdB] = useState<string>(initialState?.presetIdB ?? '__draft__');
  const [compareMode, setCompareMode] = useState<'disk' | 'preset'>(initialState?.mode ?? 'disk');
  const [basis, setBasis] = useState<'index' | 'latest'>(initialState?.basis ?? 'latest');
  const [slot, setSlot] = useState(initialState?.slot ?? 4);
  const [replacementId, setReplacementId] = useState(initialState?.replacementId ?? '');
  const [enemyDef, setEnemyDef] = useState(initialState?.enemyDef ?? 952.8);
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  const [multiMode, setMultiMode] = useState(false);
  const [multiRepl, setMultiRepl] = useState<Record<number, string>>({});
  const [singleSearch, setSingleSearch] = useState('');
  const [diskPickerOpen, setDiskPickerOpen] = useState(false);
  const [multiSearch, setMultiSearch] = useState('');
  const [presetSearch, setPresetSearch] = useState('');

  const filteredOptions = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      o.name.toLowerCase().includes(q) ||
      o.characterName.toLowerCase().includes(q) ||
      o.role.toLowerCase().includes(q),
    );
  }, [options, presetSearch]);

  const filteredMultiDisks = useMemo(() => {
    const q = multiSearch.trim().toLowerCase();
    return account.myDisks
      .filter((disk) => {
        if (!q) return true;
        const set = DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? '';
        return (
          String(disk.slot).includes(q) ||
          (disk.name ?? '').toLowerCase().includes(q) ||
          set.toLowerCase().includes(q) ||
          mainStatLabel(disk.mainStat).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.slot - b.slot || b.createdAt - a.createdAt);
  }, [account.myDisks, multiSearch]);

  const selected = options.find((option) => option.id === presetId) ?? options[0] ?? null;
  const candidates = useMemo(() => {
    const q = singleSearch.trim().toLowerCase();
    return account.myDisks
      .filter((disk) => disk.slot === slot)
      .filter((disk) => {
        if (!q) return true;
        const set = DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? '';
        return (
          (disk.name ?? '').toLowerCase().includes(q) ||
          set.toLowerCase().includes(q) ||
          mainStatLabel(disk.mainStat).toLowerCase().includes(q) ||
          disk.substats.some((s) => substatLabel(s.id).toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [account.myDisks, slot, singleSearch]);
  const replacement = candidates.find((disk) => disk.id === replacementId) ?? null;

  useEffect(() => {
    if (options.length > 0 && !options.some((option) => option.id === presetId)) {
      setPresetId(options[0].id);
    }
  }, [options, presetId]);

  useEffect(() => {
    onStateChange?.({ presetId, slot, replacementId, enemyDef, mode: compareMode, presetIdB, basis });
  }, [presetId, slot, replacementId, enemyDef, compareMode, presetIdB, basis, onStateChange]);

  useEffect(() => {
    if (!initialDiskId) return;
    const disk = account.myDisks.find((item) => item.id === initialDiskId);
    if (!disk) return;
    setSlot(disk.slot);
    setReplacementId(disk.id);
  }, [initialDiskId, account.myDisks]);

  useEffect(() => {
    if (candidates.length > 0 && !candidates.some((disk) => disk.id === replacementId)) {
      setReplacementId(candidates[0].id);
    }
    if (candidates.length === 0 && replacementId) {
      setReplacementId('');
    }
  }, [candidates, replacementId]);

  const build = useMemo(() => (selected ? buildWithSets(selected.build) : null), [selected]);
  const character = selected ? characterById(selected.build.characterId) : null;
  const role = selected ? roleOfPreset(selected.build) : undefined;
  const baseDisk = build
    ? (() => {
        const base = normalizeDisk(build.disks?.[slot - 1], slot);
        const used = new Set<string>([base.mainStat, ...base.substats.map((s) => s.id)]);
        const next = base.substats.filter((s) => s.id !== base.mainStat);
        for (const option of SUBSTATS) {
          if (next.length >= 4) break;
          if (used.has(option.id)) continue;
          next.push({ id: option.id, rolls: 0 });
          used.add(option.id);
        }
        return { ...base, substats: next.slice(0, 4) };
      })()
    : null;
  const replacementIssue = replacement
    ? substatCountIssue(replacement.level, replacement.substats.length)
    : null;
  const newBuild = useMemo(
    () =>
      build && replacement && !replacementIssue
        ? replacePresetDisk(build, myDiskState(replacement))
        : null,
    [build, replacement, replacementIssue],
  );
  const newDisk = newBuild ? normalizeDisk(newBuild.disks?.[slot - 1], slot) : null;
  const multiNewBuild = useMemo(() => {
    if (!multiMode || !build) return null;
    let nb = build;
    let any = false;
    for (let s = 1; s <= 6; s++) {
      const id = multiRepl[s];
      if (!id) continue;
      const disk = account.myDisks.find((d) => d.id === id);
      if (!disk || disk.slot !== s) continue;
      if (substatCountIssue(disk.level, disk.substats.length)) continue;
      nb = replacePresetDisk(nb, myDiskState(disk));
      any = true;
    }
    return any ? nb : build;
  }, [multiMode, build, multiRepl, account.myDisks]);
  const activeNewBuild = multiMode ? (build ? (multiNewBuild ?? build) : null) : newBuild;
  const baseDamage = useMemo(
    () => (build ? townDamageForBuild(build, role, enemyDef) : null),
    [build, role, enemyDef],
  );
  const newDamage = useMemo(
    () => (activeNewBuild ? townDamageForBuild(activeNewBuild, role, enemyDef) : null),
    [activeNewBuild, role, enemyDef],
  );
  const sameDisk = !multiMode && baseDisk && newDisk ? diskSignature(baseDisk) === diskSignature(newDisk) : false;
  const changedSlots = useMemo(() => {
    if (!multiMode || !build || !activeNewBuild) return [];
    return [1, 2, 3, 4, 5, 6].filter((n) => {
      const a = normalizeDisk(build.disks?.[n - 1], n);
      const b = normalizeDisk(activeNewBuild.disks?.[n - 1], n);
      return diskSignature(a) !== diskSignature(b);
    });
  }, [multiMode, build, activeNewBuild]);
  const sameSelection = multiMode ? changedSlots.length === 0 : sameDisk;
  const latestBase = useMemo(
    () => (build ? latestDamageForBuild(build, role, enemyDef) : null),
    [build, role, enemyDef],
  );
  const latestNew = useMemo(
    () => (activeNewBuild ? latestDamageForBuild(activeNewBuild, role, enemyDef) : null),
    [activeNewBuild, role, enemyDef],
  );
  const shownBase =
    basis === 'latest' && latestBase
      ? { label: '최신 계산기 표기 데미지', damage: latestBase.result.damage, raw: latestBase.result.raw, result: latestBase.result }
      : baseDamage;
  const shownNew =
    basis === 'latest' && latestNew
      ? { label: '최신 계산기 표기 데미지', damage: latestNew.result.damage, raw: latestNew.result.raw, result: latestNew.result }
      : newDamage;
  const basisLabel = basis === 'latest' ? '최신 계산기 표기 데미지' : '피해 지수';
  const diffPct =
    shownBase && shownNew && shownBase.raw > 0
      ? ((shownNew.raw - shownBase.raw) / shownBase.raw) * 100
      : 0;
  const winner: 'A' | 'B' | 'same' =
    !shownBase || !shownNew
      ? 'same'
      : sameSelection
        ? 'same'
        : shownNew.raw >= shownBase.raw
          ? 'B'
          : 'A';
  const statsA = useMemo(() => (build ? statsForBuild(build).townBase : null), [build]);
  const statsB = useMemo(
    () => (activeNewBuild ? statsForBuild(activeNewBuild).townBase : null),
    [activeNewBuild],
  );

  const copyResult = async () => {
    if (!selected || !character || !role || !baseDamage || !newDamage || !shownBase || !shownNew || !statsA || !statsB) return;
    if (!multiMode && (!baseDisk || !newDisk)) return;
    const diskLines: string[] = [];
    if (multiMode && build && activeNewBuild) {
      for (const n of changedSlots) {
        const a = normalizeDisk(build.disks?.[n - 1], n);
        const b = normalizeDisk(activeNewBuild.disks?.[n - 1], n);
        diskLines.push(`A 원본 ${n}번: ${diskDescription(a)}`);
        diskLines.push(`B 마이 ${n}번: ${diskDescription(b)}`);
      }
    } else {
      diskLines.push(`A 원본 ${slot}번: ${diskDescription(baseDisk)}`);
      diskLines.push(`B 마이 ${slot}번: ${diskDescription(newDisk)}`);
    }
    if (diskLines.length === 0) diskLines.push('바뀐 디스크 없음');
    const lines = [
      'Diski 피해 비교',
      `프리셋: [${role}] ${character.name} · ${selected.name}`,
      `적 방어력: ${enemyDef}`,
      basis === 'latest'
        ? '계산 기준: 최신 계산기(전투 스탯·대표 스킬·기본 조건, 자동 채움 → runDraft)'
        : '피해 지수 기준: 6개 디스크의 마을 스펙 → 강습전 계산식 (조건부 효과·파티 버프 제외)',
      ...diskLines,
      `A ${shownBase.label}: ${NUM(shownBase.damage)}`,
      `B ${shownNew.label}: ${NUM(shownNew.damage)}`,
      winner === 'same'
        ? multiMode
          ? '결과: = (바뀐 디스크 없음 또는 성능 동일)'
          : '결과: = (같은 디스크)'
        : `결과: ${winner} 우세 (${diffPct > 0 ? '+' : ''}${diffPct.toFixed(2)}%)`,
      '',
      '마을 스펙',
      ...DIFF_ROWS.map((row) => {
        const a = statsA[row.key] ?? 0;
        const b = statsB[row.key] ?? 0;
        const diff = b - a;
        return `${row.label}: A ${NUM(a, row.digits)}${row.suffix ?? ''} / B ${NUM(b, row.digits)}${
          row.suffix ?? ''
        } / 차이 ${diff > 0 ? '+' : ''}${NUM(diff, row.digits)}${row.suffix ?? ''}`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.show('복사하지 못했습니다. 브라우저가 클립보드를 막았습니다.', 'error');
    }
  };

  const presetOptionA = options.find((o) => o.id === presetId) ?? options[0] ?? null;
  const presetOptionB = options.find((o) => o.id === presetIdB) ?? options[0] ?? null;
  const buildA = presetOptionA ? buildWithSets(presetOptionA.build) : null;
  const buildB = presetOptionB ? buildWithSets(presetOptionB.build) : null;
  const roleA = presetOptionA ? roleOfPreset(presetOptionA.build) : undefined;
  const roleB = presetOptionB ? roleOfPreset(presetOptionB.build) : undefined;
  const damageA = buildA ? townDamageForBuild(buildA, roleA, enemyDef) : null;
  const damageB = buildB ? townDamageForBuild(buildB, roleB, enemyDef) : null;
  const latestA = buildA ? latestDamageForBuild(buildA, roleA, enemyDef) : null;
  const latestB = buildB ? latestDamageForBuild(buildB, roleB, enemyDef) : null;
  const presetBase =
    basis === 'latest' && latestA
      ? { label: '최신 계산기 표기 데미지', damage: latestA.result.damage, raw: latestA.result.raw }
      : damageA;
  const presetNew =
    basis === 'latest' && latestB
      ? { label: '최신 계산기 표기 데미지', damage: latestB.result.damage, raw: latestB.result.raw }
      : damageB;
  const statsA2 = buildA ? statsForBuild(buildA).townBase : null;
  const statsB2 = buildB ? statsForBuild(buildB).townBase : null;
  const diffPctPreset =
    presetBase && presetNew && presetBase.raw > 0 ? ((presetNew.raw - presetBase.raw) / presetBase.raw) * 100 : 0;

  const swapPresets = () => {
    setPresetId(presetIdB);
    setPresetIdB(presetId);
  };

  if (compareMode === 'preset') {
    return (
      <div className="stack">
        <Card
          title="프리셋 비교"
          subtitle={
            basis === 'latest'
              ? '두 프리셋을 최신 계산기(전투 스탯·대표 스킬·기본 조건) 표기 데미지로 비교합니다.'
              : '두 프리셋을 마을 스펙 기준 피해 지수로 비교합니다.'
          }
        >
          <div className="grid grid-2">
            <Field label="비교 방식">
              <Segment
                value={compareMode}
                onChange={(v) => setCompareMode(v)}
                options={[
                  { value: 'disk', label: '디스크 비교' },
                  { value: 'preset', label: '프리셋 비교' },
                ]}
                ariaLabel="비교 방식"
              />
            </Field>
            <Field
              label="비교 기준"
              hint={
                basis === 'latest'
                  ? '최신 계산기: 전투 스탯·대표 스킬·기본 조건(그로기 ON, 이상 기본 도우미)으로 계산합니다.'
                  : '피해 지수: 6개 디스크의 마을 스펙을 강습전 계산식에 넣은 값(조건부 효과·파티 버프 제외).'
              }
            >
              <Segment
                value={basis}
                onChange={(v) => setBasis(v)}
                options={[
                  { value: 'index', label: '피해 지수' },
                  { value: 'latest', label: '최신 계산기' },
                ]}
                ariaLabel="비교 기준"
              />
            </Field>
          </div>
          <div className="grid grid-2" style={{ marginTop: 8 }}>
            <Field label="프리셋 A">
              <select className="select" value={presetId} onChange={(e) => setPresetId(e.target.value)} aria-label="프리셋 A">
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} · {o.characterName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="프리셋 B">
              <select className="select" value={presetIdB} onChange={(e) => setPresetIdB(e.target.value)} aria-label="프리셋 B">
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} · {o.characterName}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <Button size="sm" variant="ghost" onClick={swapPresets} aria-label="프리셋 A와 B 맞바꾸기">
              A ↔ B 맞바꾸기
            </Button>
            {onOpenInCalculator && presetOptionA ? (
              <Button size="sm" variant="ghost" onClick={() => onOpenInCalculator(presetOptionA.id)}>
                A를 계산기에서 열기
              </Button>
            ) : null}
          </div>
          {presetBase && presetNew ? (
            <div className="chip-row" style={{ marginTop: 8 }} role="status" aria-live="polite">
              <Chip tone="ok">
                {presetOptionA?.name} ({basisLabel}): {presetBase.damage.toLocaleString('ko-KR')}
              </Chip>
              <Chip tone={diffPctPreset >= 0 ? 'ok' : 'bad'}>
                B vs A {diffPctPreset >= 0 ? '+' : ''}
                {diffPctPreset.toFixed(2)}%
              </Chip>
              <Chip tone="ok">
                {presetOptionB?.name} ({basisLabel}): {presetNew.damage.toLocaleString('ko-KR')}
              </Chip>
              <Chip tone={diffPctPreset > 0 ? 'ok' : diffPctPreset < 0 ? 'bad' : 'warn'}>
                {diffPctPreset > 0 ? 'B 우세' : diffPctPreset < 0 ? 'A 우세' : '동일'}
              </Chip>
            </div>
          ) : null}
          {basis === 'latest' && latestA && latestB ? (
            <div style={{ marginTop: 8 }}>
              <DamageSteps base={latestA.result} next={latestB.result} nextLabel="B" />
            </div>
          ) : null}
          {statsA2 && statsB2 ? (
            <>
            <div className="table-wrap" style={{ marginTop: 8 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>마을 스펙</th>
                    <th className="num">A</th>
                    <th className="num">B</th>
                    <th className="num">차이</th>
                  </tr>
                </thead>
                <tbody>
                  {DIFF_ROWS.map((row) => {
                    const a = statsA2[row.key] ?? 0;
                    const b = statsB2[row.key] ?? 0;
                    const diff = b - a;
                    return (
                      <tr key={row.key}>
                        <td>{row.label}</td>
                        <td className="num">
                          {NUM(a, row.digits)}
                          {row.suffix ?? ''}
                        </td>
                        <td className="num">
                          {NUM(b, row.digits)}
                          {row.suffix ?? ''}
                        </td>
                        <td className="num">
                          {diff > 0 ? '+' : ''}
                          {NUM(diff, row.digits)}
                          {row.suffix ?? ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="field-hint" style={{ margin: 0, marginTop: 8 }}>
              {basis === 'latest'
                ? '최신 계산기는 마을 스펙에서 전투 스탯을 계산하고 대표 스킬·기본 조건으로 runDraft를 실행한 표기 데미지입니다. 스탯 표는 마을 스펙입니다.'
                : '피해 지수는 6개 디스크를 낀 마을 스펙(비전투 표시값)을 강습전 계산식에 넣은 값입니다. 조건부 효과와 파티 버프는 넣지 않습니다. 스탯 표는 마을 스펙입니다.'}
            </p>
            </>
          ) : null}
        </Card>
      </div>
    );
  }

  return (
    <div className="stack">
      <Card
        title="비교 설정"
        subtitle="프리셋의 디스크 하나를 바꿔 피해를 비교합니다. 비교 기준을 피해 지수와 최신 계산기 중에서 고릅니다."
      >
        <div className="grid grid-2" style={{ marginBottom: 8 }}>
          <Field label="비교 방식">
            <Segment
              value={compareMode}
              onChange={(v) => setCompareMode(v)}
              options={[
                { value: 'disk', label: '디스크 비교' },
                { value: 'preset', label: '프리셋 비교' },
              ]}
              ariaLabel="비교 방식"
            />
          </Field>
          <Field
            label="비교 기준"
            hint={
              basis === 'latest'
                ? '최신 계산기: 전투 스탯·대표 스킬·기본 조건(그로기 ON, 이상 기본 도우미)으로 계산합니다.'
                : '피해 지수: 6개 디스크의 마을 스펙을 강습전 계산식에 넣은 값(조건부 효과·파티 버프 제외).'
            }
          >
            <Segment
              value={basis}
              onChange={(v) => setBasis(v)}
              options={[
                { value: 'index', label: '피해 지수' },
                { value: 'latest', label: '최신 계산기' },
              ]}
              ariaLabel="비교 기준"
            />
          </Field>
        </div>
        {options.length === 0 ? (
          <div className="stack">
            <p className="field-hint" style={{ margin: 0 }}>
              비교할 딜러 프리셋이 없습니다. 프리셋 탭에서 캐릭터를 고르고 저장하세요. 딜러는 단조·강공·명파·이상입니다.
            </p>
            <div className="chip-row">
              {DEALER_ROLES.map((roleName) => (
                <Chip key={roleName}>{roleName}</Chip>
              ))}
            </div>
          </div>
        ) : (
          <div className="stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
              <Button
                size="sm"
                variant={multiMode ? 'primary' : 'ghost'}
                onClick={() => setMultiMode((v) => !v)}
              >
                {multiMode ? '여러 개 바꾸기 모드 (켜짐)' : '디스크 여러 개 바꿔서 비교하기'}
              </Button>
              <span className="field-hint" style={{ margin: 0, alignSelf: 'center' }}>
                여러 슬롯을 한 번에 바꿔 비교합니다. 고르지 않은 슬롯은 원본 그대로 둡니다.
              </span>
            </div>

            {!multiMode ? (
              <>
            <div className="grid grid-2">
              <Field label="비교할 프리셋" hint="비교할 캐릭터를 고르세요 (딜러 비교).">
                <input
                  className="input"
                  value={presetSearch}
                  onChange={(e) => setPresetSearch(e.target.value)}
                  placeholder="이름·캐릭터·역할로 찾기"
                  aria-label="비교할 프리셋 검색"
                  style={{ marginBottom: 6 }}
                />
                <select className="select" value={selected?.id ?? ''} onChange={(e) => setPresetId(e.target.value)}>
                  {filteredOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      [{option.role}] {option.characterName} · {option.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="바꿀 디스크 번호" hint="같은 번호만 고를 수 있습니다.">
                <select className="select" value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}번
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="grid grid-2">
              <Field label="교체할 마이 디스크" hint="바꿀 디스크를 고르세요.">
                {replacement ? (
                  <div className="hint-box" style={{ margin: '0 0 6px' }}>
                    <div className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
                      <div className="pick-thumb small-thumb">
                        {(() => {
                          const setImage = DISC_SET_EFFECTS.find((s) => s.id === replacement.setId)
                            ? getDiscSetImage(DISC_SET_EFFECTS.find((s) => s.id === replacement.setId)?.name ?? '')
                            : undefined;
                          return setImage ? <img src={setImage} alt="" loading="lazy" /> : <span>?</span>;
                        })()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="row-between">
                          <b style={{ fontSize: 13 }}>
                            {replacement.name ?? DISC_SET_EFFECTS.find((s) => s.id === replacement.setId)?.name ?? `${replacement.slot}번 디스크`}
                          </b>
                          <span className="chip tiny">{replacement.slot}번</span>
                        </div>
                        <div className="small muted" style={{ marginTop: 2 }}>
                          {DISC_SET_EFFECTS.find((s) => s.id === replacement.setId)?.name ?? '세트 없음'} · 주옵션 {mainStatLabel(replacement.mainStat)} · +{replacement.level}
                        </div>
                        <div className="small" style={{ marginTop: 2 }}>
                          {replacement.substats.length === 0
                            ? '부옵션 없음'
                            : replacement.substats.map((s) => `${substatLabel(s.id)} ${s.rolls}회`).join(' · ')}
                        </div>
                        {replacementIssue ? <div className="field-hint" style={{ margin: '2px 0 0', color: 'var(--warn)', fontWeight: 600 }}>부옵션 확인 필요</div> : null}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="readonly-value" style={{ marginBottom: 6 }}>선택된 디스크가 없습니다.</div>
                )}
                <Button size="sm" variant="primary" onClick={() => setDiskPickerOpen(true)}>
                  디스크 선택
                </Button>
                {candidates.length === 0 ? (
                  <div className="field-hint" style={{ marginTop: 6 }}>이 번호의 마이 디스크가 없습니다.</div>
                ) : null}
              </Field>
              <Field label="적 방어력" hint="기본 952.8">
                <select className="select" value={enemyDef} onChange={(e) => setEnemyDef(Number(e.target.value))}>
                  {ASSAULT_DEFENSES.map((def) => (
                    <option key={def} value={def}>
                      {def}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {character && role ? (
              <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                <Chip tone="ok">{role}</Chip>
                <span className="small muted">
                  {character.name} · {selected?.name} · 적 방어력 {enemyDef}
                </span>
              </div>
            ) : null}

            {replacementIssue ? (
              <div className="warn-box" role="alert">
                <b>{replacementIssue}</b>
                <div className="small" style={{ marginTop: 4 }}>
                  부옵션 4개인 디스크를 고르거나, 마이 디스크 탭에서 다시 읽어 주세요.
                </div>
              </div>
            ) : null}

            {!replacement || replacementIssue ? (
              <div className="warn-box">
                <b>{replacement ? '이 마이 디스크로는 비교할 수 없습니다.' : '비교할 마이 디스크가 없습니다.'}</b>
                <div className="small" style={{ marginTop: 4 }}>
                  마이 디스크 탭에서 {slot}번 디스크를 읽어 저장한 뒤 다시 고르세요.
                </div>
              </div>
            ) : shownBase && shownNew && statsA && statsB && baseDisk && newDisk ? (
              <>
                <div className={`banner cmp-verdict ${winner === 'B' ? 'win' : winner === 'A' ? 'lose' : 'same'}`} style={{ marginBottom: 8 }} role="status" aria-live="polite">
                  <span className="cmp-mark" aria-hidden="true">{winnerLabel(winner)}</span>
                  <div>
                    {winner === 'same' ? (
                      <>
                        <h3 style={{ margin: 0 }}>두 디스크가 같습니다</h3>
                        <div className="small" style={{ marginTop: 4 }}>
                          주옵션·부옵션·강화 횟수가 같아 교체 효과가 없습니다.
                        </div>
                      </>
                    ) : (
                      <>
                        <h3 style={{ margin: 0 }}>
                          {winner === 'B' ? 'B 마이 디스크' : 'A 원본 디스크'} 우세
                        </h3>
                        <div className="small" style={{ marginTop: 4 }}>
                          {basisLabel} 차이 {diffPct > 0 ? '+' : ''}{diffPct.toFixed(2)}%
                          {' · '}A {NUM(shownBase.damage)} vs B {NUM(shownNew.damage)}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-2">
                  <div className={`hint-box cmp-card ${winner === 'A' ? 'win' : winner === 'B' ? 'lose' : 'same'}`}>
                    <div className="row-between">
                      <b>A · 원본 프리셋 {slot}번</b>
                      <Chip tone={winner === 'A' ? 'ok' : winner === 'B' ? 'bad' : undefined}>
                        {winner === 'A' ? '우세' : winner === 'B' ? '열세' : '='}
                      </Chip>
                    </div>
                    <div className="small" style={{ marginTop: 4 }}>
                      {shownBase.label}: <b>{NUM(shownBase.damage)}</b>
                    </div>
                    <div className="field-hint">{diskDescription(baseDisk)}</div>
                  </div>
                  <div className={`hint-box cmp-card ${winner === 'B' ? 'win' : winner === 'A' ? 'lose' : 'same'}`}>
                    <div className="row-between">
                      <b>B · 마이 디스크 {slot}번</b>
                      <Chip tone={winner === 'B' ? 'ok' : winner === 'A' ? 'bad' : undefined}>
                        {winner === 'B' ? '우세' : winner === 'A' ? '열세' : '='}
                      </Chip>
                    </div>
                    <div className="small" style={{ marginTop: 4 }}>
                      {shownNew.label}: <b>{NUM(shownNew.damage)}</b>
                    </div>
                    <div className="field-hint">{diskDescription(newDisk)}</div>
                  </div>
                </div>

                <div className="row" style={{ justifyContent: 'flex-end', gap: 6, flexWrap: 'wrap' }}>
                  {onOpenInCalculator && selected ? (
                    <Button size="sm" variant="ghost" onClick={() => onOpenInCalculator(selected.id)}>
                      A를 계산기에서 열기
                    </Button>
                  ) : null}
                  <Button size="sm" variant="ghost" onClick={() => void copyResult()}>
                    {copied ? '복사됨' : '결과 복사'}
                  </Button>
                </div>

                <div className="grid grid-2">
                  <div className="hint-box">
                    <b>A 원본</b>
                    <div className="field-hint">{diskDescription(baseDisk)}</div>
                  </div>
                  <div className="hint-box">
                    <b>B 교체 후</b>
                    <div className="field-hint">{diskDescription(newDisk)}</div>
                  </div>
                </div>

                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>마을 스펙</th>
                        <th className="num">A 원본</th>
                        <th className="num">B 교체</th>
                        <th className="num">차이</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DIFF_ROWS.map((row) => {
                        const a = statsA[row.key] ?? 0;
                        const b = statsB[row.key] ?? 0;
                        const diff = b - a;
                        return (
                          <tr key={row.key}>
                            <td>{row.label}</td>
                            <td className="num">
                              {NUM(a, row.digits)}
                              {row.suffix}
                            </td>
                            <td className="num">
                              {NUM(b, row.digits)}
                              {row.suffix}
                            </td>
                            <td className="num">
                              {diff > 0 ? '+' : ''}
                              {NUM(diff, row.digits)}
                              {row.suffix}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <DamageSteps base={shownBase.result} next={shownNew.result} nextLabel="B 교체 후" />
                <p className="field-hint" style={{ margin: 0 }}>
                  {basis === 'latest'
                    ? '최신 계산기 기준은 마을 스펙에서 전투 스탯을 계산하고 대표 스킬·기본 조건(그로기 ON, 이상 기본 도우미)으로 runDraft를 실행한 표기 데미지입니다. 스탯 표는 마을 스펙입니다.'
                    : '피해 지수는 6개 디스크를 낀 마을 스펙(비전투 표시값)을 강습전 계산식에 넣은 값입니다. 조건부 효과와 파티 버프는 넣지 않으며, 스킬 계수·그로기 배율·받는 피해는 양쪽에 같은 값으로 둔 상대값입니다. 최적 조합 계산과 같은 기준이며, 스탯 표는 마을 스펙입니다.'}
                </p>
              </>
            ) : (
              <div className="warn-box">
                <b>이 조합의 피해를 계산하지 못했습니다.</b>
                <div className="small" style={{ marginTop: 4 }}>
                  프리셋의 캐릭터·디스크 값과 교체 디스크를 확인하세요.
                </div>
              </div>
            )}
              </>
            ) : null}
            {multiMode ? (
              <div className="stack">
                <div className="grid grid-2">
                  <Field label="비교할 프리셋" hint="비교할 캐릭터를 고르세요 (딜러 비교).">
                    <select className="select" value={selected?.id ?? ''} onChange={(e) => setPresetId(e.target.value)}>
                      {filteredOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          [{option.role}] {option.characterName} · {option.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="적 방어력" hint="기본 952.8">
                    <select className="select" value={enemyDef} onChange={(e) => setEnemyDef(Number(e.target.value))}>
                      {ASSAULT_DEFENSES.map((def) => (
                        <option key={def} value={def}>
                          {def}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                {character && role ? (
                  <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                    <Chip tone="ok">{role}</Chip>
                    <span className="small muted">
                      {character.name} · {selected?.name} · 적 방어력 {enemyDef}
                    </span>
                  </div>
                ) : null}
                <input
                  className="input"
                  value={multiSearch}
                  onChange={(e) => setMultiSearch(e.target.value)}
                  placeholder="이름·세트·주옵션·번호로 찾기"
                  aria-label="바꿀 디스크 검색"
                />
                <div className="stack" style={{ gap: 4, maxHeight: 260, overflow: 'auto' }}>
                  {filteredMultiDisks.length === 0 ? (
                    <p className="field-hint" style={{ margin: 0 }}>
                      조건에 맞는 마이 디스크가 없습니다.
                    </p>
                  ) : (
                    filteredMultiDisks.map((disk) => {
                      const chosen = multiRepl[disk.slot] === disk.id;
                      const issue = substatCountIssue(disk.level, disk.substats.length);
                      return (
                        <label
                          key={disk.id}
                          className="row"
                          style={{
                            gap: 8,
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            padding: '4px 6px',
                            borderRadius: 6,
                            background: chosen ? 'rgba(99,102,241,0.08)' : undefined,
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={chosen}
                            onChange={() =>
                              setMultiRepl((prev) => {
                                const next = { ...prev };
                                if (next[disk.slot] === disk.id) delete next[disk.slot];
                                else next[disk.slot] = disk.id;
                                return next;
                              })
                            }
                          />
                          <span style={{ width: 36, fontWeight: 600 }}>{disk.slot}번</span>
                          <div style={{ flex: 1, minWidth: 200 }}>
                            <div style={{ fontWeight: 600, fontSize: 13 }}>
                              {disk.name ?? DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? `${disk.slot}번 디스크`}
                            </div>
                            <div className="small muted">
                              {DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? '세트 없음'} · 주옵션 {mainStatLabel(disk.mainStat)} · +{disk.level}
                            </div>
                            <div className="small">
                              {disk.substats.length === 0
                                ? '부옵션 없음'
                                : disk.substats.map((s) => `${substatLabel(s.id)} ${s.rolls}회`).join(' · ')}
                            </div>
                            {issue ? <div className="field-hint" style={{ margin: '2px 0 0', color: 'var(--warn)', fontWeight: 600 }}>부옵션 확인 필요</div> : null}
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
                <div className="chip-row">
                  {[1, 2, 3, 4, 5, 6].map((s) => {
                    const id = multiRepl[s];
                    const disk = id ? account.myDisks.find((d) => d.id === id) : null;
                    if (!disk) return null;
                    return (
                      <Chip key={s} tone="ok">
                        {s}번 · {disk.name ?? `${disk.slot}번 디스크`}
                        <button
                          type="button"
                          onClick={() => setMultiRepl((prev) => {
                            const next = { ...prev };
                            delete next[s];
                            return next;
                          })}
                          style={{ marginLeft: 6, border: 'none', background: 'none', cursor: 'pointer' }}
                          aria-label="선택 해제"
                        >
                          ×
                        </button>
                      </Chip>
                    );
                  })}
                </div>
                {activeNewBuild && shownBase && shownNew && statsA && statsB ? (
                  <>
                    <div className={`banner cmp-verdict ${winner === 'B' ? 'win' : winner === 'A' ? 'lose' : 'same'}`} role="status" aria-live="polite">
                      <span className="cmp-mark" aria-hidden="true">{winnerLabel(winner)}</span>
                      <div>
                        {winner === 'same' ? (
                          <>
                            <b>바뀐 디스크가 없어 두 쪽이 같습니다.</b>{' '}
                            하나 이상 슬롯을 바꾸면 차이를 볼 수 있습니다.
                          </>
                        ) : (
                          <>
                            <b>{winner === 'B' ? 'B 마이 디스크 조합' : 'A 원본 조합'}이 우세합니다.</b>{' '}
                            {basisLabel} 차이는 {diffPct > 0 ? '+' : ''}
                            {diffPct.toFixed(2)}%입니다. 강습전 점수 자체의 차이가 아니라, 디스크 교체로 인한 피해량 차이입니다.
                          </>
                        )}
                      </div>
                    </div>
                    <div className="row" style={{ justifyContent: 'flex-end', gap: 6, flexWrap: 'wrap' }}>
                      {onOpenInCalculator && selected ? (
                        <Button size="sm" variant="ghost" onClick={() => onOpenInCalculator(selected.id)}>
                          A를 계산기에서 열기
                        </Button>
                      ) : null}
                      <Button size="sm" variant="ghost" onClick={() => void copyResult()}>
                        {copied ? '복사됨' : '결과 복사'}
                      </Button>
                    </div>
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>마을 스펙</th>
                            <th className="num">A 원본</th>
                            <th className="num">B 교체</th>
                            <th className="num">차이</th>
                          </tr>
                        </thead>
                        <tbody>
                          {DIFF_ROWS.map((row) => {
                            const a = statsA[row.key] ?? 0;
                            const b = statsB[row.key] ?? 0;
                            const diff = b - a;
                            return (
                              <tr key={row.key}>
                                <td>{row.label}</td>
                                <td className="num">
                                  {NUM(a, row.digits)}
                                  {row.suffix}
                                </td>
                                <td className="num">
                                  {NUM(b, row.digits)}
                                  {row.suffix}
                                </td>
                                <td className="num">
                                  {diff > 0 ? '+' : ''}
                                  {NUM(diff, row.digits)}
                                  {row.suffix}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <DamageSteps base={shownBase.result} next={shownNew.result} nextLabel="B 교체 후" />
                  </>
                ) : (
                  <div className="warn-box">
                    <b>프리셋과 바꿀 디스크를 확인하세요.</b>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}
      </Card>

      {selected && build && role && isDealerRole(role) && baseDamage ? (
        <>
          <SkillContributionCard
            role={role}
            characterName={selected.characterName}
            presetName={selected.name}
            baseRaw={baseDamage.raw}
            nextRaw={newDamage && activeNewBuild && activeNewBuild !== build ? newDamage.raw : null}
            nextLabel="B 교체 후"
          />
          <BuildOptimizerCard
            key={selected.id}
            build={build}
            role={role}
            characterName={selected.characterName}
            presetName={selected.name}
            presetId={selected.id}
            enemyDef={enemyDef}
            validSubstats={selected.valid}
            onApply={onApplyBuild}
          />
        </>
      ) : null}

      <Modal
        open={diskPickerOpen}
        title="교체할 마이 디스크 선택"
        onClose={() => setDiskPickerOpen(false)}
        wide
      >
        <div className="stack">
          <Field label="검색" hint="이름·세트·주옵션·부옵션으로 찾을 수 있습니다.">
            <input
              className="input"
              value={singleSearch}
              onChange={(e) => setSingleSearch(e.target.value)}
              placeholder="이름·세트·주옵션·부옵션으로 찾기"
              aria-label="교체할 마이 디스크 검색"
              autoFocus
            />
          </Field>
          {candidates.length > 0 ? (
            <div className="grid grid-2">
              {candidates.map((disk) => {
                const selected = replacement?.id === disk.id;
                const issue = substatCountIssue(disk.level, disk.substats.length);
                const setImage = DISC_SET_EFFECTS.find((s) => s.id === disk.setId)
                  ? getDiscSetImage(DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? '')
                  : undefined;
                return (
                  <button
                    key={disk.id}
                    type="button"
                    className="list-item"
                    style={{
                      textAlign: 'left',
                      cursor: 'pointer',
                      width: '100%',
                      background: selected ? 'rgba(99,102,241,0.12)' : undefined,
                    }}
                    onClick={() => {
                      setReplacementId(disk.id);
                      setDiskPickerOpen(false);
                    }}
                  >
                    <div className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
                      <div className="pick-thumb small-thumb">
                        {setImage ? <img src={setImage} alt="" loading="lazy" /> : <span>?</span>}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="row-between">
                          <strong style={{ fontSize: 13 }}>
                            {disk.name ?? DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? `${disk.slot}번 디스크`}
                          </strong>
                          <span className="chip tiny">{disk.slot}번</span>
                        </div>
                        <div className="small muted" style={{ marginTop: 2 }}>
                          {DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? '세트 없음'} · 주옵션 {mainStatLabel(disk.mainStat)} · +{disk.level}
                        </div>
                        <div className="small" style={{ marginTop: 2 }}>
                          {disk.substats.length === 0
                            ? '부옵션 없음'
                            : disk.substats.map((s) => `${substatLabel(s.id)} ${s.rolls}회`).join(' · ')}
                        </div>
                        {issue ? <div className="field-hint" style={{ margin: '2px 0 0', color: 'var(--warn)', fontWeight: 600 }}>부옵션 확인 필요</div> : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="readonly-value">이 번호의 마이 디스크가 없습니다.</div>
          )}
        </div>
      </Modal>

    </div>
  );
}
