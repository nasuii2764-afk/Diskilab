#!/usr/bin/env python3
"""Independent sheet-vs-app verification (Nanoka raw snapshot -> sheet -> app).

Usage:
  npx vite-node scripts/nanoka/verify_export_app.ts /tmp/verify_app_export.json
  PYTHONPATH=/tmp/pylibs python3 scripts/nanoka/verify_independent.py \
      --app /tmp/verify_app_export.json --sheet /tmp/gsheet/sheet.xlsx --snap /tmp/n353

For each case:
 1. Reads raw Nanoka JSON (not app data) for stage defence/weakness/resistance,
    character element, and skill main/growth; uses app town spec for character
    stats and other build inputs from the app export.
 2. Writes every input cell into a fresh copy of the shared spreadsheet.
 3. Recalculates the real spreadsheet formulas with the `formulas` engine.
 4. Compares CEILING result with the app result (autoFill -> runDraft).
"""
import argparse
import json
import shutil
from pathlib import Path

import openpyxl
import formulas

CHAR_IDS = {
    'soldier-11': '1041', 'nekomata': '1021', 'yixuan': '1371', 'sunbringer': '1601',
    'grace': '1181', 'aria': '1501', 'jane': '1261',
}
KO_TO_EN = {'물리': 'physical', '불': 'fire', '얼음': 'ice', '전기': 'electric', '에테르': 'ether', '바람': 'wind'}
RAW_TO_KO = {v: k for k, v in KO_TO_EN.items()}
SHEET_NAMES = {'assault': '강공 계산기', 'myeongpa': '명파 계산기', 'danjo': '단조 계산기', 'anomaly': '이상 계산기'}
RESULT_CELL = {'assault': 'H11', 'myeongpa': 'H11', 'danjo': 'H13', 'anomaly': 'J47'}


def raw_stage(snap: Path, zid: str):
    for season_idx, f in enumerate(sorted((snap / 'ko/boss').glob('*.json'), key=lambda x: int(x.stem)), start=1):
        b = json.load(open(f))
        for mode in b['modes']:
            for zone_id, z in mode['zone'].items():
                if str(zone_id) != str(zid):
                    continue
                room = next(iter(z['layer_room'].values()))
                mons = list(room['monster_list'].items())
                mons.sort(key=lambda kv: (kv[1].get('name', '') == '', kv[0]))
                _, mon = mons[0]
                st = mon.get('stats') or {}
                el = mon.get('element') or {}
                return {
                    'defense': round(float(st.get('defence', 0)), 4),
                    'weakness': sorted(RAW_TO_KO[k] for k, v in el.items() if v == 1 and k in RAW_TO_KO),
                    'resistance': sorted(RAW_TO_KO[k] for k, v in el.items() if v == -1 and k in RAW_TO_KO),
                    'name': z.get('name', ''),
                    'bossId': b.get('id'),
                    'bossFile': int(f.stem),
                    'zoneType': mode.get('zone_type'),
                    'season': season_idx,
                }
    raise SystemExit(f'stage {zid} not found in raw Nanoka snapshot')


def raw_character(snap: Path, slug: str, snap_dir_dummy=None):
    cid = CHAR_IDS[slug]
    c = json.load(open(snap / 'ko/character' / f'{cid}.json'))
    text = ' '.join(str(v) for v in (c.get('element_type') or {}).values())
    element = None
    for ko in ['물리', '얼음', '전기', '에테르', '바람', '불']:
        if ko in text:
            element = ko
            break
    if element is None:
        raise SystemExit(f'raw element not recognised for {slug}: {text}')
    return c, element


def raw_skill(c: dict, skill_id: str, level: int):
    cat, sid, _rest = skill_id.split(':', 2)
    for group in c['skill'][cat]['description']:
        for p in group.get('param', []):
            pd = p.get('param')
            if not isinstance(pd, dict) or sid not in pd or 'Prop:1001' not in p.get('desc', ''):
                continue
            pv = pd[sid]
            if not isinstance(pv, dict):
                continue
            main = pv.get('main')
            if not isinstance(main, (int, float)) or main <= 0:
                continue
            growth = pv.get('growth', 0) or 0
            return {
                'cat': cat,
                'sid': sid,
                'name': p.get('name', ''),
                'group': group.get('name', ''),
                'main': main,
                'growth': growth,
                'pct': main / 100 + (growth / 100) * (level - 1),
            }
    raise SystemExit(f'raw skill {skill_id} not found')


def put(ws, mapping):
    for cell, value in mapping.items():
        if value is None:
            value = 0
        ws[cell] = value


def weakness_cell(base_res: float):
    if base_res <= -20:
        return round(-base_res)
    return 0


def resistance_cell(base_res: float):
    if base_res >= 20:
        return round(base_res)
    return 0


def write_assault(ws, d):
    put(ws, {
        'A3': d['charAtk'], 'B3': d['engineAtk'], 'D3': d['skillPct'],
        'A5': d['engineAtkPct'], 'B5': d['diskAtkPct'], 'C5': d['diskFlatAtkLines'],
        'D5': d['selfCritDmgPct'], 'E5': d['support1CritDmgPct'], 'F5': d['support2CritDmgPct'],
        'B7': d['atkPctBuff'], 'C7': d['flatAtkBuff'], 'D7': d['critDmgReductionPct'],
        'E7': d['assaultCritDmgPct'], 'F7': d['gimmickCritDmgPct'], 'E9': d['critRatePct'],
        'A11': d['enemyDef'], 'B11': d['defIncreasePct'], 'C11': d['defDecreasePct'],
        'D11': d['resDownPct'] + d['resIgnorePct'],
        'E11': weakness_cell(d['baseResPct']), 'F11': resistance_cell(d['baseResPct']),
        'B13': d['penRatePct'], 'C13': d['penFlat'],
        'A15': d['selfDmgPct'], 'B15': d['support1DmgPct'], 'C15': d['support2DmgPct'],
        'E15': d['baseGrompyPct'], 'F15': d['addGrompyPct'],
        'B17': d['assaultDmgPct'], 'C17': d['otherDmgPct'],
        'E17': d['receivedIncreasePct'], 'F17': d['receivedDecreasePct'],
    })


def write_myeongpa(ws, d):
    put(ws, {
        'A3': d['charAtk'], 'B3': d['engineAtk'],
        'A5': d['engineAtkPct'], 'B5': d['diskAtkPct'], 'C5': d['diskFlatAtkLines'],
        'D5': d['charHp'], 'F5': d['hpPctBuff'],
        'D3': d['engineHpPct'], 'E3': d['diskHpPct'], 'F3': d['diskFlatHpLines'],
        'B7': d['atkPctBuff'], 'C7': d['flatAtkBuff'], 'F7': d['penBuff'], 'F9': d['penDmgIncreasePct'],
        'D19': d['skillPct'],
        'A11': d['selfDmgPct'], 'B11': d['support1DmgPct'], 'C11': d['support2DmgPct'],
        'B13': d['assaultDmgPct'], 'C13': d['otherDmgPct'],
        'D11': d['resDownPct'] + d['resIgnorePct'],
        'E11': weakness_cell(d['baseResPct']), 'F11': resistance_cell(d['baseResPct']),
        'A15': d['selfCritDmgPct'], 'B15': d['support1CritDmgPct'], 'C15': d['support2CritDmgPct'],
        'A17': d['critDmgReductionPct'], 'B17': d['assaultCritDmgPct'], 'C17': d['gimmickCritDmgPct'],
        'B19': d['critRatePct'], 'E15': d['baseGrompyPct'], 'F15': d['addGrompyPct'],
        'E17': d['receivedIncreasePct'], 'F17': d['receivedDecreasePct'],
    })


def write_danjo(ws, d):
    put(ws, {
        'A3': d['charDef'], 'B3': d['engineDef'],
        'A5': d['engineDefPct'], 'B5': d['diskDefPct'], 'C5': d['diskFlatDefLines'],
        'B7': d['defPctBuff'], 'C7': d['flatDefBuff'],
        'D3': d['townCritPct'], 'E3': d['selfCritBuffPct'], 'F3': d['partyCritBuffPct'],
        'F5': d['assaultCritBuffPct'], 'E5': d['townCritDmgPct'],
        'D7': d['baseBreakPct'], 'E7': d['partyBreakPct'], 'F7': d['otherBreakPct'],
        'E9': d['skillPct'], 'F9': d['sharpPct'],
        'A11': d['enemyDef'], 'B11': d['defIncreasePct'], 'C11': d['defDecreasePct'],
        'D11': d['resDownPct'] + d['resIgnorePct'],
        'E11': weakness_cell(d['baseResPct']), 'F11': resistance_cell(d['baseResPct']),
        'B13': d['penRatePct'], 'C13': d['penFlat'],
        'A15': d['selfDmgPct'], 'B15': d['support1DmgPct'], 'C15': d['support2DmgPct'],
        'E15': d['baseGrompyPct'], 'F15': d['addGrompyPct'],
        'B17': d['assaultDmgPct'], 'C17': d['otherDmgPct'],
        'E17': d['receivedIncreasePct'], 'F17': d['receivedDecreasePct'],
    })


def anomaly_type_label(draft, helper_options):
    attr = helper_options.get('attribute', '')
    kind = draft['anomalyType']
    if kind == '난개':
        return f'{attr}난개'
    if kind == '난류':
        return f'{attr}난류'
    if kind == '속성이상':
        return attr
    if kind == '혼돈':
        return '혼돈'
    raise SystemExit(f'unmapped anomaly label: {kind} / {attr}')


def write_anomaly(ws, d, helper_options):
    # 시트 J39(J 결과의 이상피증)가 K39 종류를 보고 A블록의 유형별 피증을 읽도록 K33을 딜러A로 둔다.
    # 앱은 유형별 피증을 anomalyDmgMult 하나로 합쳐 두므로 D4(이상/혼돈피증)에 그 합을 넣고 나머지 유형 칸은 0.
    for cell in ['D6', 'E6', 'F4', 'D8', 'E8', 'F8', 'D10', 'E10', 'F10', 'E4']:
        ws[cell] = 0
    put(ws, {
        'A4': d['charAtk'], 'B4': d['engineAtk'],
        'A6': d['engineAtkPct'], 'B6': d['diskAtkPct'], 'C6': d['diskFlatAtkLines'],
        'B8': d['atkPctBuff'], 'C8': d['flatAtkBuff'],
        'A12': d['enemyDef'], 'B12': d['defIncreasePct'], 'C12': d['defDecreasePct'],
        'D12': d['resDownPct'], 'E12': d['resIgnorePct'], 'F12': d['assaultResDownPct'],
        'B14': d['penRatePct'], 'C14': d['penFlat'],
        'A16': d['selfDmgPct'], 'B16': d['support1DmgPct'], 'C16': d['support2DmgPct'],
        'B18': d['assaultDmgPct'], 'C18': d['otherDmgPct'],
        'D4': (d['anomalyDmgMult'] - 1) * 100,
        'D16': d['lumenMastery'], 'E16': d['masteryPerPoint'], 'F16': d['extraVariationPct'],
        'E18': '편성' if d['lumenEnabled'] else '미편성',
        'A20': d['baseMastery'], 'B20': d['selfMastery'], 'C20': d['partyMastery'], 'B22': d['assaultMastery'],
        'B24': d['level'], 'D20': '그로기' if d['groggy'] else '비그로기',
        'E20': d['baseGrompyPct'], 'F20': d['addGrompyPct'],
        'E24': d['receivedIncreasePct'], 'F24': d['receivedDecreasePct'],
        'A26': d.get('baseAnomalyMastery', 0), 'B26': d.get('anomalyMasteryPct', 0),
        'C26': d.get('selfAnomalyMastery', 0),
        'C28': d.get('partyAnomalyMastery', 0) + d.get('assaultAnomalyMastery', 0),
        'K33': '딜러A',
        'K39': anomaly_type_label(d, helper_options),
        'K40': {-20: '약점', 0: '비약점', 20: '저항20', 40: '저항40'}.get(round(d['baseResPct']), '비약점'),
        'J44': d['anomalyCoefPct'] / 100,
        'J45': d['additionalMultiplier'],
    })


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--app', default='/tmp/verify_app_export.json')
    ap.add_argument('--sheet', default='/tmp/gsheet/sheet.xlsx')
    ap.add_argument('--snap', default='/tmp/n353')
    ap.add_argument('--out', default='/tmp/verify_independent.json')
    ap.add_argument('--workdir', default='/tmp/verify_sheets')
    args = ap.parse_args()
    snap = Path(args.snap)
    workdir = Path(args.workdir)
    workdir.mkdir(parents=True, exist_ok=True)

    export = json.load(open(args.app))
    results = []
    for case in export['cases']:
        mode = case['mode']
        stage = raw_stage(snap, case['stageId'])
        char_raw, char_element = raw_character(snap, case['characterId'])
        checks = []

        # 1) Nanoka raw vs app: stage defence, weakness/resistance, skill coefficient.
        def check(name, app_value, raw_value, tol=0.0):
            ok = abs(float(app_value) - float(raw_value)) <= tol
            checks.append({'name': name, 'app': app_value, 'raw': raw_value, 'ok': ok})
            return ok

        check('stage.defense', case['meta']['enemyDef'], stage['defense'], 0.001)
        if 'enemyDef' in case['draft']:
            check('stage.defense(draft)', case['draft']['enemyDef'], stage['defense'], 0.001)
        exp_res = -20 if char_element in stage['weakness'] else 20 if char_element in stage['resistance'] else 0
        check('stage.weak/res', case['meta']['baseResPct'], exp_res)
        raw_skill_info = None
        if mode != 'anomaly':
            raw_skill_info = raw_skill(char_raw, case['meta']['skillId'], case['meta']['skillLevel'])
            check('skill.pct', case['meta']['skillPct'], raw_skill_info['pct'], 0.02)

        # 2) Write the spreadsheet copy. Nanoka-derived cells use the raw values directly.
        sheet_copy = workdir / f"verify_{case['id']}.xlsx"
        shutil.copy(args.sheet, sheet_copy)
        wb = openpyxl.load_workbook(sheet_copy)
        wb.calculation.fullCalcOnLoad = True
        ws = wb[SHEET_NAMES[mode]]
        draft = dict(case['draft'])
        if mode != 'anomaly':
            draft['skillPct'] = raw_skill_info['pct']
        draft['enemyDef'] = stage['defense']
        draft['baseResPct'] = exp_res
        if mode == 'assault':
            write_assault(ws, draft)
        elif mode == 'myeongpa':
            write_myeongpa(ws, draft)
        elif mode == 'danjo':
            write_danjo(ws, draft)
        else:
            write_anomaly(ws, draft, case['helperOptions'])
        wb.save(sheet_copy)

        # 3) Recalculate with the real spreadsheet formulas.
        xl = formulas.ExcelModel().loads(str(sheet_copy)).finish()
        sol = xl.calculate()
        cell = RESULT_CELL[mode]
        sheet_name = SHEET_NAMES[mode]
        matches = [k for k in sol if k.endswith(f"{sheet_name}'!{cell}") or k == f'{sheet_name}!{cell}']
        if not matches:
            raise SystemExit(f'result key not found for {case["id"]} {sheet_name}!{cell}')
        sheet_val = sol[matches[0]].value
        while True:
            if isinstance(sheet_val, (list, tuple)):
                sheet_val = sheet_val[0]
                continue
            if hasattr(sheet_val, 'ndim') and getattr(sheet_val, 'ndim') > 0:
                sheet_val = sheet_val.flat[0]
                continue
            break
        sheet_val = int(round(float(sheet_val)))
        app_val = int(case['result']['damage'])
        results.append({
            'id': case['id'],
            'label': case['label'],
            'character': case['characterName'],
            'mode': mode,
            'modeLabel': {'assault': '강공', 'myeongpa': '명파', 'danjo': '단조', 'anomaly': '이상'}[mode],
            'stageId': case['stageId'],
            'stage': stage,
            'rawSkill': raw_skill_info,
            'appSkillPct': case['meta']['skillPct'],
            'characterElement': char_element,
            'checks': checks,
            'allNanokaChecksOk': all(c['ok'] for c in checks),
            'sheetFile': str(sheet_copy),
            'sheetCell': f'{sheet_name}!{cell}',
            'sheetValue': sheet_val,
            'appValue': app_val,
            'diff': sheet_val - app_val,
            'pass': all(c['ok'] for c in checks) and sheet_val == app_val,
            'keyInputs': {
                'enemyDef': stage['defense'],
                'baseResPct': exp_res,
                'skillPct': draft.get('skillPct'),
                'anomalyCoefPct': draft.get('anomalyCoefPct'),
                'additionalMultiplier': draft.get('additionalMultiplier'),
                'receivedDecreasePct': draft.get('receivedDecreasePct'),
                'skillLevel': case['meta'].get('skillLevel'),
            },
        })
        print(f"{case['id']}: sheet={sheet_val} app={app_val} diff={sheet_val - app_val} pass={results[-1]['pass']}", flush=True)

    json.dump({'results': results}, open(args.out, 'w'), ensure_ascii=False, indent=2)
    print(f'wrote {len(results)} results to {args.out}')
    print('PASS' if all(r['pass'] for r in results) else 'FAIL')


if __name__ == '__main__':
    main()
