import type { CaseData } from '../types/game';

export const case01: CaseData = {
  id: 'case_01',
  caseNumber: 'CASE 01',
  title: 'The Clean Diesel Deception',
  subtitle: 'Based on the 2015 VW Dieselgate Scandal',
  year: 2015,
  location: 'California / Wolfsburg — EPA & California Regulators',
  themeTag: 'Emissions Fraud & Environmental Accountability',
  premise:
    'Independent university researchers just tested "Clean Diesel" cars on real California highways. While the cars pass every official lab check cleanly, real-world highway driving pumps out smog-causing toxic exhaust at up to 40 times the legal limit. As an investigator, you must uncover whether this is a harmless sensor hiccup or a deliberate cover-up.',
  environmentalStakes:
    'Nearly half a million "Clean Diesel" vehicles are spewing illegal torrents of toxic exhaust across American highways—driving heavy urban smog, childhood asthma, and respiratory illness while breaking public trust in clean engineering.',
  suspects: [
    {
      id: 's1',
      name: 'James Liang',
      role: 'Lead Diesel Calibration Engineer',
      openingStatement:
        'Look, I already told your lab team—this is a cold-start and steep-hill hiccup in the exhaust readings, not some deliberate hack.',
      alibi:
        'Claims the high highway readings are just an unexpected sensor hiccup during cold starts and steep hills.',
      secretTruth:
        'He helped write the "acoustic mode" cheat code back in 2006–2008 when the engine couldn’t meet US clean-air laws without hurting fuel economy. He is terrified of prison and will flip if confronted with proof of the code.',
      personality:
        'Anxious, technical, sweats under pressure, and hides behind engineering excuses until backed into an inescapable corner.',
      initialStress: 28,
      breakingThreshold: 75,
      triggerClueId: 'clue_02',
      unlocksClueId: 'clue_04',
      suggestedQuestions: [
        'Why did these cars pass every lab test yet pollute 40x over the limit on highways?',
        'If cold starts caused the spike, why did it stay high during steady highway cruising?',
        'Who on your team signed off on the engine software before US launch?'
      ]
    },
    {
      id: 's2',
      name: 'Oliver Schmidt',
      role: 'Head of US Environmental & Engineering Office',
      openingStatement:
        'We’ve been completely open with US and California regulators, Investigator. Our voluntary recall already addressed that technical glitch.',
      alibi:
        'Claims his office was open with US and California regulators and already released a voluntary software recall to fix the glitch.',
      secretTruth:
        'He was briefed on the illegal cheat software in 2015 and deliberately misled California regulators in August 2015, blaming minor "irregularities" to buy time so the company could keep selling 2016 models.',
      personality:
        'Polished corporate spokesperson with a rehearsed PR tone who deflects behind procedure until confronted with proof he knew before August 2015.',
      initialStress: 20,
      breakingThreshold: 75,
      triggerClueId: 'clue_04',
      unlocksClueId: 'clue_05',
      suggestedQuestions: [
        'Why did your 2014 software recall leave highway pollution just as bad?',
        'What did you tell California officials at your August 2015 briefing?',
        'When did your office first learn the recall patch failed to fix the cars?'
      ]
    },
    {
      id: 's3',
      name: 'Heinz-Jakob Neusser',
      role: 'Head of Engine Development',
      openingStatement:
        'Executive leadership never approved any cheat code. If illegal software exists, a handful of rogue engineers acted on their own.',
      alibi:
        'Claims top executives in Germany knew nothing about any cheat code and blames a handful of "rogue engineers."',
      secretTruth:
        'He approved deploying the cheat software to hit US profit targets instead of paying for clean-exhaust hardware, and ordered staff to stall US regulators after the 2014 road study leaked.',
      personality:
        'Icy, commanding, condescending executive who treats investigators like minor nuisances and shifts blame downward until shown a direct paper trail to German leadership.',
      initialStress: 15,
      breakingThreshold: 75,
      triggerClueId: 'clue_05',
      unlocksClueId: 'clue_06',
      suggestedQuestions: [
        'How could a few "rogue engineers" put secret code into 500,000 cars unnoticed?',
        'Why did headquarters turn down a cleaner exhaust hardware upgrade for US models?',
        'Were you kept informed about the talks with California regulators this summer?'
      ]
    }
  ],
  clues: [
    {
      id: 'clue_01',
      title: 'Highway Emissions Road Test (2014)',
      category: 'telemetry',
      summary:
        'Independent road tests showing highway exhaust pollution 15x–40x over the legal limit, even though the cars passed every lab test.',
      details:
        'University researchers strapped portable exhaust sensors onto three "Clean Diesel" models and drove them across California highways. In official test labs, every car passed cleanly. On real highways, smog-causing exhaust jumped up to 40 times above the legal limit.',
      source: 'West Virginia University Study',
      date: '2014-05-15',
      unlockedByDefault: true
    },
    {
      id: 'clue_02',
      title: 'Hidden "Lab-Detection" Car Software',
      category: 'code',
      summary:
        'Code pulled from the car’s computer checks whether the steering wheel stays dead straight to detect a lab rig, then turns pollution controls up only for the test.',
      details:
        'Extracted engine software (nicknamed "acoustic mode") watches steering-wheel movement, air pressure, speed, and run time to spot when a car is sitting on a lab test stand. When it detects a lab check, exhaust scrubbers run at full power; out on open roads, the car quietly shuts them down.',
      source: 'EPA Forensics Lab',
      date: '2015-07-09',
      unlockedByDefault: true
    },
    {
      id: 'clue_03',
      title: '2014 Voluntary Recall Filing',
      category: 'document',
      summary:
        'Company memo claiming a small software update fixed the road-test spike, even though post-recall road checks still failed.',
      details:
        'Official service notice filed with regulators blaming the high highway readings on minor sensor wear and cold-weather timing quirks. When California inspectors re-tested patched cars in May 2015, highway pollution barely dropped at all.',
      source: 'US Compliance Office',
      date: '2014-12-03',
      unlockedByDefault: true
    },
    {
      id: 'clue_04',
      title: 'Internal Engineering Warning Email',
      category: 'communication',
      summary:
        'Subpoenaed email chain admitting the engine couldn’t pass US clean-air laws legitimately, copying US compliance chief Oliver Schmidt.',
      details:
        'Recovered 2007–2015 emails involving James Liang explain that the diesel engine couldn’t meet US pollution rules without ruining gas mileage or adding costly exhaust tanks. The final July 2015 message directly warns US compliance chief Oliver Schmidt of full legal exposure ahead of his California briefing.',
      source: 'Subpoenaed Company Emails',
      date: '2015-07-27',
      unlockedByDefault: false,
      unlockedBySuspectId: 's1'
    },
    {
      id: 'clue_05',
      title: 'Secret Regulator Briefing Deck',
      category: 'document',
      summary:
        'Confidential talking-points deck telling Oliver Schmidt to conceal the cheat software from California officials on headquarters’ orders.',
      details:
        'Internal presentation marked "Confidential — Internal Use Only" written two days before the August 19, 2015 California regulator meeting. It instructs Schmidt to call the road failures "minor technical glitches" and withhold the cheat code until 2016 sales approvals were signed off on orders from German leadership.',
      source: 'Recovered Compliance Vault',
      date: '2015-08-17',
      unlockedByDefault: false,
      unlockedBySuspectId: 's2'
    },
    {
      id: 'clue_06',
      title: 'Signed Executive Cover-Up Order',
      category: 'directive',
      summary:
        'Signed approval from Heinz-Jakob Neusser rejecting the clean hardware fix to protect profits and ordering staff to keep regulators in the dark.',
      details:
        'Executive development approval bearing Heinz-Jakob Neusser’s signature. It vetoes a €350-per-car clean-exhaust hardware upgrade as "unacceptable for US profit margins," approves the dual-mode cheat software instead, and attaches a July 2015 order telling staff to withhold the real cause from US regulators.',
      source: 'Wolfsburg Executive Archive',
      date: '2015-07-29',
      unlockedByDefault: false,
      unlockedBySuspectId: 's3'
    }
  ],
  contradictions: [
    {
      id: 'contra_01',
      suspectId: 's1',
      clueId: 'clue_02',
      alibiClaim:
        'The high highway exhaust readings are just an unintended sensor hiccup during cold starts and steep hills.',
      contradictionSummary:
        'The pulled car software explicitly tracks straight steering wheels and test speeds to detect lab rigs and shut off pollution controls on the road—proving deliberate cheat software, not a cold-start glitch.',
      stressSpike: 40,
      unlocksClueId: 'clue_04'
    },
    {
      id: 'contra_02',
      suspectId: 's2',
      clueId: 'clue_04',
      alibiClaim:
        'US compliance was open with regulators and honestly thought the problem was a minor glitch handled by the recall.',
      contradictionSummary:
        'The Internal Engineering Warning Email proves Oliver Schmidt was briefed directly on the illegal cheat software weeks before his August 2015 California meeting—shattering his claim of good-faith ignorance.',
      stressSpike: 40,
      unlocksClueId: 'clue_05'
    },
    {
      id: 'contra_03',
      suspectId: 's3',
      clueId: 'clue_05',
      alibiClaim:
        'Top leadership in Germany knew nothing about the cheat software; a few rogue engineers acted on their own.',
      contradictionSummary:
        'The Secret Regulator Briefing Deck confirms German executives dictated the strategy to conceal the cheat code from California officials—proving top-down direction rather than rogue engineers.',
      stressSpike: 45,
      unlocksClueId: 'clue_06'
    }
  ],
  solution: {
    culpritId: 's3',
    requiredClueId: 'clue_06',
    victoryTitle: 'CONSPIRACY EXPOSED — EXECUTIVE COVER-UP BROKEN',
    victorySummary:
      'Confronted with his own signed executive approval and cover-up order, Heinz-Jakob Neusser can no longer hide behind "rogue engineers." Prosecutors indict top leadership, halt illegal 2016 Clean Diesel sales, and force mandatory vehicle buybacks.',
    failureTitle: 'COVER-UP INTACT — THE TRAIL GOES COLD',
    failureSummary:
      'Without pinning the conspiracy directly on Heinz-Jakob Neusser with the Signed Executive Cover-Up Order, corporate lawyers blame mid-level engineers and shield top leadership—leaving half a million rigged diesels polluting highways.',
    realWorldImpact:
      'In reality, the 2015 Dieselgate scandal affected ~11 million vehicles worldwide (nearly 590,000 in the US), triggered over $30 billion in fines, buybacks, and clean-air funds, and pushed automakers toward zero-emission electric vehicles.'
  }
};
