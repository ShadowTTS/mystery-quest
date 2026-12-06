import type { CaseData } from '../types/game';

export const case01: CaseData = {
  id: 'case_01',
  caseNumber: 'CASE 01',
  title: 'The Clean Diesel Deception',
  subtitle: 'Based on the 2015 VW Dieselgate Scandal',
  year: 2015,
  location: 'California / Wolfsburg — EPA & CARB Joint Investigation',
  themeTag: 'Emissions Fraud & Environmental Accountability',
  premise:
    'Independent researchers at West Virginia University (ICCT) just tested "Clean Diesel" vehicles on real California highways. While the cars pass EPA lab emissions tests with flying colors, real-world road tests show nitrogen oxide (NOx) emissions up to 40 times above the legal limit. As an EPA forensic investigator, you must uncover whether this is a harmless sensor glitch or a deliberate software cover-up.',
  environmentalStakes:
    'Nearly half a million "Clean Diesel" vehicles are spewing illegal torrents of nitrogen oxides across American highways—accelerating ground-level ozone formation, urban smog, childhood asthma, and premature respiratory mortality while poisoning public trust in green automotive engineering.',
  suspects: [
    {
      id: 's1',
      name: 'James Liang',
      role: 'Lead Diesel Calibration Engineer',
      portraitUrl: '/portraits/s1.png',
      alibi:
        'Claims the road-test spike is just an unexpected hardware calibration bug during cold starts and steep highway grades.',
      secretTruth:
        'He helped write the "acoustic function" software back in 2006–2008 when the engine couldn’t meet US emissions standards without killing fuel economy. He is terrified of prison and will flip if cornered with technical proof.',
      personality:
        'Anxious, hyper-technical, sweats under forensic scrutiny, and hides behind engine calibration jargon until backed into an inescapable corner.',
      initialStress: 28,
      breakingThreshold: 75,
      triggerClueId: 'clue_02',
      unlocksClueId: 'clue_04',
      suggestedQuestions: [
        'Why do NOx emissions vanish the second these engines hit a dynamometer?',
        'If this is a cold-start glitch, why did highway runs stay 40x over limit?',
        'Who wrote the calibration tables that toggle exhaust aftertreatment?'
      ]
    },
    {
      id: 's2',
      name: 'Oliver Schmidt',
      role: 'Head of US Environmental & Engineering Office',
      portraitUrl: '/portraits/s2.png',
      alibi:
        'Claims the company has been fully transparent with US regulators (CARB & EPA) and already issued a voluntary software recall to fix the "technical glitch."',
      secretTruth:
        'He was briefed on the illegal defeat device in 2015 and deliberately lied to California regulators in August 2015, blaming "irregularities" to buy time so the company could keep selling 2016 models.',
      personality:
        'Polished corporate liaison with a rehearsed PR cadence who deflects behind regulatory procedure until confronted with proof he knew before August 2015.',
      initialStress: 20,
      breakingThreshold: 75,
      triggerClueId: 'clue_04',
      unlocksClueId: 'clue_05',
      suggestedQuestions: [
        'Why did your 2014 voluntary recall leave highway NOx emissions untouched?',
        'What exactly did you tell CARB officials during your August 2015 briefing?',
        'Were you informed about the "acoustic function" before meeting regulators?'
      ]
    },
    {
      id: 's3',
      name: 'Heinz-Jakob Neusser',
      role: 'Head of Engine Development',
      portraitUrl: '/portraits/s3.png',
      alibi:
        'Claims executive leadership had zero knowledge of any defeat device and that any illegal code must have been the work of a few "rogue engineers."',
      secretTruth:
        'He explicitly approved the deployment of the defeat device to hit US sales targets and personally ordered engineers to stonewall US regulators after the 2014 WVU study leaked.',
      personality:
        'Icy, commanding, condescending executive who treats regulators as minor nuisances and shifts blame downward until confronted with a direct paper trail to Wolfsburg leadership.',
      initialStress: 15,
      breakingThreshold: 75,
      triggerClueId: 'clue_05',
      unlocksClueId: 'clue_06',
      suggestedQuestions: [
        'How could "rogue engineers" deploy hidden code across 500,000 vehicles undetected?',
        'Why did Wolfsburg reject the compliant SCR hardware fix in favor of software?',
        'Did you personally authorize the strategy used to stall California regulators?'
      ]
    }
  ],
  clues: [
    {
      id: 'clue_01',
      title: 'WVU Real-World Road Test Report (2014)',
      category: 'telemetry',
      summary:
        'Independent telemetry showing NOx emissions 15x–40x over the legal limit on highways, despite passing every lab test.',
      details:
        'ICCT & West Virginia University Portable Emissions Measurement System (PEMS) logs from I-5 and California coastal routes. Vehicles passed EPA FTP-75 lab certification cleanly, yet emitted up to 40x the 0.07 g/mi US Tier 2 Bin 5 NOx limit under steady highway cruising.',
      source: 'West Virginia University CAFEE / ICCT',
      date: '2014-05-15',
      unlockedByDefault: true
    },
    {
      id: 'clue_02',
      title: 'ECU Dyno-Mode Code Snippet',
      category: 'code',
      summary:
        'Extracted firmware showing the car checks steering wheel angle, barometric pressure, and speed to detect if it’s on a lab test rig, then alters emissions output.',
      details:
        'Decompiled Bosch EDC17 engine control unit routine labeled "Akustikfunktion". Monitors steering angle delta (≈0°), ambient barometric pressure, elapsed time, and exact FTP-75 speed-vs-time curve. When test-rig conditions match, EGR & LNT aftertreatment runs at full capacity; on open roads, NOx scrubbing throttles down.',
      source: 'EPA National Vehicle & Fuel Emissions Lab',
      date: '2015-07-09',
      unlockedByDefault: true
    },
    {
      id: 'clue_03',
      title: '2014 Voluntary Recall Patch Notes',
      category: 'document',
      summary:
        'Official memo claiming a minor software update fixed the emissions discrepancy, even though post-recall tests still failed on the road.',
      details:
        'Service Campaign 23O6 technical bulletin submitted to CARB/EPA attributing elevated road NOx to "sensor drift and thermal calibration anomalies." Follow-up CARB road verification in May 2015 recorded virtually zero NOx reduction after the patch.',
      source: 'US Environmental & Engineering Office Filing',
      date: '2014-12-03',
      unlockedByDefault: true
    },
    {
      id: 'clue_04',
      title: 'Internal "Acoustic Function" Email',
      category: 'communication',
      summary:
        'Engineering thread confirming the defeat device was deliberately designed to bypass US EPA limits and that US compliance was briefed.',
      details:
        'Recovered 2007–2015 email chain involving James Liang detailing how the EA 189 engine could not pass US Tier 2 Bin 5 NOx standards without sacrificing fuel economy or installing costly urea tanks. Final 2015 message copies US compliance liaison Oliver Schmidt with full technical exposure warnings.',
      source: 'DOJ Subpoena — Calibration Archive #441-B',
      date: '2015-07-27',
      unlockedByDefault: false,
      unlockedBySuspectId: 's1'
    },
    {
      id: 'clue_05',
      title: 'August 2015 CARB Briefing Slide Deck',
      category: 'document',
      summary:
        'Internal strategy deck instructing Oliver Schmidt to conceal the defeat device from California regulators on orders from Wolfsburg leadership.',
      details:
        'Confidential talking-points deck marked "NUR FÜR INTERNEN GEBRAUCH" prepared ahead of the August 19, 2015 CARB meeting. Directs Schmidt to frame the road-test failure as "isolated technical irregularities" and avoid disclosing the defeat-device logic until 2016 model-year EPA certificates were secured under Wolfsburg executive mandate.',
      source: 'Auburn Hills Compliance Vault (Recovered)',
      date: '2015-08-17',
      unlockedByDefault: false,
      unlockedBySuspectId: 's2'
    },
    {
      id: 'clue_06',
      title: 'Executive Sign-Off & Cover-Up Directive',
      category: 'directive',
      summary:
        'Signed development approval from Heinz-Jakob Neusser authorizing the defeat device and rejecting the costly hardware fix.',
      details:
        'Board-level powertrain sign-off bearing Heinz-Jakob Neusser’s signature. Rejects the €350-per-vehicle SCR hardware upgrade as "unacceptable for US margin targets," approves deployment of the dual-map calibration software, and appends a July 2015 directive instructing staff to withhold root-cause disclosure from EPA/CARB.',
      source: 'Wolfsburg Engine Development Directorate',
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
        'The road-test NOx spike is just an unintended hardware calibration bug during cold starts and steep highway grades.',
      contradictionSummary:
        'The extracted ECU firmware explicitly monitors steering angle, barometric pressure, and exact dyno speed curves to detect lab rigs—proving intentional defeat-device engineering, not a cold-start bug.',
      stressSpike: 40,
      unlocksClueId: 'clue_04'
    },
    {
      id: 'contra_02',
      suspectId: 's2',
      clueId: 'clue_04',
      alibiClaim:
        'US compliance was transparent with regulators and believed the issue was a minor technical glitch addressed by the voluntary recall.',
      contradictionSummary:
        'The internal "Acoustic Function" thread proves Schmidt was explicitly briefed on the illegal defeat device before his August 2015 CARB meeting—shattering his claim of good-faith ignorance.',
      stressSpike: 40,
      unlocksClueId: 'clue_05'
    },
    {
      id: 'contra_03',
      suspectId: 's3',
      clueId: 'clue_05',
      alibiClaim:
        'Executive leadership in Wolfsburg knew nothing about the emissions software; a few rogue engineers acted entirely on their own.',
      contradictionSummary:
        'The August 2015 CARB briefing deck confirms the concealment strategy was dictated directly by Wolfsburg executive leadership, proving top-down authorization rather than rogue engineers.',
      stressSpike: 45,
      unlocksClueId: 'clue_06'
    }
  ],
  solution: {
    culpritId: 's3',
    requiredClueId: 'clue_06',
    victoryTitle: 'CONSPIRACY EXPOSED — EXECUTIVE COVER-UP BROKEN',
    victorySummary:
      'Confronted with his own signed development approval and cover-up directive, Heinz-Jakob Neusser can no longer hide behind the "rogue engineers" defense. The DOJ indicts Wolfsburg leadership, halting illegal 2016 Clean Diesel sales and forcing mandatory buybacks and emissions remediation.',
    failureTitle: 'COVER-UP INTACT — THE TRAIL GOES COLD',
    failureSummary:
      'Without pinning the conspiracy directly on Heinz-Jakob Neusser with the signed Executive Cover-Up Directive, Wolfsburg attorneys successfully scapegoat mid-level engineers and bury executive culpability—leaving half a million rigged diesels poisoning highways.',
    realWorldImpact:
      'In reality, the 2015 Dieselgate exposure affected ~11 million vehicles worldwide (nearly 590,000 in the US), triggered over $30 billion in fines, buybacks, and environmental mitigation trusts, and accelerated the global regulatory shift toward zero-emission electric vehicles.'
  }
};
