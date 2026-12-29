// Nanoka 3.5.3+21449960 캐릭터 핵심 패시브·추가 능력·돌파 자체 효과 자동 생성 데이터.
// core[0]은 효과 없음, core[1..6]은 패시브 2~7레벨(앱 coreLevel 1~6)이다.
import type { PassiveEffectBundle } from './enginePassives';

export interface CharacterPassiveData {
  core: PassiveEffectBundle[];
  additional: PassiveEffectBundle;
  mindscapes: PassiveEffectBundle[];
}

export const CHARACTER_PASSIVES: Record<string, CharacterPassiveData> = {
  "anby": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 12
          }
        ],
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "nekomata": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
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
            "stat": "dmgPct",
            "value": 40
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
            "value": 45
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
            "stat": "dmgPct",
            "value": 55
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
            "value": 60
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 16,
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
            "stat": "energyPct",
            "value": 25
          }
        ],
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
        "conditional": [
          {
            "stat": "critRate",
            "value": 14
          }
        ],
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
        "conditional": [
          {
            "stat": "critDmg",
            "value": 54
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "nicole": {
    "core": [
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
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 25
          }
        ]
      },
      {
        "always": [],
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
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 34
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 36
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 38
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 40
          }
        ]
      }
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "elementDmg",
          "value": 25
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 15
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "soldier-11": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "elementDmg",
          "value": 32.5,
          "elements": [
            "불"
          ]
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
      },
      {
        "always": [],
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
      }
    ]
  },
  "idhari": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 58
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
            "value": 66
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
            "value": 74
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
            "value": 82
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
            "value": 90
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
            "value": 100
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "critDmg",
          "value": 30
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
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
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "hpPct",
            "value": 5
          }
        ],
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
  "corin": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "dmgPct",
          "value": 35
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "resShredPct",
            "value": 10,
            "elements": [
              "물리"
            ]
          }
        ]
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
  "caesar": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkFlat",
            "value": 135
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkFlat",
            "value": 240
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkFlat",
            "value": 400
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkFlat",
            "value": 650
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkFlat",
            "value": 900
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkFlat",
            "value": 1000
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": [
        {
          "mod": "receivedIncreasePct",
          "value": 25
        }
      ]
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resShredPct",
            "value": 15
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 10
          },
          {
            "stat": "atkFlat",
            "value": 500
          }
        ],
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
        "conditional": [
          {
            "stat": "critRate",
            "value": 30
          },
          {
            "stat": "critDmg",
            "value": 60
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "billy": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 29.1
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
            "value": 33.3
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
            "value": 37.5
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
            "stat": "dmgPct",
            "value": 45.8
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
            "value": 50
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 30
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "miyabi": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": [
        {
          "mod": "resIgnorePct",
          "value": 30,
          "elements": [
            "얼음"
          ]
        }
      ]
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 36
          }
        ]
      },
      {
        "always": [],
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
  "koleda": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "anton": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
  "ben": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "critRate",
          "value": 16
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "soukaku": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "elementDmg",
          "value": 20,
          "elements": [
            "얼음"
          ]
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "resShredPct",
            "value": 10,
            "elements": [
              "얼음"
            ]
          }
        ]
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
  "lycaon": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": [
        {
          "mod": "stunDmgPct",
          "value": 35
        }
      ]
    },
    "mindscapes": [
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "receivedIncreasePct",
            "value": 50
          }
        ]
      }
    ]
  },
  "lucy": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "conditional": [
          {
            "stat": "critDmg",
            "value": 10
          }
        ],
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
  "lighter": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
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
            "stat": "impactPct",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "elementDmg",
          "value": 25,
          "elements": [
            "불"
          ]
        },
        {
          "stat": "elementDmg",
          "value": 25,
          "elements": [
            "얼음"
          ]
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 25
          }
        ]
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
  "burnice": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "penRate",
            "value": 20
          }
        ],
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
  "grace": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "resShredPct",
            "value": 8.5,
            "elements": [
              "전기"
            ]
          }
        ]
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
  "ellen": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "elementDmg",
          "value": 30,
          "elements": [
            "얼음"
          ]
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "conditional": [
          {
            "stat": "penRate",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "harumasa": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "dmgPct",
          "value": 40
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 15,
            "elements": [
              "전기"
            ]
          }
        ]
      }
    ]
  },
  "rina": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "elementDmg",
          "value": 10,
          "elements": [
            "전기"
          ]
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "conditional": [
          {
            "stat": "energyFlat",
            "value": 0.5
          }
        ],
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
      }
    ]
  },
  "yanagi": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 11.6,
            "elements": [
              "전기"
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
            "value": 13.3,
            "elements": [
              "전기"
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
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 16.6,
            "elements": [
              "전기"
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
            "value": 18.3,
            "elements": [
              "전기"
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
            "value": 20,
            "elements": [
              "전기"
            ]
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 80
          }
        ],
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
        "conditional": [
          {
            "stat": "penRate",
            "value": 16
          }
        ],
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
  "zhu-yuan": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 23.3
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
            "value": 26.6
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
            "stat": "dmgPct",
            "value": 33.3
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
            "value": 36.6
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
            "value": 40
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "critRate",
          "value": 30
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 25,
            "elements": [
              "에테르"
            ]
          }
        ]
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
  "qingyi": {
    "core": [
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
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 48
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 54
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 60
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 68
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 74
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 80
          }
        ]
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 15
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 28
          }
        ]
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
        "modsConditional": [
          {
            "mod": "resShredPct",
            "value": 20
          }
        ]
      }
    ]
  },
  "jane": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [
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
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 15
          }
        ]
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
        "modsConditional": [
          {
            "mod": "anomalyDmgMultPct",
            "value": 18
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 20
          },
          {
            "stat": "critDmg",
            "value": 40
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "seth": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 62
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
            "value": 75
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
            "value": 85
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
            "value": 90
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
            "value": 95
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
            "value": 100
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "piper": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "dmgPct",
          "value": 18
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "hugo": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 12
          },
          {
            "stat": "critDmg",
            "value": 25
          },
          {
            "stat": "atkFlat",
            "value": 900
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
            "value": 12
          },
          {
            "stat": "critDmg",
            "value": 25
          },
          {
            "stat": "atkFlat",
            "value": 900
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
            "value": 12
          },
          {
            "stat": "critDmg",
            "value": 25
          },
          {
            "stat": "atkFlat",
            "value": 900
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
            "value": 12
          },
          {
            "stat": "critDmg",
            "value": 25
          },
          {
            "stat": "atkFlat",
            "value": 900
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
            "value": 12
          },
          {
            "stat": "critDmg",
            "value": 25
          },
          {
            "stat": "atkFlat",
            "value": 900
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
            "value": 12
          },
          {
            "stat": "critDmg",
            "value": 25
          },
          {
            "stat": "atkFlat",
            "value": 900
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 12,
            "elements": [
              "얼음"
            ]
          }
        ]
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
  "orphie": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [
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
              "불"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 20
          }
        ],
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
        "conditional": [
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
  "astra": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 80
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "evelyn": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 14.6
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
            "stat": "critRate",
            "value": 18.8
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
            "value": 25
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 12
          }
        ]
      },
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 15
          }
        ],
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
        "conditional": [
          {
            "stat": "critDmg",
            "value": 40
          }
        ],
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
  "vivian": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": [
        {
          "mod": "anomalyDmgMultPct",
          "value": 12
        }
      ]
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "anomalyDmgMultPct",
            "value": 16
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 15
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "elementDmg",
            "value": 40,
            "elements": [
              "에테르"
            ]
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "zhao": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "hpPct",
            "value": 5
          },
          {
            "stat": "atkFlat",
            "value": 250
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "hpPct",
            "value": 5
          },
          {
            "stat": "atkFlat",
            "value": 400
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "hpPct",
            "value": 5
          },
          {
            "stat": "atkFlat",
            "value": 550
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "hpPct",
            "value": 5
          },
          {
            "stat": "atkFlat",
            "value": 700
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "hpPct",
            "value": 5
          },
          {
            "stat": "atkFlat",
            "value": 850
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "hpPct",
            "value": 5
          },
          {
            "stat": "atkFlat",
            "value": 1000
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 15
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkPct",
            "value": 20
          }
        ],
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
  "pulchra": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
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
        "modsConditional": [
          {
            "mod": "receivedIncreasePct",
            "value": 30
          }
        ]
      }
    ]
  },
  "trigger": {
    "core": [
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
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 22.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 25
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 27.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 30
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 32.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 35
          }
        ]
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 20
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 24
          }
        ],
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
  "yixuan": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "dmgPct",
            "value": 35
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "dmgPct",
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
            "stat": "dmgPct",
            "value": 45
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "dmgPct",
            "value": 50
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "dmgPct",
            "value": 55
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "dmgPct",
            "value": 60
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "critDmg",
          "value": 40
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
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
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 15,
            "elements": [
              "에테르"
            ]
          }
        ]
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
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "zero-anby": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 12,
            "elements": [
              "전기"
            ]
          }
        ]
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
  "jufufu": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 50
          },
          {
            "stat": "impactFlat",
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
            "stat": "critDmg",
            "value": 50
          },
          {
            "stat": "impactFlat",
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
            "stat": "critDmg",
            "value": 50
          },
          {
            "stat": "impactFlat",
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
            "stat": "critDmg",
            "value": 50
          },
          {
            "stat": "impactFlat",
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
            "stat": "critDmg",
            "value": 50
          },
          {
            "stat": "impactFlat",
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
            "stat": "critDmg",
            "value": 50
          },
          {
            "stat": "impactFlat",
            "value": 50
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 12
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 35
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 22
          }
        ],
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
        "conditional": [
          {
            "stat": "critDmg",
            "value": 35
          }
        ],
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
  "alice": {
    "core": [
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
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 180
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 180
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 180
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 180
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 180
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 180
          }
        ]
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 20
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "anomalyDmgMultPct",
            "value": 15
          }
        ]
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
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 10,
            "elements": [
              "물리"
            ]
          }
        ]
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
  "yuzuha": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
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
        "modsConditional": [
          {
            "mod": "disorderDmgMultPct",
            "value": 315
          }
        ]
      }
    ]
  },
  "pan-yinhu": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 10
          }
        ],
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "ye-shining": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 17.5
          },
          {
            "stat": "dmgPct",
            "value": 12.5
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
            "stat": "critRate",
            "value": 22.5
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
            "stat": "critRate",
            "value": 25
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
            "stat": "critRate",
            "value": 27.5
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
            "stat": "critRate",
            "value": 30
          },
          {
            "stat": "dmgPct",
            "value": 25
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 10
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
  "manato": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 11.7,
            "elements": [
              "불"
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
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 13.3,
            "elements": [
              "불"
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
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 15,
            "elements": [
              "불"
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
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 16.7,
            "elements": [
              "불"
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
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 18.3,
            "elements": [
              "불"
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
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 20,
            "elements": [
              "불"
            ]
          },
          {
            "stat": "critRate",
            "value": 10
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 8,
            "elements": [
              "불"
            ]
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "hpPct",
            "value": 8
          }
        ],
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
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 15,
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
  "lucia": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "hpPct",
            "value": 5
          },
          {
            "stat": "dmgPct",
            "value": 11.7
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "hpPct",
            "value": 5
          },
          {
            "stat": "dmgPct",
            "value": 13.3
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "hpPct",
            "value": 5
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
            "stat": "hpPct",
            "value": 5
          },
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
            "stat": "hpPct",
            "value": 5
          },
          {
            "stat": "dmgPct",
            "value": 18.3
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "hpPct",
            "value": 5
          },
          {
            "stat": "dmgPct",
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "seed": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 20
          }
        ]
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
        "always": [
          {
            "stat": "critDmg",
            "value": 50
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "ban-yak": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 21,
            "elements": [
              "불"
            ]
          },
          {
            "stat": "critDmg",
            "value": 21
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
              "불"
            ]
          },
          {
            "stat": "critDmg",
            "value": 24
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
            "value": 27,
            "elements": [
              "불"
            ]
          },
          {
            "stat": "critDmg",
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
            "stat": "elementDmg",
            "value": 30,
            "elements": [
              "불"
            ]
          },
          {
            "stat": "critDmg",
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
            "stat": "elementDmg",
            "value": 33,
            "elements": [
              "불"
            ]
          },
          {
            "stat": "critDmg",
            "value": 33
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
            "value": 36,
            "elements": [
              "불"
            ]
          },
          {
            "stat": "critDmg",
            "value": 36
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "elementDmg",
          "value": 15,
          "elements": [
            "불"
          ]
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resShredPct",
            "value": 10,
            "elements": [
              "불"
            ]
          }
        ]
      },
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
            "stat": "critDmg",
            "value": 15
          }
        ],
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
        "conditional": [
          {
            "stat": "elementDmg",
            "value": 24,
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
  "dialyn": {
    "core": [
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
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 17.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 20
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 22.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 25
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 27.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 30
          }
        ]
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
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
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 20
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "atkFlat",
            "value": 500
          }
        ],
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
  "suna": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": [
        {
          "mod": "stunDmgPct",
          "value": 30
        }
      ]
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 21
          }
        ]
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
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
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
  "aria": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 52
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
            "value": 60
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
            "value": 67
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
            "value": 75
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
            "value": 82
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
            "value": 90
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 16
          }
        ]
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
  "nangong-wu": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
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
            "value": 15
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
            "value": 17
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
            "value": 19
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
            "value": 21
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
            "value": 23
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 120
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
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": [
        {
          "mod": "stunDmgPct",
          "value": 30
        }
      ]
    },
    "mindscapes": [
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
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 40
          }
        ],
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
  "sicia": {
    "core": [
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
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 3.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 4
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 4.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 5
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 5.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 6
          }
        ]
      }
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "critDmg",
          "value": 50
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 2.4
          },
          {
            "mod": "resIgnorePct",
            "value": 5,
            "elements": [
              "전기"
            ]
          }
        ]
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "starlight-billy": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critDmg",
            "value": 53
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
            "stat": "critDmg",
            "value": 68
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
            "stat": "critDmg",
            "value": 83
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
            "value": 90
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 18,
            "elements": [
              "물리"
            ]
          }
        ]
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
  "promia": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": [
        {
          "mod": "defShredPct",
          "value": 40
        }
      ]
    },
    "mindscapes": [
      {
        "always": [],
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
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 15
          }
        ]
      }
    ]
  },
  "pyrois": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "energyPct",
            "value": 15
          },
          {
            "stat": "dmgPct",
            "value": 23.4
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
            "value": 15
          },
          {
            "stat": "dmgPct",
            "value": 26.8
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
            "value": 15
          },
          {
            "stat": "dmgPct",
            "value": 30.2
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
            "value": 15
          },
          {
            "stat": "dmgPct",
            "value": 33.6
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
            "value": 15
          },
          {
            "stat": "dmgPct",
            "value": 37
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
            "value": 15
          },
          {
            "stat": "dmgPct",
            "value": 40
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "critDmg",
          "value": 40
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [
          {
            "stat": "critRate",
            "value": 8
          }
        ],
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
  "belina": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "dazePct",
          "value": 30
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 20
          }
        ]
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
        "conditional": [
          {
            "stat": "atkPct",
            "value": 15
          }
        ],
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
  "norma": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "atkFlat",
          "value": 870
        },
        {
          "stat": "dmgPct",
          "value": 20
        }
      ],
      "modsAlways": [],
      "modsConditional": [
        {
          "mod": "stunDmgPct",
          "value": 30
        }
      ]
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resShredPct",
            "value": 15
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 30
          }
        ]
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
  "remiel": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 15
          }
        ]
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
  "sigrid": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [
        {
          "stat": "atkFlat",
          "value": 120
        }
      ],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [
          {
            "stat": "atkPct",
            "value": 25
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "penRate",
            "value": 24
          }
        ],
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
  "sunbringer": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 12.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 25
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 12.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 28
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 14
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 31
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 15.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 34
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 17
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 37
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 18.5
          }
        ]
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
            "value": 40
          }
        ],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 20
          }
        ]
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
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
        "always": [
          {
            "stat": "dmgPct",
            "value": 10
          }
        ],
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
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 15
          }
        ]
      }
    ]
  },
  "claret": {
    "core": [
      {
        "always": [],
        "conditional": [],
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
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "critRate",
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
            "stat": "critRate",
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
            "stat": "critRate",
            "value": 27.5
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
            "value": 30
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 18,
            "elements": [
              "전기"
            ]
          }
        ]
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
  "roxy": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "stunDmgPct",
            "value": 30
          }
        ]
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
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 15,
            "elements": [
              "바람"
            ]
          }
        ]
      }
    ]
  },
  "severian": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 35
          },
          {
            "stat": "dmgPct",
            "value": 14.6
          }
        ],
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
        "always": [
          {
            "stat": "critDmg",
            "value": 40
          },
          {
            "stat": "dmgPct",
            "value": 16.7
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
            "stat": "critDmg",
            "value": 45
          },
          {
            "stat": "dmgPct",
            "value": 18.8
          }
        ],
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
        "always": [
          {
            "stat": "critDmg",
            "value": 50
          },
          {
            "stat": "dmgPct",
            "value": 20.8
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
            "stat": "critDmg",
            "value": 55
          },
          {
            "stat": "dmgPct",
            "value": 22.9
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 27.5
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "critDmg",
            "value": 60
          },
          {
            "stat": "dmgPct",
            "value": 25
          }
        ],
        "conditional": [
          {
            "stat": "dmgPct",
            "value": 30
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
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
        "always": [],
        "conditional": [
          {
            "stat": "penRate",
            "value": 20
          }
        ],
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
  "phoenix": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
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
            "stat": "anomalyProficiency",
            "value": 57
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
            "value": 71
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
            "stat": "anomalyProficiency",
            "value": 85
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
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
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 40
          }
        ]
      }
    ]
  },
  "kafka": {
    "core": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "anomalyProficiency",
            "value": 53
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
            "value": 60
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
            "value": 68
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
            "value": 75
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
            "value": 83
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
            "value": 90
          }
        ],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [
          {
            "mod": "disorderDmgMultPct",
            "value": 25
          }
        ],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
          {
            "stat": "anomalyProficiency",
            "value": 35
          },
          {
            "stat": "dmgPct",
            "value": 25
          }
        ],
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
  "robin": {
    "core": [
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
            "value": 20
          }
        ],
        "modsAlways": [],
        "modsConditional": []
      }
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "defShredPct",
            "value": 20
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": [
          {
            "mod": "resIgnorePct",
            "value": 15
          }
        ]
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [
          {
            "stat": "dmgPct",
            "value": 10
          }
        ],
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
  "secillia": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": [
        {
          "mod": "stunDmgPct",
          "value": 30
        }
      ]
    },
    "mindscapes": [
      {
        "always": [],
        "conditional": [],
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
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      },
      {
        "always": [],
        "conditional": [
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
  "hugie": {
    "core": [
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
    ],
    "additional": {
      "always": [],
      "conditional": [],
      "modsAlways": [],
      "modsConditional": []
    },
    "mindscapes": [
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
      },
      {
        "always": [],
        "conditional": [],
        "modsAlways": [],
        "modsConditional": []
      }
    ]
  },
};
