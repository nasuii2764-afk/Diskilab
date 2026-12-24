// Nanoka 3.5.2+21242081 W-엔진 패시브(재련 1~5) 자동 생성 데이터.
// 스탯이 아닌 메커니즘은 notes로만 안내한다.

export interface PassiveStatEntry {
  stat: string;
  value: number;
  elements?: string[];
}

export interface PassiveModEntry {
  mod: string;
  value: number;
  elements?: string[];
}

export interface PassiveEffectBundle {
  always: PassiveStatEntry[];
  conditional: PassiveStatEntry[];
  modsAlways: PassiveModEntry[];
  modsConditional: PassiveModEntry[];
}

export interface EnginePassiveData {
  name: string;
  talent: string;
  ranks: PassiveEffectBundle[];
}

export const ENGINE_PASSIVES: Record<string, EnginePassiveData> = {
  "12001": {
    "name": "[Lunar] Pleniluna",
    "talent": "Full Moon",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12002": {
    "name": "[Lunar] Decrescent",
    "talent": "Waning Moon",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 17.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 22.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 25
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12003": {
    "name": "[Lunar] Noviluna",
    "talent": "New Moon",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12004": {
    "name": "[Reverb] Mark I",
    "talent": "Changing Tides",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 9
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 11
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 12
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12005": {
    "name": "[Reverb] Mark II",
    "talent": "Roaring Waves",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyMastery",
            "value": 10
          },
          {
            "stat": "anomalyProficiency",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyMastery",
            "value": 12
          },
          {
            "stat": "anomalyProficiency",
            "value": 12
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyMastery",
            "value": 13
          },
          {
            "stat": "anomalyProficiency",
            "value": 13
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyMastery",
            "value": 15
          },
          {
            "stat": "anomalyProficiency",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyMastery",
            "value": 16
          },
          {
            "stat": "anomalyProficiency",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12006": {
    "name": "[Reverb] Mark III",
    "talent": "Booming Sound",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 9
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 11
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 12
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12007": {
    "name": "[Vortex] Revolver",
    "talent": "Undercurrent",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 11.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 13
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 14.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12008": {
    "name": "[Vortex] Arrow",
    "talent": "Tsunami",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 9
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 11
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 12
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12009": {
    "name": "[Vortex] Hatchet",
    "talent": "Riptide",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 9
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 11
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 12
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 13
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12010": {
    "name": "[Magnetic Storm] Alpha",
    "talent": "Disordered Current",
    "ranks": [
      {
        "always": [
          {
            "stat": "anomalyMastery",
            "value": 25
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyMastery",
            "value": 28
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyMastery",
            "value": 32
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyMastery",
            "value": 36
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyMastery",
            "value": 40
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12011": {
    "name": "[Magnetic Storm] Bravo",
    "talent": "High-Voltage Surge",
    "ranks": [
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 25
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 28
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 32
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 36
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 40
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12012": {
    "name": "[Magnetic Storm] Charlie",
    "talent": "Charge Overload",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12013": {
    "name": "[Identity] Base",
    "talent": "Sinking Strike",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "defPct",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "defPct",
            "value": 23
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "defPct",
            "value": 26
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "defPct",
            "value": 29
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "defPct",
            "value": 32
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12014": {
    "name": "[Identity] Inflection",
    "talent": "Dazzle",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12015": {
    "name": "[Cinder] Cobalt",
    "talent": "Dim Flame",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 7.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 8.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 9.3
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 10.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 11.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "12016": {
    "name": "[Lunar] Semiluna",
    "talent": "Crescent Moon",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13001": {
    "name": "Street Superstar",
    "talent": "Flaming Bars",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13002": {
    "name": "Slice of Time",
    "talent": "Say Cheese",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13003": {
    "name": "Rainforest Gourmet",
    "talent": "Dinner's Ready!",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 25
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 28
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 32
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 36
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 40
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13004": {
    "name": "Starlight Engine",
    "talent": "Knight's Combo",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 12
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 13.8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 15.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 17.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 19.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13005": {
    "name": "Steam Oven",
    "talent": "Thick Broth",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 18.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 20.8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 23.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 25.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13006": {
    "name": "Precious Fossilized Core",
    "talent": "Behemoth Hunter",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 11.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 13
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 14.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13007": {
    "name": "Original Transmorpher",
    "talent": "Starlight Knight Flying Kick",
    "ranks": [
      {
        "always": [
          {
            "stat": "hpPct",
            "value": 8
          }
        ],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "hpPct",
            "value": 9
          }
        ],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 11.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "hpPct",
            "value": 10
          }
        ],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 13
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "hpPct",
            "value": 11
          }
        ],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 14.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "hpPct",
            "value": 12.5
          }
        ],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13008": {
    "name": "Weeping Gemini",
    "talent": "Lingering Cries",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 120
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 136
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 152
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 168
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 192
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13009": {
    "name": "Electro-Lip Gloss",
    "talent": "Kiss of Death",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 10
          },
          {
            "stat": "dmgPct",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 11.5
          },
          {
            "stat": "dmgPct",
            "value": 17.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 13
          },
          {
            "stat": "dmgPct",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 14.5
          },
          {
            "stat": "dmgPct",
            "value": 22.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 16
          },
          {
            "stat": "dmgPct",
            "value": 25
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13010": {
    "name": "Bunny Band",
    "talent": "Pet the Bunny",
    "ranks": [
      {
        "always": [
          {
            "stat": "hpPct",
            "value": 8
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "hpPct",
            "value": 9.2
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 11.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "hpPct",
            "value": 10.4
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 13
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "hpPct",
            "value": 11.6
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 14.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "hpPct",
            "value": 12.8
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13011": {
    "name": "Spring Embrace",
    "talent": "Hot Spring Soup",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 11.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 13
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 14.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13012": {
    "name": "Puzzle Sphere",
    "talent": "Ingenious Craft",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 18.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 20.8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 23.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 25.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13013": {
    "name": "Gilded Blossom",
    "talent": "Extraordinary Anti-Theft Measures",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 6.9
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 7.8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 8.7
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 9.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13014": {
    "name": "Radiowave Journey",
    "talent": "Easy Strides",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13015": {
    "name": "Marcato Desire",
    "talent": "Get Everyone Fired Up",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 6.9
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 7.8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 8.7
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 9.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13016": {
    "name": "Reel Projector",
    "talent": "Flash Engraving",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13017": {
    "name": "Catty Luck",
    "talent": "Lucky Pawpad",
    "ranks": [
      {
        "always": [
          {
            "stat": "defPct",
            "value": 8
          }
        ],
        "conditional": [
          {
            "stat": "defPct",
            "value": 8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "defPct",
            "value": 9
          }
        ],
        "conditional": [
          {
            "stat": "defPct",
            "value": 9
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "defPct",
            "value": 10
          }
        ],
        "conditional": [
          {
            "stat": "defPct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "defPct",
            "value": 11
          }
        ],
        "conditional": [
          {
            "stat": "defPct",
            "value": 11
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "defPct",
            "value": 12
          }
        ],
        "conditional": [
          {
            "stat": "defPct",
            "value": 12
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13018": {
    "name": "Boisterous Echoes",
    "talent": "Resounding Drum",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 11.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 13.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 16.7
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 18.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13019": {
    "name": "Cauldron of Clarity",
    "talent": "Summoning Arcanum",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 12
          },
          {
            "stat": "critRate",
            "value": 6.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 13.8
          },
          {
            "stat": "critRate",
            "value": 7.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 15.6
          },
          {
            "stat": "critRate",
            "value": 8.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 17.4
          },
          {
            "stat": "critRate",
            "value": 9.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 19.2
          },
          {
            "stat": "critRate",
            "value": 10.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13020": {
    "name": "The Simmering Pot",
    "talent": "Red Chili Oil Hot Pot",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 7.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 8.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 9.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 10.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 11.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13021": {
    "name": "Bloodmarrow Coffer",
    "talent": "Moment of Unsealing",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13022": {
    "name": "Candlelit Scheme",
    "talent": "Moment of Fright",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 9.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 10.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 11.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 12.8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13024": {
    "name": "Perfect Audience",
    "talent": "Ribbons & Revelry",
    "ranks": [
      {
        "always": [
          {
            "stat": "dmgPct",
            "value": 18
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "dmgPct",
            "value": 20.7
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 5.8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "dmgPct",
            "value": 23.4
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 6.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "dmgPct",
            "value": 26.1
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 7.3
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "dmgPct",
            "value": 28.8
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13101": {
    "name": "Demara Battery Mark II",
    "talent": "In a Flash of Light",
    "ranks": [
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 15,
            "elements": [
              "전기"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 18
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 17.5,
            "elements": [
              "전기"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 20.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 20,
            "elements": [
              "전기"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 23
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 22,
            "elements": [
              "전기"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 25
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 24,
            "elements": [
              "전기"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 27.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13103": {
    "name": "The Vault",
    "talent": "Money-Lover",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.5,
            "elements": [
              "에테르"
            ]
          },
          {
            "stat": "dmgPct",
            "value": 15,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.58,
            "elements": [
              "에테르"
            ]
          },
          {
            "stat": "dmgPct",
            "value": 15,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.65,
            "elements": [
              "에테르"
            ]
          },
          {
            "stat": "dmgPct",
            "value": 15,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.72,
            "elements": [
              "에테르"
            ]
          },
          {
            "stat": "dmgPct",
            "value": 15,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.8,
            "elements": [
              "에테르"
            ]
          },
          {
            "stat": "dmgPct",
            "value": 15,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13106": {
    "name": "Housekeeper",
    "talent": "Safe Household Saw",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.45
          },
          {
            "stat": "elementDmg",
            "value": 45,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.52
          },
          {
            "stat": "elementDmg",
            "value": 52.5,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.58
          },
          {
            "stat": "elementDmg",
            "value": 60,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.65
          },
          {
            "stat": "elementDmg",
            "value": 66,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.72
          },
          {
            "stat": "elementDmg",
            "value": 72,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13108": {
    "name": "Starlight Engine Replica",
    "talent": "Knight Beam: Change",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 36,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 41,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 46.5,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 52,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 57.5,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13111": {
    "name": "Drill Rig - Red Axis",
    "talent": "Hell's Generator",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13112": {
    "name": "Big Cylinder",
    "talent": "Ten Ton Top",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13113": {
    "name": "Bashful Demon",
    "talent": "Visage of Greed",
    "ranks": [
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 15,
            "elements": [
              "얼음"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 17.5,
            "elements": [
              "얼음"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 9.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 20,
            "elements": [
              "얼음"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 10.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 22,
            "elements": [
              "얼음"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 11.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 24,
            "elements": [
              "얼음"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 12.8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13115": {
    "name": "Kaboom the Cannon",
    "talent": "Stampede Accident",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 11.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 12.8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 14.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13127": {
    "name": "Peacekeeper - Specialized",
    "talent": "Standard Blocking Technique",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.46
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.52
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.58
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.64
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13128": {
    "name": "Roaring Ride",
    "talent": "Collision Potential",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 40
          },
          {
            "stat": "atkPct",
            "value": 8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 46
          },
          {
            "stat": "atkPct",
            "value": 9.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 52
          },
          {
            "stat": "atkPct",
            "value": 10.4
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 58
          },
          {
            "stat": "atkPct",
            "value": 11.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 64
          },
          {
            "stat": "atkPct",
            "value": 12.8
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13135": {
    "name": "Box Cutter",
    "talent": "Watch Your Fingers",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 15,
            "elements": [
              "물리"
            ]
          },
          {
            "stat": "dazePct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 17.3,
            "elements": [
              "물리"
            ]
          },
          {
            "stat": "dazePct",
            "value": 11.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 19.5,
            "elements": [
              "물리"
            ]
          },
          {
            "stat": "dazePct",
            "value": 13
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 21.8,
            "elements": [
              "물리"
            ]
          },
          {
            "stat": "dazePct",
            "value": 14.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 24,
            "elements": [
              "물리"
            ]
          },
          {
            "stat": "dazePct",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13142": {
    "name": "Tremor Trigram Vessel",
    "talent": "Meridian Mapping",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "13144": {
    "name": "Grill O'Wisp",
    "talent": "Caged Fire",
    "ranks": [
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 15,
            "elements": [
              "불"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "critRate",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 17.25,
            "elements": [
              "불"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "critRate",
            "value": 17.25
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 19.5,
            "elements": [
              "불"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "critRate",
            "value": 19.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 21.75,
            "elements": [
              "불"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "critRate",
            "value": 21.75
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 24,
            "elements": [
              "불"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "critRate",
            "value": 24
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14001": {
    "name": "Cannon Rotor",
    "talent": "Oversized Barrel",
    "ranks": [
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 7.5
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 8.6
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 9.7
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 10.8
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 12
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14002": {
    "name": "Unfettered Game Ball",
    "talent": "Game Start!",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 12
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 13.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 15.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 17.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14003": {
    "name": "Six Shooter",
    "talent": "Fire!",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14102": {
    "name": "Steel Cushion",
    "talent": "Metal Cat Claws",
    "ranks": [
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 20,
            "elements": [
              "물리"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 25
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 25,
            "elements": [
              "물리"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 31.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 30,
            "elements": [
              "물리"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 38
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 35,
            "elements": [
              "물리"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 44
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 40,
            "elements": [
              "물리"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 50
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14104": {
    "name": "The Brimstone",
    "talent": "Scorching Breath",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 28
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 35.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 41.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 48
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 56
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14105": {
    "name": "Kraken's Cradle",
    "talent": "Heartfelt Caress",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 23
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 26
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 29
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 32
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14107": {
    "name": "Tusks of Fury",
    "talent": "Invincible Rider",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 12
          },
          {
            "stat": "dmgPct",
            "value": 18
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 15
          },
          {
            "stat": "dmgPct",
            "value": 22.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 18
          },
          {
            "stat": "dmgPct",
            "value": 27
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 21
          },
          {
            "stat": "dmgPct",
            "value": 31.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 24
          },
          {
            "stat": "dmgPct",
            "value": 36
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14109": {
    "name": "Hailstorm Shrine",
    "talent": "Frost-Stained Star",
    "ranks": [
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 50
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 40,
            "elements": [
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 57
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 46,
            "elements": [
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 65
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 52,
            "elements": [
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 72
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 58,
            "elements": [
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 80
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 64,
            "elements": [
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14110": {
    "name": "Hellfire Gears",
    "talent": "Passionate Construction",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.6
          },
          {
            "stat": "impactPct",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.75
          },
          {
            "stat": "impactPct",
            "value": 25
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.9
          },
          {
            "stat": "impactPct",
            "value": 30
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 1.05
          },
          {
            "stat": "impactPct",
            "value": 35
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 1.2
          },
          {
            "stat": "impactPct",
            "value": 40
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14114": {
    "name": "The Restrained",
    "talent": "Binding Chains",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14116": {
    "name": "Blazing Laurel",
    "talent": "Flowing Flame",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 25
          },
          {
            "stat": "critDmg",
            "value": 30,
            "elements": [
              "불",
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 28.75
          },
          {
            "stat": "critDmg",
            "value": 34.4,
            "elements": [
              "불",
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 32.5
          },
          {
            "stat": "critDmg",
            "value": 39,
            "elements": [
              "불",
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 36.25
          },
          {
            "stat": "critDmg",
            "value": 43.4,
            "elements": [
              "불",
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 40
          },
          {
            "stat": "critDmg",
            "value": 48,
            "elements": [
              "불",
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14117": {
    "name": "Flamemaker Shaker",
    "talent": "Fuel on the Rocks",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.6
          },
          {
            "stat": "dmgPct",
            "value": 35
          },
          {
            "stat": "anomalyProficiency",
            "value": 50
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.75
          },
          {
            "stat": "dmgPct",
            "value": 44
          },
          {
            "stat": "anomalyProficiency",
            "value": 50
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.9
          },
          {
            "stat": "dmgPct",
            "value": 52
          },
          {
            "stat": "anomalyProficiency",
            "value": 50
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 1.05
          },
          {
            "stat": "dmgPct",
            "value": 61
          },
          {
            "stat": "anomalyProficiency",
            "value": 50
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 1.2
          },
          {
            "stat": "dmgPct",
            "value": 70
          },
          {
            "stat": "anomalyProficiency",
            "value": 50
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14118": {
    "name": "Fusion Compiler",
    "talent": "Data Flood",
    "ranks": [
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 12
          }
        ],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 75
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 15
          }
        ],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 93
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 18
          }
        ],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 111
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 21
          }
        ],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 129
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 24
          }
        ],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 150
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14119": {
    "name": "Deep Sea Visitor",
    "talent": "Lord of Seas",
    "ranks": [
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 25,
            "elements": [
              "얼음"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "critRate",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 31.5,
            "elements": [
              "얼음"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "critRate",
            "value": 12.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 38,
            "elements": [
              "얼음"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "critRate",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 44.5,
            "elements": [
              "얼음"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "critRate",
            "value": 17.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 50,
            "elements": [
              "얼음"
            ]
          }
        ],
        "conditional": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14120": {
    "name": "Zanshin Herb Case",
    "talent": "Growth Through Adversity",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 10
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 40,
            "elements": [
              "전기"
            ]
          },
          {
            "stat": "critRate",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 11.5
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 46,
            "elements": [
              "전기"
            ]
          },
          {
            "stat": "critRate",
            "value": 11.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 13
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 52,
            "elements": [
              "전기"
            ]
          },
          {
            "stat": "critRate",
            "value": 13
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 14.5
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 58,
            "elements": [
              "전기"
            ]
          },
          {
            "stat": "critRate",
            "value": 14.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 16
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 64,
            "elements": [
              "전기"
            ]
          },
          {
            "stat": "critRate",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14121": {
    "name": "Weeping Cradle",
    "talent": "Punishment",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.75
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.9
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 1.05
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 1.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14122": {
    "name": "Timeweaver",
    "talent": "Time-Devouring Stratagem",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 75
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 85
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 95
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 105
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 115
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14124": {
    "name": "Riot Suppressor Mark VI",
    "talent": "Security Patrol",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 15
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 18.8
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 22.6
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 26.4
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 30
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14125": {
    "name": "Ice-Jade Teapot",
    "talent": "Ringing Melody",
    "ranks": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14126": {
    "name": "Sharpened Stinger",
    "talent": "Indulge in the Hunt",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 36,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 45,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 54,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 63,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 72,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14129": {
    "name": "Myriad Eclipse",
    "talent": "False Personas",
    "ranks": [
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 45
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 25
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 51.75
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 28.75
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 58.5
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 32.5
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 65.25
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 36.25
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 72
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 40
          }
        ]
      }
    ]
  },
  "14130": {
    "name": "Bellicose Blaze",
    "talent": "Flame-Devouring Choir",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 30
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 23
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 34.4
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 26
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 39
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 29
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 43.4
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 32
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 48
          }
        ]
      }
    ]
  },
  "14131": {
    "name": "Elegant Vanity",
    "talent": "Untold Beauty",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 23
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 26
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 29
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 32
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14132": {
    "name": "Heartstring Nocturne",
    "talent": "String & Melody",
    "ranks": [
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 50
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 25,
            "elements": [
              "불"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 57.5
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 29,
            "elements": [
              "불"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 65
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 33,
            "elements": [
              "불"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 72.5
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 37,
            "elements": [
              "불"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 80
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 40,
            "elements": [
              "불"
            ]
          }
        ]
      }
    ]
  },
  "14133": {
    "name": "Flight of Fancy",
    "talent": "Silver Spiked Feathers",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 120
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 138
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 156
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 174
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 192
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14134": {
    "name": "Half-Sugar Bunny",
    "talent": "Fragile Sweetness",
    "ranks": [
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 0.46
          },
          {
            "stat": "hpPct",
            "value": 10
          },
          {
            "stat": "atkPct",
            "value": 10
          }
        ],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 30
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 0.53
          },
          {
            "stat": "hpPct",
            "value": 11.5
          },
          {
            "stat": "atkPct",
            "value": 11.5
          }
        ],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 34.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 0.6
          },
          {
            "stat": "hpPct",
            "value": 13
          },
          {
            "stat": "atkPct",
            "value": 13
          }
        ],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 39
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 0.67
          },
          {
            "stat": "hpPct",
            "value": 14.5
          },
          {
            "stat": "atkPct",
            "value": 14.5
          }
        ],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 43.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 0.74
          },
          {
            "stat": "hpPct",
            "value": 16
          },
          {
            "stat": "atkPct",
            "value": 16
          }
        ],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 48
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14136": {
    "name": "Spectral Gaze",
    "talent": "Wind Seeker",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 12
          },
          {
            "stat": "impactPct",
            "value": 8
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 25
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 13.8
          },
          {
            "stat": "impactPct",
            "value": 9.2
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 28.75
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 15.6
          },
          {
            "stat": "impactPct",
            "value": 10.4
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 32.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 17.4
          },
          {
            "stat": "impactPct",
            "value": 11.6
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 36.25
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactPct",
            "value": 19.2
          },
          {
            "stat": "impactPct",
            "value": 12.8
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 40
          }
        ]
      }
    ]
  },
  "14137": {
    "name": "Qingming Birdcage",
    "talent": "Cloud Flow",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 16,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 23
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 18.4,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 26
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 20.8,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 29
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 23.2,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 32
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 25.6,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14138": {
    "name": "Severed Innocence",
    "talent": "Tranquil Blossom",
    "ranks": [
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 30
          }
        ],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 30
          },
          {
            "stat": "elementDmg",
            "value": 20,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 34.5
          }
        ],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 34.5
          },
          {
            "stat": "elementDmg",
            "value": 23,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 39
          }
        ],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 39
          },
          {
            "stat": "elementDmg",
            "value": 26,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 43.5
          }
        ],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 43.5
          },
          {
            "stat": "elementDmg",
            "value": 29,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 48
          }
        ],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 48
          },
          {
            "stat": "elementDmg",
            "value": 32,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14139": {
    "name": "Roaring Fur-nace",
    "talent": "Tiger Spirit Rising",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 23
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 26
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 29
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 32
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14140": {
    "name": "Practiced Perfection",
    "talent": "Gift of Stardust",
    "ranks": [
      {
        "always": [
          {
            "stat": "anomalyMastery",
            "value": 60
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 40,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyMastery",
            "value": 69
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 46,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyMastery",
            "value": 78
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 52,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyMastery",
            "value": 87
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 58,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyMastery",
            "value": 96
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 64,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14141": {
    "name": "Metanukimorphosis",
    "talent": "Exquisitely Ingenious",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyMastery",
            "value": 30
          },
          {
            "stat": "anomalyProficiency",
            "value": 60
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyMastery",
            "value": 34
          },
          {
            "stat": "anomalyProficiency",
            "value": 69
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyMastery",
            "value": 39
          },
          {
            "stat": "anomalyProficiency",
            "value": 78
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyMastery",
            "value": 43
          },
          {
            "stat": "anomalyProficiency",
            "value": 87
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyMastery",
            "value": 48
          },
          {
            "stat": "anomalyProficiency",
            "value": 96
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14143": {
    "name": "Cloudcleave Radiance",
    "talent": "Jade Soul, Frozen Heart",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 25
          },
          {
            "stat": "dmgPct",
            "value": 25
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 20,
            "elements": [
              "물리"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 28.7
          },
          {
            "stat": "dmgPct",
            "value": 28.7
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 22,
            "elements": [
              "물리"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 32.5
          },
          {
            "stat": "dmgPct",
            "value": 32.5
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 24,
            "elements": [
              "물리"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 36.2
          },
          {
            "stat": "dmgPct",
            "value": 36.2
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 26,
            "elements": [
              "물리"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 40
          },
          {
            "stat": "dmgPct",
            "value": 40
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 28,
            "elements": [
              "물리"
            ]
          }
        ]
      }
    ]
  },
  "14145": {
    "name": "Dreamlit Hearth",
    "talent": "Moontide Epic",
    "ranks": [
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 0.4
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 25
          },
          {
            "stat": "hpPct",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 0.46
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 28.8
          },
          {
            "stat": "hpPct",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 0.52
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 32.5
          },
          {
            "stat": "hpPct",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 0.58
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 36.3
          },
          {
            "stat": "hpPct",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 0.64
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 40
          },
          {
            "stat": "hpPct",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14146": {
    "name": "Cordis Germina",
    "talent": "Sprouting Core",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 15
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 25,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 20
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 17
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 29,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 23
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 19
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 33,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 26
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 21
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 37,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 29
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 23
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 40,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 32
          }
        ]
      }
    ]
  },
  "14147": {
    "name": "Wrathful Vajra",
    "talent": "Purging Karmic Fire",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 23
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 26
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 29
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 32
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14148": {
    "name": "Yesterday Calls",
    "talent": "24/7",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 1.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 1.7
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 1.9
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 2.1
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 2.3
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14149": {
    "name": "Thoughtbop",
    "talent": "Decibel Monologue",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.6
          },
          {
            "stat": "dmgPct",
            "value": 25,
            "elements": [
              "물리"
            ]
          },
          {
            "stat": "atkPct",
            "value": 10,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.69
          },
          {
            "stat": "dmgPct",
            "value": 28.6,
            "elements": [
              "물리"
            ]
          },
          {
            "stat": "atkPct",
            "value": 10,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.78
          },
          {
            "stat": "dmgPct",
            "value": 32.2,
            "elements": [
              "물리"
            ]
          },
          {
            "stat": "atkPct",
            "value": 10,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.87
          },
          {
            "stat": "dmgPct",
            "value": 35.8,
            "elements": [
              "물리"
            ]
          },
          {
            "stat": "atkPct",
            "value": 10,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.96
          },
          {
            "stat": "dmgPct",
            "value": 40,
            "elements": [
              "물리"
            ]
          },
          {
            "stat": "atkPct",
            "value": 10,
            "elements": [
              "물리"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14150": {
    "name": "Angel in the Shell",
    "talent": "Energetic Strike",
    "ranks": [
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 90
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 20,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "anomalyDmgMultPct",
            "value": 10,
            "elements": [
              "에테르"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 103
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 20,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "anomalyDmgMultPct",
            "value": 11.5,
            "elements": [
              "에테르"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 117
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 20,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "anomalyDmgMultPct",
            "value": 13,
            "elements": [
              "에테르"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 130
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 20,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "anomalyDmgMultPct",
            "value": 14.5,
            "elements": [
              "에테르"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 144
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 20,
            "elements": [
              "에테르"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "anomalyDmgMultPct",
            "value": 16,
            "elements": [
              "에테르"
            ]
          }
        ]
      }
    ]
  },
  "14151": {
    "name": "Neon Fantasies",
    "talent": "Disco Demon",
    "ranks": [
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 90
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 30
          },
          {
            "stat": "anomalyProficiency",
            "value": 60
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 103
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 34
          },
          {
            "stat": "anomalyProficiency",
            "value": 69
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 117
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 39
          },
          {
            "stat": "anomalyProficiency",
            "value": 78
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 130
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 42
          },
          {
            "stat": "anomalyProficiency",
            "value": 87
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 145
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 48
          },
          {
            "stat": "anomalyProficiency",
            "value": 96
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14152": {
    "name": "Serpentine Seeker",
    "talent": "Bioengineered Venom",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 25
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 28
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 28.8
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 31.5
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 32.5
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 35
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 36.3
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 38.5
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 40
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 42
          }
        ]
      }
    ]
  },
  "14153": {
    "name": "Starlight Rider Faceplate",
    "talent": "Knight's Morale",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 23
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 26
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 29
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 32
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14154": {
    "name": "Frostfall Sickle",
    "talent": "Terminating Verdict",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 40,
            "elements": [
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 46,
            "elements": [
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 52,
            "elements": [
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 58,
            "elements": [
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 64,
            "elements": [
              "얼음"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14155": {
    "name": "Sol Exuvia",
    "talent": "Eclipse Effect",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 16,
            "elements": [
              "에테르"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 17.5,
            "elements": [
              "에테르"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 19,
            "elements": [
              "에테르"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 20.5,
            "elements": [
              "에테르"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 22,
            "elements": [
              "에테르"
            ]
          }
        ]
      }
    ]
  },
  "14156": {
    "name": "Joyau Dore",
    "talent": "Flawless Etiquette",
    "ranks": [
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 70
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 14
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 80
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 90
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 18
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 100
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 110
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 22
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14157": {
    "name": "Chief Sidekick",
    "talent": "The Genius's Follower",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactFlat",
            "value": 30
          },
          {
            "stat": "energyFlat",
            "value": 0.4
          },
          {
            "stat": "dmgPct",
            "value": 25
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 15,
            "elements": [
              "불"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactFlat",
            "value": 33
          },
          {
            "stat": "energyFlat",
            "value": 0.46
          },
          {
            "stat": "dmgPct",
            "value": 28.8
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 17.2,
            "elements": [
              "불"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactFlat",
            "value": 36
          },
          {
            "stat": "energyFlat",
            "value": 0.52
          },
          {
            "stat": "dmgPct",
            "value": 32.6
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 19.5,
            "elements": [
              "불"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactFlat",
            "value": 39
          },
          {
            "stat": "energyFlat",
            "value": 0.58
          },
          {
            "stat": "dmgPct",
            "value": 36.2
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 21.7,
            "elements": [
              "불"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "impactFlat",
            "value": 42
          },
          {
            "stat": "energyFlat",
            "value": 0.64
          },
          {
            "stat": "dmgPct",
            "value": 40
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 24,
            "elements": [
              "불"
            ]
          }
        ]
      }
    ]
  },
  "14158": {
    "name": "Ode of Resurrected Wings",
    "talent": "Paradise Lost",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 96
          },
          {
            "stat": "dmgPct",
            "value": 30
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 105
          },
          {
            "stat": "dmgPct",
            "value": 34.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 115
          },
          {
            "stat": "dmgPct",
            "value": 39
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 125
          },
          {
            "stat": "dmgPct",
            "value": 43.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 135
          },
          {
            "stat": "dmgPct",
            "value": 48
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14159": {
    "name": "Knight's Extolment",
    "talent": "Knight's Rite",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 32
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 20,
            "elements": [
              "얼음"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 36.8
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 23,
            "elements": [
              "얼음"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 41.6
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 26,
            "elements": [
              "얼음"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 46.4
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 29,
            "elements": [
              "얼음"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 51.2
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 32,
            "elements": [
              "얼음"
            ]
          }
        ]
      }
    ]
  },
  "14160": {
    "name": "Dragonfire Mirage",
    "talent": "Scorching Breath",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 20,
            "elements": [
              "불"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 22
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 23,
            "elements": [
              "불"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 24
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 26,
            "elements": [
              "불"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 26
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 29,
            "elements": [
              "불"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 28
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 32,
            "elements": [
              "불"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14161": {
    "name": "Crimson Thirst",
    "talent": "Bloodthirst",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 25
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 15,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 27.5
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 17.5,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 30
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 20,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 32.5
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 22.5,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 35
          }
        ],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 25,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14162": {
    "name": "Crimson Moon Casket",
    "talent": "Sleepless Eternal Night",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 24
          }
        ],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 16
          },
          {
            "stat": "dmgPct",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 15,
            "elements": [
              "바람"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 26
          }
        ],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 18.4
          },
          {
            "stat": "dmgPct",
            "value": 23
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 17.3,
            "elements": [
              "바람"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 28
          }
        ],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 20.8
          },
          {
            "stat": "dmgPct",
            "value": 26
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 19.5,
            "elements": [
              "바람"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 30
          }
        ],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 23.2
          },
          {
            "stat": "dmgPct",
            "value": 29
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 21.8,
            "elements": [
              "바람"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 32
          }
        ],
        "conditional": [
          {
            "stat": "dazePct",
            "value": 25.6
          },
          {
            "stat": "dmgPct",
            "value": 32
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 24,
            "elements": [
              "바람"
            ]
          }
        ]
      }
    ]
  },
  "14163": {
    "name": "Incarcerating Grip",
    "talent": "Evil Caught Within",
    "ranks": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 15,
            "elements": [
              "바람"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 23
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 11.5
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 17.3,
            "elements": [
              "바람"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 26
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 13
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 19.5,
            "elements": [
              "바람"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 29
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 14.5
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 21.8,
            "elements": [
              "바람"
            ]
          }
        ]
      },
      {
        "always": [
          {
            "stat": "critRate",
            "value": 32
          }
        ],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 16
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 24,
            "elements": [
              "바람"
            ]
          }
        ]
      }
    ]
  },
  "14164": {
    "name": "Plume of Rebirth",
    "talent": "Hatching Day",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 90
          },
          {
            "stat": "elementDmg",
            "value": 40,
            "elements": [
              "불"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 99
          },
          {
            "stat": "elementDmg",
            "value": 44,
            "elements": [
              "불"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 108
          },
          {
            "stat": "elementDmg",
            "value": 48,
            "elements": [
              "불"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 117
          },
          {
            "stat": "elementDmg",
            "value": 52,
            "elements": [
              "불"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 126
          },
          {
            "stat": "elementDmg",
            "value": 56,
            "elements": [
              "불"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14165": {
    "name": "Requiem Araneae",
    "talent": "A Thousand Silken Threads",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 90,
            "elements": [
              "전기"
            ]
          },
          {
            "stat": "dmgPct",
            "value": 35,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 15,
            "elements": [
              "전기"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 105,
            "elements": [
              "전기"
            ]
          },
          {
            "stat": "dmgPct",
            "value": 40.3,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 17,
            "elements": [
              "전기"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 117,
            "elements": [
              "전기"
            ]
          },
          {
            "stat": "dmgPct",
            "value": 45.5,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 20,
            "elements": [
              "전기"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 132,
            "elements": [
              "전기"
            ]
          },
          {
            "stat": "dmgPct",
            "value": 50.8,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 22,
            "elements": [
              "전기"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 144,
            "elements": [
              "전기"
            ]
          },
          {
            "stat": "dmgPct",
            "value": 56,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 24,
            "elements": [
              "전기"
            ]
          }
        ]
      }
    ]
  },
  "14166": {
    "name": "Iridescent Starsong",
    "talent": "Grand Nocturne",
    "ranks": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 17
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 19.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 22
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 24.6
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 27.2
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14167": {
    "name": "Lost Pearl of the Ocean's Heart",
    "talent": "Dreamlit Glow",
    "ranks": [
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 1
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 28,
            "elements": [
              "바람"
            ]
          },
          {
            "stat": "critDmg",
            "value": 10,
            "elements": [
              "바람"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 1
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 32,
            "elements": [
              "바람"
            ]
          },
          {
            "stat": "critDmg",
            "value": 11.5,
            "elements": [
              "바람"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 1
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 36,
            "elements": [
              "바람"
            ]
          },
          {
            "stat": "critDmg",
            "value": 13,
            "elements": [
              "바람"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 1
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 40,
            "elements": [
              "바람"
            ]
          },
          {
            "stat": "critDmg",
            "value": 14.5,
            "elements": [
              "바람"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "energyFlat",
            "value": 1
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 44,
            "elements": [
              "바람"
            ]
          },
          {
            "stat": "critDmg",
            "value": 16,
            "elements": [
              "바람"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "14169": {
    "name": "휴기 전용 W-엔진 (가칭)",
    "talent": "Weapon_TalentTitle_14169",
    "ranks": [
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 40
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 40
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 40
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 40
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 40
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  }
};
