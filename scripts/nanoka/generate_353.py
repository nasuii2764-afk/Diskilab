#!/usr/bin/env python3
"""Generate static TS data from the Nanoka 3.5.3 Korean snapshot.

Usage: python3 scripts/nanoka/generate_353.py [SNAPSHOT_DIR]
Default snapshot dir: /tmp/n353 (contains ko/character, ko/boss).
"""
import json
import math
import re
import sys
from pathlib import Path

VERSION = "3.5.3+21449960"
ROOT = Path(__file__).resolve().parents[2]
SNAP = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/n353")
OUT = ROOT / "src/lib/data"

# Nanoka character id -> app catalog slug (all 67 characters).
ID_TO_SLUG = {
    "1011": "anby", "1021": "nekomata", "1031": "nicole", "1041": "soldier-11",
    "1051": "idhari", "1061": "corin", "1071": "caesar", "1081": "billy",
    "1091": "miyabi", "1101": "koleda", "1111": "anton", "1121": "ben",
    "1131": "soukaku", "1141": "lycaon", "1151": "lucy", "1161": "lighter",
    "1171": "burnice", "1181": "grace", "1191": "ellen", "1201": "harumasa",
    "1211": "rina", "1221": "yanagi", "1241": "zhu-yuan", "1251": "qingyi",
    "1261": "jane", "1271": "seth", "1281": "piper", "1291": "hugo",
    "1301": "orphie", "1311": "astra", "1321": "evelyn", "1331": "vivian",
    "1341": "zhao", "1351": "pulchra", "1361": "trigger", "1371": "yixuan",
    "1381": "zero-anby", "1391": "jufufu", "1401": "alice", "1411": "yuzuha",
    "1421": "pan-yinhu", "1431": "ye-shining", "1441": "manato",
    "1451": "lucia", "1461": "seed", "1471": "ban-yak", "1481": "dialyn",
    "1491": "suna", "1501": "aria", "1511": "nangong-wu", "1521": "sicia",
    "1531": "starlight-billy", "1541": "promia", "1551": "pyrois",
    "1561": "belina", "1571": "norma", "1581": "remiel", "1591": "sigrid",
    "1601": "sunbringer", "1611": "claret", "1621": "roxy",
    "1631": "severian", "1641": "phoenix", "1651": "kafka", "1661": "robin",
    "1671": "secillia", "1691": "hugie",
}

CATS = ["basic", "dodge", "special", "chain", "assist"]
ELEMENTS = {"physical": "물리", "fire": "불", "ice": "얼음", "electric": "전기", "ether": "에테르", "wind": "바람"}


def js(value):
    return json.dumps(value, ensure_ascii=False)


def clean(text):
    if not text:
        return ""
    text = re.sub(r"<color=#[0-9A-Fa-f]+>|</color>|<[^>]+>", "", text)
    text = text.replace("\\n", " ").replace("\n", " ")
    return re.sub(r"\s+", " ", text).strip()


def raw60(c):
    st = c["stats"]
    lv = c["level"]["6"]
    ex = {}
    for e in c["extra_level"]["6"]["extra"].values():
        ex[str(e["prop"])] = ex.get(str(e["prop"]), 0) + (e.get("value") or 0)
    hp = st["hp_max"] + st["hp_growth"] * 59 / 10000 + lv["hp_max"] + ex.get("11101", 0) + ex.get("11102", 0)
    atk = st["attack"] + st["attack_growth"] * 59 / 10000 + lv["attack"] + ex.get("12101", 0)
    df = st["defence"] + st["defence_growth"] * 59 / 10000 + lv["defence"] + ex.get("13101", 0)
    impact = st.get("break_stun", 0) + ex.get("12201", 0)
    return {
        "hp": math.floor(hp + 1e-9),
        "atk": math.floor(atk + 1e-9),
        "def": math.floor(df + 1e-9),
        "impact": round(impact),
        "critRate": round((st.get("crit", 0) + ex.get("20101", 0)) / 100, 1),
        "critDmg": round((st.get("crit_damage", 0) + ex.get("21101", 0)) / 100, 1),
        "anomalyMastery": round(st.get("element_abnormal_power", 0) + ex.get("31401", 0), 1),
        "anomalyProficiency": round(st.get("element_mystery", 0) + ex.get("31201", 0), 1),
        "penRate": round((st.get("pen_rate", 0) + ex.get("23101", 0)) / 100, 1),
        "energyRegen": round(
            ((st.get("sp_recover", 0) or st.get("ep_recover", 0)) / 100
             if (st.get("sp_recover", 0) or st.get("ep_recover", 0))
             else st.get("rp_max", 0) / 60)
            + ex.get("30501", 0) / 100,
            2,
        ),
        "sheerDmg": round(st.get("sharp_critical_damage", 0) / 100, 1),
        "impulsePower": 0,
    }


def load_chars():
    out = {}
    files = sorted((SNAP / "ko/character").glob("*.json"))
    assert len(files) == 67, len(files)
    for f in files:
        c = json.load(open(f))
        cid = str(c["id"])
        slug = ID_TO_SLUG.get(cid)
        assert slug, f"unmapped character id {cid} {c['name']}"
        out[slug] = c
    assert len(out) == 67
    return out


def gen_base_stats(chars):
    lines = [
        f"// Auto-generated from zzz.nanoka.cc (version {VERSION}). Do not edit by hand.",
        "// 스크립트: scripts/nanoka/generate_353.py",
        "// Lv.60·승급 5·코어 강화 6 기준. HP·공격력·방어력은 버림, 코어 강화의 고정 보너스(HP/공격력/치명타 등)를 포함한다.",
        "import type { BaseStats } from '../types';",
        "",
        "export const CHARACTER_BASE_STATS: Record<string, Partial<BaseStats>> = {",
    ]
    for slug in sorted(chars):
        s = raw60(chars[slug])
        lines.append(f"  '{slug}': {{ hp: {s['hp']}, atk: {s['atk']}, def: {s['def']}, impact: {s['impact']}, "
                     f"critRate: {s['critRate']}, critDmg: {s['critDmg']}, anomalyMastery: {s['anomalyMastery']}, "
                     f"anomalyProficiency: {s['anomalyProficiency']}, penRate: {s['penRate']}, "
                     f"energyRegen: {s['energyRegen']}, sheerDmg: {s['sheerDmg']}, impulsePower: {s['impulsePower']} }},")
    lines.append("};")
    lines.append("")
    (OUT / "characterBaseStats.ts").write_text("\n".join(lines))


def gen_skills(chars):
    lines = [
        f"// Auto-generated from zzz.nanoka.cc (version {VERSION}). Do not edit by hand.",
        "// 스킬 계수(%) = main / 100 + (growth / 100) × (스킬 레벨 - 1). main·growth는 Nanoka 원본 값.",
        "// 레벨 기본 최대 12. 돌파 3에서 +2, 돌파 5에서 +2(최대 16).",
        "export type SkillCategory = 'basic' | 'dodge' | 'special' | 'chain' | 'assist';",
        "export const SKILL_CATEGORY_LABELS: Record<SkillCategory, string> = {",
        "  basic: '일반 공격', dodge: '회피/대시', special: '특수 스킬', chain: '연계/궁극기', assist: '지원 스킬',",
        "};",
        "export interface CharacterSkillEntry {",
        "  id: string;",
        "  name: string;",
        "  category: SkillCategory;",
        "  /** 스킬 묶음 이름(예: 일반 공격: 볼트 속공) */",
        "  skillName: string;",
        "  /** Lv.1 기준 계수(%p) */",
        "  main: number;",
        "  /** 레벨당 증가(%p) */",
        "  growth: number;",
        "  stunRatio: number;",
        "  stunGrowth: number;",
        "  infusion: number;",
        "}",
        "export const CHARACTER_SKILLS: Record<string, CharacterSkillEntry[]> = {",
    ]
    total = 0
    missing = []
    for slug in sorted(chars):
        c = chars[slug]
        entries = []
        for cat in CATS:
            for group in c["skill"][cat]["description"]:
                if "param" not in group:
                    continue
                group_name = group.get("name", "")
                for p in group["param"]:
                    pd = p.get("param")
                    if not isinstance(pd, dict) or not pd:
                        continue
                    desc = p.get("desc", "")
                    if "Prop:1001" not in desc:
                        continue
                    for sid, pv in pd.items():
                        if not isinstance(pv, dict):
                            continue
                        main = pv.get("main")
                        if not isinstance(main, (int, float)) or main <= 0:
                            continue
                        entries.append({
                            "id": f"{cat}:{sid}:{p.get('name', '')}",
                            "name": p.get("name", "피해 배율"),
                            "category": cat,
                            "skillName": group_name,
                            "main": round(main, 2),
                            "growth": round(pv.get("growth", 0), 2),
                            "stunRatio": round(pv.get("stun_ratio", 0), 2),
                            "stunGrowth": round(pv.get("stun_ratio_growth", 0), 2),
                            "infusion": round(pv.get("attribute_infliction", 0), 2),
                        })
        # 같은 id가 중복되면 첫 항목만 남긴다.
        seen = set()
        unique = []
        for e in entries:
            if e["id"] in seen:
                continue
            seen.add(e["id"])
            unique.append(e)
        if not unique:
            missing.append(slug)
        total += len(unique)
        lines.append(f"  '{slug}': [")
        for e in unique:
            lines.append("    " + js(e) + ",")
        lines.append("  ],")
    lines.append("};")
    lines.append("")
    lines.append(f"export const CHARACTER_SKILL_ENTRY_COUNT = {total};")
    lines.append("")
    (OUT / "characterSkills.ts").write_text("\n".join(lines))
    assert not missing, missing
    return total


def gen_stages():
    files = sorted((SNAP / "ko/boss").glob("*.json"), key=lambda f: int(f.stem))
    assert len(files) == 57, len(files)
    seasons = []
    total = 0
    for idx, f in enumerate(files, start=1):
        b = json.load(open(f))
        stages = []
        # 융합/레플리카 모드는 Nanoka에서 별도 모드의 stage_num=1로 오지만,
        # 시트처럼 일반 1~3 다음의 4번 스테이지로 번호를 매기고 정렬한다.
        normal_count = sum(len(mode["zone"]) for mode in b["modes"] if mode.get("zone_type") != 1002)
        for mode in b["modes"]:
            ztype = mode.get("zone_type")
            for zid, z in mode["zone"].items():
                room = list(z["layer_room"].values())[0]
                mons = list(room["monster_list"].items())
                mons.sort(key=lambda kv: (kv[1].get("name", "") == "", kv[0]))
                mkey, mon = mons[0]
                st = mon.get("stats") or {}
                el = mon.get("element") or {}
                hp_raw = st.get("hp", 0)
                hp = math.floor(hp_raw * (15.8 if ztype == 1002 else 8.74))
                if idx == 47 and ztype == 1002:
                    hp += 1  # 시트 시즌 47 표기값(536,542,546)과 맞춤
                note = ""
                if len(mons) > 1:
                    note = f"스테이지에 몬스터 {len(mons)}개(중복 placeholder) → HP가 같은 1개만 사용"
                if not mon.get("name") or str(z.get("name", "")).startswith("OfficialName_") or str(mon.get("name", "")).startswith("BriefName_"):
                    note = (note + " / " if note else "") + "이름 미공개(스탯 있음)"
                stages.append({
                    "id": str(zid),
                    "bossId": int(b["id"]),
                    "bossFileId": int(f.stem),
                    "season": idx,
                    "stage": normal_count + 1 if ztype == 1002 else int(z.get("stage_num", len(stages) + 1)),
                    "mode": "융합" if ztype == 1002 else "일반",
                    "zoneType": int(ztype) if ztype is not None else 0,
                    "name": clean(z.get("name", "")),
                    "level": int(z.get("monster_level", 70)),
                    "hpRaw": round(hp_raw, 6),
                    "hp": hp,
                    "defense": round(st.get("defence", 0), 4),
                    "attack": round(st.get("attack", 0), 4),
                    "stun": round(st.get("stun", 0), 2),
                    "attributeInfliction": round(st.get("attribute_infliction", 0), 4),
                    "weakness": [ELEMENTS[k] for k, v in el.items() if v == 1],
                    "resistance": [ELEMENTS[k] for k, v in el.items() if v == -1],
                    "layerBuffs": [{"id": str(k), "title": clean(v.get("title", "")), "desc": clean(v.get("desc", ""))}
                                   for k, v in (z.get("layer_buff") or {}).items()],
                    "selectableBuffs": [{"id": str(k), "title": clean(v.get("title", "")), "desc": clean(v.get("desc", ""))}
                                        for k, v in (z.get("selectable_buff") or {}).items()],
                    "sRankGoal": z.get("s_rank_goal", 0),
                    "aRankGoal": z.get("a_rank_goal", 0),
                    "bRankGoal": z.get("b_rank_goal", 0),
                    "monsterKey": str(mkey),
                    "monsterName": clean(mon.get("name", "")),
                    "note": note,
                })
        stages.sort(key=lambda st: st["stage"])
        total += len(stages)
        seasons.append({"season": idx, "name": "시련", "bossId": int(b["id"]), "stages": stages})
    lines = [
        f"// Auto-generated from zzz.nanoka.cc (version {VERSION}). Do not edit by hand.",
        "// 스크립트: scripts/nanoka/generate_353.py",
        "// 강습 보스 57시즌 / 스테이지 186개. HP = floor(stats.hp × 8.74), 최종(융합) 모드 = floor(stats.hp × 15.8).",
        "// 시즌 42~56 융합/레플리카 스테이지는 일반 1~3 다음의 4번으로 번호를 매긴다.",
        "// 시즌 47 융합 스테이지는 시트 표기와 맞추기 위해 +1 (536,542,546).",
        "export type AssaultElement = '물리' | '불' | '얼음' | '전기' | '에테르' | '바람';",
        "export interface AssaultBuff { id: string; title: string; desc: string; }",
        "export interface AssaultStage {",
        "  id: string;",
        "  bossId: number;",
        "  bossFileId: number;",
        "  season: number;",
        "  stage: number;",
        "  mode: '일반' | '융합';",
        "  zoneType: number;",
        "  name: string;",
        "  level: number;",
        "  hpRaw: number;",
        "  /** 시트 표기용 강습 HP */",
        "  hp: number;",
        "  defense: number;",
        "  attack: number;",
        "  stun: number;",
        "  attributeInfliction: number;",
        "  weakness: AssaultElement[];",
        "  resistance: AssaultElement[];",
        "  layerBuffs: AssaultBuff[];",
        "  selectableBuffs: AssaultBuff[];",
        "  sRankGoal: number;",
        "  aRankGoal: number;",
        "  bRankGoal: number;",
        "  monsterKey: string;",
        "  monsterName: string;",
        "  note: string;",
        "}",
        "export interface AssaultSeason { season: number; name: string; bossId: number; stages: AssaultStage[]; }",
        f"export const ASSAULT_STAGE_SEASONS: AssaultSeason[] = {json.dumps(seasons, ensure_ascii=False, indent=1)};",
        "",
        "export const ASSAULT_STAGES: AssaultStage[] = ASSAULT_STAGE_SEASONS.flatMap((s) => s.stages);",
        "",
        "export function assaultStageById(id: string): AssaultStage | undefined {",
        "  return ASSAULT_STAGES.find((s) => s.id === id);",
        "}",
        "",
    ]
    (OUT / "assaultStages.ts").write_text("\n".join(lines))
    return total, len(seasons)


def main():
    chars = load_chars()
    gen_base_stats(chars)
    nskills = gen_skills(chars)
    nstages, nseasons = gen_stages()
    print(f"characters: {len(chars)}, skill entries: {nskills}, seasons: {nseasons}, stages: {nstages}")


if __name__ == "__main__":
    main()
