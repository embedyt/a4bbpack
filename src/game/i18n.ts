import { HudControlId, LanguageCode, TargetHuntZoneId } from './types';

export const SUPPORTED_LANGUAGES: ReadonlyArray<{
  code: LanguageCode;
  shortLabel: string;
  nativeName: string;
}> = [
  { code: 'uk', shortLabel: 'UK', nativeName: 'Українська' },
  { code: 'ru', shortLabel: 'RU', nativeName: 'Русский' },
  { code: 'en', shortLabel: 'EN', nativeName: 'English' },
  { code: 'pl', shortLabel: 'PL', nativeName: 'Polski' },
  { code: 'de', shortLabel: 'DE', nativeName: 'Deutsch' },
];

export const LANGUAGE_STORAGE_KEY = 'axon4_language';

export function mapLocaleTagToLanguage(raw: string | null | undefined): LanguageCode | null {
  if (!raw) return null;
  const parts = raw
    .trim()
    .split(/[-_]/)
    .filter(Boolean);
  if (parts.length === 0) return null;

  const langSub = parts[0].toLowerCase();
  if (langSub === 'uk') return 'uk';
  if (langSub === 'ru') return 'ru';
  if (langSub === 'pl') return 'pl';
  if (langSub === 'de') return 'de';
  if (langSub === 'en') return 'en';

  // Fallback to region subtag when language subtag is regional/minority (e.g. rue-UA, szl-PL, gsw-DE, fr-DE)
  for (let i = 1; i < parts.length; i++) {
    const sub = parts[i];
    if (sub.length !== 2) continue;
    const region = sub.toUpperCase();
    if (region === 'UA') return 'uk';
    if (region === 'RU' || region === 'BY' || region === 'KZ') return 'ru';
    if (region === 'PL') return 'pl';
    if (region === 'DE' || region === 'AT') return 'de';
    if (
      region === 'US' ||
      region === 'GB' ||
      region === 'CA' ||
      region === 'AU' ||
      region === 'NZ' ||
      region === 'IE'
    ) {
      return 'en';
    }
  }

  return null;
}

export function normalizeLanguageCode(raw: string | null | undefined): LanguageCode {
  return mapLocaleTagToLanguage(raw) ?? 'en';
}

export function detectSystemLocaleLanguage(
  localesOverride?: ReadonlyArray<string | null | undefined>
): LanguageCode {
  const candidates: Array<string | null | undefined> = [];
  if (localesOverride) {
    candidates.push(...localesOverride);
  } else {
    if (typeof navigator !== 'undefined') {
      if (Array.isArray(navigator.languages)) {
        candidates.push(...navigator.languages);
      }
      if (navigator.language) {
        candidates.push(navigator.language);
      }
    }
    try {
      const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
      if (intlLocale) candidates.push(intlLocale);
    } catch {
      // ignore Intl errors in restricted environments
    }
  }

  for (const tag of candidates) {
    const mapped = mapLocaleTagToLanguage(tag);
    if (mapped) return mapped;
  }
  return 'en';
}

export function detectInitialLanguage(): LanguageCode {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    const mappedSaved = mapLocaleTagToLanguage(saved);
    if (mappedSaved) return mappedSaved;
  } catch {
    // ignore storage restrictions
  }
  return detectSystemLocaleLanguage();
}

export interface TranslationBundle {
  loader: {
    shaders: string;
    audio: string;
    weaponsLevel: string;
    tacticalHud: string;
    ready: string;
  };
  title: {
    unitLabel: string;
    settings: string;
    subtitle: string;
    suppressed: string;
    unsuppressed: string;
    best: string;
    huntBest: string;
    endlessBest: string;
    modeStandard: string;
    modeStandardSub: string;
    modeTargetHunt: string;
    modeTargetHuntSub: string;
    modeEndless: string;
    modeEndlessSub: string;
    modeSandbox: string;
    modeSandboxSub: string;
    deployStandard: string;
    deployTargetHunt: string;
    deployEndless: string;
    deploySandbox: string;
    customizeWeapon: string;
    hintTouch: string;
    hintDesktop: string;
  };
  settings: {
    configTag: string;
    title: string;
    language: string;
    cameraSensitivity: string;
    slow: string;
    defaultSens: string;
    fast: string;
    aimAcceleration: string;
    linear: string;
    precision: string;
    flick: string;
    customizeHud: string;
    layoutShare: string;
    hudOverlays: string;
    hudOverlaysHint: string;
    visible: string;
    hidden: string;
    touchHud: string;
    topLeftFire: string;
    on: string;
    off: string;
    combatAudio: string;
    muted: string;
    active: string;
    graphicsLabel: string;
    gfxAuto: string;
    gfxEco: string;
    gfxBalanced: string;
    gfxUltra: string;
    done: string;
  };
  armory: {
    title: string;
    dragHintDesktop: string;
    dragHintMobile: string;
    platform: string;
    optic: string;
    muzzle: string;
    integralMuzzleTag: string;
    integralMuzzleNote: string;
    underbarrel: string;
    flashlight: string;
    damage: string;
    stoppingPower: string;
    powerHigh: string;
    powerMed: string;
    powerLow: string;
    magazine: string;
    roundsShort: string;
    recoilControl: string;
    mobility: string;
    acousticSignature: string;
    done: string;
    deployWithLoadout: string;
    chassis: {
      mk18Sub: string;
      mp7Sub: string;
      benelliSub: string;
      vykhlopLabel: string;
      vykhlopSub: string;
    };
    optics: {
      holo: string;
      red_dot: string;
      iron: string;
    };
    muzzles: {
      suppressor: string;
      compensator: string;
      brake: string;
    };
    underbarrels: {
      vertical_grip: string;
      angled_grip: string;
      laser: string;
    };
    lights: {
      high_lumen: string;
      strobe: string;
    };
  };
  status: {
    pausedSub: string;
    pausedTitle: string;
    resume: string;
    customizeLoadout: string;
    settings: string;
    restart: string;
    exitBriefing: string;
    endlessSub: string;
    huntVictorySub: string;
    victorySub: string;
    defeatSub: string;
    endlessTitle: string;
    huntVictoryTitle: string;
    victoryTitle: string;
    defeatTitle: string;
    sectorsCleared: string;
    sectorReached: string;
    sectorLabel: string;
    priorityTargetsEliminated: string;
    hostilesNeutralized: string;
    accuracy: string;
    headshots: string;
    operationTime: string;
    endlessScore: string;
    huntScore: string;
    missionScore: string;
    endlessBest: string;
    huntBest: string;
    bestScore: string;
    redeploy: string;
    retry: string;
    briefing: string;
  };
  hud: {
    sandbox: string;
    range: string;
    targets: string;
    sector: string;
    clr: string;
    hostiles: string;
    hvtShort: string;
    priorityTargets: string;
    huntExtraction: string;
    nextHvt: string;
    zoneLabel: string;
    zones: Record<TargetHuntZoneId, string>;
    ballisticTelemetry: string;
    awaitingShot: string;
    shieldDeflect: string;
    dps: string;
    lastTtk: string;
    hits: string;
    resetDummies: string;
    areaClear: string;
    sectorClearFallback: string;
    reloading: string;
    armorHp: string;
    crouch: string;
    stand: string;
    leanL: string;
    leanR: string;
    magazine: string;
    firing: string;
    holdFire: string;
    sprint: string;
    move: string;
    crch: string;
    rld: string;
    chk: string;
    inspectingMag: string;
    ads: string;
    fire: string;
    signalLost: string;
    extractionSecured: string;
    telemetryUploaded: string;
    signalDegrading: string;
    extractionConfirmed: string;
    airlockSealed: string;
    zoneHead: string;
    zoneBody: string;
  };
  hudEditor: {
    header: string;
    resetItem: string;
    sizeScale: string;
    opacity: string;
    encodedShareCode: string;
    copyCode: string;
    pasteCode: string;
    exportFile: string;
    importFile: string;
    pastePlaceholder: string;
    apply: string;
    resetDefault: string;
    saveLayout: string;
    dismiss: string;
    toastCopied: string;
    toastClipboardBlocked: string;
    toastExported: string;
    toastExportFail: string;
    toastFileReadFail: string;
    toastResetAll: string;
    controls: Record<HudControlId, string>;
  };
  engine: {
    sandboxBanner: string;
    endlessStart: string;
    targetHuntStart: string;
    standardStart: string;
    hvtEliminated: string;
    allHvtsEliminated: string;
    rangeReset: string;
    allTargetsDown: string;
    sectorClearCorridor: string;
    sectorReinforcements: string;
    areaClearExtraction: string;
    collectSuppliesSector: string;
    airlockSealingSector: string;
    medkitAcquired: string;
    medkitOptimal: string;
    ammoResupply: string;
    escalatingHostiles: string;
    vitalsCritical: string;
    extractionConfirmed: string;
  };
}

const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  en: {
    loader: {
      shaders: 'Compiling shaders & optical LUT...',
      audio: 'Preloading tactical acoustics...',
      weaponsLevel: 'Building armory & breach sector...',
      tacticalHud: 'Calibrating bodycam HUD...',
      ready: 'Feed ready',
    },
    title: {
      unitLabel: 'UNIT 07-BRAVO',
      settings: 'Settings',
      subtitle:
        'Night compound breach simulation with dynamic tactical lighting, destructible cover, positional combat acoustics, and customizable weapon platforms.',
      suppressed: 'Suppressed',
      unsuppressed: 'Unsuppressed',
      best: 'BEST',
      huntBest: 'CONTRACT BEST',
      endlessBest: 'ENDLESS BEST',
      modeStandard: 'Compound Breach',
      modeStandardSub: '3 Sectors · Extract',
      modeTargetHunt: 'Target Hunt',
      modeTargetHuntSub: '5 HVTs · Urban Streets',
      modeEndless: 'Endless Waves',
      modeEndlessSub: '4-7 Hostiles / Sector',
      modeSandbox: 'Sandbox',
      modeSandboxSub: 'Range · Dummies',
      deployStandard: 'Deploy Operation',
      deployTargetHunt: 'Deploy Contract',
      deployEndless: 'Deploy Endless',
      deploySandbox: 'Deploy Sandbox',
      customizeWeapon: 'Customize Weapon',
      hintTouch: 'Left Thumb Move/Sprint · Right Pad Aim · Tap Fire / ADS / Mag Check / Reload',
      hintDesktop:
        'WASD Move · Shift Sprint · Q/E Lean · C Crouch · F Light · V IR · T Mag Check · R Reload · H HUD · Esc Pause',
    },
    settings: {
      configTag: 'AXON-4 Configuration',
      title: 'Tactical Settings',
      language: 'Interface Language',
      cameraSensitivity: 'Camera Sensitivity',
      slow: 'Slow',
      defaultSens: 'Default',
      fast: 'Fast',
      aimAcceleration: 'Aim Acceleration',
      linear: 'Linear',
      precision: 'Precision',
      flick: 'Flick',
      customizeHud: 'Customize HUD',
      layoutShare: 'Layout · Share',
      hudOverlays: 'HUD Overlays',
      hudOverlaysHint: 'Toggle full immersion mode [H]',
      visible: 'Visible',
      hidden: 'Hidden',
      touchHud: 'Touch HUD',
      topLeftFire: 'Top-Left Fire',
      on: 'ON',
      off: 'OFF',
      combatAudio: 'Combat Audio [M]',
      muted: 'Muted',
      active: 'Active',
      graphicsLabel: 'Device Graphics & Thermal Mode',
      gfxAuto: 'Auto (Device Optimized)',
      gfxEco: 'Mobile Eco (60 FPS / Cool)',
      gfxBalanced: 'Balanced PBR',
      gfxUltra: 'Ultra Realism Shadows',
      done: 'Done',
    },
    armory: {
      title: 'Weapon Workbench',
      dragHintDesktop: 'Drag / Swipe to Rotate 360°',
      dragHintMobile: 'Swipe 360°',
      platform: 'Platform',
      optic: 'Optic Sight',
      muzzle: 'Muzzle & Acoustic Profile',
      integralMuzzleTag: 'INTEGRAL 12.7MM SUPPRESSOR',
      integralMuzzleNote: 'Built-in subsonic silencer — no separate muzzle attachment required.',
      underbarrel: 'Underbarrel',
      flashlight: 'Weapon Light Module',
      damage: 'Damage',
      stoppingPower: 'Stopping Power',
      powerHigh: 'High',
      powerMed: 'Med',
      powerLow: 'Low',
      magazine: 'Magazine',
      roundsShort: 'RDS',
      recoilControl: 'Recoil Control',
      mobility: 'Mobility',
      acousticSignature: 'Acoustic Signature',
      done: 'Done',
      deployWithLoadout: 'Deploy With Loadout',
      chassis: {
        mk18Sub: '5.56mm Balanced',
        mp7Sub: '900 RPM High Mobility',
        benelliSub: '12G Buckshot CQB',
        vykhlopLabel: 'VSSH Vykhlop',
        vykhlopSub: '12.7mm Heavy Sniper',
      },
      optics: { holo: 'Holographic', red_dot: 'Micro Red Dot', iron: 'Iron Sights' },
      muzzles: { suppressor: 'Suppressor', compensator: 'Compensator', brake: 'Tactical Brake' },
      underbarrels: {
        vertical_grip: 'Vertical Grip',
        angled_grip: 'Angled Grip',
        laser: 'PEQ-15 Laser',
      },
      lights: { high_lumen: 'High-Lumen Beam', strobe: 'Tactical Strobe' },
    },
    status: {
      pausedSub: 'Bodycam Feed Suspended',
      pausedTitle: 'Operation Paused',
      resume: 'Resume Operation',
      customizeLoadout: 'Customize Loadout',
      settings: 'Settings',
      restart: 'Restart Mission',
      exitBriefing: 'Exit to Briefing',
      endlessSub: 'Endless Sectors · Signal Lost',
      huntVictorySub: 'Priority Contract Fulfilled',
      victorySub: 'Extraction Complete',
      defeatSub: 'Bodycam Signal Lost',
      endlessTitle: 'Operation Ended',
      huntVictoryTitle: 'All Targets Neutralized',
      victoryTitle: 'Compound Secured',
      defeatTitle: 'Signal Terminated',
      sectorsCleared: 'Sectors Cleared',
      sectorReached: 'Sector Reached',
      sectorLabel: 'Sector',
      priorityTargetsEliminated: 'Priority Targets',
      hostilesNeutralized: 'Hostiles Neutralized',
      accuracy: 'Accuracy',
      headshots: 'Headshots',
      operationTime: 'Operation Time',
      endlessScore: 'Endless Score',
      huntScore: 'Contract Score',
      missionScore: 'Mission Score',
      endlessBest: 'Endless Best',
      huntBest: 'Contract Best',
      bestScore: 'Best Score',
      redeploy: 'Redeploy',
      retry: 'Retry Mission',
      briefing: 'Briefing',
    },
    hud: {
      sandbox: 'SANDBOX',
      range: 'RANGE',
      targets: 'TARGETS',
      sector: 'SECTOR',
      clr: 'CLR',
      hostiles: 'HOSTILES',
      hvtShort: 'HVT',
      priorityTargets: 'PRIORITY TARGETS',
      huntExtraction: 'ALL HVTS DOWN — PROCEED TO EXTRACTION',
      nextHvt: 'NEXT HVT',
      zoneLabel: 'ZONE',
      zones: {
        outer_yard: 'MAIN AVE · CHECKPOINT',
        warehouse_wing: 'WEST ALLEY · GARAGES',
        command_block: 'EAST PLAZA · SHOPS',
        extraction_zone: 'NORTH EVAC PERIMETER',
      },
      ballisticTelemetry: 'Ballistic Telemetry',
      awaitingShot: 'AWAITING SHOT',
      shieldDeflect: 'SHIELD DEFLECT',
      dps: 'DPS',
      lastTtk: 'Last TTK',
      hits: 'Hits',
      resetDummies: 'Reset Dummies [G]',
      areaClear: 'AREA CLEAR — PROCEED TO EXTRACTION',
      sectorClearFallback: 'SECTOR CLEAR — ENTER AIRLOCK CORRIDOR',
      reloading: 'RELOADING',
      armorHp: 'Armor / HP',
      crouch: 'CROUCH',
      stand: 'STAND',
      leanL: 'LEAN L',
      leanR: 'LEAN R',
      magazine: 'Magazine',
      firing: 'FIRING',
      holdFire: 'HOLD FIRE',
      sprint: 'SPRINT',
      move: 'MOVE',
      crch: 'CRCH',
      rld: 'RLD',
      chk: 'MAG',
      inspectingMag: 'MAG CHECK',
      ads: 'ADS',
      fire: 'FIRE',
      signalLost: 'BODYCAM SIGNAL LOST · TERMINATED',
      extractionSecured: 'EXTRACTION SECURED',
      telemetryUploaded: 'AXON-4 TELEMETRY UPLOADED',
      signalDegrading: 'SIGNAL DEGRADING...',
      extractionConfirmed: 'EXTRACTION CONFIRMED',
      airlockSealed: 'AIRLOCK SEALED · ENTERING SECTOR',
      zoneHead: 'HEAD',
      zoneBody: 'BODY',
    },
    hudEditor: {
      header: 'HUD Layout Editor · Drag Controls Anywhere',
      resetItem: 'Reset Item',
      sizeScale: 'Size / Scale',
      opacity: 'Opacity',
      encodedShareCode: 'Encoded HUD Share Code',
      copyCode: 'Copy Code',
      pasteCode: 'Paste Code',
      exportFile: 'Export .a4hud',
      importFile: 'Import .a4hud',
      pastePlaceholder: 'Paste AX4HUD:... code here',
      apply: 'Apply',
      resetDefault: 'Reset Default',
      saveLayout: 'Save Layout',
      dismiss: 'DISMISS',
      toastCopied: 'Encoded HUD code copied to clipboard.',
      toastClipboardBlocked: 'Clipboard write blocked. Long-press code block to copy.',
      toastExported: 'Exported layout to axon4-hud-layout.a4hud.',
      toastExportFail: 'Unable to export .a4hud file.',
      toastFileReadFail: 'Failed to read selected .a4hud file.',
      toastResetAll: 'All HUD controls reset to factory defaults.',
      controls: {
        fireZone: 'Fire Zone (Hold)',
        moveJoystick: 'Move Joystick',
        fireButton: 'Fire Button',
        adsButton: 'ADS Aim',
        reloadButton: 'Reload [RLD]',
        crouchButton: 'Crouch [CRCH]',
        leanLeftButton: 'Lean Left [Q]',
        leanRightButton: 'Lean Right [E]',
        utilityBar: 'Flashlight / IR',
        pauseButton: 'Pause / Menu',
        inspectButton: 'Check Mag [T]',
      },
    },
    engine: {
      sandboxBanner: 'SANDBOX RANGE · TEST WEAPONS & ATTACHMENTS',
      endlessStart: 'SECTOR 01 · ENDLESS ENGAGEMENT',
      targetHuntStart: 'PRIORITY CONTRACT · ELIMINATE 5 HVTs',
      standardStart: 'SECTOR 01 · BREACH AUTHORIZED',
      hvtEliminated: 'PRIORITY TARGET ELIMINATED',
      allHvtsEliminated: 'ALL HVTs NEUTRALIZED · EXTRACTION UNLOCKED',
      rangeReset: 'RANGE DUMMIES RESET · TELEMETRY CLEARED',
      allTargetsDown: 'ALL TARGETS DOWN · TAP RESET DUMMIES [G]',
      sectorClearCorridor: 'SECTOR CLEAR — ENTER AIRLOCK CORRIDOR',
      sectorReinforcements: 'HOSTILE REINFORCEMENTS',
      areaClearExtraction: 'AREA CLEAR — PROCEED TO EXTRACTION',
      collectSuppliesSector: 'COLLECT SUPPLIES · ENTER SECTOR',
      airlockSealingSector: 'AIRLOCK SEALING · SECTOR',
      medkitAcquired: 'MEDKIT ACQUIRED',
      medkitOptimal: 'MEDKIT · VITALS OPTIMAL (+50 PTS)',
      ammoResupply: 'AMMO RESUPPLY · MAG TOPPED OFF',
      escalatingHostiles: 'ESCALATING HOSTILES',
      vitalsCritical: 'VITALS CRITICAL · SIGNAL DEGRADING',
      extractionConfirmed: 'EXTRACTION CONFIRMED',
    },
  },
  uk: {
    loader: {
      shaders: 'Компіляція шейдерів та оптики...',
      audio: 'Завантаження тактичного аудіо...',
      weaponsLevel: 'Підготовка арсеналу та сектору...',
      tacticalHud: 'Калібрування HUD бодікамери...',
      ready: 'Сигнал готовий',
    },
    title: {
      unitLabel: 'ПІДРОЗДІЛ 07-БРАВО',
      settings: 'Налаштування',
      subtitle:
        'Нічний тактичний штурм із динамічним освітленням, руйнівними укриттями, позиційною акустикою та кастомізацією зброї.',
      suppressed: 'З глушником',
      unsuppressed: 'Без глушника',
      best: 'РЕКОРД',
      huntBest: 'РЕКОРД КОНТРАКТУ',
      endlessBest: 'РЕКОРД ХВИЛЬ',
      modeStandard: 'Штурм комплексу',
      modeStandardSub: '3 сектори · Евакуація',
      modeTargetHunt: 'Полювання на цілі',
      modeTargetHuntSub: '5 HVT · Міські вулиці',
      modeEndless: 'Нескінченні хвилі',
      modeEndlessSub: '4-7 ворогів / сектор',
      modeSandbox: 'Полігон',
      modeSandboxSub: 'Стрільбище · Манекени',
      deployStandard: 'Почати операцію',
      deployTargetHunt: 'Прийняти контракт',
      deployEndless: 'Запустити хвилі',
      deploySandbox: 'Вийти на полігон',
      customizeWeapon: 'Зброярня',
      hintTouch: 'Лівий стік Рух/Спринт · Правий бік Приціл · Вогонь / Приціл / Магазин / Перезарядка',
      hintDesktop:
        'WASD Рух · Shift Спринт · Q/E Нахил · C Присід · F Ліхтар · V ІЧ · T Магазин · R Перезарядка · H HUD · Esc Пауза',
    },
    settings: {
      configTag: 'Конфігурація AXON-4',
      title: 'Тактичні налаштування',
      language: 'Мова інтерфейсу',
      cameraSensitivity: 'Чутливість камери',
      slow: 'Повільно',
      defaultSens: 'Стандарт',
      fast: 'Швидко',
      aimAcceleration: 'Прискорення прицілу',
      linear: 'Лінійно',
      precision: 'Точність',
      flick: 'Флік',
      customizeHud: 'Налаштувати HUD',
      layoutShare: 'Схема · Код',
      hudOverlays: 'Елементи HUD',
      hudOverlaysHint: 'Режим повного занурення [H]',
      visible: 'Увімкнено',
      hidden: 'Сховано',
      touchHud: 'Сенсорний HUD',
      topLeftFire: 'Зона вогню',
      on: 'УВІМК',
      off: 'ВИМК',
      combatAudio: 'Бойове аудіо [M]',
      muted: 'Без звуку',
      active: 'Активне',
      graphicsLabel: 'Графіка та енергозбереження',
      gfxAuto: 'Авто (оптимально)',
      gfxEco: 'Еко мобільний (60 FPS)',
      gfxBalanced: 'Збалансований PBR',
      gfxUltra: 'Ультра тіні',
      done: 'Готово',
    },
    armory: {
      title: 'Збройовий верстак',
      dragHintDesktop: 'Тягніть для обертання на 360°',
      dragHintMobile: 'Свайп 360°',
      platform: 'Платформа',
      optic: 'Приціл',
      muzzle: 'Дуло та акустика',
      integralMuzzleTag: 'ІНТЕГРОВАНИЙ ГЛУШНИК 12.7 ММ',
      integralMuzzleNote: 'Вбудований дозвуковий глушник — додаткова насадка не потрібна.',
      underbarrel: 'Підствол',
      flashlight: 'Тактичний ліхтар',
      damage: 'Шкода',
      stoppingPower: 'Зупиняюча дія',
      powerHigh: 'Висока',
      powerMed: 'Середня',
      powerLow: 'Низька',
      magazine: 'Магазин',
      roundsShort: 'ПАТР',
      recoilControl: 'Контроль віддачі',
      mobility: 'Мобільність',
      acousticSignature: 'Гучність пострілу',
      done: 'Готово',
      deployWithLoadout: 'У бій із комплектом',
      chassis: {
        mk18Sub: '5.56 мм Збалансована',
        mp7Sub: '900 постр/хв Мобільна',
        benelliSub: '12 калібр Штурмова',
        vykhlopLabel: 'ВССК Вихлоп',
        vykhlopSub: '12.7 мм Важка снайперка',
      },
      optics: { holo: 'Голографічний', red_dot: 'Коліматор', iron: 'Механічний' },
      muzzles: { suppressor: 'Глушник', compensator: 'Компенсатор', brake: 'ДГК гальмо' },
      underbarrels: {
        vertical_grip: 'Вертикальна ручка',
        angled_grip: 'Кутова ручка',
        laser: 'ЛЦВ PEQ-15',
      },
      lights: { high_lumen: 'Потужний промінь', strobe: 'Стробоскоп' },
    },
    status: {
      pausedSub: 'Запис бодікамери призупинено',
      pausedTitle: 'Операцію призупинено',
      resume: 'Продовжити',
      customizeLoadout: 'Змінити зброю',
      settings: 'Налаштування',
      restart: 'Перезапустити місію',
      exitBriefing: 'Вийти до брифінгу',
      endlessSub: 'Нескінченні сектори · Зв’язок втрачено',
      huntVictorySub: 'Пріоритетний контракт виконано',
      victorySub: 'Евакуацію завершено',
      defeatSub: 'Сигнал бодікамери втрачено',
      endlessTitle: 'Операцію завершено',
      huntVictoryTitle: 'Усі цілі ліквідовано',
      victoryTitle: 'Комплекс зачищено',
      defeatTitle: 'Сигнал втрачено',
      sectorsCleared: 'Секторів зачищено',
      sectorReached: 'Досягнутий сектор',
      sectorLabel: 'Сектор',
      priorityTargetsEliminated: 'Пріоритетні цілі',
      hostilesNeutralized: 'Ворогів знешкоджено',
      accuracy: 'Точність',
      headshots: 'Влучань у голову',
      operationTime: 'Час операції',
      endlessScore: 'Рахунок хвиль',
      huntScore: 'Рахунок контракту',
      missionScore: 'Рахунок місії',
      endlessBest: 'Рекорд хвиль',
      huntBest: 'Рекорд контракту',
      bestScore: 'Найкращий рахунок',
      redeploy: 'Повторити висадку',
      retry: 'Спробувати знову',
      briefing: 'Брифінг',
    },
    hud: {
      sandbox: 'ПОЛІГОН',
      range: 'ТИР',
      targets: 'ЦІЛІ',
      sector: 'СЕКТОР',
      clr: 'ЗАЧ',
      hostiles: 'ВОРОГИ',
      hvtShort: 'HVT',
      priorityTargets: 'ПРІОРИТЕТНІ ЦІЛІ',
      huntExtraction: 'УСІ ЦІЛІ ЗНИЩЕНО — ДО ЕВАКУАЦІЇ',
      nextHvt: 'НАСТ. ЦІЛЬ',
      zoneLabel: 'ЗОНА',
      zones: {
        outer_yard: 'ПРОСПЕКТ · БЛОКПОСТ',
        warehouse_wing: 'ЗАХІДНИЙ ПРОВУЛОК',
        command_block: 'СХІДНА ПЛОЩА',
        extraction_zone: 'ПІВНІЧНА ЕВАКУАЦІЯ',
      },
      ballisticTelemetry: 'Балістика',
      awaitingShot: 'ОЧІКУВАННЯ ПОСТРІЛУ',
      shieldDeflect: 'РИКОШЕТ ВІД ЩИТА',
      dps: 'DPS',
      lastTtk: 'Ост. TTK',
      hits: 'Влучань',
      resetDummies: 'Скинути манекени [G]',
      areaClear: 'СЕКТОР ЧИСТИЙ — ДО ЕВАКУАЦІЇ',
      sectorClearFallback: 'СЕКТОР ЗАЧИЩЕНО — ПРОХОДЬТЕ В ШЛЮЗ',
      reloading: 'ПЕРЕЗАРЯДКА',
      armorHp: 'Броня / HP',
      crouch: 'ПРИСІД',
      stand: 'СТОЯЧИ',
      leanL: 'ЛІВО',
      leanR: 'ПРАВО',
      magazine: 'Магазин',
      firing: 'ВОГОНЬ',
      holdFire: 'ЗАТИСНИ ВОГОНЬ',
      sprint: 'СПРИНТ',
      move: 'РУХ',
      crch: 'ПРИС',
      rld: 'ПЕР',
      chk: 'МАГ',
      inspectingMag: 'ПЕРЕВІРКА МАГ.',
      ads: 'ПРЦ',
      fire: 'ВОГ',
      signalLost: 'СИГНАЛ БОДІКАМЕРИ ВТРАЧЕНО',
      extractionSecured: 'ЕВАКУАЦІЯ УСПІШНА',
      telemetryUploaded: 'ТЕЛЕМЕТРІЮ AXON-4 ПЕРЕДАНО',
      signalDegrading: 'СИГНАЛ ЗГАСАЄ...',
      extractionConfirmed: 'ЕВАКУАЦІЮ ПІДТВЕРДЖЕНО',
      airlockSealed: 'ШЛЮЗ ГЕРМЕТИЗОВАНО · ВХІД У СЕКТОР',
      zoneHead: 'ГОЛОВА',
      zoneBody: 'ТІЛО',
    },
    hudEditor: {
      header: 'Редактор HUD · Перетягуйте кнопки вільно',
      resetItem: 'Скинути елемент',
      sizeScale: 'Розмір / Масштаб',
      opacity: 'Прозорість',
      encodedShareCode: 'Зашифрований код HUD',
      copyCode: 'Копіювати',
      pasteCode: 'Вставити',
      exportFile: 'Експорт .a4hud',
      importFile: 'Імпорт .a4hud',
      pastePlaceholder: 'Вставте код AX4HUD:... сюди',
      apply: 'Застосувати',
      resetDefault: 'Скинути все',
      saveLayout: 'Зберегти схему',
      dismiss: 'ЗАКРИТИ',
      toastCopied: 'Код HUD скопійовано до буфера обміну.',
      toastClipboardBlocked: 'Доступ до буфера обмежено. Скопіюйте блок вручну.',
      toastExported: 'Експортовано у файл axon4-hud-layout.a4hud.',
      toastExportFail: 'Не вдалося експортувати файл .a4hud.',
      toastFileReadFail: 'Не вдалося прочитати вибраний файл .a4hud.',
      toastResetAll: 'Усі кнопки HUD повернуто до стандартних позицій.',
      controls: {
        fireZone: 'Зона вогню (утримання)',
        moveJoystick: 'Джойстик руху',
        fireButton: 'Кнопка вогню',
        adsButton: 'Прицілювання (ADS)',
        reloadButton: 'Перезарядка [RLD]',
        crouchButton: 'Присідання [CRCH]',
        leanLeftButton: 'Нахил ліворуч [Q]',
        leanRightButton: 'Нахил праворуч [E]',
        utilityBar: 'Ліхтар / ІЧ',
        pauseButton: 'Пауза / Меню',
        inspectButton: 'Перевірка магаз. [T]',
      },
    },
    engine: {
      sandboxBanner: 'ПОЛІГОН · ТЕСТ ЗБРОЇ ТА МОДУЛІВ',
      endlessStart: 'СЕКТОР 01 · НЕСКІНЧЕННИЙ ШТУРМ',
      targetHuntStart: 'ПРІОРИТЕТНИЙ КОНТРАКТ · ЛІКВІДУЙТЕ 5 HVT',
      standardStart: 'СЕКТОР 01 · ШТУРМ ДОЗВОЛЕНО',
      hvtEliminated: 'ПРІОРИТЕТНУ ЦІЛЬ ЗНИЩЕНО',
      allHvtsEliminated: 'УСІ ЦІЛІ ЛІКВІДОВАНО · ЕВАКУАЦІЯ ВІДКРИТА',
      rangeReset: 'МАНЕКЕНИ ОНОВЛЕНО · ТЕЛЕМЕТРІЯ СКИНУТА',
      allTargetsDown: 'УСІ ЦІЛІ УРАЖЕНО · СКИНЬТЕ МАНЕКЕНИ [G]',
      sectorClearCorridor: 'СЕКТОР ЗАЧИЩЕНО — ПРОХОДЬТЕ В ШЛЮЗ',
      sectorReinforcements: 'ПІДКРІПЛЕННЯ ПРОТИВНИКА',
      areaClearExtraction: 'ПЕРИМЕТР ЧИСТИЙ — ДО ТОЧКИ ЕВАКУАЦІЇ',
      collectSuppliesSector: 'ЗБЕРІТЬ БОЄПРИПАСИ · СЕКТОР',
      airlockSealingSector: 'ШЛЮЗ ЗАКРИВАЄТЬСЯ · СЕКТОР',
      medkitAcquired: 'АПТЕЧКУ ПІДІБРАНО',
      medkitOptimal: 'АПТЕЧКА · ЗДОРОВ’Я ПОВНЕ (+50 ОЧК)',
      ammoResupply: 'БОЄКОМПЛЕКТ ПОПОВНЕНО',
      escalatingHostiles: 'ЗРОСТАННЯ ЗАГРОЗИ',
      vitalsCritical: 'КРИТИЧНИЙ СТАН · ВТРАТА СИГНАЛУ',
      extractionConfirmed: 'ЕВАКУАЦІЮ ПІДТВЕРДЖЕНО',
    },
  },
  ru: {
    loader: {
      shaders: 'Компиляция шейдеров и оптики...',
      audio: 'Загрузка тактического аудио...',
      weaponsLevel: 'Подготовка арсенала и сектора...',
      tacticalHud: 'Калибровка HUD бодикамеры...',
      ready: 'Сигнал готов',
    },
    title: {
      unitLabel: 'ОТРЯД 07-БРАВО',
      settings: 'Настройки',
      subtitle:
        'Ночной тактический штурм с динамическим освещением, разрушаемыми укрытиями, позиционной акустикой и кастомизацией оружия.',
      suppressed: 'С глушителем',
      unsuppressed: 'Без глушителя',
      best: 'РЕКОРД',
      huntBest: 'РЕКОРД КОНТРАКТА',
      endlessBest: 'РЕКОРД ВОЛН',
      modeStandard: 'Штурм комплекса',
      modeStandardSub: '3 сектора · Эвакуация',
      modeTargetHunt: 'Охота на цели',
      modeTargetHuntSub: '5 HVT · Городские улицы',
      modeEndless: 'Бесконечные волны',
      modeEndlessSub: '4-7 врагов / сектор',
      modeSandbox: 'Полигон',
      modeSandboxSub: 'Тир · Манекены',
      deployStandard: 'Начать операцию',
      deployTargetHunt: 'Начать контракт',
      deployEndless: 'Запустить волны',
      deploySandbox: 'Выйти на полигон',
      customizeWeapon: 'Оружейная',
      hintTouch: 'Левый стик Движение/Спринт · Справа Обзор · Огонь / Прицел / Магазин / Перезарядка',
      hintDesktop:
        'WASD Ходьба · Shift Спринт · Q/E Наклон · C Присед · F Фонарь · V ИК · T Магазин · R Перезарядка · H HUD · Esc Пауза',
    },
    settings: {
      configTag: 'Конфигурация AXON-4',
      title: 'Тактические настройки',
      language: 'Язык интерфейса',
      cameraSensitivity: 'Чувствительность камеры',
      slow: 'Медленно',
      defaultSens: 'Стандарт',
      fast: 'Быстро',
      aimAcceleration: 'Ускорение прицела',
      linear: 'Линейно',
      precision: 'Точность',
      flick: 'Флик',
      customizeHud: 'Настроить HUD',
      layoutShare: 'Схема · Код',
      hudOverlays: 'Элементы HUD',
      hudOverlaysHint: 'Режим полного погружения [H]',
      visible: 'Включено',
      hidden: 'Скрыто',
      touchHud: 'Сенсорный HUD',
      topLeftFire: 'Зона огня',
      on: 'ВКЛ',
      off: 'ВЫКЛ',
      combatAudio: 'Боевое аудио [M]',
      muted: 'Без звука',
      active: 'Активно',
      graphicsLabel: 'Графика и тепловой режим',
      gfxAuto: 'Авто (оптимально)',
      gfxEco: 'Мобильный Эко (60 FPS)',
      gfxBalanced: 'Сбалансированный PBR',
      gfxUltra: 'Ультра тени',
      done: 'Готово',
    },
    armory: {
      title: 'Оружейный верстак',
      dragHintDesktop: 'Тяните для вращения на 360°',
      dragHintMobile: 'Свайп 360°',
      platform: 'Платформа',
      optic: 'Прицел',
      muzzle: 'Дуло и акустика',
      integralMuzzleTag: 'ИНТЕГРИРОВАННЫЙ ГЛУШИТЕЛЬ 12.7 ММ',
      integralMuzzleNote: 'Встроенный дозвуковой глушитель — отдельная насадка не требуется.',
      underbarrel: 'Подствол',
      flashlight: 'Фонарь',
      damage: 'Урон',
      stoppingPower: 'Останавливающее действие',
      powerHigh: 'Высокое',
      powerMed: 'Среднее',
      powerLow: 'Низкое',
      magazine: 'Магазин',
      roundsShort: 'ПАТР',
      recoilControl: 'Контроль отдачи',
      mobility: 'Мобильность',
      acousticSignature: 'Громкость выстрела',
      done: 'Готово',
      deployWithLoadout: 'В бой со сборкой',
      chassis: {
        mk18Sub: '5.56 мм Сбалансированная',
        mp7Sub: '900 выстр/мин Мобильная',
        benelliSub: '12 калибр Штурмовая',
        vykhlopLabel: 'ВССК Выхлоп',
        vykhlopSub: '12.7 мм Тяжёлая снайперка',
      },
      optics: { holo: 'Голографический', red_dot: 'Коллиматор', iron: 'Механический' },
      muzzles: { suppressor: 'Глушитель', compensator: 'Компенсатор', brake: 'ДТК тормоз' },
      underbarrels: {
        vertical_grip: 'Вертикальная ручка',
        angled_grip: 'Угловая ручка',
        laser: 'ЛЦУ PEQ-15',
      },
      lights: { high_lumen: 'Мощный луч', strobe: 'Стробоскоп' },
    },
    status: {
      pausedSub: 'Запись бодикамеры приостановлена',
      pausedTitle: 'Операция на паузе',
      resume: 'Продолжить',
      customizeLoadout: 'Настроить оружие',
      settings: 'Настройки',
      restart: 'Перезапустить миссию',
      exitBriefing: 'Выйти к брифингу',
      endlessSub: 'Бесконечные секторы · Сигнал потерян',
      huntVictorySub: 'Приоритетный контракт выполнен',
      victorySub: 'Эвакуация завершена',
      defeatSub: 'Сигнал бодикамеры потерян',
      endlessTitle: 'Операция завершена',
      huntVictoryTitle: 'Все цели ликвидированы',
      victoryTitle: 'Комплекс зачищен',
      defeatTitle: 'Сигнал потерян',
      sectorsCleared: 'Секторов зачищено',
      sectorReached: 'Достигнутый сектор',
      sectorLabel: 'Сектор',
      priorityTargetsEliminated: 'Приоритетные цели',
      hostilesNeutralized: 'Противников нейтрализовано',
      accuracy: 'Точность',
      headshots: 'Попаданий в голову',
      operationTime: 'Время операции',
      endlessScore: 'Счёт волн',
      huntScore: 'Счёт контракта',
      missionScore: 'Счёт миссии',
      endlessBest: 'Рекорд волн',
      huntBest: 'Рекорд контракта',
      bestScore: 'Лучший счёт',
      redeploy: 'Повторить высадку',
      retry: 'Повторить миссию',
      briefing: 'Брифинг',
    },
    hud: {
      sandbox: 'ПОЛИГОН',
      range: 'ТИР',
      targets: 'ЦЕЛИ',
      sector: 'СЕКТОР',
      clr: 'ЗАЧ',
      hostiles: 'ВРАГИ',
      hvtShort: 'HVT',
      priorityTargets: 'ПРИОРИТЕТНЫЕ ЦЕЛИ',
      huntExtraction: 'ВСЕ ЦЕЛИ УНИЧТОЖЕНЫ — К ЭВАКУАЦИИ',
      nextHvt: 'СЛЕД. ЦЕЛЬ',
      zoneLabel: 'ЗОНА',
      zones: {
        outer_yard: 'ПРОСПЕКТ · БЛОКПОСТ',
        warehouse_wing: 'ЗАПАДНЫЙ ПЕРЕУЛОК',
        command_block: 'ВОСТОЧНАЯ ПЛОЩАДЬ',
        extraction_zone: 'СЕВЕРНАЯ ЭВАКУАЦИЯ',
      },
      ballisticTelemetry: 'Баллистика',
      awaitingShot: 'ОЖИДАНИЕ ВЫСТРЕЛА',
      shieldDeflect: 'РИКОШЕТ ОТ ЩИТА',
      dps: 'DPS',
      lastTtk: 'Посл. TTK',
      hits: 'Попаданий',
      resetDummies: 'Сбросить манекены [G]',
      areaClear: 'СЕКТОР ЧИСТ — К ЭВАКУАЦИИ',
      sectorClearFallback: 'СЕКТОР ЗАЧИЩЕН — ВХОДИТЕ В ШЛЮЗ',
      reloading: 'ПЕРЕЗАРЯДКА',
      armorHp: 'Броня / HP',
      crouch: 'ПРИСЕД',
      stand: 'СТОЯ',
      leanL: 'ВЛЕВО',
      leanR: 'ВПРАВО',
      magazine: 'Магазин',
      firing: 'ОГОНЬ',
      holdFire: 'ЗАЖМИ ОГОНЬ',
      sprint: 'СПРИНТ',
      move: 'ХОД',
      crch: 'ПРИС',
      rld: 'ПЕР',
      chk: 'МАГ',
      inspectingMag: 'ПРОВЕРКА МАГ.',
      ads: 'ПРЦ',
      fire: 'ОГН',
      signalLost: 'СИГНАЛ БОДИКАМЕРЫ ПОТЕРЯН',
      extractionSecured: 'ЭВАКУАЦИЯ УСПЕШНА',
      telemetryUploaded: 'ТЕЛЕМЕТРИЯ AXON-4 ЗАГРУЖЕНА',
      signalDegrading: 'СИГНАЛ ПРОПАДАЕТ...',
      extractionConfirmed: 'ЭВАКУАЦИЯ ПОДТВЕРЖДЕНА',
      airlockSealed: 'ШЛЮЗ ЗАКРЫТ · ВХОД В СЕКТОР',
      zoneHead: 'ГОЛОВА',
      zoneBody: 'ТЕЛО',
    },
    hudEditor: {
      header: 'Редактор HUD · Перетаскивайте элементы',
      resetItem: 'Сбросить элемент',
      sizeScale: 'Размер / Масштаб',
      opacity: 'Прозрачность',
      encodedShareCode: 'Зашифрованный код HUD',
      copyCode: 'Копировать',
      pasteCode: 'Вставить',
      exportFile: 'Экспорт .a4hud',
      importFile: 'Импорт .a4hud',
      pastePlaceholder: 'Вставьте код AX4HUD:... сюда',
      apply: 'Применить',
      resetDefault: 'Сбросить всё',
      saveLayout: 'Сохранить схему',
      dismiss: 'СКРЫТЬ',
      toastCopied: 'Код HUD скопирован в буфер обмена.',
      toastClipboardBlocked: 'Доступ к буферу закрыт. Скопируйте блок вручную.',
      toastExported: 'Схема сохранена в axon4-hud-layout.a4hud.',
      toastExportFail: 'Не удалось экспортировать файл .a4hud.',
      toastFileReadFail: 'Ошибка чтения выбранного файла .a4hud.',
      toastResetAll: 'Все элементы HUD сброшены по умолчанию.',
      controls: {
        fireZone: 'Зона огня (удержание)',
        moveJoystick: 'Джойстик движения',
        fireButton: 'Кнопка огня',
        adsButton: 'Прицел (ADS)',
        reloadButton: 'Перезарядка [RLD]',
        crouchButton: 'Присед [CRCH]',
        leanLeftButton: 'Наклон влево [Q]',
        leanRightButton: 'Наклон вправо [E]',
        utilityBar: 'Фонарь / ИК',
        pauseButton: 'Пауза / Меню',
        inspectButton: 'Проверка магаз. [T]',
      },
    },
    engine: {
      sandboxBanner: 'ПОЛИГОН · ТЕСТ ОРУЖИЯ И МОДУЛЕЙ',
      endlessStart: 'СЕКТОР 01 · БЕСКОНЕЧНЫЙ ШТУРМ',
      targetHuntStart: 'ПРИОРИТЕТНЫЙ КОНТРАКТ · ЛИКВИДИРУЙТЕ 5 HVT',
      standardStart: 'СЕКТОР 01 · ШТУРМ РАЗРЕШЁН',
      hvtEliminated: 'ПРИОРИТЕТНАЯ ЦЕЛЬ УНИЧТОЖЕНА',
      allHvtsEliminated: 'ВСЕ ЦЕЛИ ЛИКВИДИРОВАНЫ · ЭВАКУАЦИЯ ОТКРЫТА',
      rangeReset: 'МАНЕКЕНЫ ОБНОВЛЕНЫ · ТЕЛЕМЕТРИЯ СБРОШЕНА',
      allTargetsDown: 'ВСЕ ЦЕЛИ ПОРАЖЕНЫ · СБРОС МАНЕКЕНОВ [G]',
      sectorClearCorridor: 'СЕКТОР ЗАЧИЩЕН — ВХОДИТЕ В ШЛЮЗ',
      sectorReinforcements: 'ПОДКРЕПЛЕНИЕ ПРОТИВНИКА',
      areaClearExtraction: 'ЗОНА ЧИСТА — К ТОЧКЕ ЭВАКУАЦИИ',
      collectSuppliesSector: 'ВОЗЬМИТЕ СНАБЖЕНИЕ · СЕКТОР',
      airlockSealingSector: 'ГЕРМЕТИЗАЦИЯ ШЛЮЗА · СЕКТОР',
      medkitAcquired: 'АПТЕЧКА ПОДОБРАНА',
      medkitOptimal: 'АПТЕЧКА · ЗДОРОВЬЕ В НОРМЕ (+50 ОЧК)',
      ammoResupply: 'БОЕКОМПЛЕКТ ПОПОЛНЕН',
      escalatingHostiles: 'УСИЛЕНИЕ ПРОТИВНИКА',
      vitalsCritical: 'КРИТИЧЕСКОЕ РАНЕНИЕ · СБОЙ СВЯЗИ',
      extractionConfirmed: 'ЭВАКУАЦИЯ ПОДТВЕРЖДЕНА',
    },
  },
  pl: {
    loader: {
      shaders: 'Kompilacja shaderów i optyki...',
      audio: 'Wczytywanie dźwięków bojowych...',
      weaponsLevel: 'Przygotowanie zbrojowni i sektora...',
      tacticalHud: 'Kalibracja HUD kamery...',
      ready: 'System gotowy',
    },
    title: {
      unitLabel: 'JEDNOSTKA 07-BRAVO',
      settings: 'Ustawienia',
      subtitle:
        'Nocna symulacja szturmu z dynamicznym oświetleniem taktycznym, zniszczalnymi osłonami, akustyką przestrzenną i konfiguracją broni.',
      suppressed: 'Wyciszona',
      unsuppressed: 'Głośna',
      best: 'REKORD',
      huntBest: 'REKORD KONTRAKTU',
      endlessBest: 'REKORD FAL',
      modeStandard: 'Szturm kompleksu',
      modeStandardSub: '3 sektory · Ekstrakcja',
      modeTargetHunt: 'Polowanie na cele',
      modeTargetHuntSub: '5 HVT · Ulice miasta',
      modeEndless: 'Nieskończone fale',
      modeEndlessSub: '4-7 wrogów / sektor',
      modeSandbox: 'Strzelnica',
      modeSandboxSub: 'Poligon · Cele',
      deployStandard: 'Rozpocznij misję',
      deployTargetHunt: 'Rozpocznij kontrakt',
      deployEndless: 'Tryb falowy',
      deploySandbox: 'Otwórz poligon',
      customizeWeapon: 'Zbrojownia',
      hintTouch: 'Lewy kciuk Ruch/Sprint · Prawa strona Celowanie · Strzał / ADS / Magazynek / Przeładuj',
      hintDesktop:
        'WASD Ruch · Shift Sprint · Q/E Wychylenie · C Kucnięcie · F Latarka · V IR · T Magazynek · R Przeładuj · H HUD · Esc Pauza',
    },
    settings: {
      configTag: 'Konfiguracja AXON-4',
      title: 'Ustawienia taktyczne',
      language: 'Język interfejsu',
      cameraSensitivity: 'Czułość kamery',
      slow: 'Wolno',
      defaultSens: 'Domyślna',
      fast: 'Szybko',
      aimAcceleration: 'Przyspieszenie celowania',
      linear: 'Liniowe',
      precision: 'Precyzja',
      flick: 'Szybki obrót',
      customizeHud: 'Dostosuj HUD',
      layoutShare: 'Układ · Kod',
      hudOverlays: 'Nakładki HUD',
      hudOverlaysHint: 'Pełne zanurzenie [H]',
      visible: 'Widoczny',
      hidden: 'Ukryty',
      touchHud: 'Sterowanie dotykowe',
      topLeftFire: 'Strefa ognia',
      on: 'WŁ',
      off: 'WYŁ',
      combatAudio: 'Dźwięk bojowy [M]',
      muted: 'Wyciszony',
      active: 'Aktywny',
      graphicsLabel: 'Grafika i tryb termiczny',
      gfxAuto: 'Auto (optymalny)',
      gfxEco: 'Mobilny Eco (60 FPS)',
      gfxBalanced: 'Zbalansowany PBR',
      gfxUltra: 'Ultra cienie',
      done: 'Gotowe',
    },
    armory: {
      title: 'Warsztat broni',
      dragHintDesktop: 'Przeciągnij, aby obrócić 360°',
      dragHintMobile: 'Przesuń 360°',
      platform: 'Platforma',
      optic: 'Celownik optyczny',
      muzzle: 'Wylot lufy i akustyka',
      integralMuzzleTag: 'ZINTEGROWANY TŁUMIK 12.7 MM',
      integralMuzzleNote: 'Wbudowany tłumik poddźwiękowy — dodatkowa lufa nie jest wymagana.',
      underbarrel: 'Podlufowe',
      flashlight: 'Moduł latarki',
      damage: 'Obrażenia',
      stoppingPower: 'Siła obalająca',
      powerHigh: 'Wysoka',
      powerMed: 'Średnia',
      powerLow: 'Niska',
      magazine: 'Magazynek',
      roundsShort: 'SZT',
      recoilControl: 'Kontrola odrzutu',
      mobility: 'Mobilność',
      acousticSignature: 'Profil akustyczny',
      done: 'Gotowe',
      deployWithLoadout: 'Wyjdź na akcję',
      chassis: {
        mk18Sub: '5.56mm Zbalansowany',
        mp7Sub: '900 RPM Wysoka mobilność',
        benelliSub: '12G Śrut CQB',
        vykhlopLabel: 'WSSK Wychłop',
        vykhlopSub: '12.7mm Ciężki snajper',
      },
      optics: { holo: 'Holograficzny', red_dot: 'Kolimator', iron: 'Mechaniczne' },
      muzzles: { suppressor: 'Tłumik', compensator: 'Kompensator', brake: 'Hamulec wylotowy' },
      underbarrels: {
        vertical_grip: 'Chwyt pionowy',
        angled_grip: 'Chwyt kątowy',
        laser: 'Laser PEQ-15',
      },
      lights: { high_lumen: 'Mocna wiązka', strobe: 'Stroboskop' },
    },
    status: {
      pausedSub: 'Obraz z kamery wstrzymany',
      pausedTitle: 'Operacja wstrzymana',
      resume: 'Wznów operację',
      customizeLoadout: 'Zmień wyposażenie',
      settings: 'Ustawienia',
      restart: 'Restartuj misję',
      exitBriefing: 'Wróć do odprawy',
      endlessSub: 'Nieskończone sektory · Brak sygnału',
      huntVictorySub: 'Kontrakt priorytetowy wykonany',
      victorySub: 'Ekstrakcja zakończona',
      defeatSub: 'Utracono sygnał kamery',
      endlessTitle: 'Koniec operacji',
      huntVictoryTitle: 'Wszystkie cele zneutralizowane',
      victoryTitle: 'Kompleks zabezpieczony',
      defeatTitle: 'Sygnał przerwany',
      sectorsCleared: 'Oczyszczone sektory',
      sectorReached: 'Osiągnięty sektor',
      sectorLabel: 'Sektor',
      priorityTargetsEliminated: 'Cele priorytetowe',
      hostilesNeutralized: 'Zneutralizowani wrogowie',
      accuracy: 'Celność',
      headshots: 'Strzały w głowę',
      operationTime: 'Czas operacji',
      endlessScore: 'Wynik falowy',
      huntScore: 'Wynik kontraktu',
      missionScore: 'Wynik misji',
      endlessBest: 'Rekord falowy',
      huntBest: 'Rekord kontraktu',
      bestScore: 'Najlepszy wynik',
      redeploy: 'Ponów akcję',
      retry: 'Spróbuj ponownie',
      briefing: 'Odprawa',
    },
    hud: {
      sandbox: 'POLIGON',
      range: 'STRZELNICA',
      targets: 'CELE',
      sector: 'SEKTOR',
      clr: 'OCZ',
      hostiles: 'WROGOWIE',
      hvtShort: 'HVT',
      priorityTargets: 'CELE PRIORYTETOWE',
      huntExtraction: 'WSZYSTKIE HVT ZLIKWIDOWANE — DO EKSTRAKCJI',
      nextHvt: 'NAST. HVT',
      zoneLabel: 'STREFA',
      zones: {
        outer_yard: 'ALEJA · PUNKT KONTROLNY',
        warehouse_wing: 'ZACHODNIA ALEJKA · GARAŻE',
        command_block: 'WSCHODNI PLAC · SKLEPY',
        extraction_zone: 'PÓŁNOCNA EWAKUACJA',
      },
      ballisticTelemetry: 'Telemetria balistyczna',
      awaitingShot: 'OCZEKIWANIE NA STRZAŁ',
      shieldDeflect: 'RYKOSZET TARCZY',
      dps: 'DPS',
      lastTtk: 'Ost. TTK',
      hits: 'Trafienia',
      resetDummies: 'Resetuj cele [G]',
      areaClear: 'SEKTOR CZYSTY — DO EKSTRAKCJI',
      sectorClearFallback: 'SEKTOR CZYSTY — WEJDŹ DO ŚLUZY',
      reloading: 'PRZEŁADOWANIE',
      armorHp: 'Pancerz / HP',
      crouch: 'KUCANIE',
      stand: 'STOJĄC',
      leanL: 'LEWO',
      leanR: 'PRAWO',
      magazine: 'Magazynek',
      firing: 'OGIEŃ',
      holdFire: 'PRZYTRZYMAJ OGIEŃ',
      sprint: 'SPRINT',
      move: 'RUCH',
      crch: 'KUC',
      rld: 'PRZ',
      chk: 'MAG',
      inspectingMag: 'SPRAWDŹ MAG.',
      ads: 'ADS',
      fire: 'STRZ',
      signalLost: 'SYGNAŁ KAMERY UTRACONY',
      extractionSecured: 'EKSTRAKCJA UDANA',
      telemetryUploaded: 'DANE AXON-4 PRZESŁANE',
      signalDegrading: 'UTRACONO SYGNAŁ...',
      extractionConfirmed: 'EKSTRAKCJA POTWIERDZONA',
      airlockSealed: 'ŚLUZA ZAMKNIĘTA · SEKTOR',
      zoneHead: 'GŁOWA',
      zoneBody: 'KORPUS',
    },
    hudEditor: {
      header: 'Edytor HUD · Przeciągaj przyciski dowolnie',
      resetItem: 'Resetuj element',
      sizeScale: 'Rozmiar / Skala',
      opacity: 'Przezroczystość',
      encodedShareCode: 'Zakodowany kod HUD',
      copyCode: 'Kopiuj kod',
      pasteCode: 'Wklej kod',
      exportFile: 'Eksport .a4hud',
      importFile: 'Import .a4hud',
      pastePlaceholder: 'Wklej kod AX4HUD:... tutaj',
      apply: 'Zastosuj',
      resetDefault: 'Przywróć domyślne',
      saveLayout: 'Zapisz układ',
      dismiss: 'ZAMKNIJ',
      toastCopied: 'Kod HUD skopiowany do schowka.',
      toastClipboardBlocked: 'Schowek zablokowany. Skopiuj kod ręcznie.',
      toastExported: 'Wyeksportowano układ do axon4-hud-layout.a4hud.',
      toastExportFail: 'Nie można wyeksportować pliku .a4hud.',
      toastFileReadFail: 'Błąd odczytu pliku .a4hud.',
      toastResetAll: 'Wszystkie elementy HUD przywrócono do domyślnych.',
      controls: {
        fireZone: 'Strefa ognia (przytrzymaj)',
        moveJoystick: 'Drążek ruchu',
        fireButton: 'Przycisk strzału',
        adsButton: 'Celowanie (ADS)',
        reloadButton: 'Przeładowanie [RLD]',
        crouchButton: 'Kucnięcie [CRCH]',
        leanLeftButton: 'Wychylenie lewo [Q]',
        leanRightButton: 'Wychylenie prawo [E]',
        utilityBar: 'Latarka / IR',
        pauseButton: 'Pauza / Menu',
        inspectButton: 'Sprawdź mag. [T]',
      },
    },
    engine: {
      sandboxBanner: 'POLIGON · TEST BRONI I DODATKÓW',
      endlessStart: 'SEKTOR 01 · NIESKOŃCZONE FALE',
      targetHuntStart: 'KONTRAKT PRIORYTETOWY · ZLIKWIDUJ 5 HVT',
      standardStart: 'SEKTOR 01 · ZGODA NA SZTURM',
      hvtEliminated: 'CEL PRIORYTETOWY ZLIKWIDOWANY',
      allHvtsEliminated: 'WSZYSTKIE HVT ZLIKWIDOWANE · EKSTRAKCJA OTWARTA',
      rangeReset: 'CELE ZRESETOWANE · TELEMETRIA WYCZYSZCZONA',
      allTargetsDown: 'WSZYSTKIE CELE TRAFIONE · RESETUJ [G]',
      sectorClearCorridor: 'SEKTOR CZYSTY — WEJDŹ DO ŚLUZY',
      sectorReinforcements: 'POSILKI WROGA',
      areaClearExtraction: 'TEREN CZYSTY — DO EKSTRAKCJI',
      collectSuppliesSector: 'ZBIERZ ZAPASY · WEJDŹ DO SEKTORA',
      airlockSealingSector: 'ZAMYKANIE ŚLUZY · SEKTOR',
      medkitAcquired: 'APTECZKA ZEBRANA',
      medkitOptimal: 'APTECZKA · ZDROWIE PEŁNE (+50 PKT)',
      ammoResupply: 'UZUPEŁNIENIE AMUNICJI',
      escalatingHostiles: 'WZMOŻONY OPÓR',
      vitalsCritical: 'STAN KRYTYCZNY · ZANIK SYGNAŁU',
      extractionConfirmed: 'EKSTRAKCJA POTWIERDZONA',
    },
  },
  de: {
    loader: {
      shaders: 'Shader & Optik werden kompiliert...',
      audio: 'Gefechts-Audio wird geladen...',
      weaponsLevel: 'Waffenkammer & Sektor werden gebaut...',
      tacticalHud: 'Bodycam-HUD wird kalibriert...',
      ready: 'Einsatzbereit',
    },
    title: {
      unitLabel: 'EINHEIT 07-BRAVO',
      settings: 'Einstellungen',
      subtitle:
        'Nächtliche Zugriffssimulation mit dynamischer Taktikbeleuchtung, zerstörbarer Deckung, Raumakustik und modularer Waffenanpassung.',
      suppressed: 'Schallgedämpft',
      unsuppressed: 'Ungedämpft',
      best: 'REKORD',
      huntBest: 'AUFTRAGS-REKORD',
      endlessBest: 'ENDLOS-REKORD',
      modeStandard: 'Komplex-Zugriff',
      modeStandardSub: '3 Sektoren · Evakuierung',
      modeTargetHunt: 'Zieljagd',
      modeTargetHuntSub: '5 HVT · Stadtviertel',
      modeEndless: 'Endlos-Wellen',
      modeEndlessSub: '4-7 Feinde / Sektor',
      modeSandbox: 'Schießstand',
      modeSandboxSub: 'Testbereich · Ziele',
      deployStandard: 'Einsatz starten',
      deployTargetHunt: 'Auftrag starten',
      deployEndless: 'Endlos starten',
      deploySandbox: 'Schießstand betreten',
      customizeWeapon: 'Waffenkammer',
      hintTouch: 'Links Bewegen/Sprint · Rechts Zielen · Feuer / ADS / Magazin / Nachladen',
      hintDesktop:
        'WASD Bewegen · Shift Sprint · Q/E Lehnen · C Ducken · F Licht · V IR · T Magazin · R Nachladen · H HUD · Esc Pause',
    },
    settings: {
      configTag: 'AXON-4 Konfiguration',
      title: 'Taktik-Einstellungen',
      language: 'Sprache',
      cameraSensitivity: 'Kamera-Empfindlichkeit',
      slow: 'Langsam',
      defaultSens: 'Standard',
      fast: 'Schnell',
      aimAcceleration: 'Zielbeschleunigung',
      linear: 'Linear',
      precision: 'Präzision',
      flick: 'Flick',
      customizeHud: 'HUD anpassen',
      layoutShare: 'Layout · Code',
      hudOverlays: 'HUD-Einblendungen',
      hudOverlaysHint: 'Vollständige Immersion [H]',
      visible: 'Sichtbar',
      hidden: 'Ausgeblendet',
      touchHud: 'Touch-Steuerung',
      topLeftFire: 'Feuerzone',
      on: 'EIN',
      off: 'AUS',
      combatAudio: 'Gefechts-Audio [M]',
      muted: 'Stumm',
      active: 'Aktiv',
      graphicsLabel: 'Grafik & Thermik-Modus',
      gfxAuto: 'Auto (Geräteoptimiert)',
      gfxEco: 'Mobil Eco (60 FPS)',
      gfxBalanced: 'Ausgewogenes PBR',
      gfxUltra: 'Ultra-Schatten',
      done: 'Fertig',
    },
    armory: {
      title: 'Waffen-Werkbank',
      dragHintDesktop: 'Ziehen / Wischen für 360°-Drehung',
      dragHintMobile: '360° Wischen',
      platform: 'Plattform',
      optic: 'Optik',
      muzzle: 'Mündung & Akustik',
      integralMuzzleTag: 'INTEGRIERTER 12.7MM SCHALLDÄMPFER',
      integralMuzzleNote: 'Eingebauter Unterschall-Dämpfer — kein separates Mündungsteil nötig.',
      underbarrel: 'Unterlauf',
      flashlight: 'Waffenlicht',
      damage: 'Schaden',
      stoppingPower: 'Mannstoppwirkung',
      powerHigh: 'Hoch',
      powerMed: 'Mittel',
      powerLow: 'Niedrig',
      magazine: 'Magazin',
      roundsShort: 'SCH',
      recoilControl: 'Rückstoßkontrolle',
      mobility: 'Mobilität',
      acousticSignature: 'Schallsignatur',
      done: 'Fertig',
      deployWithLoadout: 'Mit Ausrüstung starten',
      chassis: {
        mk18Sub: '5.56mm Ausgewogen',
        mp7Sub: '900 S/min Hohe Mobilität',
        benelliSub: '12G Schrot Nahkampf',
        vykhlopLabel: 'WSSK Wychlop',
        vykhlopSub: '12.7mm Schweres Scharfschützengewehr',
      },
      optics: { holo: 'Holografisch', red_dot: 'Rotpunktvisier', iron: 'Kimme & Korn' },
      muzzles: { suppressor: 'Schalldämpfer', compensator: 'Kompensator', brake: 'Mündungsbremse' },
      underbarrels: {
        vertical_grip: 'Vertikalgriff',
        angled_grip: 'Winkelgriff',
        laser: 'PEQ-15 Laser',
      },
      lights: { high_lumen: 'Starklicht', strobe: 'Stroboskop' },
    },
    status: {
      pausedSub: 'Bodycam-Übertragung pausiert',
      pausedTitle: 'Einsatz pausiert',
      resume: 'Einsatz fortsetzen',
      customizeLoadout: 'Waffe anpassen',
      settings: 'Einstellungen',
      restart: 'Mission neu starten',
      exitBriefing: 'Zur Einsatzbesprechung',
      endlessSub: 'Endlos-Sektoren · Signal verloren',
      huntVictorySub: 'Prioritätsauftrag erfüllt',
      victorySub: 'Evakuierung abgeschlossen',
      defeatSub: 'Bodycam-Signal verloren',
      endlessTitle: 'Einsatz beendet',
      huntVictoryTitle: 'Alle Ziele ausgeschaltet',
      victoryTitle: 'Komplex gesichert',
      defeatTitle: 'Signal abgebrochen',
      sectorsCleared: 'Sektoren gesäubert',
      sectorReached: 'Erreichter Sektor',
      sectorLabel: 'Sektor',
      priorityTargetsEliminated: 'Prioritätsziele',
      hostilesNeutralized: 'Feinde neutralisiert',
      accuracy: 'Präzision',
      headshots: 'Kopfschüsse',
      operationTime: 'Einsatzzeit',
      endlessScore: 'Endlos-Punkte',
      huntScore: 'Auftrags-Punkte',
      missionScore: 'Missions-Punkte',
      endlessBest: 'Endlos-Rekord',
      huntBest: 'Auftrags-Rekord',
      bestScore: 'Bestleistung',
      redeploy: 'Neu ausrücken',
      retry: 'Erneut versuchen',
      briefing: 'Briefing',
    },
    hud: {
      sandbox: 'SCHIESSSTAND',
      range: 'BAHN',
      targets: 'ZIELE',
      sector: 'SEKTOR',
      clr: 'FREI',
      hostiles: 'FEINDE',
      hvtShort: 'HVT',
      priorityTargets: 'PRIORITÄTSZIELE',
      huntExtraction: 'ALLE HVT AUSGESCHALTET — ZUR EVAKUIERUNG',
      nextHvt: 'NÄCHSTES HVT',
      zoneLabel: 'ZONE',
      zones: {
        outer_yard: 'HAUPTSTRASSE · CHECKPOINT',
        warehouse_wing: 'WESTGASSE · GARAGEN',
        command_block: 'OSTPLATZ · PASSAGE',
        extraction_zone: 'NORD-EVAKUIERUNG',
      },
      ballisticTelemetry: 'Ballistik-Telemetrie',
      awaitingShot: 'WARTE AUF SCHUSS',
      shieldDeflect: 'SCHILD-ABPRALLER',
      dps: 'DPS',
      lastTtk: 'Letzte TTK',
      hits: 'Treffer',
      resetDummies: 'Ziele zurücksetzen [G]',
      areaClear: 'BEREICH FREI — ZUR EVAKUIERUNG',
      sectorClearFallback: 'SEKTOR FREI — IN DIE SCHLEUSE',
      reloading: 'NACHLADEN',
      armorHp: 'Panzerung / HP',
      crouch: 'DUCKEN',
      stand: 'STEHEND',
      leanL: 'LINKS',
      leanR: 'RECHTS',
      magazine: 'Magazin',
      firing: 'FEUER',
      holdFire: 'FEUER HALTEN',
      sprint: 'SPRINT',
      move: 'BEW',
      crch: 'DUCK',
      rld: 'LAD',
      chk: 'MAG',
      inspectingMag: 'MAG-PRÜFUNG',
      ads: 'ADS',
      fire: 'FEUR',
      signalLost: 'BODYCAM-SIGNAL VERLOREN',
      extractionSecured: 'EVAKUIERUNG ERFOLGREICH',
      telemetryUploaded: 'AXON-4 TELEMETRIE ÜBERTRAGEN',
      signalDegrading: 'SIGNAL SCHWÄCHT AB...',
      extractionConfirmed: 'EVAKUIERUNG BESTÄTIGT',
      airlockSealed: 'SCHLEUSE VERSIEGELT · SEKTOR',
      zoneHead: 'KOPF',
      zoneBody: 'KÖRPER',
    },
    hudEditor: {
      header: 'HUD-Editor · Elemente frei verschieben',
      resetItem: 'Element zurücksetzen',
      sizeScale: 'Größe / Skalierung',
      opacity: 'Deckkraft',
      encodedShareCode: 'Kodierter HUD-Code',
      copyCode: 'Code kopieren',
      pasteCode: 'Code einfügen',
      exportFile: 'Export .a4hud',
      importFile: 'Import .a4hud',
      pastePlaceholder: 'AX4HUD:... Code hier einfügen',
      apply: 'Anwenden',
      resetDefault: 'Standard wiederherstellen',
      saveLayout: 'Layout speichern',
      dismiss: 'SCHLIESSEN',
      toastCopied: 'Kodierter HUD-Code in die Zwischenablage kopiert.',
      toastClipboardBlocked: 'Zwischenablage blockiert. Code manuell kopieren.',
      toastExported: 'Layout als axon4-hud-layout.a4hud exportiert.',
      toastExportFail: '.a4hud-Datei konnte nicht exportiert werden.',
      toastFileReadFail: 'Ausgewählte .a4hud-Datei konnte nicht gelesen werden.',
      toastResetAll: 'Alle HUD-Elemente auf Standard zurückgesetzt.',
      controls: {
        fireZone: 'Feuerzone (Halten)',
        moveJoystick: 'Bewegungs-Stick',
        fireButton: 'Feuertaste',
        adsButton: 'Zielen (ADS)',
        reloadButton: 'Nachladen [RLD]',
        crouchButton: 'Ducken [CRCH]',
        leanLeftButton: 'Links lehnen [Q]',
        leanRightButton: 'Rechts lehnen [E]',
        utilityBar: 'Licht / IR',
        pauseButton: 'Pause / Menü',
        inspectButton: 'Magazin prüfen [T]',
      },
    },
    engine: {
      sandboxBanner: 'SCHIESSSTAND · WAFFEN & MODULE TESTEN',
      endlessStart: 'SEKTOR 01 · ENDLOS-GEFECHT',
      targetHuntStart: 'PRIORITÄTSAUFTRAG · 5 HVT AUSSCHALTEN',
      standardStart: 'SEKTOR 01 · ZUGRIFF FREIGEGEBEN',
      hvtEliminated: 'PRIORITÄTSZIEL AUSGESCHALTET',
      allHvtsEliminated: 'ALLE HVT AUSGESCHALTET · EVAKUIERUNG FREI',
      rangeReset: 'ZIELE ZURÜCKGESETZT · TELEMETRIE GELÖSCHT',
      allTargetsDown: 'ALLE ZIELE AM BODEN · ZIELE ZURÜCKSETZEN [G]',
      sectorClearCorridor: 'SEKTOR FREI — IN DIE SCHLEUSE',
      sectorReinforcements: 'FEINDLICHE VERSTÄRKUNG',
      areaClearExtraction: 'BEREICH FREI — ZUR EVAKUIERUNG',
      collectSuppliesSector: 'VORRÄTE NEHMEN · SEKTOR',
      airlockSealingSector: 'SCHLEUSE SCHLIESST · SEKTOR',
      medkitAcquired: 'MEDKIT ERHALTEN',
      medkitOptimal: 'MEDKIT · ZUSTAND OPTIMAL (+50 PKT)',
      ammoResupply: 'MUNITION AUFGEFÜLLT',
      escalatingHostiles: 'STEIGENDE GEFAHR',
      vitalsCritical: 'KRITISCHER ZUSTAND · SIGNALVERLUST',
      extractionConfirmed: 'EVAKUIERUNG BESTÄTIGT',
    },
  },
};

export function getTranslations(lang: LanguageCode): TranslationBundle {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}
