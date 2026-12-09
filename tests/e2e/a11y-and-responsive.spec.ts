import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import path from 'node:path';

const SCRATCH_DIR =
  'C:\\Users\\HP\\.gemini\\antigravity\\brain\\89b595a0-1875-4127-8255-024e94df5850\\scratch';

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

test.describe('Accessibility & Multi-Viewport Layout Verification', () => {
  test('Passes axe-core WCAG 2.2 AA audit across all game phases', async ({
    page
  }) => {
    await page.addInitScript(() => window.localStorage.clear());
    await page.route('**/api/groq', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  reply:
                    'Cold-start testing is unpredictable on mountain highways, Investigator.',
                  stressDelta: 12,
                  lieDetected: false,
                  unlockedClueId: null,
                  demeanor: 'He shifts slightly and avoids direct eye contact.',
                  suggestedFollowUps: [
                    'Why did flat highway runs also exceed limits?',
                    'When was the engine software finalized?',
                    'Did anyone test repaired vehicles on roads?'
                  ]
                })
              }
            }
          ]
        })
      });
    });

    const assertNoSeriousA11y = async (label: string) => {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
        .analyze();
      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious'
      );
      expect(
        seriousOrCritical,
        `${label} serious/critical axe violations: ${JSON.stringify(seriousOrCritical)}`
      ).toEqual([]);
    };

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Mystery\s*Quest/i })).toBeVisible();
    await assertNoSeriousA11y('TitleScreen');

    // Cutscene 1: Case Intro
    await page.getByRole('button', { name: 'Enter city' }).click();
    await expect(page.getByLabel('Story cutscene')).toBeVisible();
    await expect(page.locator('#root > div > div')).toHaveCSS('opacity', '1');
    await assertNoSeriousA11y('CutsceneIntro');
    await page.getByRole('button', { name: /Skip cutscene/i }).click();
    await expect(page.getByLabel('Story cutscene')).toBeHidden();

    // Explore Street
    await expect(page.getByText('Midtown Precinct · Harbor Blvd')).toBeVisible();
    await assertNoSeriousA11y('ExploreWorld');

    // Walk into Industrial Test Bay 04 -> Scene Arrival Cutscene
    await walkUntil(page, ['ArrowLeft'], async () =>
      page.getByRole('heading', { name: 'Cold Rollers, Warm Engine' }).isVisible()
    );
    await expect(page.locator('#root > div > div')).toHaveCSS('opacity', '1');
    await assertNoSeriousA11y('CutsceneSceneArrival');
    await page.getByRole('button', { name: /Skip cutscene/i }).click();
    await expect(page.getByLabel('Story cutscene')).toBeHidden();

    // Collect Clue 01 & audit Clue Inspection Modal
    await walkUntil(page, ['ArrowLeft'], async () =>
      page.getByRole('button', { name: /Inspect PEMS exhaust rig/i }).isVisible()
    );
    await page.getByRole('button', { name: /Inspect PEMS exhaust rig/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await assertNoSeriousA11y('ClueInspectModal');
    await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();

    // Collect Clue 02
    await walkUntil(page, ['ArrowUp'], async () => {
      const yStr = await page.locator('[data-player-y]').getAttribute('data-player-y');
      return Number(yStr ?? '999') <= 590;
    });
    await walkUntil(page, ['ArrowLeft'], async () =>
      page.getByRole('button', { name: /Inspect ECU diagnostic laptop/i }).isVisible()
    );
    await page.getByRole('button', { name: /Inspect ECU diagnostic laptop/i }).click();
    await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();

    // Collect Clue 03
    await walkUntil(page, ['ArrowLeft'], async () => {
      const xStr = await page.locator('[data-player-x]').getAttribute('data-player-x');
      return Number(xStr ?? '999') <= 275;
    });
    await walkUntil(page, ['ArrowDown'], async () =>
      page.getByRole('button', { name: /Search compliance cabinet/i }).isVisible()
    );
    await page.getByRole('button', { name: /Search compliance cabinet/i }).click();
    await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();

    // Enter Interrogation Cutscene
    await page.getByRole('button', { name: /Enter interrogation/i }).click();
    await expect(page.getByLabel('Story cutscene')).toBeVisible();
    await expect(page.locator('#root > div > div')).toHaveCSS('opacity', '1');
    await assertNoSeriousA11y('CutsceneInterrogation');
    await page.getByRole('button', { name: /Skip cutscene/i }).click();
    await expect(page.getByLabel('Story cutscene')).toBeHidden();

    // Interrogation Room + Drawer + Accusation + Ending
    await expect(page.locator('img[src="/scenes/interrogation-bg.png"]')).toBeVisible();
    await expect(
      page.getByRole('button', {
        name: /Why did these cars pass every lab test/i
      })
    ).toBeVisible();
    await page.keyboard.press('1');
    await expect(page.getByText('Listening to suspect response…')).toBeHidden();
    await expect(
      page.getByText('He shifts slightly and avoids direct eye contact.')
    ).toBeVisible();
    await expect(
      page.getByRole('button', {
        name: /Did anyone test repaired vehicles on roads\?/i
      })
    ).toHaveCSS('opacity', '1');
    await assertNoSeriousA11y('InterrogationRoom');

    await page.keyboard.press('e');
    const drawer = page.getByRole('dialog', { name: /Evidence locker/i });
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveCSS('transform', 'none');
    await expect(drawer.locator('..')).toHaveCSS('opacity', '1');
    await assertNoSeriousA11y('EvidenceDrawer');
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    await page.getByRole('button', { name: 'Make accusation' }).click();
    await expect(page.getByRole('heading', { name: 'Final accusation' })).toBeVisible();
    await assertNoSeriousA11y('AccusationView');

    await page.getByRole('button', { name: /Heinz-Jakob Neusser/i }).click();
    await page.getByRole('button', { name: /Highway Emissions Road Test/i }).click();
    await page.getByRole('button', { name: 'Submit verdict' }).click();
    await expect(page.getByRole('heading', { name: 'Cover-up succeeded' })).toBeVisible();
    await assertNoSeriousA11y('EndingScreen');
  });

  for (const vp of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 1024, height: 768 }
  ]) {
    test(`Zero HUD overlap across Exploration, Cutscene, and Interrogation at ${vp.width}x${vp.height}`, async ({
      page
    }) => {
      await page.setViewportSize(vp);
      await page.addInitScript(() => window.localStorage.clear());
      await page.goto('/');

      await page.getByRole('button', { name: 'Enter city' }).click();
      await page.getByRole('button', { name: /Skip cutscene/i }).click();
      await expect(page.getByLabel('Story cutscene')).toBeHidden();
      await expect(page.getByText('Midtown Precinct · Harbor Blvd')).toBeVisible();

      // Check Exploration header buttons never overlap or clip offscreen
      const exploreHeaderBoxes = await page.evaluate(() => {
        const header = document.querySelector('header');
        if (!header) return [];
        return Array.from(header.querySelectorAll('button')).map((b) => {
          const r = b.getBoundingClientRect();
          return {
            text: b.textContent?.trim(),
            left: Math.round(r.left),
            right: Math.round(r.right),
            top: Math.round(r.top),
            bottom: Math.round(r.bottom)
          };
        });
      });
      for (let i = 0; i < exploreHeaderBoxes.length; i++) {
        expect(exploreHeaderBoxes[i].right).toBeLessThanOrEqual(vp.width);
        for (let j = i + 1; j < exploreHeaderBoxes.length; j++) {
          const a = exploreHeaderBoxes[i];
          const b = exploreHeaderBoxes[j];
          const ox = a.left < b.right && a.right > b.left;
          const oy = a.top < b.bottom && a.bottom > b.top;
          expect(ox && oy, `Explore HUD overlap: ${a.text} & ${b.text}`).toBe(false);
        }
      }

      if (vp.width === 1280) {
        // Walk onto Harbor Blvd street and capture exploration screenshot
        await walkUntil(page, ['ArrowLeft'], async () => {
          const xStr = await page.locator('[data-player-x]').getAttribute('data-player-x');
          return Number(xStr ?? '999') <= 1180;
        });
        await page.screenshot({ path: path.join(SCRATCH_DIR, 'explore-street.png') });
      }

      // Walk into Test Bay 04 -> Scene Arrival Cutscene
      await walkUntil(page, ['ArrowLeft'], async () =>
        page.getByRole('heading', { name: 'Cold Rollers, Warm Engine' }).isVisible()
      );
      if (vp.width === 1280) {
        await expect(page.getByLabel('Story cutscene')).toHaveCSS('opacity', '1');
        await page.screenshot({
          path: path.join(SCRATCH_DIR, 'cutscene-scene-arrival.png')
        });
      }
      await page.getByRole('button', { name: /Skip cutscene/i }).click();
      await expect(page.getByLabel('Story cutscene')).toBeHidden();

      // Collect 3 clues -> capture crime scene screenshot before leaving bay
      await walkUntil(page, ['ArrowLeft'], async () =>
        page.getByRole('button', { name: /Inspect PEMS exhaust rig/i }).isVisible()
      );
      if (vp.width === 1280) {
        await page.screenshot({
          path: path.join(SCRATCH_DIR, 'explore-crime-scene.png')
        });
      }
      await page.getByRole('button', { name: /Inspect PEMS exhaust rig/i }).click();
      await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();

      await walkUntil(page, ['ArrowUp'], async () => {
        const yStr = await page.locator('[data-player-y]').getAttribute('data-player-y');
        return Number(yStr ?? '999') <= 590;
      });
      await walkUntil(page, ['ArrowLeft'], async () =>
        page.getByRole('button', { name: /Inspect ECU diagnostic laptop/i }).isVisible()
      );
      await page.getByRole('button', { name: /Inspect ECU diagnostic laptop/i }).click();
      await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();

      await walkUntil(page, ['ArrowLeft'], async () => {
        const xStr = await page.locator('[data-player-x]').getAttribute('data-player-x');
        return Number(xStr ?? '999') <= 275;
      });
      await walkUntil(page, ['ArrowDown'], async () =>
        page.getByRole('button', { name: /Search compliance cabinet/i }).isVisible()
      );
      await page.getByRole('button', { name: /Search compliance cabinet/i }).click();
      await page.getByRole('button', { name: 'Log into Evidence Locker' }).click();

      // Interrogation Cutscene -> Capture screenshot at 1280x800
      await page.getByRole('button', { name: /Enter interrogation/i }).click();
      await expect(page.getByLabel('Story cutscene')).toBeVisible();
      if (vp.width === 1280) {
        await expect(page.getByLabel('Story cutscene')).toHaveCSS('opacity', '1');
        await page.screenshot({
          path: path.join(SCRATCH_DIR, 'cutscene-interrogation.png')
        });
      }
      await page.getByRole('button', { name: /Skip cutscene/i }).click();
      await expect(page.getByLabel('Story cutscene')).toBeHidden();

      await expect(page.locator('img[src="/scenes/interrogation-bg.png"]')).toBeVisible();
      const makeAccusationBtn = page.getByRole('button', { name: 'Make accusation' });
      await expect(makeAccusationBtn).toBeVisible();
      await expect(page.locator('#root > div > div')).toHaveCSS('opacity', '1');
      await expect(page.locator('header')).toBeVisible();

      const headerBoxes = await page.evaluate(() => {
        const header = document.querySelector('header');
        if (!header) return [];
        return Array.from(header.querySelectorAll('button')).map((b) => {
          const r = b.getBoundingClientRect();
          return {
            text: b.textContent?.trim(),
            left: Math.round(r.left),
            right: Math.round(r.right),
            top: Math.round(r.top),
            bottom: Math.round(r.bottom)
          };
        });
      });
      for (let i = 0; i < headerBoxes.length; i++) {
        expect(headerBoxes[i].right).toBeLessThanOrEqual(vp.width);
        for (let j = i + 1; j < headerBoxes.length; j++) {
          const a = headerBoxes[i];
          const b = headerBoxes[j];
          const ox = a.left < b.right && a.right > b.left;
          const oy = a.top < b.bottom && a.bottom > b.top;
          expect(ox && oy, `HUD overlap: ${a.text} & ${b.text}`).toBe(false);
        }
      }
    });
  }
});



