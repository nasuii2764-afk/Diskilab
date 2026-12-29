import React, { useMemo, useState } from 'react';
import { Button, Card, Field, NumericInput, Segment, Toggle } from '../components/ui';
import DamageSteps from '../components/DamageSteps';
import { characterById, presetDisplayName, type Account } from '../lib/account';
import { defaultBuild } from '../lib/build';
import { CHARACTER_CATALOG } from '../lib/catalog';
import { ASSAULT_STAGE_SEASONS } from '../lib/data/assaultStages';
import {
  ADDITIONAL_CHARACTERS,
  ANOMALY_ATTRIBUTES,
  ANOMALY_ATTRIBUTES_WITH_FROST,
  GLIMMER_LEVELS,
  GLIMMER_SKILLS,
  NANGAE_CHARACTER_NAMES,
  NANGAE_TABLE,
  additionalOptions,
  type AdditionalCharacter,
  type AnomalyAttributeWithFrost,
  type GlimmerSkillKey,
  type NanGaeCharacterName,
} from '../lib/data/anomalyTables';
import { SKILL_CATEGORY_LABELS } from '../lib/data/characterSkills';
import {
  ANOMALY_KIND_LABELS,
  CALCULATOR_MODE_LABELS,
  autoAdditionalKey,
  autoFillCalculator,
  defaultAnomalyHelperOptions,
  maxSkillLevel,
  resolveAnomalyHelper,
  runDraft,
  sheetSampleAnomalyDraft,
  sheetSampleDraft,
  skillLabel,
  skillsForCharacter,
  type AnomalyHelperOptions,
  type AnomalyKind,
  type CalculatorDraft,
  type CalculatorMode,
} from '../lib/calculator';
import { useToast } from '../lib/toast';
import type { PresetBuild } from '../lib/types';

const NUM = (value: number, digits = 0) =>
  Number.isFinite(value) ? value.toLocaleString('ko-KR', { maximumFractionDigits: digits }) : '0';

const HELPER_MODES: AnomalyKind[] = ['속성이상', '혼돈', '서리', '난류', '난개', '광휘'];
const MODES: CalculatorMode[] = ['assault', 'myeongpa', 'danjo', 'anomaly'];

function modeForRole(role?: string | null): CalculatorMode {
  if (role === '명파') return 'myeongpa';
  if (role === '단조') return 'danjo';
  if (role === '이상') return 'anomaly';
  return 'assault';
}

interface SourceOption {
  id: string;
  label: string;
  build: PresetBuild;
}

type NumericFieldDef = {
  key: string;
  label: string;
  hint?: string;
  step?: number;
  decimals?: number;
  min?: number;
  max?: number;
};

type FieldGroup = { title: string; fields: NumericFieldDef[] };

const ATK_FIELDS: NumericFieldDef[] = [
  { key: 'charAtk', label: '캐릭터 기초 공격력' },
  { key: 'engineAtk', label: '엔진 기본 공격력' },
  { key: 'engineAtkPct', label: '엔진 공격력%', step: 0.1, decimals: 2 },
  { key: 'diskAtkPct', label: '디스크 공격력%', step: 0.1, decimals: 2 },
  { key: 'diskFlatAtkLines', label: '디스크 깡공(줄 수)', step: 0.1, decimals: 3, hint: '1줄=19, 슬롯2 주옵 316 고정 포함' },
  { key: 'atkPctBuff', label: '공격력% 버프', step: 0.1, decimals: 2 },
  { key: 'flatAtkBuff', label: '깡공 버프', step: 0.1, decimals: 2 },
];

const CRIT_FIELDS: NumericFieldDef[] = [
  { key: 'skillPct', label: '스킬 계수(%)', step: 0.1, decimals: 2 },
  { key: 'critRatePct', label: '치명타 확률(%)', step: 0.1, decimals: 2 },
  { key: 'selfCritDmgPct', label: '자체 치명타 피해(%)', step: 0.1, decimals: 2 },
  { key: 'support1CritDmgPct', label: '서폿1 치명타 피해(%)', step: 0.1, decimals: 2 },
  { key: 'support2CritDmgPct', label: '서폿2 치명타 피해(%)', step: 0.1, decimals: 2 },
  { key: 'critDmgReductionPct', label: '치명타 피해 감소(%)', step: 0.1, decimals: 2 },
  { key: 'assaultCritDmgPct', label: '강습 치명타 피해 버프(%)', step: 0.1, decimals: 2 },
  { key: 'gimmickCritDmgPct', label: '기믹 치명타 피해 버프(%)', step: 0.1, decimals: 2 },
];

const ENEMY_PEN_FIELDS: NumericFieldDef[] = [
  { key: 'enemyDef', label: '적 방어력', step: 0.1, decimals: 2 },
  { key: 'defIncreasePct', label: '방어력 증가(%)', step: 0.1, decimals: 2 },
  { key: 'defDecreasePct', label: '방어력 감소(%)', step: 0.1, decimals: 2 },
  { key: 'penRatePct', label: '관통률(%)', step: 0.1, decimals: 2 },
  { key: 'penFlat', label: '관통 수치', step: 0.1, decimals: 2 },
  { key: 'baseResPct', label: '적 저항 기준(%)', step: 1, hint: '약점 -20 / 중립 0 / 저항 +20' },
  { key: 'resDownPct', label: '속성 저항 감소(%)', step: 0.1, decimals: 2 },
  { key: 'resIgnorePct', label: '속성 저항 무시(%)', step: 0.1, decimals: 2 },
];

const DMG_BUFF_FIELDS: NumericFieldDef[] = [
  { key: 'selfDmgPct', label: '딜러 자체 피해 증가(%)', step: 0.1, decimals: 2 },
  { key: 'support1DmgPct', label: '서폿1 피해 증가(%)', step: 0.1, decimals: 2 },
  { key: 'support2DmgPct', label: '서폿2 피해 증가(%)', step: 0.1, decimals: 2 },
  { key: 'assaultDmgPct', label: '강습 피해 증가 버프(%)', step: 0.1, decimals: 2 },
  { key: 'otherDmgPct', label: '기타 피해 증가 버프(%)', step: 0.1, decimals: 2 },
  { key: 'baseGrompyPct', label: '기본 그로기 약화 배율(%)', step: 1 },
  { key: 'addGrompyPct', label: '추가 그로기 약화 배율(%)', step: 0.1, decimals: 2 },
  { key: 'receivedIncreasePct', label: '받는 피해 증가(%)', step: 0.1, decimals: 2, hint: '그로기 중 받는 이상 피해 증가(예: 피의 청소부 +15%)' },
  { key: 'receivedDecreasePct', label: '받는 피해 감소(%)', step: 0.1, decimals: 2, hint: '시트 재현용. 웹 검증상 비그로기 받피감 15%는 직접 피해 전용(이상 자동 채움 0)' },
];

const FIELD_GROUPS: Record<CalculatorMode, FieldGroup[]> = {
  assault: [
    { title: '공격력', fields: ATK_FIELDS },
    { title: '스킬·치명타', fields: CRIT_FIELDS },
    { title: '적·관통·저항', fields: ENEMY_PEN_FIELDS },
    { title: '피해 증가·그로기', fields: DMG_BUFF_FIELDS },
  ],
  myeongpa: [
    { title: '공격력', fields: ATK_FIELDS },
    {
      title: '체력·관입력',
      fields: [
        { key: 'charHp', label: '캐릭터 기초 HP' },
        { key: 'engineHpPct', label: '엔진 HP%', step: 0.1, decimals: 2 },
        { key: 'diskHpPct', label: '디스크 HP%', step: 0.1, decimals: 2 },
        { key: 'diskFlatHpLines', label: '디스크 깡체(줄 수)', step: 0.1, decimals: 3, hint: '1줄=112, 슬롯1 주옵 2200 고정 포함' },
        { key: 'hpPctBuff', label: 'HP% 버프', step: 0.1, decimals: 2 },
        { key: 'penBuff', label: '관입력 버프(고정)', step: 0.1, decimals: 2 },
        { key: 'penDmgIncreasePct', label: '관입 피해 증가(%)', step: 0.1, decimals: 2 },
      ],
    },
    { title: '스킬·치명타', fields: CRIT_FIELDS },
    {
      title: '저항',
      fields: ENEMY_PEN_FIELDS.filter((f) =>
        ['baseResPct', 'resDownPct', 'resIgnorePct'].includes(f.key),
      ),
    },
    { title: '피해 증가·그로기', fields: DMG_BUFF_FIELDS },
  ],
  danjo: [
    {
      title: '방어력',
      fields: [
        { key: 'charDef', label: '캐릭터 기초 방어력' },
        { key: 'engineDef', label: '엔진 기본 방어력' },
        { key: 'engineDefPct', label: '엔진 방어력%', step: 0.1, decimals: 2 },
        { key: 'diskDefPct', label: '디스크 방어력%', step: 0.1, decimals: 2 },
        { key: 'diskFlatDefLines', label: '디스크 깡방(줄 수)', step: 0.1, decimals: 3, hint: '1줄=15, 슬롯3 주옵 184 고정 포함' },
        { key: 'defPctBuff', label: '방어력% 버프', step: 0.1, decimals: 2 },
        { key: 'flatDefBuff', label: '깡방 버프', step: 0.1, decimals: 2 },
      ],
    },
    {
      title: '스킬·치명타·절상',
      fields: [
        { key: 'skillPct', label: '스킬 계수(%)', step: 0.1, decimals: 2 },
        { key: 'townCritPct', label: '전투 치명타 확률(%)', step: 0.1, decimals: 2 },
        { key: 'selfCritBuffPct', label: '자체 치확 버프(%)', step: 0.1, decimals: 2 },
        { key: 'partyCritBuffPct', label: '파티 치확 버프(%)', step: 0.1, decimals: 2 },
        { key: 'assaultCritBuffPct', label: '강습 치확 버프(%)', step: 0.1, decimals: 2 },
        { key: 'townCritDmgPct', label: '마을 치명타 피해 환산(%)', step: 0.1, decimals: 2, hint: '자동 채움에서는 총스탯에 이미 반영되어 0' },
        { key: 'baseBreakPct', label: '기본 절상 피해(%)', step: 0.1, decimals: 2 },
        { key: 'partyBreakPct', label: '파티 절상 피해+(%)', step: 0.1, decimals: 2 },
        { key: 'otherBreakPct', label: '기타 절상 피해+(%)', step: 0.1, decimals: 2 },
        { key: 'sharpPct', label: '예리 피해 증가(%)', step: 0.1, decimals: 2 },
      ],
    },
    { title: '적·관통·저항', fields: ENEMY_PEN_FIELDS },
    { title: '피해 증가·그로기', fields: DMG_BUFF_FIELDS },
  ],
  anomaly: [
    { title: '공격력', fields: ATK_FIELDS },
    {
      title: '이상 계수·배율',
      fields: [
        { key: 'anomalyDmgMult', label: '이상 피해 증가 배율(x)', step: 0.001, decimals: 4 },
        { key: 'anomalyCoefPct', label: '이상 계수(%)', step: 0.1, decimals: 4 },
        { key: 'additionalMultiplier', label: '추가 배율(x)', step: 0.001, decimals: 4 },
        { key: 'baseMastery', label: '이상 마스터리(기본)', step: 0.1, decimals: 2 },
        { key: 'selfMastery', label: '자버프 이상 마스터리', step: 0.1, decimals: 2 },
        { key: 'partyMastery', label: '파티버프 이상 마스터리', step: 0.1, decimals: 2 },
        { key: 'assaultMastery', label: '강습버프 이상 마스터리', step: 0.1, decimals: 2 },
        { key: 'baseAnomalyMastery', label: '기본 이상 장악력', step: 0.1, decimals: 2 },
        { key: 'selfAnomalyMastery', label: '자버프 장악력', step: 0.1, decimals: 2 },
        { key: 'partyAnomalyMastery', label: '파티버프 장악력', step: 0.1, decimals: 2 },
        { key: 'assaultAnomalyMastery', label: '버프 장악력', step: 0.1, decimals: 2 },
        { key: 'lumenMastery', label: '루멘 속성 이상마', step: 0.1, decimals: 2 },
        { key: 'masteryPerPoint', label: '이상마 1pt당 증가', step: 0.001, decimals: 4 },
        { key: 'extraVariationPct', label: '추가 변이계수(%)', step: 0.1, decimals: 2 },
        { key: 'level', label: '공격자 레벨', step: 1 },
      ],
    },
    {
      title: '적·관통·저항',
      fields: [
        ...ENEMY_PEN_FIELDS,
        { key: 'assaultResDownPct', label: '강습 속성 저항 감소(%)', step: 0.1, decimals: 2 },
      ],
    },
    {
      title: '피해 증가·그로기',
      fields: [
        { key: 'selfDmgPct', label: '딜러 자체 피해 증가(%)', step: 0.1, decimals: 2 },
        { key: 'support1DmgPct', label: '서폿1 피해 증가(%)', step: 0.1, decimals: 2 },
        { key: 'support2DmgPct', label: '서폿2 피해 증가(%)', step: 0.1, decimals: 2 },
        { key: 'assaultDmgPct', label: '강습 피해 증가 버프(%)', step: 0.1, decimals: 2 },
        { key: 'otherDmgPct', label: '기타 피해 증가 버프(%)', step: 0.1, decimals: 2 },
        { key: 'baseGrompyPct', label: '기본 그로기 약화 배율(%)', step: 1 },
        { key: 'addGrompyPct', label: '추가 그로기 약화 배율(%)', step: 0.1, decimals: 2 },
        { key: 'receivedIncreasePct', label: '받는 피해 증가(%)', step: 0.1, decimals: 2 },
        { key: 'receivedDecreasePct', label: '받는 피해 감소(%)', step: 0.1, decimals: 2 },
      ],
    },
  ],
};

function helperAttributeOptions(mode: AnomalyKind): AnomalyAttributeWithFrost[] {
  if (mode === '혼돈' || mode === '난류') return ANOMALY_ATTRIBUTES_WITH_FROST;
  return [...ANOMALY_ATTRIBUTES];
}

export default function DamageCalcTab({
  account,
  onChange,
  initialSourceId,
}: {
  account: Account;
  onChange: (next: Partial<Account>) => void;
  initialSourceId?: string;
}) {
  const simple = account.settings.simpleMode;
  const toast = useToast();
  const sources = useMemo<{ draft: SourceOption; presets: SourceOption[]; characters: SourceOption[]; parties: SourceOption[] }>(() => {
    const draftCharacter = characterById(account.draft.characterId);
    const partySources: SourceOption[] = [];
    for (const party of account.parties ?? []) {
      for (let i = 0; i < (party.presetIds ?? []).length; i++) {
        const pid = party.presetIds[i];
        if (!pid) continue;
        const preset = account.presets.find((p) => p.id === pid);
        if (!preset) continue;
        const character = characterById(preset.characterId);
        partySources.push({
          id: `party:${party.id}:${i}`,
          label: `${party.name} · 멤버 ${i + 1} · ${character?.name ?? '캐릭터'}`,
          build: preset.build,
        });
      }
    }
    return {
      draft: {
        id: '__draft__',
        label: `현재 편집 중 · ${draftCharacter?.name ?? '캐릭터 없음'}`,
        build: account.draft,
      },
      presets: account.presets.map((preset) => {
        const character = characterById(preset.characterId);
        return {
          id: `preset:${preset.id}`,
          label: `${presetDisplayName(preset, account.presets)} · ${character?.name ?? '캐릭터'}`,
          build: preset.build,
        };
      }),
      characters: CHARACTER_CATALOG.map((character) => ({
        id: `char:${character.id}`,
        label: `${character.name} · ${character.element} ${character.role}`,
        build: defaultBuild(character.id),
      })),
      parties: partySources,
    };
  }, [account.presets, account.draft, account.parties]);

  const requestedSource = initialSourceId
    ? initialSourceId === '__draft__'
      ? sources.draft
      : sources.presets.find((s) => s.id === initialSourceId) ??
        sources.characters.find((s) => s.id === initialSourceId) ??
        sources.parties.find((s) => s.id === initialSourceId) ??
        null
    : null;
  const initialSource =
    requestedSource ??
    (account.draft.characterId ? sources.draft : sources.presets[0] ?? sources.parties[0] ?? sources.characters[0]);
  const [sourceId, setSourceId] = useState(initialSource.id);
  const selected =
    (sourceId === '__draft__' ? sources.draft : null) ??
    sources.presets.find((s) => s.id === sourceId) ??
    sources.characters.find((s) => s.id === sourceId) ??
    sources.parties.find((s) => s.id === sourceId) ??
    initialSource;
  const build = selected.build;
  const character = characterById(build.characterId);

  const [mode, setMode] = useState<CalculatorMode>(() => modeForRole(character?.role));
  const [season, setSeason] = useState(() => ASSAULT_STAGE_SEASONS[ASSAULT_STAGE_SEASONS.length - 1].season);
  const seasonData = ASSAULT_STAGE_SEASONS.find((s) => s.season === season) ?? ASSAULT_STAGE_SEASONS[ASSAULT_STAGE_SEASONS.length - 1];
  const [stageId, setStageId] = useState(() => seasonData.stages[0]?.id ?? '');
  const [selectedBuffId, setSelectedBuffId] = useState<string>('');
  const [modeFilter, setModeFilter] = useState<'all' | '일반' | '융합'>('all');
  const [skillId, setSkillId] = useState<string | null>(null);
  const skillLevels = account.settings.skillLevels ?? {};
  const savedSkillLevel = build.characterId ? (skillLevels[build.characterId] ?? null) : null;
  const effectiveSkillLevel = simple ? null : savedSkillLevel;
  const helperFor = (target: PresetBuild): AnomalyHelperOptions => {
    const base = defaultAnomalyHelperOptions(target);
    const saved = target.characterId ? skillLevels[target.characterId] : undefined;
    if (!simple && saved != null && (base.mode === '광휘' || target.characterId === 'remiel')) {
      return { ...base, glimmerLevel: Math.max(11, Math.min(16, saved)) };
    }
    return base;
  };
  const [helper, setHelper] = useState<AnomalyHelperOptions>(() => helperFor(build));
  const [groggy, setGroggy] = useState(true);
  const [threeAnomaly, setThreeAnomaly] = useState(false);
  const [draftOverride, setDraftOverride] = useState<CalculatorDraft | null>(null);
  const [sample, setSample] = useState<{ draft: CalculatorDraft; expected: number; label: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const clearOverrides = () => {
    setDraftOverride(null);
    setSample(null);
  };

  const changeSource = (nextId: string) => {
    const next =
      nextId === '__draft__'
        ? sources.draft
        : sources.presets.find((s) => s.id === nextId) ??
          sources.characters.find((s) => s.id === nextId) ??
          sources.parties.find((s) => s.id === nextId) ??
          sources.draft;
    const nextCharacter = characterById(next.build.characterId);
    setSourceId(next.id);
    setMode(modeForRole(nextCharacter?.role));
    setSkillId(null);
    setHelper(helperFor(next.build));
    setDraftOverride(null);
    setSample(null);
  };

  const setCharacterSkillLevel = (value: number) => {
    if (!build.characterId) return;
    const level = Math.max(1, Math.min(16, Math.round(value)));
    const next = { ...(account.settings.skillLevels ?? {}), [build.characterId]: level };
    onChange({ settings: { ...account.settings, skillLevels: next } });
    clearOverrides();
  };

  const resetCharacterSkillLevel = () => {
    if (!build.characterId) return;
    const next = { ...(account.settings.skillLevels ?? {}) };
    delete next[build.characterId];
    onChange({
      settings: {
        ...account.settings,
        skillLevels: Object.keys(next).length > 0 ? next : undefined,
      },
    });
    clearOverrides();
  };

  const changeSeason = (nextSeason: number) => {
    const next = ASSAULT_STAGE_SEASONS.find((s) => s.season === nextSeason);
    setSeason(nextSeason);
    setStageId(next?.stages[0]?.id ?? '');
    clearOverrides();
  };

  const changeMode = (nextMode: CalculatorMode) => {
    setMode(nextMode);
    clearOverrides();
  };

  const patchHelper = (patch: Partial<AnomalyHelperOptions>) => {
    setHelper((prev) => ({ ...prev, ...patch }));
    clearOverrides();
  };

  const changeHelperMode = (next: AnomalyKind) => {
    const attrOptions = helperAttributeOptions(next);
    const attribute = attrOptions.includes(helper.attribute)
      ? helper.attribute
      : next === '난개'
        ? '침식'
        : attrOptions[0];
    setHelper((prev) => ({
      ...prev,
      mode: next,
      attribute,
      fourSet: next === '광휘' ? (build.mindscape ?? 0) >= 4 : prev.fourSet,
    }));
    clearOverrides();
  };

  const changeNanGaeCharacter = (name: NanGaeCharacterName | '직접 입력') => {
    const defaults = defaultAnomalyHelperOptions(build);
    const items = name === '직접 입력' ? null : NANGAE_TABLE[name];
    const item = items
      ? items.find((i) => i.attribute === helper.attribute)?.key ?? items[0].key
      : helper.nanGaeItem;
    const stat = defaults.nanGaeCharacter === name ? defaults.nanGaeStat : 0;
    patchHelper({ nanGaeCharacter: name, nanGaeItem: item, nanGaeStat: stat });
  };

  const changeAdditionalCharacter = (value: string) => {
    if (!value) {
      patchHelper({ additionalCharacter: null, additionalKey: null });
      return;
    }
    const next = value as AdditionalCharacter;
    const defaults = defaultAnomalyHelperOptions(build);
    const autoKey = autoAdditionalKey(build, groggy);
    const options = additionalOptions(next);
    const key =
      defaults.additionalCharacter === next && defaults.additionalKey && options.some((o) => o.key === defaults.additionalKey)
        ? defaults.additionalKey
        : autoKey && options.some((o) => o.key === autoKey)
          ? autoKey
          : options[0].key;
    patchHelper({
      additionalCharacter: next,
      additionalKey: key,
      additionalMastery: defaults.additionalCharacter === next ? defaults.additionalMastery ?? 0 : 0,
      additionalProficiency: defaults.additionalCharacter === next ? defaults.additionalProficiency ?? 0 : 0,
    });
  };

  const changeGroggy = (value: boolean) => {
    setGroggy(value);
    // 아리아의 추가배율 표는 그로기/비그로기 항목이 나뉘어 있어 토글과 맞춘다.
    if (helper.additionalCharacter === '아리아' && helper.additionalKey) {
      const base = helper.additionalKey.replace(/-(no)?groggy$/, '');
      if (base !== helper.additionalKey) {
        setHelper((prev) => ({ ...prev, additionalKey: `${base}-${value ? 'groggy' : 'nogroggy'}` }));
      }
    }
    clearOverrides();
  };

  const effectiveHelper = useMemo(
    () =>
      effectiveSkillLevel != null && helper.mode === '광휘'
        ? { ...helper, glimmerLevel: Math.max(11, Math.min(16, effectiveSkillLevel)) }
        : helper,
    [helper, effectiveSkillLevel],
  );

  const auto = useMemo(
    () =>
      autoFillCalculator(build, {
        mode,
        skillId,
        skillLevel: effectiveSkillLevel,
        stageId,
        helper: effectiveHelper,
        groggy,
        threeAnomaly,
      }),
    [build, mode, skillId, effectiveSkillLevel, stageId, effectiveHelper, groggy, threeAnomaly],
  );

  const draft = sample?.draft ?? draftOverride ?? auto.draft;
  const result = useMemo(() => runDraft(draft), [draft]);
  const resolvedHelper = useMemo(() => resolveAnomalyHelper(effectiveHelper), [effectiveHelper]);
  const characterSkills = useMemo(() => skillsForCharacter(build.characterId), [build.characterId]);

  const updateDraftField = (key: string, value: number | boolean) => {
    setDraftOverride({ ...draft, [key]: value } as CalculatorDraft);
  };

  const copyResult = async () => {
    const lines = [
      'Diski 피해 계산기',
      `캐릭터: ${character?.name ?? auto.meta.characterName}${character ? ` · ${character.element} · ${character.role}` : ''}`,
      `계산기: ${modeLabel}${sample ? ' (시트 예시)' : ''}`,
      `결과: ${result.damage.toLocaleString('ko-KR')} (올림 전 ${result.raw.toLocaleString('ko-KR', { maximumFractionDigits: 1 })})`,
      `기준: ${result.mainLabel} ${result.mainValue.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}`,
      draft.mode === 'anomaly'
        ? `이상 유형: ${modeLabel} · 계수 ${draft.anomalyCoefPct}% · 추가배율 ×${draft.additionalMultiplier} · 이상 피해 배율 ×${draft.anomalyDmgMult}`
        : `스킬: ${auto.meta.skillLabel} · Lv.${auto.meta.skillLevel} · 계수 ${auto.meta.skillPct.toFixed(2)}%`,
      stage
        ? `보스: 시즌 ${stage.season} 스테이지 ${stage.stage} · ${stage.name} · 방어력 ${stage.defense} · ${auto.meta.baseResNote}`
        : '보스 미선택',
      '기준 데이터: Nanoka 3.5.3 + 스프레드시트 계산식',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      toast.show('계산 결과를 복사했습니다.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.show('복사하지 못했습니다. 브라우저가 클립보드를 막았습니다.', 'error');
    }
  };

  const loadSample = (which: 'mode' | 'A' | 'B') => {
    if (mode === 'anomaly') {
      const variant = which === 'B' ? 'B' : 'A';
      setSample({
        draft: sheetSampleAnomalyDraft(variant),
        expected: variant === 'A' ? 1483578 : 3250577,
        label: `이상 계산기 예시 ${variant}`,
      });
    } else {
      const expected = mode === 'assault' ? 4194127 : mode === 'myeongpa' ? 6686518 : 3966180;
      setSample({
        draft: sheetSampleDraft(mode),
        expected,
        label: `${CALCULATOR_MODE_LABELS[mode]} 계산기 예시`,
      });
    }
    setDraftOverride(null);
  };

  const stage = auto.meta.stage;
  const helperItems =
    helper.nanGaeCharacter !== '직접 입력' ? NANGAE_TABLE[helper.nanGaeCharacter] : null;
  const additionalOptionsList = helper.additionalCharacter
    ? additionalOptions(helper.additionalCharacter)
    : [];
  const modeLabel =
    draft.mode === 'anomaly'
      ? ANOMALY_KIND_LABELS[draft.anomalyType]
      : CALCULATOR_MODE_LABELS[draft.mode];

  return (
    <div className="stack">
      <Card
        title="계산기 선택"
        subtitle="Nanoka 3.5.3 데이터와 시트 계산식을 씁니다. 저장된 프리셋·현재 편집 중 빌드·캐릭터 기본 빌드(전체 67명) 중에서 고르고, 스킬 레벨은 초보자 모드에서 돌파에 맞춘 최대 레벨로 자동 설정됩니다."
        right={<span className="chip">{simple ? '초보자 모드 · 자동 채움' : '상세 모드'}</span>}
      >
        <div className="stack">
          <div className="grid grid-2">
            <Field label="캐릭터 / 프리셋">
              <select className="select" value={selected.id} onChange={(e) => changeSource(e.target.value)} aria-label="캐릭터 또는 프리셋">
                <optgroup label="현재 편집 중">
                  <option value={sources.draft.id}>{sources.draft.label}</option>
                </optgroup>
                {sources.presets.length > 0 ? (
                  <optgroup label="저장된 프리셋">
                    {sources.presets.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {sources.parties.length > 0 ? (
                  <optgroup label="저장된 파티">
                    {sources.parties.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                <optgroup label="캐릭터 기본 빌드 (전체 67명)">
                  {sources.characters.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </Field>
            <Field label="계산기">
              <Segment
                value={mode}
                options={MODES.map((m) => ({ value: m, label: CALCULATOR_MODE_LABELS[m] }))}
                onChange={(next) => changeMode(next)}
                ariaLabel="계산기 종류"
              />
            </Field>
          </div>
          <div className="small muted">
            {character ? `${character.name} · ${character.element} · ${character.role}` : '캐릭터 정보 없음'}
            {build.engineId ? ` · 엔진 ${build.engineId}` : ' · 엔진 없음'}
            {` · 돌파 ${build.mindscape ?? 0} · 코어 ${build.coreLevel ?? 6}`}
          </div>

          <div className="grid grid-2">
            {mode !== 'anomaly' ? (
              <Field
                label="스킬"
                hint={`${skillLabel(auto.meta.skill)} · 계수 ${auto.meta.skillPct.toFixed(2)}%`}
              >
                <select
                  className="select"
                  aria-label="스킬"
                  value={auto.meta.skill?.id ?? ''}
                  onChange={(e) => {
                    setSkillId(e.target.value || null);
                    clearOverrides();
                  }}
                >
                  {characterSkills.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {SKILL_CATEGORY_LABELS[entry.category]} · {entry.skillName} · {entry.name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <Field label="이상 유형" hint="이상계수 도우미의 모드와 같습니다.">
                <select
                  className="select"
                  aria-label="이상 유형"
                  value={helper.mode}
                  onChange={(e) => changeHelperMode(e.target.value as AnomalyKind)}
                >
                  {HELPER_MODES.map((m) => (
                    <option key={m} value={m}>
                      {ANOMALY_KIND_LABELS[m]}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="보스 시즌">
              <select className="select" value={season} onChange={(e) => changeSeason(Number(e.target.value))} aria-label="보스 시즌">
                {ASSAULT_STAGE_SEASONS.map((item) => (
                  <option key={item.season} value={item.season}>
                    시즌 {item.season} (스테이지 {item.stages.length}개)
                  </option>
                ))}
              </select>
            </Field>
            <Field label="모드 필터">
              <select className="select" value={modeFilter} onChange={(e) => setModeFilter(e.target.value as 'all' | '일반' | '융합')} aria-label="보스 모드 필터">
                <option value="all">전체 (일반+융합)</option>
                <option value="일반">일반 (노말)</option>
                <option value="융합">융합 (절망)</option>
              </select>
            </Field>
            <Field label="스테이지 / 보스">
              <select
                className="select"
                aria-label="스테이지 또는 보스"
                value={stageId}
                onChange={(e) => {
                  setStageId(e.target.value);
                  setSelectedBuffId('');
                  clearOverrides();
                }}
              >
                {seasonData.stages.filter((item) => modeFilter === 'all' || item.mode === modeFilter).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.stage}. {item.name} · HP {NUM(item.hp)} · 방어력 {NUM(item.defense, 2)}
                  </option>
                ))}
              </select>
            </Field>
            {mode !== 'anomaly' ? (
              <Field
                label="스킬 레벨 (캐릭터 설정)"
                hint={
                  simple
                    ? `초보자 모드 자동: 최대 ${auto.meta.maxSkillLevel}레벨 (돌파 ${build.mindscape ?? 0})`
                    : savedSkillLevel == null
                      ? `자동: 최대 ${auto.meta.maxSkillLevel}레벨 (돌파 ${build.mindscape ?? 0})`
                      : `저장된 캐릭터 설정 ${savedSkillLevel}레벨 · 최대 ${maxSkillLevel(build.mindscape ?? 0)}레벨`
                }
              >
                <div className="row" style={{ alignItems: 'center' }}>
                  <NumericInput
                    value={effectiveSkillLevel ?? auto.meta.skillLevel}
                    onChange={setCharacterSkillLevel}
                    min={1}
                    max={16}
                    step={1}
                    disabled={simple}
                    ariaLabel="스킬 레벨"
                  />
                  {!simple && savedSkillLevel != null ? (
                    <Button size="sm" variant="ghost" onClick={resetCharacterSkillLevel}>
                      최대 레벨로
                    </Button>
                  ) : null}
                </div>
              </Field>
            ) : (
              <div className="field">
                <span className="field-label">계산 조건</span>
                <Toggle
                  checked={groggy}
                  onChange={changeGroggy}
                  label="그로기 상태"
                  hint="켜면 그로기 약화 배율을 적용합니다. 아리아 추가배율의 그로기 항목도 함께 바뀝니다."
                />
              </div>
            )}
          </div>

          {mode !== 'anomaly' && simple ? (
            <p className="field-hint">초보자 모드에서는 스킬 레벨이 최대(돌파 3 +2, 돌파 5 +2)로 자동 설정되고 상세 입력칸을 숨깁니다.</p>
          ) : null}
          {mode !== 'anomaly' && !simple ? (
            <p className="field-hint">상세 모드: 스킬 레벨을 1~16에서 바꿀 수 있습니다.</p>
          ) : null}

          {mode === 'anomaly' && !sample ? (
            <div className="grid grid-2">
              <Toggle
                checked={threeAnomaly}
                onChange={(v) => {
                  setThreeAnomaly(v);
                  clearOverrides();
                }}
                label="3이상 편성 (변이 +10%p)"
                hint="레미엘 전용 계산기의 변이계수에 반영합니다."
              />
              <div className="small muted">
                {stage ? `${stage.name} · 방어력 ${NUM(stage.defense, 2)} · ${auto.meta.baseResNote}` : auto.meta.baseResNote}
              </div>
            </div>
          ) : null}
        </div>
      </Card>

      {sample ? (
        <div className="stat-note" role="status" aria-live="polite">
          <b>시트 예시 입력을 보고 있습니다: {sample.label}</b> · 시트 {NUM(sample.expected)} · 앱 {NUM(result.damage)}{' '}
          {result.damage === sample.expected ? '✓ 일치' : '✗ 불일치'}{' '}
          <Button size="sm" variant="ghost" onClick={() => setSample(null)}>
            자동 채움으로 돌아가기
          </Button>
        </div>
      ) : null}

      <Card
        title="계산 결과"
        className="card-emphasis"
        right={
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <span className="chip chip-ok">{sample ? '시트 예시' : modeLabel}</span>
            <Button size="sm" variant="ghost" onClick={() => void copyResult()}>
              {copied ? '복사됨' : '결과 복사'}
            </Button>
          </div>
        }
      >
        <div className="stack">
          <div className="stat" role="status" aria-live="polite" aria-atomic="true">
            <div className="stat-label">{sample ? sample.label : `${modeLabel} 표기 데미지`}</div>
            <div className="stat-value" style={{ fontSize: 28 }}>
              {NUM(result.damage)}
            </div>
            <div className="stat-sub">
              올림 전 {NUM(result.raw, 1)} · 기준 {result.mainLabel} {NUM(result.mainValue, 1)}
              {draft.mode !== 'anomaly' && draft.mode !== 'myeongpa' && draft.mode !== 'danjo'
                ? ` · 치명타 계수 ${result.breakdown.find((l) => l.label === '치명타 계수')?.value.toFixed(4) ?? '-'}`
                : ''}
              {draft.mode === 'anomaly'
                ? ` · 이상 계수 ${draft.anomalyCoefPct.toFixed(2)}% · 추가배율 ×${draft.additionalMultiplier.toFixed(3)} · 이상 피해 배율 ×${draft.anomalyDmgMult.toFixed(3)}`
                : ''}
            </div>
          </div>

          {!sample ? (
            <div className="stack">
              <div className="small">
                <b>{metaLine(auto.meta.characterName, auto.meta.role, auto.meta.element)}</b>
              </div>
              <div className="small muted">
                {mode === 'anomaly'
                  ? `이상 유형 ${modeLabel} · 계수 ${draft.mode === 'anomaly' ? draft.anomalyCoefPct.toFixed(2) : '0'}% · ${resolvedHelper.coefficientNote}`
                  : `스킬 ${auto.meta.skillLabel} · Lv.${auto.meta.skillLevel} (최대 ${auto.meta.maxSkillLevel}) · 계수 ${auto.meta.skillPct.toFixed(2)}%`}
              </div>
              <div className="small muted">
                {stage
                  ? `보스: 시즌 ${stage.season} · 스테이지 ${stage.stage} · ${stage.name}${stage.mode === '융합' ? ' (융합)' : ''} · HP ${NUM(stage.hp)} · 방어력 ${NUM(stage.defense, 2)}`
                  : '보스 미선택'}
                {` · ${auto.meta.baseResNote}`}
              </div>
              {stage?.note ? <div className="small muted">※ {stage.note}</div> : null}
              {stage && stage.selectableBuffs.length > 0 ? (
                <div className="stack" style={{ marginTop: 8 }}>
                  <label className="small" style={{ fontWeight: 600 }}>보스 선택 버프 (1택)</label>
                  <select
                    className="select"
                    value={selectedBuffId}
                    onChange={(e) => setSelectedBuffId(e.target.value)}
                    aria-label="보스 선택 버프"
                  >
                    <option value="">선택 안 함</option>
                    {stage.selectableBuffs.map((buff) => (
                      <option key={buff.id} value={buff.id}>
                        {buff.title || buff.id}
                      </option>
                    ))}
                  </select>
                  {selectedBuffId ? (
                    <div className="small muted" style={{ marginTop: 4, padding: 8, background: 'var(--surface-2)', borderRadius: 6 }}>
                      {stage.selectableBuffs.find((b) => b.id === selectedBuffId)?.desc}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {stage && stage.layerBuffs.length > 0 ? (
                <details className="calc-advanced" style={{ marginTop: 8 }}>
                  <summary>
                    <span>고정 버프 (layer buffs)</span>
                    <small>{stage.layerBuffs.length}개</small>
                  </summary>
                  <div className="stack">
                    {stage.layerBuffs.map((buff, index) => (
                      <div key={`${buff.id}-${index}`} className="small">
                        {buff.title ? <b>{buff.title}: </b> : null}
                        {buff.desc}
                      </div>
                    ))}
                  </div>
                </details>
              ) : null}
              {stage && stage.selectableBuffs.length > 0 ? (
                <details className="calc-advanced" style={{ marginTop: 8 }}>
                  <summary>
                    <span>선택 버프 전체 보기</span>
                    <small>{stage.selectableBuffs.length}개</small>
                  </summary>
                  <div className="stack">
                    {[...stage.layerBuffs, ...stage.selectableBuffs].map((buff, index) => (
                      <div key={`${buff.id}-${index}`} className="small">
                        {buff.title ? <b>{buff.title}: </b> : null}
                        {buff.desc}
                      </div>
                    ))}
                  </div>
                </details>
              ) : null}
              {mode === 'anomaly' ? (
                <div className="small muted">
                  추가배율 도우미: {resolvedHelper.additionalLabel} ×{resolvedHelper.additionalMultiplier.toFixed(3)}
                  {resolvedHelper.additionalNote ? ` (${resolvedHelper.additionalNote})` : ''}
                </div>
              ) : null}
            </div>
          ) : null}

          <DamageSteps base={result} />
          {auto.meta.notes.length > 0 && !sample ? (
            <details className="calc-advanced">
              <summary>
                <span>자동 채움 메모</span>
                <small>{auto.meta.notes.length}개</small>
              </summary>
              <ul className="damage-step-notes">
                {auto.meta.notes.map((note, index) => (
                  <li key={index}>{note}</li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      </Card>

      {mode === 'anomaly' && !sample ? (
        <Card
          title="이상계수 도우미"
          subtitle="시트의 이상계수 계산기·추가배율 계산기·광휘 전용 계산기를 옮겼습니다. 바꾸면 결과에 바로 반영됩니다."
        >
          <div className="stack">
            <div className="grid grid-2">
              <Field label="도우미 모드">
                <select className="select" value={helper.mode} onChange={(e) => changeHelperMode(e.target.value as AnomalyKind)} aria-label="도우미 모드">
                  {HELPER_MODES.map((m) => (
                    <option key={m} value={m}>
                      {ANOMALY_KIND_LABELS[m]}
                    </option>
                  ))}
                </select>
              </Field>
              {helper.mode !== '서리' && helper.mode !== '광휘' ? (
                <Field label="발동 속성" hint={helper.mode === '난개' ? '난개 표의 속성별 항목을 고릅니다.' : undefined}>
                  <select
                    className="select"
                    aria-label="발동 속성"
                    value={helper.attribute}
                    onChange={(e) => {
                      const attribute = e.target.value as AnomalyAttributeWithFrost;
                      const items = helper.nanGaeCharacter !== '직접 입력' ? NANGAE_TABLE[helper.nanGaeCharacter] : null;
                      const item = items?.find((i) => i.attribute === attribute)?.key ?? helper.nanGaeItem;
                      patchHelper({ attribute, nanGaeItem: item });
                    }}
                  >
                    {helperAttributeOptions(helper.mode).map((attr) => (
                      <option key={attr} value={attr}>
                        {attr}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
              {helper.mode === '광휘' ? (
                <>
                  <Field label="광휘 스킬">
                    <select
                      className="select"
                      aria-label="광휘 스킬"
                      value={helper.glimmerSkill}
                      onChange={(e) => patchHelper({ glimmerSkill: e.target.value as GlimmerSkillKey })}
                    >
                      {GLIMMER_SKILLS.map((skill) => (
                        <option key={skill.key} value={skill.key}>
                          {skill.label} {skill.note ? `(${skill.note})` : ''}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="스킬 레벨">
                    <select
                      className="select"
                      aria-label="광휘 스킬 레벨"
                      value={effectiveHelper.glimmerLevel}
                      onChange={(e) => {
                        const level = Number(e.target.value);
                        patchHelper({ glimmerLevel: level });
                        if (!simple && level !== effectiveSkillLevel) setCharacterSkillLevel(level);
                      }}
                    >
                      {GLIMMER_LEVELS.map((lv) => (
                        <option key={lv} value={lv}>
                          {lv}레벨
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="레미엘 이상 마스터리">
                    <NumericInput
                      value={helper.glimmerMastery}
                      onChange={(v) => patchHelper({ glimmerMastery: v })}
                      min={0}
                      max={5000}
                      step={1}
                      ariaLabel="레미엘 이상 마스터리"
                    />
                  </Field>
                  <Field label="전용 엔진 재련" hint="전엔 재련 추가값: 20/23/26/29/32%">
                    <select
                      className="select"
                      aria-label="전용 엔진 재련"
                      value={helper.remielEngineRank}
                      onChange={(e) => patchHelper({ remielEngineRank: Number(e.target.value) })}
                    >
                      <option value={0}>대체 엔진 (0%)</option>
                      {[1, 2, 3, 4, 5].map((rank) => (
                        <option key={rank} value={rank}>
                          전엔 {rank}재 (+{[20, 23, 26, 29, 32][rank - 1]}%)
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="추가 이상피증 보정(%)">
                    <NumericInput
                      value={helper.anomalyBonusPct}
                      onChange={(v) => patchHelper({ anomalyBonusPct: v })}
                      min={0}
                      max={1000}
                      step={0.1}
                      decimals={2}
                      ariaLabel="추가 이상피증 보정"
                    />
                  </Field>
                  <Field label="강습 이상피증(%)">
                    <NumericInput
                      value={helper.assaultAnomalyPct}
                      onChange={(v) => patchHelper({ assaultAnomalyPct: v })}
                      min={0}
                      max={1000}
                      step={0.1}
                      decimals={2}
                      ariaLabel="강습 이상피증"
                    />
                  </Field>
                </>
              ) : null}
              {helper.mode !== '속성이상' && helper.mode !== '난개' && helper.mode !== '광휘' ? (
                <>
                  {helper.mode !== '서리' ? (
                    <Field label={helper.mode === '혼돈' || helper.mode === '난류' ? '잔여 시간(초)' : '시간(초)'}>
                      <NumericInput
                        value={helper.seconds}
                        onChange={(v) => patchHelper({ seconds: v })}
                        min={0}
                        max={120}
                        step={1}
                        ariaLabel="잔여 시간"
                      />
                    </Field>
                  ) : null}
                  <Field label="지속시간 보너스(초)" hint="버니스·아리아·리나·프로미아 +3, 제인 +5 등">
                    <NumericInput
                      value={helper.bonusSeconds}
                      onChange={(v) => patchHelper({ bonusSeconds: v })}
                      min={0}
                      max={60}
                      step={1}
                      ariaLabel="지속시간 보너스"
                    />
                  </Field>
                </>
              ) : null}
              {helper.mode !== '광휘' ? (
                <Field label="추가 배율(%)" hint="기본 배율에 더합니다.">
                  <NumericInput
                    value={helper.extraPct}
                    onChange={(v) => patchHelper({ extraPct: v })}
                    min={-1000}
                    max={5000}
                    step={0.1}
                    decimals={2}
                    ariaLabel="추가 배율"
                  />
                </Field>
              ) : (
                <div className="field">
                  <span className="field-label">4돌 여부</span>
                  <Toggle
                    checked={helper.fourSet}
                    onChange={(v) => patchHelper({ fourSet: v })}
                    label="4돌 이상 (광휘 ×1.12)"
                  />
                </div>
              )}
            </div>

            {helper.mode === '난개' ? (
              <div className="grid grid-2">
                <Field label="난개 캐릭터">
                  <select
                    className="select"
                    aria-label="난개 캐릭터"
                    value={helper.nanGaeCharacter}
                    onChange={(e) => changeNanGaeCharacter(e.target.value as NanGaeCharacterName | '직접 입력')}
                  >
                    <option value="직접 입력">직접 입력</option>
                    {NANGAE_CHARACTER_NAMES.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </Field>
                {helperItems ? (
                  <Field label="난개 항목">
                    <select
                      className="select"
                      aria-label="난개 항목"
                      value={helperItems.some((i) => i.key === helper.nanGaeItem) ? helper.nanGaeItem : helperItems[0].key}
                      onChange={(e) => patchHelper({ nanGaeItem: e.target.value })}
                    >
                      {helperItems.map((item) => (
                        <option key={item.key} value={item.key}>
                          {item.label} · {item.pct}%{item.statScale ? ' /10pt' : ''}
                        </option>
                      ))}
                    </select>
                  </Field>
                ) : (
                  <Field label="난개 최종 계수(%) 직접 입력">
                    <NumericInput
                      value={helper.nanGaeCoefPct}
                      onChange={(v) => patchHelper({ nanGaeCoefPct: v })}
                      min={0}
                      max={100000}
                      step={0.1}
                      decimals={2}
                      ariaLabel="난개 최종 계수"
                    />
                  </Field>
                )}
                {helper.nanGaeCharacter !== '직접 입력' && helperItems?.some((i) => i.statScale) ? (
                  <Field
                    label={helper.nanGaeCharacter === '아리아' ? '마을 이상 장악력' : '컴뱃 이상 마스터리'}
                    hint="10pt당 배율로 환산합니다."
                  >
                    <NumericInput
                      value={helper.nanGaeStat}
                      onChange={(v) => patchHelper({ nanGaeStat: v })}
                      min={0}
                      max={5000}
                      step={1}
                      ariaLabel="난개 보정 스탯"
                    />
                  </Field>
                ) : null}
              </div>
            ) : null}

            <div className="grid grid-2">
              <Field label="추가배율 캐릭터">
                <select
                  className="select"
                  aria-label="추가배율 캐릭터"
                  value={helper.additionalCharacter ?? ''}
                  onChange={(e) => changeAdditionalCharacter(e.target.value)}
                >
                  <option value="">없음 (×1.0)</option>
                  {ADDITIONAL_CHARACTERS.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </Field>
              {helper.additionalCharacter ? (
                <Field label="추가배율 항목">
                  <select
                    className="select"
                    aria-label="추가배율 항목"
                    value={helper.additionalKey ?? additionalOptionsList[0]?.key ?? ''}
                    onChange={(e) => patchHelper({ additionalKey: e.target.value })}
                  >
                    {additionalOptionsList.map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.label} (×{option.multiplier})
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
            </div>

            {helper.additionalCharacter === '아리아' ? (
              <Field
                label="초기 이상 장악력 (아리아)"
                hint="마을 스탯 기준. 250 이상이면 치명타 확률 100%가 되어 표의 ×1.25와 같아집니다. 미만이면 기대값을 자동 계산합니다."
              >
                <NumericInput
                  value={helper.additionalMastery ?? 0}
                  onChange={(v) => patchHelper({ additionalMastery: v })}
                  min={0}
                  max={5000}
                  step={1}
                  ariaLabel="아리아 초기 이상 장악력"
                />
              </Field>
            ) : null}
            {helper.additionalCharacter === '제인' ? (
              <Field
                label="이상 마스터리 (제인)"
                hint="375 이상이면 치명타 확률 100%. (as)=잠재력 각성 P6 +30% 치명타 피해(제인 본인 강타 한정), 2돌 +50%."
              >
                <NumericInput
                  value={helper.additionalProficiency ?? 0}
                  onChange={(v) => patchHelper({ additionalProficiency: v })}
                  min={0}
                  max={5000}
                  step={1}
                  ariaLabel="제인 이상 마스터리"
                />
              </Field>
            ) : null}

            <div className="stat-note" role="status" aria-live="polite">
              <div>
                <b>최종 이상계수 {resolvedHelper.coefficientPct.toFixed(2)}%</b> · {resolvedHelper.coefficientNote}
              </div>
              <div className="small muted">
                추가배율: {resolvedHelper.additionalLabel} ×{resolvedHelper.additionalMultiplier.toFixed(4)}
                {resolvedHelper.additionalNote ? ` · ${resolvedHelper.additionalNote}` : ''}
              </div>
              {helper.additionalCharacter === '아리아' || helper.additionalCharacter === '제인' ? (
                <div className="small muted">
                  아리아 1돌: 초기 이상 장악력 250 이상에서 치명타 확률 100%(×1.25). 제인 (as): 잠재력 각성 P6 +30% 치명타 피해(제인 본인 강타 한정), 375 이상에서 치명타 확률 100%.
                </div>
              ) : null}
            </div>
          </div>
        </Card>
      ) : null}

      {!simple && !sample ? (
        <Card
          title="상세 입력"
          subtitle="스프레드시트의 입력 칸과 같은 값입니다. 값을 고치면 결과에 바로 반영되고, 캐릭터·스킬·보스·보조 옵션을 바꾸면 자동 채움으로 돌아갑니다."
        >
          <div className="stack">
            {FIELD_GROUPS[draft.mode].map((group) => (
              <div key={group.title} className="stack">
                <b>{group.title}</b>
                <div className="grid grid-2">
                  {group.fields.map((fieldDef) => {
                    const current = (draft as unknown as Record<string, unknown>)[fieldDef.key];
                    if (typeof current !== 'number') return null;
                    return (
                      <Field key={fieldDef.key} label={fieldDef.label} hint={fieldDef.hint}>
                        <NumericInput
                          value={current}
                          onChange={(v) => updateDraftField(fieldDef.key, v)}
                          min={fieldDef.min ?? -100000}
                          max={fieldDef.max ?? 100000000}
                          step={fieldDef.step ?? 1}
                          decimals={fieldDef.decimals}
                          ariaLabel={fieldDef.label}
                        />
                      </Field>
                    );
                  })}
                </div>
              </div>
            ))}
            {draft.mode === 'anomaly' ? (
              <div className="grid grid-2">
                <div className="field">
                  <span className="field-label">루멘 편성(변이)</span>
                  <Toggle
                    checked={draft.lumenEnabled}
                    onChange={(v) => updateDraftField('lumenEnabled', v)}
                    label="루멘 편성 여부"
                  />
                </div>
                <div className="field">
                  <span className="field-label">그로기 여부</span>
                  <Toggle
                    checked={draft.groggy}
                    onChange={(v) => {
                      setGroggy(v);
                      updateDraftField('groggy', v);
                    }}
                    label="그로기 상태"
                  />
                </div>
              </div>
            ) : null}
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <Button size="sm" variant="ghost" onClick={() => setDraftOverride(null)}>
                자동 채움으로 되돌리기
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      <Card
        title="시트 예시로 검증"
        subtitle="스프레드시트에 적힌 예시 입력을 그대로 불러와 앱 계산 결과와 비교합니다."
      >
        <div className="stack">
          <div className="row" style={{ flexWrap: 'wrap' }}>
            {mode === 'anomaly' ? (
              <>
                <Button size="sm" onClick={() => loadSample('A')}>
                  이상 예시 A 불러오기
                </Button>
                <Button size="sm" onClick={() => loadSample('B')}>
                  이상 예시 B 불러오기
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={() => loadSample('mode')}>
                {CALCULATOR_MODE_LABELS[mode]} 예시값 불러오기
              </Button>
            )}
            {sample ? (
              <Button size="sm" variant="ghost" onClick={() => setSample(null)}>
                자동 채움으로 돌아가기
              </Button>
            ) : null}
          </div>
          <div className="small muted">
            강공 4,194,127 · 명파 6,686,518 · 단조 3,966,180 · 이상 A 1,483,578 · 이상 B 3,250,577
          </div>
          {sample ? (
            <div className="stat-note">
              <b>{sample.label}</b> — 시트 {NUM(sample.expected)} / 앱 {NUM(result.damage)}:{' '}
              {result.damage === sample.expected ? '일치 ✓' : '불일치 ✗'}
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

function metaLine(characterName: string, role: string, element: string): string {
  return `${characterName}${role ? ` · ${role}` : ''}${element ? ` · ${element}` : ''}`;
}
