import React, { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { Button, Card, Chip, EmptyState, Field, IssueList, Modal } from '../components/ui';
import ConfirmDialog from '../components/ConfirmDialog';
// OCR 창은 열 때 불러온다. 첫 화면에 OCR 엔진(1MB)을 함께 싣지 않는다.
const DiskOcrDialog = lazy(() => import('../components/DiskOcrDialog'));
import DiskPreviewEditor from '../components/DiskPreviewEditor';
import { DISC_SET_EFFECTS } from '../lib/data/discSetEffects';
import { mainStatLabel, substatLabel } from '../lib/defs';
import { computeHits, validateDisk } from '../lib/hits';
import { normalizeDisk } from '../lib/build';
import { useToast } from '../lib/toast';
import { confirmMyDiskNumber, diskKey, findDuplicateDisk, myDiskIssue, removeMyDisk, saveMyDisk, updateMyDisk } from '../lib/myDisks';
import { getDiscSetImage } from '../lib/images';
import { detectPlatform, supportsScreenShare } from '../lib/menuMode';
import { presetDisplayName, type Account, type MyDisk } from '../lib/account';
import type { DiskState } from '../lib/types';
import { collectScannerItemsFromText, registerScannerItems, type ScannerItem } from '../lib/scannerBridge';

const NUM = (v: number) => (Number.isFinite(v) ? v : 0).toLocaleString('ko-KR');
const PAGE_SIZE = 20;

type SortMode = 'recent' | 'hits' | 'slot' | 'set';
const SORT_LABEL: Record<SortMode, string> = {
  recent: '최근 등록순',
  hits: '명중 높은 순',
  slot: '번호순',
  set: '세트 이름순',
};

function sourceLabel(source: MyDisk['source']): string {
  if (source === 'manual') return '직접 설정';
  if (source === 'screen') return '화면 공유';
  return '카메라';
}

export default function MyDisksTab({
  account,
  onChange,
  onNavigate,
}: {
  account: Account;
  onChange: (patch: Partial<Account>) => void;
  onNavigate?: (tab: 'compare' | 'preset', diskId?: string) => void;
}) {
  const toast = useToast();
  const isNative = detectPlatform() === 'native';
  const canScreenShare = supportsScreenShare();
  const [ocrOpen, setOcrOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualDisk, setManualDisk] = useState<DiskState>(() => ({ ...normalizeDisk(undefined, 1), level: 15 }));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFromVerify, setEditFromVerify] = useState(false);
  const [slotPickerOpen, setSlotPickerOpen] = useState(false);
  const [slotManualPick, setSlotManualPick] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MyDisk | null>(null);
  const [lastDeleted, setLastDeleted] = useState<{ disk: MyDisk; index: number } | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [sort, setSort] = useState<SortMode>('recent');
  const [slotFilter, setSlotFilter] = useState('전체');
  const [setFilter, setSetFilter] = useState('전체');
  const [query, setQuery] = useState('');
  const [scannerScanning, setScannerScanning] = useState(false);
  const scannerFolderInputRef = useRef<HTMLInputElement>(null);
  const scannerFilesInputRef = useRef<HTMLInputElement>(null);

  const setNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of DISC_SET_EFFECTS) map.set(entry.id, entry.name);
    return map;
  }, []);

  /** 디스크 키마다 이 디스크를 쓰는 프리셋 이름. 같은 디스크를 여러 프리셋이 쓸 수 있다. */
  const wearersByKey = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const preset of account.presets) {
      const label = presetDisplayName(preset, account.presets);
      for (const entry of preset.build.disks ?? []) {
        if (!entry || !entry.setId) continue;
        const key = diskKey(entry);
        const list = map.get(key) ?? [];
        if (!list.includes(label)) list.push(label);
        map.set(key, list);
      }
    }
    return map;
  }, [account.presets]);

  const rows = useMemo(
    () =>
      account.myDisks.map((disk) => ({
        disk,
        setName: disk.setId ? setNames.get(disk.setId) ?? null : null,
        hits: computeHits(disk.substats, account.valid).hits,
        labels: disk.substats.map((s) => substatLabel(s.id)),
        wearers: wearersByKey.get(diskKey(disk)) ?? [],
      })),
    [account.myDisks, account.valid, setNames, wearersByKey],
  );

  const setOptions = useMemo(() => {
    const names = new Set<string>();
    for (const row of rows) if (row.setName) names.add(row.setName);
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'ko'));
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((row) => {
      const disk = row.disk;
      if (slotFilter !== '전체' && String(disk.slot) !== slotFilter) return false;
      if (setFilter !== '전체' && row.setName !== setFilter) return false;
      if (!q) return true;
      const text = [
        disk.name ?? '',
        row.setName ?? '',
        mainStatLabel(disk.mainStat),
        ...row.labels,
        ...disk.substats.map((s) => String(s.rolls)),
        ...row.wearers,
      ]
        .join(' ')
        .toLowerCase();
      return text.includes(q);
    });
    return list.sort((a, b) => {
      // '번호 확인 필요' 디스크는 먼저 보여 준다. 확정하면 needsVerification이 지워져 원래 정렬대로 정렬된다.
      const av = a.disk.needsVerification ? 1 : 0;
      const bv = b.disk.needsVerification ? 1 : 0;
      if (av !== bv) return bv - av;
      if (sort === 'hits') return b.hits - a.hits || b.disk.createdAt - a.disk.createdAt;
      if (sort === 'slot') return a.disk.slot - b.disk.slot || b.hits - a.hits;
      if (sort === 'set') return (a.setName ?? '').localeCompare(b.setName ?? '', 'ko') || a.disk.slot - b.disk.slot;
      return b.disk.createdAt - a.disk.createdAt;
    });
  }, [rows, slotFilter, setFilter, query, sort]);

  const visible = filtered.slice(0, limit);

  /** OCR 창에서 등록할 때 쓰는 저장 함수. 중복이면 알려 준다. */
  const saveDiskFromOcr = (
    disk: DiskState,
    extra: { name: string | null; values?: Partial<Record<string, number>>; source?: MyDisk['source'] },
  ): string | null => {
    const list = [...account.myDisks];
    const result = saveMyDisk(list, disk, {
      name: extra.name,
      values: extra.values as MyDisk['values'],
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
  };

  const openEdit = (disk: MyDisk, fromVerify = false) => {
    setEditingId(disk.id);
    setManualDisk(normalizeDisk(disk, disk.slot));
    setEditFromVerify(fromVerify);
    setSlotPickerOpen(false);
    setSlotManualPick(false);
    setManualOpen(true);
  };

  const closeEdit = () => {
    setManualOpen(false);
    setEditingId(null);
    setEditFromVerify(false);
    setSlotPickerOpen(false);
    setSlotManualPick(false);
  };

  /** 수정사항을 저장한다. confirmNumber면 번호 확인 필요 표시도 지운다. */
  const saveEdited = (confirmNumber: boolean) => {
    if (!editingId) return;
    const issue = myDiskIssue(manualDisk);
    if (issue) {
      toast.show(issue, 'warn');
      return;
    }
    if (findDuplicateDisk(account.myDisks, manualDisk, editingId)) {
      toast.show('이미 등록된 디스크입니다.', 'warn');
      return;
    }
    let next = updateMyDisk(account.myDisks, editingId, manualDisk);
    if (confirmNumber) next = confirmMyDiskNumber(next, editingId);
    onChange({ myDisks: next });
    toast.show(confirmNumber ? '번호를 확정했습니다.' : '디스크를 수정했습니다.');
    closeEdit();
  };

  const editingDisk = editingId ? account.myDisks.find((d) => d.id === editingId) ?? null : null;
  const editSlotCandidates = useMemo(() => {
    const list = editingDisk?.slotCandidates ?? [];
    return Array.from(new Set(list.filter((n) => Number.isInteger(n) && n >= 1 && n <= 6))).sort((a, b) => a - b);
  }, [editingDisk]);

  const pickSlot = (slot: number) => {
    setManualDisk((disk) => normalizeDisk({ ...disk, slot }, slot));
    setSlotPickerOpen(false);
    setSlotManualPick(false);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const index = account.myDisks.findIndex((disk) => disk.id === deleteTarget.id);
    setLastDeleted({ disk: deleteTarget, index: Math.max(0, index) });
    onChange({ myDisks: removeMyDisk(account.myDisks, deleteTarget.id) });
    setDeleteTarget(null);
    toast.show('삭제했습니다. 위의 되돌리기로 복구할 수 있습니다.', 'warn');
  };

  const undoDelete = () => {
    if (!lastDeleted) return;
    const next = [...account.myDisks];
    next.splice(Math.min(lastDeleted.index, next.length), 0, lastDeleted.disk);
    onChange({ myDisks: next });
    setLastDeleted(null);
    toast.show('삭제를 되돌렸습니다.');
  };

  const applyToPreset = (disk: DiskState) => {
    onChange({
      draft: {
        ...account.draft,
        disks: [1, 2, 3, 4, 5, 6].map((n) =>
          n === disk.slot ? { ...disk, level: 15 } : normalizeDisk(account.draft.disks?.[n - 1], n),
        ),
      },
    });
    toast.show(`${disk.slot}번 칸에 넣었습니다.`);
  };

  /** 폴더 안의 스캐너 JSON 파일들을 읽어 마이 디스크에 등록한다. */
  const handleScannerFolderChange = async (e?: React.ChangeEvent<HTMLInputElement>) => {
    if (scannerScanning) return;
    setScannerScanning(true);
    try {
      const desktop = (window as any).diskiDesktop;
      let fileList: { name: string; text: string }[] = [];
      if (desktop?.isElectron) {
        const folder = await desktop.scannerPickFolder();
        if (!folder) {
          setScannerScanning(false);
          return;
        }
        fileList = await desktop.scannerReadFolder(folder);
      } else {
        const files = Array.from(e?.target?.files ?? []);
        if (e?.target) e.target.value = '';
        for (const file of files) {
          try {
            fileList.push({ name: file.name, text: await file.text() });
          } catch {
            // skip
          }
        }
      }
      if (fileList.length === 0) {
        toast.show('폴더에서 파일을 읽지 못했습니다. 폴더를 다시 선택해 주세요.', 'warn');
        return;
      }
      const allItems: ScannerItem[] = [];
      for (const f of fileList) {
        const items = collectScannerItemsFromText(f.name, f.text);
        allItems.push(...items);
      }
      if (allItems.length === 0) {
        toast.show(`${fileList.length}개 파일을 읽었지만 스캐너 항목이 없습니다. JSON 구조를 확인해 주세요.`, 'warn');
        return;
      }
      const totals = registerScannerItems(allItems, account.myDisks, (list) => onChange({ myDisks: list }), (line) => {
        console.log('[scanner]', line);
      });
      toast.show(
        `스캐너 등록 완료: ${totals.saved}개 등록 · ${totals.duplicates}개 중복 · ${totals.skipped}개 건너뜀 · ${totals.failed}개 실패`,
        totals.failed > 0 ? 'warn' : 'ok',
      );
    } catch (err) {
      toast.show(`스캐너 오류: ${String(err)}`, 'warn');
    } finally {
      setScannerScanning(false);
    }
  };

  /** 번호마다 명중이 가장 높은 디스크로 프리셋 6칸을 채운다. */
  const fillDraft = () => {
    const best = new Map<number, { disk: MyDisk; hits: number }>();
    for (const row of rows) {
      const current = best.get(row.disk.slot);
      if (!current || row.hits > current.hits) best.set(row.disk.slot, { disk: row.disk, hits: row.hits });
    }
    if (best.size === 0) {
      toast.show('채울 디스크가 없습니다.', 'warn');
      return;
    }
    onChange({
      draft: {
        ...account.draft,
        disks: [1, 2, 3, 4, 5, 6].map((n) => {
          const pick = best.get(n);
          return pick ? { ...normalizeDisk(pick.disk, n), level: 15 } : normalizeDisk(account.draft.disks?.[n - 1], n);
        }),
      },
    });
    toast.show(`${best.size}칸을 채웠습니다. 프리셋 탭에서 확인하세요.`);
    onNavigate?.('preset');
  };

  const manualIssue = myDiskIssue(manualDisk);

  return (
    <div className="stack">
      <Card
        title="마이 디스크"
        subtitle="등록한 디스크를 모아 둡니다. 이 기기에만 저장됩니다."
        right={
          <div className="row">
            <Button size="sm" onClick={() => setOcrOpen(true)}>
              디스크 읽기
            </Button>
            <Button size="sm" onClick={() => {
              const desktop = (window as any).diskiDesktop;
              if (desktop?.isElectron) void handleScannerFolderChange();
              else scannerFolderInputRef.current?.click();
            }} disabled={scannerScanning}>
              {scannerScanning ? '스캐너 등록 중…' : '스캐너를 통해 등록'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => scannerFilesInputRef.current?.click()} disabled={scannerScanning}>
              JSON 파일 선택
            </Button>
            <input
              ref={scannerFolderInputRef}
              type="file"
              webkitdirectory=""
              multiple
              style={{ display: 'none' }}
              onChange={(e) => void handleScannerFolderChange(e)}
            />
            <input
              ref={scannerFilesInputRef}
              type="file"
              multiple
              accept=".json,.jsonl,.txt"
              style={{ display: 'none' }}
              onChange={(e) => void handleScannerFolderChange(e)}
            />
          </div>
        }
      >
        <div className="stack">
          {lastDeleted ? (
            <div className="banner" style={{ alignItems: 'center' }}>
              <span>↺</span>
              <div className="row-between" style={{ gap: 10, flex: 1 }}>
                <span>
                  '{lastDeleted.disk.name ?? `${lastDeleted.disk.slot}번 디스크`}'를 삭제했습니다.
                </span>
                <Button size="sm" variant="ghost" onClick={undoDelete}>
                  되돌리기
                </Button>
              </div>
            </div>
          ) : null}

          {account.myDisks.length > 0 ? (
            <div className="grid grid-3">
              <Field label="디스크 번호">
                <select
                  className="select"
                  value={slotFilter}
                  onChange={(e) => {
                    setSlotFilter(e.target.value);
                    setLimit(PAGE_SIZE);
                  }}
                  aria-label="디스크 번호 필터"
                >
                  <option value="전체">전체</option>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={String(n)}>
                      {n}번
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="세트">
                <select
                  className="select"
                  value={setFilter}
                  onChange={(e) => {
                    setSetFilter(e.target.value);
                    setLimit(PAGE_SIZE);
                  }}
                  aria-label="디스크 세트 필터"
                >
                  <option value="전체">전체</option>
                  {setOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="정렬">
                <select
                  className="select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortMode)}
                  aria-label="정렬 방식"
                >
                  {(Object.keys(SORT_LABEL) as SortMode[]).map((mode) => (
                    <option key={mode} value={mode}>
                      {SORT_LABEL[mode]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="찾기" hint="이름·세트·주옵션·부옵션으로 찾습니다.">
                <input
                  className="input"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setLimit(PAGE_SIZE);
                  }}
                  placeholder="예: 치명타, 공격력"
                  aria-label="마이 디스크 검색"
                />
              </Field>
            </div>
          ) : null}

          {account.myDisks.length > 0 ? (
            <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
              <span className="small muted">
                전체 {account.myDisks.length}개 · 보이는 {filtered.length}개
              </span>
              <Button size="sm" variant="ghost" onClick={fillDraft}>
                프리셋 6칸 채우기
              </Button>
            </div>
          ) : null}

          {account.myDisks.length === 0 ? (
            <EmptyState
              title="아직 디스크가 없습니다."
              text={
                canScreenShare
                  ? '카메라·이미지·화면 공유로 읽어 등록하세요.'
                  : '카메라·이미지로 읽어 등록하세요.'
              }
            >
              <Button variant="primary" onClick={() => setOcrOpen(true)}>
                첫 디스크 읽기
              </Button>
            </EmptyState>
          ) : filtered.length === 0 ? (
            <EmptyState title="조건에 맞는 디스크가 없습니다." text="필터나 검색어를 바꿔 보세요.">
              <Button
                variant="ghost"
                onClick={() => {
                  setSlotFilter('전체');
                  setSetFilter('전체');
                  setQuery('');
                }}
              >
                필터 지우기
              </Button>
            </EmptyState>
          ) : (
            <div className="stack">
              {visible.map(({ disk, setName, wearers }) => {
                const setEffect = DISC_SET_EFFECTS.find((s) => s.id === disk.setId);
                const setImage = setEffect ? getDiscSetImage(setEffect.name) : undefined;
                return (
                  <div className="list-item" key={disk.id}>
                    <div className="row" style={{ width: '100%', alignItems: 'flex-start' }}>
                      <div className="pick-thumb small-thumb">
                        {setImage ? <img src={setImage} alt="" /> : <span>?</span>}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="row-between">
                          <b>
                            {disk.name ?? setName ?? '이름 없는 디스크'}[{disk.slot}]
                          </b>
                          {disk.needsVerification ? (
                            <div className="row">
                              <Chip tone="warn" onClick={() => openEdit(disk, true)} title="눌러서 디스크 번호를 확인하세요">
                                번호 확인 필요
                              </Chip>
                            </div>
                          ) : null}
                        </div>
                        <div className="small muted" style={{ marginTop: 4 }}>
                          착용자: {wearers.length > 0 ? wearers.join(', ') : '없음'}
                        </div>
                        <div className="small muted" style={{ marginTop: 4 }}>
                          주옵션 {mainStatLabel(disk.mainStat)} · +{disk.level} · {sourceLabel(disk.source)}
                        </div>
                        <div className="small" style={{ marginTop: 4 }}>
                          {disk.substats.length === 0
                            ? '부옵션 없음'
                            : disk.substats
                                .map(
                                  (s) =>
                                    `${substatLabel(s.id)} ${s.rolls}회${
                                      disk.values?.[s.id] != null ? ` (${NUM(disk.values[s.id] ?? 0)})` : ''
                                    }`,
                                )
                                .join(' · ')}
                        </div>
                        <IssueList issues={validateDisk(normalizeDisk(disk, disk.slot))} />
                      </div>
                      <div className="stack" style={{ gap: 4 }}>
                        <Button size="sm" variant="good" onClick={() => applyToPreset(normalizeDisk(disk, disk.slot))}>
                          프리셋에 넣기
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => openEdit(disk)}>
                          수정
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(disk)}>
                          삭제
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
              {filtered.length > visible.length ? (
                <div className="row" style={{ justifyContent: 'center' }}>
                  <Button variant="ghost" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                    더 보기 ({filtered.length - visible.length}개 남음)
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </Card>

      <Modal
        open={manualOpen}
        title="디스크 수정"
        onClose={closeEdit}
        footer={
          <div className="row" style={{ marginLeft: 'auto' }}>
            <Button variant="ghost" onClick={closeEdit}>
              취소
            </Button>
            {editFromVerify ? (
              <Button variant="primary" disabled={!!manualIssue} onClick={() => saveEdited(true)}>
                확정
              </Button>
            ) : (
              <Button variant="primary" disabled={!!manualIssue} onClick={() => saveEdited(false)}>
                저장
              </Button>
            )}
          </div>
        }
      >
        <div className="stack">
          <p className="field-hint" style={{ margin: 0 }}>
            {editFromVerify
              ? '디스크 번호를 확인한 뒤 [확정]을 누르면 번호 확인 필요 표시가 사라집니다. 저장은 +15 디스크만 합니다.'
              : '프리셋처럼 세트·번호·주옵션·부옵션을 고릅니다. 저장은 +15 디스크만 합니다.'}
          </p>
          <DiskPreviewEditor
            disk={manualDisk}
            lockLevel={15}
            allowSlotChange
            onRequestSlotChange={() => {
              setSlotManualPick(false);
              setSlotPickerOpen(true);
            }}
            onChange={setManualDisk}
          />
          <IssueList issues={validateDisk(normalizeDisk(manualDisk, manualDisk.slot))} />
          {manualIssue ? <p className="field-hint">{manualIssue}</p> : null}
        </div>
      </Modal>

      <Modal
        open={slotPickerOpen}
        title="해당 디스크는 몇 번입니까?"
        onClose={() => setSlotPickerOpen(false)}
        footer={
          <div className="row" style={{ marginLeft: 'auto' }}>
            <Button variant="ghost" onClick={() => setSlotPickerOpen(false)}>
              닫기
            </Button>
          </div>
        }
      >
        <div className="stack">
          {editSlotCandidates.length >= 2 ? (
            <>
              <p className="field-hint" style={{ margin: 0 }}>
                스캔할 때 번호 후보가 {editSlotCandidates.length}개라 확정하지 못했습니다. 맞는 번호를 골라 주세요.
              </p>
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                {editSlotCandidates.map((n) => (
                  <Button
                    key={n}
                    variant={manualDisk.slot === n ? 'primary' : 'default'}
                    onClick={() => pickSlot(n)}
                  >
                    {n}번 디스크
                  </Button>
                ))}
              </div>
              {slotManualPick ? (
                <Field label="직접 고르기">
                  <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`chip ${manualDisk.slot === n ? 'chip-ok' : ''}`}
                        onClick={() => pickSlot(n)}
                      >
                        {n}번
                      </button>
                    ))}
                  </div>
                </Field>
              ) : (
                <div>
                  <Button size="sm" variant="ghost" onClick={() => setSlotManualPick(true)}>
                    직접 고르기
                  </Button>
                </div>
              )}
            </>
          ) : (
            <Field label="디스크 번호" hint="1~6번 중에서 고르세요.">
              <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`chip ${manualDisk.slot === n ? 'chip-ok' : ''}`}
                    onClick={() => pickSlot(n)}
                  >
                    {n}번
                  </button>
                ))}
              </div>
            </Field>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="디스크 삭제"
        message={
          deleteTarget
            ? `'${deleteTarget.name ?? `${deleteTarget.slot}번 디스크`}'를 삭제할까요? 삭제 후 바로 되돌릴 수 있습니다.`
            : ''
        }
        confirmLabel="삭제"
        danger
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />

      {ocrOpen ? (
        <Suspense fallback={null}>
      <DiskOcrDialog
        open={ocrOpen}
        slot={1}
        onClose={() => setOcrOpen(false)}
        onApply={() => undefined}
        hideApply
        showAutoScan={false}
        accuracyMode
        myDiskActions
        onSaveMyDisk={(disk, extra) => saveDiskFromOcr(disk, { name: extra.name, values: extra.values, source: extra.source })}
        onGoCompare={(diskId) => onNavigate?.('compare', diskId)}
        onNextDisk={() => setOcrOpen(true)}
      />
        </Suspense>
      ) : null}

    </div>
  );
}
