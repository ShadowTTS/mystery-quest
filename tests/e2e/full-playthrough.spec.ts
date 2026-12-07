import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function installCleanStorage(page: Page) {
  await page.addInitScript(() => {
    if (!window.sessionStorage.getItem('__mq_test_init')) {
      window.localStorage.clear();
      window.sessionStorage.setItem('__mq_test_init', '1');
    }
  });
}

async function walkUntil(
  page: Page,
  keys: string[],
  predicate: () => Promise<boolean>,
  timeoutMs = 8000
) {
  for (const k of keys) await page.keyboard.down(k);
  const start = Date.now();
  try {
    while (Date.now() - start < timeoutMs) {
      if (await predicate()) return;
      await page.waitForTimeout(80);
    }
    throw new Error(`walkUntil(${keys.join('+')}) timed out after ${timeoutMs}ms`);
  } finally {
    for (const k of [...keys].reverse()) await page.keyboard.up(k);
  }
}

async function playFromCityToInterrogation(page: Page, withStepAssertions = false) {
  // 1. Intro Cutscene -> Harbor Blvd Exploration
  const cutsceneHeading = page.getByLabel('Story cutscene');
  await expect(cutsceneHeading).toBeVisible();
  if (withStepAssertions) {
    await expect(page.getByText('Beat 1 / 2')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Beat 2 / 2')).toBeVisible();
    await page.getByRole('button', { name: 'Begin' }).click();
  } else {
    await page.getByRole('button', { name: /Skip cutscene/i }).click();
  }
  await expect(cutsceneHeading).toBeHidden();
  await expect(
    page.getByText('Midtown Precinct · Harbor Blvd')
  ).toBeVisible();

  if (withStepAssertions) {
    await page.keyboard.press('m');
    await expect(
      page.getByRole('switch', { name: /Motion:/i })
    ).toHaveAttribute('aria-checked', 'false');
    const frozenMatch = await page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          const canvas = document.querySelector('canvas');
          const snap0 = canvas?.toDataURL() ?? '';
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              const snap1 = canvas?.toDataURL() ?? '';
              resolve(snap0.length > 0 && snap0 === snap1);
            });
          });
        })
    );
    expect(frozenMatch).toBe(true);
    await page.keyboard.press('m');
  }

  // 2. Walk west along Harbor Blvd until entering Industrial Test Bay 04 gate cutscene
  await walkUntil(page, ['ArrowLeft'], async () =>
    page.getByRole('heading', { name: 'Cold Rollers, Warm Engine' }).isVisible()
  );
  if (withStepAssertions) {
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Begin' }).click();
  } else {
    await page.getByRole('button', { name: /Skip cutscene/i }).click();
  }
  await expect(page.getByLabel('Story cutscene')).toBeHidden();
  await expect(
    page.getByText('Industrial Test Bay 04 · Emissions Plant')
  ).toBeVisible();

  // 3. Collect Clue 01 (PEMS exhaust cart right past gate)
  await walkUntil(page, ['ArrowLeft'], async () =>
    page.getByRole('button', { name: /Inspect PEMS exhaust rig/i }).isVisible()
  );
  await page.getByRole('button', { name: /Inspect PEMS exhaust rig/i }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();
  await expect(page.getByRole('button', { name: 'Clues 1/3' })).toBeVisible();

  // 4. Walk north around sedan and inspect Clue 02 (ECU diagnostic laptop)
  await walkUntil(page, ['ArrowUp'], async () => {
    const yStr = await page
      .locator('[data-player-y]')
      .getAttribute('data-player-y');
    return Number(yStr ?? '999') <= 590;
  });
  await walkUntil(page, ['ArrowLeft'], async () =>
    page
      .getByRole('button', { name: /Inspect ECU diagnostic laptop/i })
      .isVisible()
  );
  await page
    .getByRole('button', { name: /Inspect ECU diagnostic laptop/i })
    .click();
  await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();
  await expect(page.getByRole('button', { name: 'Clues 2/3' })).toBeVisible();

  // 5. Walk west then south into compliance alcove for Clue 03 (2014 Recall Filing)
  await walkUntil(page, ['ArrowLeft'], async () => {
    const xStr = await page
      .locator('[data-player-x]')
      .getAttribute('data-player-x');
    return Number(xStr ?? '999') <= 275;
  });
  await walkUntil(page, ['ArrowDown'], async () =>
    page.getByRole('button', { name: /Search compliance cabinet/i }).isVisible()
  );
  await page.getByRole('button', { name: /Search compliance cabinet/i }).click();
  await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();
  await expect(page.getByRole('button', { name: 'Clues 3/3' })).toBeVisible();

  // 6. Enter Interrogation Wing -> plays Interrogation Entry Cutscene -> Chamber
  await page.getByRole('button', { name: /Enter interrogation/i }).click();
  await expect(page.getByLabel('Story cutscene')).toBeVisible();
  if (withStepAssertions) {
    await expect(page.getByText('All Exhibits Bagged')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Begin' }).click();
  } else {
    await page.getByRole('button', { name: /Skip cutscene/i }).click();
  }
  await expect(page.getByLabel('Story cutscene')).toBeHidden();
  await expect(page.locator('img[src="/scenes/interrogation-bg.png"]')).toBeVisible();
}

async function mockGroqRoute(page: Page, options?: { status?: number }) {
  await page.route('**/api/groq', async (route) => {
    if (options?.status && options.status >= 400) {
      await route.fulfill({
        status: options.status,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Mocked upstream unavailable' })
      });
      return;
    }

    const body = route.request().postDataJSON() as {
      messages?: Array<{ role: string; content: string }>;
    };
    const systemPrompt = body.messages?.[0]?.content ?? '';
    const lastUser =
      body.messages?.[body.messages.length - 1]?.content ?? '';

    const isBrokenAlready = systemPrompt.includes('ALREADY collapsed earlier');
    const isS1 = systemPrompt.includes('James Liang');
    const isS2 = systemPrompt.includes('Oliver Schmidt');
    const isS3 = systemPrompt.includes('Heinz-Jakob Neusser');

    let payload: Record<string, unknown>;

    if (isBrokenAlready) {
      payload = {
        reply: 'I already told you everything on the record. Follow the trail upward.',
        stressDelta: 2,
        lieDetected: false,
        unlockedClueId: null,
        demeanor: 'He slumps back quietly with both hands open on the table.',
        suggestedFollowUps: [
          'Who reviewed your notes next?',
          'Did anyone object at the time?',
          'When did those emails reach headquarters?'
        ]
      };
    } else if (isS1 && lastUser.includes('(clue_02)')) {
      payload = {
        reply: 'Wait—you pulled the lab-detection code? Compliance was warned in writing years ago!',
        stressDelta: 45,
        lieDetected: true,
        unlockedClueId: 'clue_04',
        demeanor: 'His shoulders drop and his hands shake slightly on the table edge.',
        suggestedFollowUps: [
          'Who in compliance read that warning email?',
          'When was the final warning message sent?',
          'Did headquarters know the clean hardware was skipped?'
        ]
      };
    } else if (isS2 && lastUser.includes('(clue_04)')) {
      payload = {
        reply: 'Fine—German headquarters told me to call it minor glitches before August.',
        stressDelta: 42,
        lieDetected: true,
        unlockedClueId: 'clue_05',
        demeanor: 'He loosens his collar and drops his gaze toward the table.',
        suggestedFollowUps: [
          'Who sent the talking points deck before August?',
          'Did Neusser review your briefing notes?',
          'Why stall until 2016 sales cleared?'
        ]
      };
    } else if (isS3 && lastUser.includes('(clue_05)')) {
      payload = {
        reply: 'Put that deck down—we cut the €350 exhaust parts to protect US profit margins!',
        stressDelta: 48,
        lieDetected: true,
        unlockedClueId: 'clue_06',
        demeanor: 'His jaw locks tight and his posture goes rigid.',
        suggestedFollowUps: [
          'Where is your signed development order?',
          'Who else on the board voted against hardware?',
          'Did you order staff to stall US regulators?'
        ]
      };
    } else {
      payload = {
        reply:
          'Steep hills and cold starts skew exhaust sensors—nothing more than a calibration quirk.',
        stressDelta: 15,
        lieDetected: false,
        unlockedClueId: null,
        demeanor: 'He taps a pen twice against his notepad before answering.',
        suggestedFollowUps: [
          'Why did every indoor lab run pass with zero error?',
          'How long does a cold-start glitch last on flat highways?',
          'Who approved the sensor setup before launch?'
        ]
      };
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify(payload)
            }
          }
        ]
      })
    });
  });
}

test.describe('Mystery Quest Full Gameplay & State Integrity', () => {
  test('Title modal focus trap, Walk-to-scene & 3-clue collection with cutscenes, Motion Freeze, Rattled vs Broken, Win chain & Replay', async ({
    page
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await installCleanStorage(page);
    await mockGroqRoute(page);
    await page.goto('/');

    // Title screen & distinct office background
    await expect(page.getByRole('heading', { name: /Mystery\s*Quest/i })).toBeVisible();
    await expect(page.locator('img[src="/scenes/title-bg.png"]')).toBeVisible();

    // Open How to Play and verify Tab focus trap + Escape return
    const howToBtn = page.getByRole('button', { name: 'How to play' });
    await howToBtn.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Walk with WASD');

    const closeBtn = dialog.getByRole('button', { name: 'Close instructions' });
    await expect(closeBtn).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(closeBtn).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(howToBtn).toBeFocused();

    // Enter City -> Cutscene Intro -> Walk Harbor Blvd -> Scene Arrival Cutscene -> Collect 3 Clues -> Interrogation Cutscene -> Interrogation
    await page.getByRole('button', { name: 'Enter city' }).click();
    await playFromCityToInterrogation(page, true);

    // Verify s1 stress >= 75% via routine sharp questioning enters "Rattled", NOT "Alibi broken", and keeps clues at 3/6
    for (let i = 0; i < 4; i++) {
      await page.getByRole('button', { name: /^1\s/ }).click();
      await expect(page.getByText('Listening to suspect response…')).toBeHidden();
    }
    await expect(page.getByText('Stress · Rattled')).toBeVisible();
    await expect(page.getByText('Rattled', { exact: true })).toBeVisible();
    await expect(page.getByText('Alibi broken')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: /Evidence\s+3\/6/i })
    ).toBeVisible();

    // Present Exhibit 02 (clue_02) to s1 -> breaks alibi & unlocks clue_04
    await page.keyboard.press('e');
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await drawer.getByRole('button', { name: 'Present clue' }).nth(1).click();
    await expect(drawer).toBeHidden();
    await page.getByRole('button', { name: 'Confront suspect' }).click();
    await expect(
      page.getByText('New evidence unlocked: Internal Engineering Warning Email')
    ).toBeVisible();
    await expect(page.getByText('Alibi broken')).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Evidence\s+4\/6/i })
    ).toBeVisible();

    // Re-presenting clue_02 to broken s1 does NOT duplicate crack or change Evidence count
    await page.keyboard.press('e');
    await page
      .getByRole('dialog', { name: /Evidence locker/i })
      .getByRole('button', { name: 'Present clue' })
      .nth(1)
      .click();
    await expect(drawer).toBeHidden();
    await page.getByRole('button', { name: 'Confront suspect' }).click();
    await expect(page.getByText('Listening to suspect response…')).toBeHidden();
    await expect(
      page.getByRole('button', { name: /Evidence\s+4\/6/i })
    ).toBeVisible();

    // Switch to s2 (Oliver Schmidt) & present clue_04 -> unlocks clue_05
    await page.getByRole('button', { name: /02 · Schmidt/i }).click();
    await page.keyboard.press('e');
    await page
      .getByRole('dialog', { name: /Evidence locker/i })
      .getByRole('button', { name: 'Present clue' })
      .nth(3)
      .click();
    await expect(drawer).toBeHidden();
    await page.getByRole('button', { name: 'Confront suspect' }).click();
    await expect(
      page.getByText('New evidence unlocked: Secret Regulator Briefing Deck')
    ).toBeVisible();

    // Switch to s3 (Heinz-Jakob Neusser) & present clue_05 -> unlocks clue_06
    await page.getByRole('button', { name: /03 · Neusser/i }).click();
    await page.keyboard.press('e');
    await page
      .getByRole('dialog', { name: /Evidence locker/i })
      .getByRole('button', { name: 'Present clue' })
      .nth(4)
      .click();
    await expect(drawer).toBeHidden();
    await page.getByRole('button', { name: 'Confront suspect' }).click();
    await expect(
      page.getByText('New evidence unlocked: Signed Executive Cover-Up Order')
    ).toBeVisible();

    // Check Transcript uses Demeanor (zero Subtext leaks)
    await page.keyboard.press('l');
    const transcript = page.getByRole('dialog', { name: /Transcript/i });
    await expect(transcript).toBeVisible();
    await expect(transcript).not.toContainText('Subtext:');
    await expect(transcript).toContainText('Demeanor:');
    await page.keyboard.press('Escape');
    await expect(transcript).toBeHidden();

    // Make final accusation: s3 + clue_06 -> Case closed victory
    await page.getByRole('button', { name: 'Make accusation' }).click();
    await page
      .getByRole('button', { name: /Heinz-Jakob Neusser.*Head of Engine Development/i })
      .click();
    await page
      .getByRole('button', { name: /Signed Executive Cover-Up Order/i })
      .click();
    await page.getByRole('button', { name: 'Submit verdict' }).click();

    await expect(page.getByRole('heading', { name: 'Case closed' })).toBeVisible();
    await expect(page.getByText('Suspect broken', { exact: true })).toHaveCount(3);

    // Replay resets clean back to Briefing with 0 collected clues
    await page.getByRole('button', { name: 'Replay case', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Enter city' })).toBeVisible();
    await page.getByRole('button', { name: 'Enter city' }).click();
    await expect(page.getByLabel('Story cutscene')).toBeVisible();
    await page.getByRole('button', { name: /Skip cutscene/i }).click();
    await expect(page.getByLabel('Story cutscene')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Clues 0/3' })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('Persists investigation state across page reload and handles wrong accusation ending', async ({
    page
  }) => {
    await installCleanStorage(page);
    await mockGroqRoute(page);
    await page.goto('/');

    await page.getByRole('button', { name: 'Enter city' }).click();
    await playFromCityToInterrogation(page, false);

    // Unlock clue_04 and verify ← City returns to playable street outside Precinct with 3/3 clues intact
    await page.keyboard.press('e');
    await page
      .getByRole('dialog', { name: /Evidence locker/i })
      .getByRole('button', { name: 'Present clue' })
      .nth(1)
      .click();
    await page.getByRole('button', { name: 'Confront suspect' }).click();
    await expect(
      page.getByRole('button', { name: /Evidence\s+4\/6/i })
    ).toBeVisible();

    await page.getByRole('button', { name: 'Back to city map' }).click();
    await expect(
      page.getByText('Midtown Precinct · Harbor Blvd')
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clues 3/3' })).toBeVisible();

    // Navigate from City back to Title Menu -> verify Continue case & New game options, then Continue back into Interrogation
    await page.getByRole('button', { name: 'Mystery Quest' }).click();
    await expect(page.getByRole('button', { name: 'Continue case' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
    await page.getByRole('button', { name: 'Continue case' }).click();
    await expect(page.locator('img[src="/scenes/interrogation-bg.png"]')).toBeVisible();

    // Reload browser and confirm persisted state survives intact
    await page.reload();
    await expect(
      page.getByRole('button', { name: /Evidence\s+4\/6/i })
    ).toBeVisible();
    await expect(page.getByText('Alibi broken')).toBeVisible();

    // Return to Title and verify New game resets back to intro cutscene -> street explore 0/3 clues
    await page.getByRole('button', { name: 'Back to city map' }).click();
    await page.getByRole('button', { name: 'Mystery Quest' }).click();
    await page.getByRole('button', { name: 'New game' }).click();
    await expect(page.getByLabel('Story cutscene')).toBeVisible();
    await page.getByRole('button', { name: /Skip cutscene/i }).click();
    await expect(page.getByLabel('Story cutscene')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Clues 0/3' })).toBeVisible();

    // Walk & collect again to verify wrong accusation -> Cover-up succeeded
    await walkUntil(page, ['ArrowLeft'], async () =>
      page.getByRole('heading', { name: 'Cold Rollers, Warm Engine' }).isVisible()
    );
    await page.getByRole('button', { name: /Skip cutscene/i }).click();
    await expect(page.getByLabel('Story cutscene')).toBeHidden();
    await walkUntil(page, ['ArrowLeft'], async () =>
      page.getByRole('button', { name: /Inspect PEMS exhaust rig/i }).isVisible()
    );
    await page.getByRole('button', { name: /Inspect PEMS exhaust rig/i }).click();
    await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();
    await walkUntil(page, ['ArrowUp'], async () => {
      const yStr = await page
        .locator('[data-player-y]')
        .getAttribute('data-player-y');
      return Number(yStr ?? '999') <= 590;
    });
    await walkUntil(page, ['ArrowLeft'], async () =>
      page
        .getByRole('button', { name: /Inspect ECU diagnostic laptop/i })
        .isVisible()
    );
    await page
      .getByRole('button', { name: /Inspect ECU diagnostic laptop/i })
      .click();
    await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();
    await walkUntil(page, ['ArrowLeft'], async () => {
      const xStr = await page
        .locator('[data-player-x]')
        .getAttribute('data-player-x');
      return Number(xStr ?? '999') <= 275;
    });
    await walkUntil(page, ['ArrowDown'], async () =>
      page.getByRole('button', { name: /Search compliance cabinet/i }).isVisible()
    );
    await page.getByRole('button', { name: /Search compliance cabinet/i }).click();
    await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();
    await page.getByRole('button', { name: /Enter interrogation/i }).click();
    await page.getByRole('button', { name: /Skip cutscene/i }).click();
    await expect(page.getByLabel('Story cutscene')).toBeHidden();

    await page.getByRole('button', { name: 'Make accusation' }).click();
    await page.getByRole('button', { name: /James Liang/i }).click();
    await page.getByRole('button', { name: /Highway Emissions Road Test/i }).click();
    await page.getByRole('button', { name: 'Submit verdict' }).click();
    await expect(
      page.getByRole('heading', { name: 'Cover-up succeeded' })
    ).toBeVisible();
  });

  test('Falls back cleanly without console errors when /api/groq returns 503', async ({
    page
  }) => {
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await installCleanStorage(page);
    await mockGroqRoute(page, { status: 503 });
    await page.goto('/');

    await page.getByRole('button', { name: 'Enter city' }).click();
    await playFromCityToInterrogation(page, false);

    await page.keyboard.press('1');
    await expect(page.getByText('Listening to suspect response…')).toBeHidden();
    await expect(page.getByText('Demeanor:').first()).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });
});



