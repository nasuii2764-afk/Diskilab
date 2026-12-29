#!/usr/bin/env python3
"""Read-only full recheck of generated 3.5.3 data against the Nanoka snapshot.

Usage: python3 scripts/nanoka/verify_353.py [SNAPSHOT_DIR]
Default snapshot dir: /tmp/n353. Exit code 1 if any mismatch is found.
"""
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SNAP = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/n353")
DATA = ROOT / "src/lib/data"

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

errors: list[str] = []


def fail(message: str) -> None:
    if len(errors) < 40:
        errors.append(message)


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


def expected_skills(c):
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
                if "Prop:1001" not in p.get("desc", ""):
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
    seen = set()
    unique = []
    for entry in entries:
        if entry["id"] in seen:
            continue
        seen.add(entry["id"])
        unique.append(entry)
    return unique


def parse_base_stats():
    text = (DATA / "characterBaseStats.ts").read_text(encoding="utf-8")
    out = {}
    for line in text.splitlines():
        m = re.match(r"\s+'([^']+)': \{ (.*) \},$", line)
        if not m:
            continue
        values = {}
        for part in m.group(2).split(", "):
            key, value = part.split(": ", 1)
            values[key] = float(value) if "." in value else int(value)
        out[m.group(1)] = values
    return out


def parse_skills():
    text = (DATA / "characterSkills.ts").read_text(encoding="utf-8")
    out = {}
    for m in re.finditer(r"^  '([^']+)': \[\n(.*?)\n  \],$", text, re.M | re.S):
        entries = []
        for line in m.group(2).splitlines():
            line = line.strip()
            if not line:
                continue
            entries.append(json.loads(line.rstrip(",")))
        out[m.group(1)] = entries
    count_match = re.search(r"CHARACTER_SKILL_ENTRY_COUNT = (\d+);", text)
    return out, int(count_match.group(1)) if count_match else -1


def parse_stages():
    text = (DATA / "assaultStages.ts").read_text(encoding="utf-8")
    m = re.search(
        r"export const ASSAULT_STAGE_SEASONS: AssaultSeason\[\] = (\[.*?\]);\n\nexport const ASSAULT_STAGES",
        text,
        re.S,
    )
    if not m:
        raise SystemExit("ASSAULT_STAGE_SEASONS JSON block not found")
    return json.loads(m.group(1))


def expected_stages():
    seasons = []
    for idx, f in enumerate(sorted((SNAP / "ko/boss").glob("*.json"), key=lambda p: int(p.stem)), start=1):
        b = json.load(open(f, encoding="utf-8"))
        stages = []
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
                    hp += 1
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
        seasons.append({"season": idx, "name": "시련", "bossId": int(b["id"]), "stages": stages})
    return seasons


def main():
    files = sorted((SNAP / "ko/character").glob("*.json"))
    chars = {}
    for f in files:
        c = json.load(open(f, encoding="utf-8"))
        slug = ID_TO_SLUG.get(str(c["id"]))
        if not slug:
            fail(f"unmapped character id {c['id']} ({c.get('name')})")
            continue
        chars[slug] = c
    if len(chars) != 67:
        fail(f"snapshot character count {len(chars)} != 67")

    base = parse_base_stats()
    if set(base) != set(chars):
        fail(f"base stat keys differ: missing={sorted(set(chars) - set(base))} extra={sorted(set(base) - set(chars))}")
    base_fields = 0
    for slug, c in sorted(chars.items()):
        expected = raw60(c)
        actual = base.get(slug, {})
        for key, value in expected.items():
            base_fields += 1
            if actual.get(key) != value:
                fail(f"base {slug}.{key}: generated={actual.get(key)!r} snapshot={value!r}")

    skills, declared_count = parse_skills()
    if set(skills) != set(chars):
        fail(f"skill keys differ: missing={sorted(set(chars) - set(skills))} extra={sorted(set(skills) - set(chars))}")
    total_skills = 0
    for slug, c in sorted(chars.items()):
        expected = expected_skills(c)
        actual = skills.get(slug, [])
        total_skills += len(actual)
        if actual != expected:
            fail(f"skills {slug}: generated {len(actual)} entries, snapshot {len(expected)} entries or field values differ")
    if declared_count != total_skills:
        fail(f"CHARACTER_SKILL_ENTRY_COUNT={declared_count} but parsed {total_skills}")
    for cat in CATS:
        if not any(any(e["category"] == cat for e in entries) for entries in skills.values()):
            fail(f"no skill entries for category {cat}")
    for slug, entries in skills.items():
        if not entries:
            fail(f"character without skill entries: {slug}")

    generated_seasons = parse_stages()
    expected_seasons = expected_stages()
    if generated_seasons != expected_seasons:
        fail("assault stage seasons differ from snapshot")
    gen_stages = [s for season in generated_seasons for s in season["stages"]]
    exp_stages = [s for season in expected_seasons for s in season["stages"]]
    if len(generated_seasons) != 57:
        fail(f"season count {len(generated_seasons)} != 57")
    if len(gen_stages) != 186:
        fail(f"stage count {len(gen_stages)} != 186")
    if len({s["id"] for s in gen_stages}) != len(gen_stages):
        fail("duplicate stage ids")
    if len({s["bossId"] for s in generated_seasons}) != 57:
        fail("duplicate season boss ids")
    stage_fields = 0
    for i, (g, e) in enumerate(zip(gen_stages, exp_stages)):
        for key in e:
            stage_fields += 1
            if g.get(key) != e[key]:
                fail(f"stage {i} id={e['id']} field {key} differs")
    for season in generated_seasons:
        if not season["stages"]:
            fail(f"season {season['season']} has no stages")
        if sorted(s["stage"] for s in season["stages"]) != list(range(1, len(season["stages"]) + 1)):
            fail(f"season {season['season']} stage numbers are not contiguous from 1")
    if any(s["mode"] not in ("일반", "융합") for s in gen_stages):
        fail("unknown stage mode")
    fusion = [s for s in gen_stages if s["mode"] == "융합"]
    placeholder = [s for s in gen_stages if "이름 미공개" in s["note"]]
    multi_monster = [s for s in gen_stages if "몬스터" in s["note"]]
    missing_hp = [s["id"] for s in gen_stages if s["hp"] <= 0 or s["hpRaw"] <= 0]
    if missing_hp:
        fail(f"stages with non-positive HP: {missing_hp}")
    missing_def = [s["id"] for s in gen_stages if s["defense"] <= 0]
    if missing_def:
        fail(f"stages with non-positive defense: {missing_def}")
    for s in gen_stages:
        if s["hp"] != math.floor(s["hpRaw"] * (15.8 if s["zoneType"] == 1002 else 8.74)) + (1 if s["season"] == 47 and s["zoneType"] == 1002 else 0):
            fail(f"HP rule mismatch: {s['id']} hp={s['hp']} hpRaw={s['hpRaw']} zoneType={s['zoneType']}")
            break

    print(f"snapshot characters: {len(chars)}")
    print(f"base stat fields checked: {base_fields}")
    print(f"skill entries checked: {total_skills} (declared {declared_count})")
    print(f"skill categories present: {', '.join(CATS)}")
    print(f"seasons checked: {len(generated_seasons)}")
    print(f"stages checked: {len(gen_stages)} (fusion {len(fusion)}, placeholder-name {len(placeholder)}, multi-monster {len(multi_monster)})")
    print(f"stage fields checked: {stage_fields}")
    print(f"mismatches: {len(errors)}")
    for message in errors:
        print("  -", message)
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
