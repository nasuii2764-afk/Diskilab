import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Chip, EmptyState, Field, IssueList, Modal, NumberInput, Segment, Stat, Stepper } from '../components/ui';
import { CharacterCatalogPicker, EngineCatalogPicker, SetCatalogPicker } from '../components/CatalogPickers';
import { RECOMMENDED_SETS_BY_CHARACTER } from '../lib/data/recommendedSets';
import { getGuideCatalog } from '../lib/guideCatalog';
// OCR 창은 열 때 불러온다. 첫 화면에 OCR 엔진(1MB)을 함께 싣지 않는다.
const DiskOcrDialog = lazy(() => import('../components/DiskOcrDialog'));
const FillDraftModal = lazy(() => import('../components/FillDraftModal'));
import ConfirmDialog from '../components/ConfirmDialog';
import { DISC_SET_EFFECTS } from '../lib/data/discSetEffects';
import { SET_CATALOG } from '../lib/catalog';
import { mainStatLabel, SUBSTATS, substatLabel, substatMeta, SLOT_MAIN_STATS } from '../lib/defs';
import { SIGNATURE_ENGINE_BY_CHARACTER, engineFor, normalizeDisk, padSubstats } from '../lib/build';
import { detectPlatform } from '../lib/menuMode';
import { recognitionMethodsFor } from '../lib/ocrMethods';
import { computeHits, validateDisk } from '../lib/hits';
import { substatCountIssue } from '../lib/recognition';
import { isDealerRole } from '../lib/diskCompare';
import { getCharacterImage, getDiscSetImage } from '../lib/images';
import { engineIconUrl } from '../lib/data/engineImages';
import { hasPotential } from '../lib/data/potential';
import {
  buildWithSets,
  characterBaseStats,
  characterById,
  defaultGoals,
  defaultValid,
  draftBuild,
  draftBuild as newDraft,
  newId,
  normalizeAccount,
  presetFromBuild,
  statsForBuild,
  presetDisplayName,
  type Account,
  type AccountPreset,
  type MyDisk,
} from '../lib/account';
import { useToast } from '../lib/toast';
import { saveMyDisk } from '../lib/myDisks';
import { saveJsonFile } from '../lib/download';
import { createPresetShareToken, importPresetShareToken } from '../lib/share';
import type { DiskState, MainStatId, PresetBuild, SubstatId } from '../lib/types';

// 세트 고르기 창의 추천 표시는 이잘키 추천을 먼저 쓰고, 없으면 예전 추천 목록을 쓴다.
function recommendedSetNames(characterId: string | undefined, size: 'four' | 'two'): string[] {
  if (!characterId) return [];
  const guide = getGuideCatalog().guides[characterId];
  if (guide && guide[size].length > 0) return guide[size];
  return RECOMMENDED_SETS_BY_CHARACTER[characterId]?.[size] ?? [];
}

const NUM = (v: number, digits = 0) => (Number.isFinite(v) ? v : 0).toLocaleString('ko-KR', { maximumFractionDigits: digits });

const BASE_ROWS: { label: string; key: 'hp' | 'atk' | 'def' | 'impact' | 'critRate' | 'critDmg' | 'penRate' | 'penFlat' | 'anomalyMastery' | 'anomalyProficiency' | 'energyRegen'; digits: number; suffix?: string }[] = [
  { label: 'HP', key: 'hp', digits: 0 },
  { label: '공격력', key: 'atk', digits: 0 },
  { label: '방어력', key: 'def', digits: 0 },
  { label: '충격력', key: 'impact', digits: 0 },
  { label: '치명타 확률', key: 'critRate', digits: 1, suffix: '%' },
  { label: '치명타 피해', key: 'critDmg', digits: 1, suffix: '%' },
  { label: '관통률', key: 'penRate', digits: 1, suffix: '%' },
  { label: '관통 수치', key: 'penFlat', digits: 0 },
  { label: '이상 장악력', key: 'anomalyMastery', digits: 0 },
  { label: '이상 마스터리', key: 'anomalyProficiency', digits: 0 },
  { label: '에너지 자동 회복', key: 'energyRegen', digits: 2 },
];

const FIXED_MAIN: Record<number, { id: MainStatId; label: string; value: number }> = {
  1: { id: 'hpFlat', label: 'HP', value: 2200 },
  2: { id: 'atkFlat', label: '공격력', value: 316 },
  3: { id: 'defFlat', label: '방어력', value: 184 },
};

export default function PresetTab({
  account,
  onChange,
  onNavigate,
  fillOpen,
  setFillOpen,
  diskSearchStatus,
  setDiskSearchStatus,
  fillFallbackRef,
}: {
  account: Account;
  onChange: (patch: Partial<Account>) => void;
  onNavigate?: (tab: 'compare', options?: { draft?: boolean; presetId?: string; presetIdB?: string; mode?: 'disk' | 'preset' }) => void;
  fillOpen?: boolean;
  setFillOpen?: (v: boolean) => void;
  diskSearchStatus?: 'idle' | 'running' | 'done' | 'error';
  setDiskSearchStatus?: (v: 'idle' | 'running' | 'done' | 'error') => void;
  fillFallbackRef?: React.MutableRefObject<(() => void) | null>;
}) {
  const [charOpen, setCharOpen] = useState(false);
  const [engineOpen, setEngineOpen] = useState(false);
  const [setOpen, setSetOpen] = useState<number | null>(null);
  const [ocrSlot, setOcrSlot] = useState<number | null>(null);
  const [diskPickSlot, setDiskPickSlot] = useState<number | null>(null);
  const [diskPickSearch, setDiskPickSearch] = useState('');
  const fillOpenState = fillOpen ?? false;
  const setFillOpenState = setFillOpen ?? (() => {});
  const diskSearchStatusState = diskSearchStatus ?? 'idle';
  const setDiskSearchStatusState = setDiskSearchStatus ?? (() => {});
  const computing = diskSearchStatusState === 'running';
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveToMyDisks, setSaveToMyDisks] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [pendingSaveMode, setPendingSaveMode] = useState<'overwrite' | 'new'>('new');
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saveWarningOpen, setSaveWarningOpen] = useState(false);
  const [presetQuery, setPresetQuery] = useState('');
  const [presetView, setPresetView] = useState<'list' | 'make'>('make');
  const [presetChar, setPresetChar] = useState('전체');
  const [copied, setCopied] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [deleteTarget, setDeleteTarget] = useState<AccountPreset | null>(null);
  const [pendingCharacter, setPendingCharacter] = useState<string | null>(null);
  // 디스크 카드 접기/펼치기. 세트가 있는 디스크는 기본 펼침, 빈 디스크는 기본 접힘.
  const [diskExpanded, setDiskExpanded] = useState<Record<number, boolean>>({});
  const isDiskExpanded = (slot: number, hasSet: boolean) => diskExpanded[slot] ?? hasSet;
  const toggleDisk = (slot: number, hasSet: boolean) =>
    setDiskExpanded((prev) => ({ ...prev, [slot]: !(prev[slot] ?? hasSet) }));
  const [pendingImport, setPendingImport] = useState<Account | null>(null);
  const [shareText, setShareText] = useState('');
  const [shareOpen, setShareOpen] = useState(false);

  const build = account.draft;
  const platform = detectPlatform();
  /** 프리셋 디스크는 +15 고정이고 부옵션은 항상 4줄이다. */
  const padDiskToFour = (disk: DiskState): DiskState => {
    const base = padSubstats({ ...disk, level: 15, initialLines: 4 as const }, 4);
    return { ...base, level: 15, initialLines: 4 as const };
  };
  const character = characterById(build.characterId);
  const engine = engineFor(build.engineId);
  const disks = useMemo(
    () =>
      [1, 2, 3, 4, 5, 6].map((slot) => {
        const disk = padDiskToFour({ ...normalizeDisk(build.disks?.[slot - 1], slot), level: 15, initialLines: 4 as 3 | 4 });
        return disk;
      }),
    [build.disks],
  );
  const diskScores = useMemo(() => disks.map((disk) => computeHits(disk.substats, account.valid).hits), [disks, account.valid]);
  const totalDiskScore = diskScores.reduce((sum, score) => sum + score, 0);
  const diskPickCandidates = useMemo(() => {
    if (diskPickSlot == null) return [];
    const q = diskPickSearch.trim().toLowerCase();
    return account.myDisks
      .filter((disk) => disk.slot === diskPickSlot)
      .filter((disk) => {
        if (!q) return true;
        const set = DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? '';
        return (
          (disk.name ?? '').toLowerCase().includes(q) ||
          set.toLowerCase().includes(q) ||
          mainStatLabel(disk.mainStat).toLowerCase().includes(q) ||
          disk.substats.some((sub) => substatLabel(sub.id).toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [account.myDisks, diskPickSlot, diskPickSearch]);
  const total = useMemo(() => statsForBuild(build), [build]);
  const presetForBase = useMemo(() => presetFromBuild(build), [build]);
  // 기초 열에는 캐릭터 고유 기초 스탯만 보여 준다(엔진 기본 공격력은 마을부터 반영).
  const baseForTable = useMemo(
    () => characterBaseStats(build.characterId) ?? presetForBase.base,
    [build.characterId, presetForBase],
  );
  const activePreset = account.activePresetId ? account.presets.find((p) => p.id === account.activePresetId) : null;
  const disksChanged = useMemo(() => {
    if (!activePreset) return disks.some((d) => d.setId != null);
    const orig = [1, 2, 3, 4, 5, 6].map((slot) => padDiskToFour(normalizeDisk(activePreset.build?.disks?.[slot - 1], slot)));
    return disks.some((d, i) => {
      const o = orig[i];
      return d.setId !== o.setId || d.mainStat !== o.mainStat || d.level !== o.level ||
        JSON.stringify(d.substats) !== JSON.stringify(o.substats);
    });
  }, [disks, activePreset]);
  const sameCharacterPresets = account.presets.filter((p) => p.characterId === build.characterId);
  const presetCharacters = Array.from(new Set(account.presets.map((p) => p.characterId)));
  const visiblePresets = account.presets
    .filter((p) => {
      if (presetChar !== '전체' && p.characterId !== presetChar) return false;
      const q = presetQuery.trim().toLowerCase();
      if (!q) return true;
      const displayName = presetDisplayName(p, account.presets);
      return displayName.toLowerCase().includes(q) || (characterById(p.characterId)?.name ?? '').toLowerCase().includes(q);
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);

  // 하위 탭을 바꾸면 화면 맨 위로 올린다. 긴 목록에서 바뀐 화면이 안 보이는 일을 막는다.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [presetView]);

  // 마이 디스크 채우기 함수를 App의 fillFallbackRef에 등록한다.
  useEffect(() => {
    if (fillFallbackRef) fillFallbackRef.current = fillFromMyDisks;
    return () => {
      if (fillFallbackRef) fillFallbackRef.current = null;
    };
  });

  const updateBuild = (patch: Partial<PresetBuild>) => {
    setDirty(true);
    onChange({ draft: { ...build, ...patch } });
  };
  const updateDisk = (slot: number, disk: DiskState) => {
    setDirty(true);
    onChange({
      draft: {
        ...build,
        disks: [1, 2, 3, 4, 5, 6].map((n) =>
          n === slot ? padDiskToFour(normalizeDisk(disk, n)) : padDiskToFour(normalizeDisk(build.disks?.[n - 1], n)),
        ),
      },
    });
  };

  /** 마이 디스크에서 슬롯별 가장 최근 디스크를 가져와 6칸을 채운다. */
  const fillFromMyDisks = () => {
    const best = new Map<number, { disk: MyDisk; createdAt: number }>();
    for (const d of account.myDisks ?? []) {
      const current = best.get(d.slot);
      if (!current || d.createdAt > current.createdAt) {
        best.set(d.slot, { disk: d, createdAt: d.createdAt });
      }
    }
    if (best.size === 0) {
      toast.show('마이 디스크에 채울 디스크가 없습니다.', 'warn');
      return;
    }
    onChange({
      draft: {
        ...build,
        disks: [1, 2, 3, 4, 5, 6].map((n) => {
          const pick = best.get(n);
          const base = pick
            ? { ...normalizeDisk(pick.disk, n), level: 15, initialLines: 4 as 3 | 4 }
            : normalizeDisk(build.disks?.[n - 1], n);
          const used = new Set<string>([base.mainStat, ...base.substats.map((s) => s.id)]);
          const next = base.substats.filter((s) => s.id !== base.mainStat);
          for (const option of SUBSTATS) {
            if (next.length >= 4) break;
            if (used.has(option.id)) continue;
            next.push({ id: option.id, rolls: 0 });
            used.add(option.id);
          }
          return padDiskToFour({ ...base, substats: next.slice(0, 4) });
        }),
      },
    });
    setDirty(true);
    toast.show(`${best.size}칸을 마이 디스크로 채웠습니다.`);
  };

  const toggleValid = (id: SubstatId) => {
    setDirty(true);
    onChange({
      valid: account.valid.includes(id) ? account.valid.filter((v) => v !== id) : [...account.valid, id],
    });
  };

  const pickCharacter = (id: string) => {
    if (build.characterId === id) return;
    const hasInput =
      build.engineId != null ||
      (build.disks ?? []).some((disk) => (disk?.substats?.length ?? 0) > 0 || disk?.setId != null);
    if (hasInput && dirty) {
      setPendingCharacter(id);
      return;
    }
    applyCharacter(id);
  };

  const applyCharacter = (id: string) => {
    const next = newDraft(id);
    const recentCharacters = [id, ...account.recentCharacters.filter((c) => c !== id)].slice(0, 8);
    setDirty(false);
    setSavedAt(null);
    onChange({
      draft: next,
      valid: defaultValid(characterById(id)?.role),
      goals: defaultGoals(),
      activePresetId: null,
      recentCharacters,
    });
  };

  const loadPreset = (preset: AccountPreset) => {
    const padded = {
      ...preset.build,
      disks: [1, 2, 3, 4, 5, 6].map((slot) =>
        padDiskToFour(normalizeDisk(preset.build.disks?.[slot - 1], slot)),
      ),
    };
    setDirty(false);
    onChange({
      draft: padded,
      valid: preset.valid,
      goals: preset.goals,
      activePresetId: preset.id,
    });
  };

  const deletePreset = (preset: AccountPreset) => setDeleteTarget(preset);

  const confirmDeletePreset = () => {
    if (!deleteTarget) return;
    onChange({
      presets: account.presets.filter((p) => p.id !== deleteTarget.id),
      activePresetId: account.activePresetId === deleteTarget.id ? null : account.activePresetId,
    });
    toast.show(`'${presetDisplayName(deleteTarget, account.presets)}' 프리셋을 삭제했습니다.`);
    setDeleteTarget(null);
  };

  const diskKey = (disk: {
    slot: number;
    setId: string | null;
    mainStat: string;
    level: number;
    substats: { id: string; rolls: number }[];
  }) =>
    [
      disk.slot,
      disk.setId ?? '',
      disk.mainStat,
      disk.level,
      disk.substats
        .map((s) => `${s.id}:${s.rolls}`)
        .sort()
        .join(','),
    ].join('|');

  const disksForMyDisks = (): MyDisk[] => {
    if (!saveToMyDisks) return account.myDisks;
    const now = Date.now();
    const valid = account.valid.length ? account.valid : undefined;
    const presetKeys = new Set(disks.filter((disk) => disk.setId != null).map(diskKey));
    const existing = new Set(account.myDisks.map(diskKey));
    // 이미 마이 디스크에 있는 같은 디스크도 이 프리셋의 유효 옵션으로 맞춘다.
    const updated = account.myDisks.map((entry) =>
      presetKeys.has(diskKey(entry)) ? { ...entry, valid } : entry,
    );
    const added: MyDisk[] = disks
      .filter((disk) => disk.setId != null && !existing.has(diskKey(disk)))
      .map((disk, index) => ({
        id: newId('disk'),
        name: DISC_SET_EFFECTS.find((s) => s.id === disk.setId)?.name ?? `${disk.slot}번 디스크`,
        slot: disk.slot,
        setId: disk.setId,
        mainStat: disk.mainStat,
        level: disk.level,
        initialLines: disk.initialLines,
        substats: disk.substats,
        valid,
        source: 'manual' as const,
        createdAt: now + index,
      }));
    return [...updated, ...added];
  };

  const writePreset = (mode: 'overwrite' | 'new') => {
    const now = Date.now();
    const effective = buildWithSets(build);
    const nextMyDisks = disksForMyDisks();
    if (mode === 'overwrite') {
      const target =
        account.presets.find((p) => p.id === account.activePresetId && p.characterId === build.characterId) ??
        [...sameCharacterPresets].sort((a, b) => b.updatedAt - a.updatedAt)[0];
      if (target) {
        onChange({
          presets: account.presets.map((p) =>
            p.id === target.id
              ? { ...p, build: effective, valid: account.valid, goals: account.goals, updatedAt: now }
              : p,
          ),
          activePresetId: target.id,
          draft: effective,
          myDisks: nextMyDisks,
        });
        setSavedAt(now);
        setDirty(false);
        setSaveOpen(false);
        return;
      }
    }
    const preset: AccountPreset = {
      id: newId('preset'),
      name: character?.name ?? '캐릭터',
      characterId: build.characterId ?? '',
      build: effective,
      valid: account.valid,
      goals: account.goals,
      createdAt: now,
      updatedAt: now,
    };
    onChange({
      presets: [...account.presets, preset],
      activePresetId: preset.id,
      draft: effective,
      myDisks: nextMyDisks,
    });
    setSavedAt(now);
    setDirty(false);
    setSaveOpen(false);
  };

  const isStandardSetCombo = (ds: typeof disks) => {
    const counts = new Map<string, number>();
    for (const d of ds) {
      if (d?.setId) counts.set(d.setId, (counts.get(d.setId) ?? 0) + 1);
    }
    const vals = [...counts.values()].sort((a, b) => b - a);
    return vals.length === 2 && vals[0] === 4 && vals[1] === 2;
  };

  const requestSave = () => {
    const hasSet = disks.some((d) => d?.setId != null);
    if (hasSet && !isStandardSetCombo(disks)) {
      setSaveWarningOpen(true);
      return;
    }
    setSaveToMyDisks(false);
    setSaveOpen(true);
  };

  const duplicatePreset = (preset: AccountPreset) => {
    const now = Date.now();
    const copy: AccountPreset = {
      ...preset,
      id: newId('preset'),
      createdAt: now,
      updatedAt: now,
    };
    onChange({ presets: [...account.presets, copy] });
    toast.show(`'${presetDisplayName(copy, account.presets)}' 프리셋을 만들었습니다.`);
  };

  const sharePreset = async (preset: AccountPreset) => {
    let token = '';
    try {
      token = createPresetShareToken(preset);
    } catch (error) {
      toast.show((error as Error).message, 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(token);
      toast.show(`'${presetDisplayName(preset, account.presets)}' 공유 코드를 복사했습니다.`);
    } catch {
      setShareText(token);
      setShareOpen(true);
      toast.show('클립보드에 복사하지 못해 공유 코드 상자에 넣었습니다. 펼쳐서 직접 복사하세요.', 'error');
    }
  };

  const importSharedPreset = () => {
    try {
      const imported = importPresetShareToken(account, shareText);
      onChange({ presets: imported.account.presets });
      setShareText('');
      toast.show(`'${presetDisplayName(imported.preset, imported.account.presets)}' 프리셋을 가져왔습니다.`);
    } catch (error) {
      toast.show((error as Error).message, 'error');
    }
  };

  const exportBackup = async () => {
    const data = JSON.stringify(
      {
        app: 'diski',
        version: 2,
        exportedAt: new Date().toISOString(),
        draft: account.draft,
        valid: account.valid,
        goals: account.goals,
        presets: account.presets,
        parties: account.parties,
        myDisks: account.myDisks,
        validBundles: account.validBundles,
        recentCharacters: account.recentCharacters,
        settings: account.settings,
      },
      null,
      2,
    );
    const result = await saveJsonFile(
      `diski-backup-${new Date().toISOString().slice(0, 10)}.json`,
      data,
    );
    if (result === 'cancelled') {
      toast.show('내보내기를 취소했습니다.');
    } else if (result === 'failed') {
      toast.show('백업 파일을 만들지 못했습니다.', 'error');
    } else {
      toast.show(result === 'shared' ? '공유 시트로 백업을 내보냈습니다.' : '백업 파일을 내보냈습니다.');
    }
  };

  const importBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      setPendingImport(normalizeAccount(JSON.parse(text)));
    } catch (e) {
      toast.show(`파일을 읽지 못했습니다: ${(e as Error).message}`, 'error');
    }
  };

  const applyImport = () => {
    if (!pendingImport) return;
    const next = pendingImport;
    onChange({
      draft: next.draft,
      valid: next.valid,
      goals: next.goals,
      presets: next.presets,
      parties: next.parties,
      myDisks: next.myDisks,
      validBundles: next.validBundles,
      recentCharacters: next.recentCharacters,
      activePresetId: null,
      settings: next.settings,
    });
    setSavedAt(Date.now());
    setDirty(false);
    setPendingImport(null);
    toast.show('파일에서 프리셋·파티·마이 디스크를 가져왔습니다.');
  };

  const copyStats = async () => {
    const lines = [`${character?.name ?? '캐릭터'}${engine ? ` · ${engine.name}` : ''}`];
    for (const row of BASE_ROWS) {
      const now = (total.base[row.key] as number) ?? 0;
      lines.push(`${row.label} ${NUM(now, row.digits)}${row.suffix ?? ''}`);
    }
    for (const line of total.lines.slice(BASE_ROWS.length)) {
      lines.push(`${line.label} ${NUM(line.value, 1)}${line.unit ?? ''}`);
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.show('복사하지 못했습니다. 브라우저가 클립보드를 막았습니다.', 'error');
    }
  };

  const charImage = character ? getCharacterImage(character.id) : undefined;
  const engineImage = build.engineId ? engineIconUrl(build.engineId) : undefined;

  return (
    <div className="stack">
      <div className="preset-switch" style={{ marginBottom: 6 }}>
        <Segment
          size="lg"
          value={presetView}
          options={[
            {
              value: 'list',
              label: `프리셋 목록${account.presets.length > 0 ? ` (${account.presets.length})` : ''}`,
            },
            { value: 'make', label: '프리셋 제작 및 수정' },
          ]}
          onChange={(v) => setPresetView(v as 'list' | 'make')}
          ariaLabel="프리셋 하위 탭"
        />
      </div>

      {presetView === 'list' ? (
        <Card
          title="저장된 프리셋"
          subtitle={`${account.presets.length}개 · 같은 캐릭터는 여러 개를 저장할 수 있습니다.`}
          right={
            <Button size="sm" variant="primary" onClick={() => setPresetView('make')}>
              프리셋 만들기
            </Button>
          }
        >
        {account.presets.length > 0 ? (
          <div className="grid grid-2" style={{ marginBottom: 10 }}>
            <Field label="프리셋 검색">
              <input
                className="input"
                value={presetQuery}
                onChange={(e) => setPresetQuery(e.target.value)}
                placeholder="캐릭터·번호로 찾기"
                aria-label="프리셋 검색"
              />
            </Field>
            <Field label="캐릭터">
              <select
                className="select"
                value={presetChar}
                onChange={(e) => setPresetChar(e.target.value)}
                aria-label="프리셋 캐릭터 필터"
              >
                <option value="전체">전체</option>
                {presetCharacters.map((id) => (
                  <option key={id} value={id}>
                    {characterById(id)?.name ?? id}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}
        {account.presets.length === 0 ? (
          <EmptyState title="아직 저장한 프리셋이 없습니다." text="캐릭터·엔진·디스크를 입력하고 저장하면 여기에 쌓입니다.">
            <Button variant="primary" onClick={() => setPresetView('make')}>
              프리셋 만들기
            </Button>
          </EmptyState>
        ) : visiblePresets.length === 0 ? (
          <EmptyState title="조건에 맞는 프리셋이 없습니다." text="검색어나 캐릭터 필터를 바꿔 보세요.">
            <Button
              variant="ghost"
              onClick={() => {
                setPresetQuery('');
                setPresetChar('전체');
              }}
            >
              필터 지우기
            </Button>
          </EmptyState>
        ) : (
          <div className="stack">
            {visiblePresets
              .map((preset) => {
                const c = characterById(preset.characterId);
                const image = c ? getCharacterImage(c.id) : undefined;
                return (
                  <div className="list-item preset-row" key={preset.id}>
                    <div className="row" style={{ width: '100%', flexWrap: 'wrap', gap: 8, alignItems: 'flex-start' }}>
                      <div className="pick-thumb small-thumb">{image ? <img src={image} alt="" /> : <span>?</span>}</div>
                      <div style={{ flex: 1, minWidth: 180 }}>
                        <div className="row-between">
                          <b>{presetDisplayName(preset, account.presets)}</b>
                          {account.activePresetId === preset.id ? <Chip tone="ok">편집 중</Chip> : null}
                        </div>
                        <div className="small muted" style={{ marginTop: 2 }}>
                          {c?.name ?? '캐릭터 없음'} · 디스크 {(preset.build.disks ?? []).filter(Boolean).length}개
                        </div>
                        <div className="small muted">
                          마지막 수정 {new Date(preset.updatedAt).toLocaleString('ko-KR')}
                        </div>
                      </div>
                      <div className="preset-actions">
                        <Button size="sm" variant="primary" onClick={() => { loadPreset(preset); setPresetView('make'); }}>
                          불러오기
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => duplicatePreset(preset)}>
                          복제
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => void sharePreset(preset)}>
                          공유
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => deletePreset(preset)}>
                          삭제
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
        <div className="row" style={{ marginTop: 10 }}>
          <Button size="sm" variant="primary" onClick={exportBackup}>
            파일로 내보내기
          </Button>
          <Button size="sm" variant="ghost" onClick={() => importRef.current?.click()}>
            파일에서 가져오기
          </Button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              void importBackup(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>

        <details
          className="calc-advanced"
          open={shareOpen}
          onToggle={(event) => setShareOpen(event.currentTarget.open)}
          style={{ marginTop: 10 }}
        >
          <summary>
            <span>공유 코드로 프리셋 가져오기</span>
            <small>프리셋 하나만 추가</small>
          </summary>
          <div className="stack">
            <Field
              label="프리셋 공유 코드"
              hint="복사한 공유 코드를 붙여 넣으세요. 기존 프리셋은 그대로 두고 새 프리셋으로 추가합니다."
            >
              <textarea
                className="input share-code-input"
                rows={3}
                value={shareText}
                onChange={(event) => setShareText(event.target.value)}
                placeholder="DISKI-SHARE-1...."
              />
            </Field>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <Button
                size="sm"
                variant="primary"
                onClick={importSharedPreset}
                disabled={!shareText.trim()}
              >
                공유 코드 가져오기
              </Button>
              {shareText ? (
                <Button size="sm" variant="ghost" onClick={() => setShareText('')}>
                  지우기
                </Button>
              ) : null}
            </div>
          </div>
        </details>
        {savedAt ? <p className="field-hint">저장됨 · {new Date(savedAt).toLocaleTimeString('ko-KR')}</p> : null}
      </Card>
      ) : (
      <>
      <div style={{ display: 'flex', justifyContent: 'center', margin: '0 0 12px' }}>
        <Button variant="primary" onClick={requestSave} disabled={!build.characterId || computing}>
          프리셋 저장
        </Button>
      </div>

      <Card
        title="캐릭터 · 엔진"
        subtitle={`${character?.name ?? '캐릭터 미선택'} · ${engine?.name ?? '엔진 없음'}`}
      >
        <div className="stack">
          <div className="grid grid-2">
            <div className="pick-card">
              <button type="button" className="pick-thumb" onClick={() => setCharOpen(true)} aria-label="캐릭터 선택" disabled={computing}>
                {charImage ? <img src={charImage} alt="" /> : <span>?</span>}
              </button>
              <div style={{ flex: 1 }}>
                <div className="small muted">캐릭터</div>
                <b>{character?.name ?? '선택하세요'}</b>
                <div className="chip-row" style={{ marginTop: 6 }}>
                  {character ? <span className="chip tiny">{character.role}</span> : null}
                  {character ? <span className="chip tiny">{character.element}</span> : null}
                  {character?.beta ? <span className="chip chip-warn tiny">베타 · 미출시</span> : null}
                </div>
              </div>
              <Button size="sm" variant="good" onClick={() => setCharOpen(true)} disabled={computing}>
                변경
              </Button>
            </div>

            <div className="pick-card">
              <button type="button" className="pick-thumb" onClick={() => setEngineOpen(true)} aria-label="엔진 선택" disabled={computing}>
                {engineImage ? <img src={engineImage} alt="" /> : <span>?</span>}
              </button>
              <div style={{ flex: 1 }}>
                <div className="small muted">W-엔진</div>
                <b>{engine?.name ?? '엔진 없음'}</b>
                <div className="chip-row" style={{ marginTop: 6 }}>
                  {engine ? (
                    <span className="chip tiny">
                      {engine.baseStat === 'def' ? '기본 방어력' : '기본 공격력'} {engine.baseAtk}
                    </span>
                  ) : null}
                  {engine?.beta ? <span className="chip chip-warn tiny">베타 · 미출시</span> : null}
                </div>
              </div>
              <div className="row">
                <Button size="sm" variant="good" onClick={() => setEngineOpen(true)} disabled={computing}>
                  변경
                </Button>
                <Button size="sm" variant="danger" onClick={() => updateBuild({ engineId: null })} disabled={!build.engineId || computing}>
                  없음
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-2">
            <Field label={`캐릭터 형상 시네마 ${build.mindscape ?? 0}`} hint="0~6단계. 확인된 효과만 반영합니다.">
              <input
                type="range"
                min={0}
                max={6}
                step={1}
                value={build.mindscape ?? 0}
                aria-label="캐릭터 형상 시네마"
                disabled={computing}
                onChange={(e) => updateBuild({ mindscape: Number(e.target.value) })}
              />
            </Field>
            <Field label={`엔진 재련 ${build.engineRank ?? 1}재`} hint="이 게임의 엔진 재련은 1~5재입니다.">
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={build.engineRank ?? 1}
                aria-label="엔진 재련"
                disabled={computing}
                onChange={(e) => updateBuild({ engineRank: Number(e.target.value) })}
              />
            </Field>
          </div>

          {hasPotential(build.characterId) ? (
            <Field
              label={`잠재력 영상 ${build.potential ?? 0}단계`}
              hint="0~6단계. 잠재력·특수 스킬은 가장 높은 단계의 값만 적용하고, 합산하지 않습니다."
            >
              <input
                type="range"
                min={0}
                max={6}
                step={1}
                value={build.potential ?? 0}
                aria-label="잠재력 영상"
                disabled={computing}
                onChange={(e) => updateBuild({ potential: Number(e.target.value) })}
              />
            </Field>
          ) : (
            <p className="field-hint" style={{ margin: 0 }}>
              이 캐릭터는 잠재력 영상이 없습니다.
            </p>
          )}


        </div>
      </Card>

      <Card
        title="유효 부옵션"
        subtitle="이 캐릭터의 디스크 점수(유효 명중) 계산에 쓸 부옵션을 고릅니다."
      >
        <div className="chip-row">
          {SUBSTATS.map((s) => (
            <button
              type="button"
              key={s.id}
              className={`chip ${account.valid.includes(s.id) ? 'chip-ok' : ''} ${computing ? 'disabled' : ''}`}
              onClick={() => { if (!computing) toggleValid(s.id); }}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="field-hint" style={{ margin: '8px 0 0' }}>
          디스크 점수 = 유효 부옵션 줄 수 + 유효 부옵션에 배정된 강화 횟수.
        </p>
      </Card>

              <Card
        title="6개 디스크 입력"
        subtitle="세트만 고르면 됩니다. +15 고정."
      >
        <div style={{ display: 'flex', justifyContent: 'center', margin: '8px 0 4px' }}>
          <Button
            size="lg"
            variant="primary"
            onClick={() => setFillOpenState(true)}
            disabled={(account.myDisks ?? []).length === 0}
            full
          >
            💿 디스크 추천 삽입{diskSearchStatusState === 'running' ? ' (연산중)' : diskSearchStatusState === 'done' ? ' (연산됨)' : diskSearchStatusState === 'error' ? ' (오류)' : ''}
          </Button>
        </div>
        <p className="small muted" style={{ textAlign: 'center', margin: '0 0 12px' }}>
          보유한 마이 디스크로 가장 좋은 6칸 조합을 찾아 줍니다.
        </p>
        <div className="disk-grid">
          {disks.map((disk) => {
            const fixed = FIXED_MAIN[disk.slot];
            const setId = disk.setId;
            const setEffect = DISC_SET_EFFECTS.find((s) => s.id === setId);
            const setBeta = setId ? SET_CATALOG.find((s) => s.id === setId)?.beta : false;
            const setImage = setEffect ? getDiscSetImage(setEffect.name) : undefined;
            const used = new Set<string>([disk.mainStat, ...disk.substats.map((s) => s.id)]);
            const expanded = isDiskExpanded(disk.slot, !!setId);
            return (
              <div className="disk-card" key={disk.slot}>
                <div
                  className="row-between"
                  style={{ cursor: 'pointer', userSelect: 'none' }}
                  onClick={() => toggleDisk(disk.slot, !!setId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleDisk(disk.slot, !!setId);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-expanded={expanded}
                  aria-label={`${disk.slot}번 디스크 ${expanded ? '접기' : '펼치기'}`}
                >
                  <strong>{disk.slot}번 디스크</strong>
                  <span className="small muted">
                    {setEffect?.name ?? '세트 없음'} · {expanded ? '접기' : '펼치기'}
                  </span>
                </div>

                {expanded ? (
                  <>
                <div className="pick-card" style={{ padding: 6 }}>
                  <div className="pick-thumb small-thumb">
                    {setImage ? <img src={setImage} alt="" /> : <span>?</span>}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="small muted">세트</div>
                    <div className="small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {setEffect?.name ?? '세트 없음'}
                    </div>
                    {setBeta ? <span className="chip chip-warn tiny">베타 · 미출시</span> : null}
                  </div>
                  <Button size="sm" variant="good" onClick={() => setSetOpen(disk.slot)} disabled={computing}>
                    선택
                  </Button>
                </div>

                <Field label="주옵션">
                  {fixed ? (
                    <div className="readonly-value">
                      {fixed.label} {NUM(fixed.value)}
                    </div>
                  ) : (
                    <select
                      className="select"
                      value={disk.mainStat}
                      aria-label={`${disk.slot}번 주옵션`}
                      disabled={computing}
                      onChange={(e) => updateDisk(disk.slot, normalizeDisk({ ...disk, mainStat: e.target.value as MainStatId }, disk.slot))}
                    >
                      {SLOT_MAIN_STATS[disk.slot].map((id) => (
                        <option key={id} value={id}>
                          {mainStatLabel(id)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>

                <div className="row-between">
                  <strong className="small">부옵션 (4줄 고정)</strong>
                </div>
                <p className="field-hint" style={{ margin: '0 0 6px' }}>
                  부옵션이 없으면 '+ 추가'를 눌러 4줄을 채워 주세요. 3줄 디스크는 4번째 줄이 비어 있어도 됩니다.
                </p>

                {(
                  <div className="stack" style={{ gap: 6 }}>
                    {disk.substats.map((sub, index) => (
                      <div className="disk-sub-row" key={`${sub.id}-${index}`}>
                        <select
                          className="select"
                          value={sub.id}
                          aria-label={`${disk.slot}번 ${index + 1}번째 부옵션`}
                          disabled={computing}
                          onChange={(e) =>
                            updateDisk(
                              disk.slot,
                              normalizeDisk(
                                {
                                  ...disk,
                                  substats: disk.substats.map((s, i) => (i === index ? { ...s, id: e.target.value as SubstatId } : s)),
                                },
                                disk.slot,
                              ),
                            )
                          }
                        >
                          {SUBSTATS.filter((s) => s.id === sub.id || (!used.has(s.id) && s.id !== disk.mainStat)).map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        <Stepper
                          ariaLabel={`${substatLabel(sub.id)} 강화 횟수`}
                          value={sub.rolls}
                          disabled={computing}
                          min={0}
                          max={5}
                          onChange={(rolls) =>
                            updateDisk(disk.slot, {
                              ...disk,
                              substats: disk.substats.map((s, i) => (i === index ? { ...s, rolls } : s)),
                            })
                          }
                        />
                        <span className="small muted" title="롤당 기본값 → 현재값" style={{ minWidth: 72, textAlign: 'right' }}>
                          {Math.round(substatMeta(sub.id).roll * (sub.rolls + 1) * 10) / 10}{substatMeta(sub.id).kind === 'percent' ? '%' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* 새 프리셋의 빈 디스크에는 경고를 띄우지 않는다. 부옵션을 넣기 시작하면 검사한다. */}
                {disk.substats.length > 0 ? <IssueList issues={validateDisk(disk)} /> : null}
                <div className="row" style={{ marginTop: 4, flexWrap: 'wrap' }}>
                  <Button size="sm" variant="primary" onClick={() => setOcrSlot(disk.slot)} disabled={computing}>
                    디스크 읽기
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setDiskPickSearch('');
                      setDiskPickSlot(disk.slot);
                    }}
                    disabled={computing}
                  >
                    마이디스크에서 가져오기
                  </Button>
                  <span className="small muted">부옵션 {disk.substats.length}줄</span>
                </div>
                  </>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="chip-row" style={{ marginTop: 12 }}>
          {Object.entries(buildWithSets(build).set4Id ? { 4: buildWithSets(build).set4Id } : {}).map(([k, v]) => (
            <span className="chip chip-ok" key={`set4-${k}`}>
              4세트 · {DISC_SET_EFFECTS.find((s) => s.id === v)?.name ?? v}
            </span>
          ))}
          {buildWithSets(build).set2Id ? (
            <span className="chip chip-ok">
              2세트 · {DISC_SET_EFFECTS.find((s) => s.id === buildWithSets(build).set2Id)?.name ?? ''}
            </span>
          ) : null}
        </div>
      </Card>

      <Card
        title="디스크 점수"
        subtitle="유효 부옵션 기준 · 유효 명중 = 유효 부옵션 줄 수 + 유효 부옵션 강화 횟수"
      >
        <div className="disk-score-grid">
          {diskScores.map((score, index) => (
            <div className="disk-score-cell" key={index}>
              <span className="disk-score-slot">{index + 1}번</span>
              <b className="disk-score-value">{score}</b>
            </div>
          ))}
        </div>
        <div className="disk-score-total">
          <span>총점</span>
          <b>{totalDiskScore}</b>
        </div>
      </Card>

      <div style={{ display: 'flex', justifyContent: 'center', margin: '12px 0' }}>
        <Button variant="primary" onClick={requestSave} disabled={!build.characterId || computing}>
          프리셋 저장
        </Button>
      </div>

      <Card
        title="현재 총 스탯"
        subtitle="입력값으로 계산한 값입니다."
        right={
          <div className="row">
            <Chip tone="ok">계산값</Chip>
            <Button size="sm" variant="ghost" onClick={() => void copyStats()}>
              {copied ? '복사됨' : '스탯 복사'}
            </Button>
          </div>
        }
      >
        <div className="grid grid-2" style={{ marginBottom: 8 }}>
          <Field label="파티 방어력 감소 %" hint="파티 버프로 깎는 방어력입니다.">
            <input
              type="number"
              className="input"
              min={0}
              max={95}
              step={1}
              value={build.defShred ?? 0}
              disabled={computing}
              onChange={(e) => updateBuild({ defShred: Math.max(0, Math.min(95, Number(e.target.value) || 0)) })}
            />
          </Field>
        </div>
        <div className="small" style={{ fontWeight: 700, margin: '8px 0 4px', color: 'var(--text-dim)' }}>
          전투 시 스펙
        </div>
        <div className="stat-grid">
          <Stat label="HP" value={NUM(total.base.hp)} />
          <Stat label="공격력" value={NUM(total.base.atk)} />
          <Stat label="방어력" value={NUM(total.base.def)} />
          <Stat label="충격력" value={NUM(total.base.impact)} />
          <Stat label="치명타 확률" value={`${NUM(total.base.critRate, 1)}%`} />
          <Stat label="치명타 피해" value={`${NUM(total.base.critDmg, 1)}%`} />
          <Stat label="관통률" value={`${NUM(total.base.penRate, 1)}%`} />
          <Stat label="에너지 회복" value={NUM(total.base.energyRegen, 2)} />
          <Stat label="속성 피해" value={`${NUM(total.offense.elementDmg, 1)}%`} />
          <Stat label="피해 증가" value={`${NUM(total.offense.dmgPct, 1)}%`} />
          {total.base.sheerDmg > 0 ? (
            <Stat
              label="절상 피해"
              value={`${NUM(total.base.sheerDmg + total.offense.lacerationPct, 1)}%`}
            />
          ) : null}
          {total.base.impulsePower > 0 ? <Stat label="관입력" value={NUM(total.base.impulsePower)} /> : null}
          {total.offense.sharpDmgPct > 0 ? (
            <Stat label="예리 피해 보너스" value={`${NUM(total.offense.sharpDmgPct, 1)}%`} />
          ) : null}
        </div>
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="table">
            <thead>
              <tr>
                <th>스탯</th>
                <th className="num">기초</th>
                <th className="num">마을</th>
                <th className="num">실제(전투 시)</th>
              </tr>
            </thead>
            <tbody>
              {BASE_ROWS.map((row) => {
                const base = (baseForTable[row.key] as number) ?? 0;
                const town = (total.townBase[row.key] as number) ?? 0;
                const combat = (total.base[row.key] as number) ?? 0;
                return (
                  <tr key={row.key}>
                    <td>{row.label}</td>
                    <td className="num">{NUM(base, row.digits)}{row.suffix}</td>
                    <td className="num"><b>{NUM(town, row.digits)}{row.suffix}</b></td>
                    <td className="num"><b>{NUM(combat, row.digits)}{row.suffix}</b></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="table">
            <thead>
              <tr>
                <th>전투 보너스</th>
                <th className="num">실제(전투 시)</th>
              </tr>
            </thead>
            <tbody>
              {total.lines.slice(BASE_ROWS.length).map((line, i) => (
                <tr key={`${line.label}-${i}`}>
                  <td>
                    {line.label}
                    {line.note ? <div className="field-hint" style={{ margin: 0 }}>{line.note}</div> : null}
                  </td>
                  <td className="num"><b>{NUM(line.value, 1)}{line.unit ?? ''}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="stat-note">
          <div><b>기초</b> — 캐릭터가 가진 기본 스탯입니다. 레벨·승급 성장과 코어 강화의 수치형 증가분을 포함하며, W-엔진은 포함하지 않습니다.</div>
          <div><b>마을</b> — 기초에 조건 없이 항상 적용되는 효과를 더한 값입니다. W-엔진 기본 공격력·보조 스탯, 디스크, 세트와 조건 없는 패시브가 여기에 들어갑니다.</div>
          <div><b>실제(전투 시)</b> — 마을 값에 조건부 효과(스택·발동 조건)를 최대로 적용한 전투 값입니다.</div>
          <div>공격력%는 기초 공격력과 W-엔진 기본 공격력을 더한 값에, HP%·방어력%는 기초값에 적용합니다. 여기에 고정 수치를 더한 뒤 HP·공격력·방어력·충격력은 소수점을 버리고, 치명타 확률·치명타 피해·관통률·에너지 자동 회복은 소수점을 유지합니다.</div>
          <div>스탯으로 표시되는 패시브·엔진·세트 효과만 반영합니다. 전용 게이지, 추가 공격, 별도 조건이 있는 메커니즘은 총 스탯 숫자에 넣지 않습니다.</div>
        </div>
      </Card>
      </>
      )}

      <Modal
        open={diskPickSlot != null}
        title={`${diskPickSlot ?? ''}번 디스크 · 마이 디스크에서 가져오기`}
        onClose={() => setDiskPickSlot(null)}
        wide
      >
        <div className="stack">
          <Field label="검색" hint="이름·세트·주옵션·부옵션으로 찾을 수 있습니다.">
            <input
              className="input"
              value={diskPickSearch}
              onChange={(e) => setDiskPickSearch(e.target.value)}
              placeholder="이름·세트·주옵션·부옵션으로 찾기"
              aria-label="가져올 마이 디스크 검색"
              autoFocus
            />
          </Field>
          {diskPickCandidates.length > 0 ? (
            <div className="grid grid-2">
              {diskPickCandidates.map((disk) => {
                const setEffect = DISC_SET_EFFECTS.find((s) => s.id === disk.setId);
                const setImage = setEffect ? getDiscSetImage(setEffect.name) : undefined;
                const issue = substatCountIssue(disk.level, disk.substats.length);
                return (
                  <button
                    key={disk.id}
                    type="button"
                    className="list-item"
                    style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                    onClick={() => {
                      const slot = disk.slot;
                      updateDisk(slot, { ...normalizeDisk(disk, slot), level: 15 });
                      setDiskPickSlot(null);
                      toast.show(`${slot}번 디스크에 넣었습니다.`);
                    }}
                  >
                    <div className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
                      <div className="pick-thumb small-thumb">
                        {setImage ? <img src={setImage} alt="" loading="lazy" /> : <span>?</span>}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="row-between">
                          <strong style={{ fontSize: 13 }}>
                            {disk.name ?? setEffect?.name ?? `${disk.slot}번 디스크`}
                          </strong>
                          <span className="chip tiny">{disk.slot}번</span>
                        </div>
                        <div className="small muted" style={{ marginTop: 2 }}>
                          {setEffect?.name ?? '세트 없음'} · 주옵션 {mainStatLabel(disk.mainStat)} · +{disk.level}
                        </div>
                        <div className="small" style={{ marginTop: 2 }}>
                          {disk.substats.length === 0
                            ? '부옵션 없음'
                            : disk.substats.map((s) => `${substatLabel(s.id)} ${s.rolls}회`).join(' · ')}
                        </div>
                        {issue ? (
                          <div className="field-hint" style={{ margin: '2px 0 0', color: 'var(--warn)', fontWeight: 600 }}>
                            부옵션 확인 필요
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="readonly-value">
              {account.myDisks.some((d) => d.slot === diskPickSlot)
                ? '검색 결과가 없습니다.'
                : `${diskPickSlot ?? ''}번 마이 디스크가 없습니다. 마이 디스크 탭에서 먼저 등록하세요.`}
            </div>
          )}
        </div>
      </Modal>

      <CharacterCatalogPicker
        open={charOpen}
        onClose={() => setCharOpen(false)}
        onPick={(entry) => pickCharacter(entry.id)}
        recentIds={account.recentCharacters}
      />
      <EngineCatalogPicker
        open={engineOpen}
        onClose={() => setEngineOpen(false)}
        onPick={(picked) => updateBuild({ engineId: picked.id })}
        signatureEngineId={build.characterId ? SIGNATURE_ENGINE_BY_CHARACTER[build.characterId] : undefined}
      />
      <SetCatalogPicker
        open={setOpen != null}
        onClose={() => setSetOpen(null)}
        onPick={(entry) => {
          if (setOpen == null) return;
          const disk = disks.find((d) => d.slot === setOpen);
          if (!disk) return;
          updateDisk(setOpen, normalizeDisk({ ...disk, setId: entry.id }, setOpen));
        }}
        recommendedFour={recommendedSetNames(build.characterId, 'four')}
        recommendedTwo={recommendedSetNames(build.characterId, 'two')}
      />
      {ocrSlot != null ? (
        <Suspense fallback={null}>
      <DiskOcrDialog
        open={ocrSlot != null}
        slot={ocrSlot ?? 1}
        onClose={() => setOcrSlot(null)}
        showAutoScan={false}
        forceLevel={15}
        accuracyMode
        methods={recognitionMethodsFor('preset', platform)}
        onApply={(disk) => updateDisk(disk.slot, { ...disk, level: 15 })}
        onSaveMyDisk={(disk, extra) => {
          // 마이 디스크와 같은 규칙을 쓴다. 세트 필수, 중복이면 기존 항목을 쓴다.
          const list = [...account.myDisks];
          const result = saveMyDisk(list, disk, {
            name: extra.name,
            values: extra.values,
            valid: account.valid,
            source: extra.source ?? 'camera',
          });
          if (!result.ok) {
            toast.show(result.error, 'warn');
            return null;
          }
          if (result.duplicate) {
            toast.show('이미 등록된 디스크입니다.');
            return result.id;
          }
          onChange({ myDisks: list });
          toast.show('디스크를 등록했습니다.');
          return result.id;
        }}
      />
        </Suspense>
      ) : null}

      <Modal
        open={saveOpen}
        title="프리셋 저장"
        onClose={() => setSaveOpen(false)}
        footer={
          <div className="row" style={{ marginLeft: 'auto', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {sameCharacterPresets.length === 0 ? (
              <Button onClick={() => { setPendingSaveMode('new'); setConfirmSaveOpen(true); }}>저장</Button>
            ) : (
              <>
                <Button variant="danger" onClick={() => { setPendingSaveMode('overwrite'); setConfirmSaveOpen(true); }}>덮어쓰기</Button>
                <Button variant="primary" onClick={() => { setPendingSaveMode('new'); setConfirmSaveOpen(true); }}>
                  새로 만들기
                </Button>
              </>
            )}
            {isDealerRole(character?.role) ? (
              <Button
                variant="primary"
                title="저장하지 않고 현재 입력으로 비교합니다."
                onClick={() => {
                  setSaveOpen(false);
                  onNavigate?.('compare', {
                    mode: 'preset',
                    presetId: sameCharacterPresets[0]?.id,
                    presetIdB: '__draft__',
                    draft: true,
                  });
                }}
              >
                피해 비교 해보기
              </Button>
            ) : null}
            <Button variant="ghost" onClick={() => setSaveOpen(false)}>
              취소
            </Button>
          </div>
        }
      >
        <div className="stack">
          <p style={{ margin: 0 }}>
            {sameCharacterPresets.length === 0
              ? `${character?.name ?? '이 캐릭터'} 프리셋을 저장합니다.`
              : `${character?.name ?? '이 캐릭터'} 프리셋이 이미 ${sameCharacterPresets.length}개 있습니다. 어떻게 저장할까요?`}
          </p>

          {disksChanged ? (
            <label className="save-my-disks">
              <input
                type="checkbox"
                checked={saveToMyDisks}
                onChange={(e) => setSaveToMyDisks(e.target.checked)}
              />
              <span>
                <b>바뀐 디스크를 마이 디스크에도 저장하기</b>
                <small>세트를 고른 디스크만 마이 디스크에 담습니다. 기본값은 꺼짐입니다.</small>
              </span>
            </label>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={confirmSaveOpen}
        title="저장 확인"
        onClose={() => setConfirmSaveOpen(false)}
        footer={
          <div className="row" style={{ marginLeft: 'auto', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="ghost" onClick={() => setConfirmSaveOpen(false)}>
              취소
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setConfirmSaveOpen(false);
                writePreset(pendingSaveMode);
              }}
            >
              저장
            </Button>
          </div>
        }
      >
        <p style={{ margin: 0 }}>
          변경사항을 저장하시겠습니까?
        </p>
      </Modal>

      <Modal
        open={saveWarningOpen}
        title="세트 조합 경고"
        onClose={() => setSaveWarningOpen(false)}
        footer={
          <div className="row" style={{ marginLeft: 'auto', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="ghost" onClick={() => setSaveWarningOpen(false)}>
              취소
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setSaveWarningOpen(false);
                setSaveToMyDisks(false);
                setSaveOpen(true);
              }}
            >
              그래도 저장
            </Button>
          </div>
        }
      >
        <p style={{ margin: 0 }}>
          현재 디스크 세트 조합이 4세트 + 2세트가 아닙니다 (예: 3+3, 2+2+2, 1+5). 그래도 저장할까요?
        </p>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="프리셋 삭제"
        message={deleteTarget ? `'${deleteTarget.name}' 프리셋을 삭제할까요?` : ''}
        confirmLabel="삭제"
        danger
        onConfirm={confirmDeletePreset}
        onClose={() => setDeleteTarget(null)}
      />

      <Modal
        open={!!pendingCharacter}
        title="캐릭터 바꾸기"
        onClose={() => setPendingCharacter(null)}
        footer={
          <div className="row" style={{ marginLeft: 'auto', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="ghost" onClick={() => setPendingCharacter(null)}>
              취소
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                const id = pendingCharacter;
                setPendingCharacter(null);
                if (id) applyCharacter(id);
              }}
            >
              저장안하고 바꾸기
            </Button>
            <Button
              variant="good"
              onClick={() => {
                const id = pendingCharacter;
                writePreset('overwrite');
                setPendingCharacter(null);
                if (id) applyCharacter(id);
              }}
            >
              저장하고 캐릭터 바꾸기
            </Button>
          </div>
        }
      >
        <p style={{ margin: 0 }}>
          캐릭터를 바꾸면 지금 입력한 디스크와 옵션을 지우고 새로 시작합니다. 먼저 저장할까요?
        </p>
      </Modal>

      <ConfirmDialog
        open={!!pendingImport}
        title="백업 가져오기"
        message={
          pendingImport
            ? `이 파일의 프리셋 ${pendingImport.presets.length}개, 파티 ${pendingImport.parties.length}개, 마이 디스크 ${pendingImport.myDisks.length}개로 바꿉니다. 기기에 저장된 내용은 덮어씁니다.`
            : ''
        }
        confirmLabel="덮어쓰기"
        danger
        onConfirm={applyImport}
        onClose={() => setPendingImport(null)}
      />

    </div>
  );
}
