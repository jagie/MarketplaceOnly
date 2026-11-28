import { expect, test } from '@playwright/test';
import { RULES } from '../../src/cleanup/rules';
import { ruleSelector } from '../../src/cleanup/stylesheet';
import {
  ALL_AREAS,
  allCombinations,
  hiddenCountInside,
  hiddenNonAdsInsideMain,
  openCapture,
  setCleanup,
  visibility,
} from './fixtures';

const TOP_BAR = '[role="banner"] [role="navigation"] li';

async function topBarItem(page: import('@playwright/test').Page, href: string) {
  return visibility(page, `${TOP_BAR}:has(a[href^="${href}"])`);
}

test.describe('top bar', () => {
  test('hides Home, Reels, Groups, and Gaming; keeps Marketplace, Messenger, search, and the logo', async ({
    page,
  }) => {
    await openCapture(page, 'marketplace');
    await setCleanup(page, ALL_AREAS, false);

    expect(await visibility(page, `${TOP_BAR}:has(a[href="/"])`)).toEqual([false]);
    expect(await topBarItem(page, '/reel')).toEqual([false]);
    expect(await topBarItem(page, '/groups')).toEqual([false]);
    expect(await topBarItem(page, '/gaming')).toEqual([false]);

    expect(await topBarItem(page, '/marketplace')).toEqual([true]);
    expect(await visibility(page, '[role="banner"] [role="button"][aria-label="Messenger"]:not([aria-hidden])')).toEqual([true]);
    expect(await visibility(page, '[aria-label="Search Facebook"]')).toEqual([true]);
    expect(await visibility(page, '[role="banner"] a[aria-label="Facebook"]')).toEqual([true]);
  });

  test('hides the notifications bell but keeps the Messenger button beside it', async ({ page }) => {
    await openCapture(page, 'marketplace');
    await setCleanup(page, ['notifications'], false);
    expect(await visibility(page, '[role="banner"] [role="button"][aria-label="Notifications"]:not([aria-hidden])')).toEqual([false]);
    expect(await visibility(page, '[role="banner"] [role="button"][aria-label="Messenger"]:not([aria-hidden])')).toEqual([true]);
    expect(await visibility(page, '[role="button"][aria-label="Your profile"]')).toEqual([true]);
  });

  test('hides the notifications pop-up if it is open', async ({ page }) => {
    await openCapture(page, 'notificationsOpen');
    await setCleanup(page, ['notifications'], false);
    expect(await visibility(page, '[role="dialog"][aria-label="Notifications"]')).toEqual([false]);
  });

  test('turning an area back on shows it instantly', async ({ page }) => {
    await openCapture(page, 'marketplace');
    await setCleanup(page, ['groups'], false);
    expect(await topBarItem(page, '/groups')).toEqual([false]);
    await setCleanup(page, [], false);
    expect(await topBarItem(page, '/groups')).toEqual([true]);
  });

  test('the same top bar is cleaned up on profiles', async ({ page }) => {
    await openCapture(page, 'profile');
    await setCleanup(page, ALL_AREAS, false);
    expect(await topBarItem(page, '/groups')).toEqual([false]);
    expect(await topBarItem(page, '/marketplace')).toEqual([true]);
  });
});

test.describe('shortcuts (general pages only)', () => {
  test('hides shortcuts to switched-off areas and keeps Marketplace and Messenger', async ({ page }) => {
    await openCapture(page, 'feed');
    await setCleanup(page, ['video', 'groups', 'gaming'], true);
    const leftRail = '[role="navigation"]:not([role="banner"] *) li';
    expect(await visibility(page, `${leftRail}:has(a[href^="/groups/"])`)).toEqual([false]);
    expect(await visibility(page, `${leftRail}:has(a[href^="/reel/"])`)).toEqual([false]);
    expect((await visibility(page, `${leftRail}:has(a[href^="/gaming/"])`)).every((v) => !v)).toBe(true);
    expect(await visibility(page, `${leftRail}:has(a[href^="/marketplace/"])`)).toEqual([true]);
    expect(await visibility(page, `${leftRail}:has(a[href^="/messages/"])`)).toEqual([true]);
    expect(await visibility(page, `${leftRail}:has(a[href^="/events"])`)).toEqual([true, true]);
  });

  test('do not run without the page-scope flag (e.g. on profiles)', async ({ page }) => {
    await openCapture(page, 'feed');
    await setCleanup(page, ['groups'], false);
    const leftRail = '[role="navigation"]:not([role="banner"] *) li';
    expect(await visibility(page, `${leftRail}:has(a[href^="/groups/"])`)).toEqual([true]);
  });
});

test.describe('guardrails: never hide what buyers need, in any settings combination', () => {
  for (const name of ['marketplace', 'listing', 'listingChat', 'notificationsOpen', 'profile', 'feed'] as const) {
    test(`${name}: nothing inside the main content is ever hidden, except sponsored blocks`, async ({ page }) => {
      await openCapture(page, name);
      for (const hidden of allCombinations()) {
        for (const pageScope of [false, true]) {
          for (const marketplace of [false, true]) {
            await setCleanup(page, hidden, pageScope, marketplace);
            expect({ hidden, pageScope, marketplace, count: await hiddenNonAdsInsideMain(page) }).toEqual({
              hidden,
              pageScope,
              marketplace,
              count: 0,
            });
            // Without the ads switch off on a Marketplace page, nothing in main is hidden at all.
            if (!(hidden.includes('ads') && marketplace)) {
              expect(await hiddenCountInside(page, '[role="main"]')).toBe(0);
            }
          }
        }
      }
    });
  }

  test('listing: Message Seller, Send, listing links, search, and Messenger stay visible', async ({ page }) => {
    await openCapture(page, 'listingChat');
    const mustStayVisible = [
      '[aria-label="Send seller a message"]',
      '[aria-label="Send message"]',
      '[aria-label="Message"]',
      'a[href^="/marketplace/item/"]',
      '[aria-label="Search Marketplace"]',
      '[role="banner"] [role="button"][aria-label="Messenger"]:not([aria-hidden])',
      '[role="banner"] a[href^="/marketplace"]',
    ];
    for (const hidden of allCombinations()) {
      await setCleanup(page, hidden, true, true);
      for (const selector of mustStayVisible) {
        const visible = await visibility(page, selector);
        expect(visible.length, `${selector} should exist in the fixture`).toBeGreaterThan(0);
        expect({ hidden, selector, visible }).toEqual({ hidden, selector, visible: visible.map(() => true) });
      }
    }
  });
});

test.describe('status detection on real page structure', () => {
  test('every top-bar rule and the bell find their target on Marketplace', async ({ page }) => {
    await openCapture(page, 'marketplace');
    for (const rule of RULES.filter((r) => r.scope === 'global' && r.expectedOn.length > 0)) {
      const found = await page.$$eval(ruleSelector(rule), (els) => els.length);
      expect({ rule: rule.id, found: found > 0 }).toEqual({ rule: rule.id, found: true });
    }
  });

  test('top-bar rules find their target on profiles too', async ({ page }) => {
    await openCapture(page, 'profile');
    for (const id of ['feed-top-bar', 'video-top-bar', 'groups-top-bar', 'gaming-top-bar', 'notifications-bell']) {
      const rule = RULES.find((r) => r.id === id);
      if (!rule) throw new Error(id);
      expect({ id, found: (await page.$$eval(ruleSelector(rule), (els) => els.length)) > 0 }).toEqual({ id, found: true });
    }
  });
});

test.describe('sponsored listings', () => {
  const AD_BLOCK = ':is(div, span):has(a[href^="/l.php"]):has([role="button"][aria-label="Open Menu"])';

  test('hides every ad in the Marketplace feed and no real listing', async ({ page }) => {
    await openCapture(page, 'marketplace');
    const listings = '[role="main"] a[href^="/marketplace/item/"]';
    const ads = `[role="main"] a[href^="/l.php"]`;
    expect((await visibility(page, ads)).length).toBe(8); // 4 ads, 2 links each

    await setCleanup(page, ALL_AREAS, false, true);
    expect((await visibility(page, ads)).every((v) => !v)).toBe(true);
    const listingVisibility = await visibility(page, listings);
    expect(listingVisibility.length).toBe(37);
    expect(listingVisibility.every(Boolean)).toBe(true);
  });

  test('switching sponsored listings back on shows them instantly', async ({ page }) => {
    await openCapture(page, 'marketplace');
    await setCleanup(page, ['ads'], false, true);
    expect((await visibility(page, '[role="main"] a[href^="/l.php"]')).some(Boolean)).toBe(false);
    await setCleanup(page, [], false, true);
    expect((await visibility(page, '[role="main"] a[href^="/l.php"]')).every(Boolean)).toBe(true);
  });

  test('only runs on Marketplace pages', async ({ page }) => {
    await openCapture(page, 'marketplace');
    await setCleanup(page, ['ads'], false, false);
    expect((await visibility(page, '[role="main"] a[href^="/l.php"]')).every(Boolean)).toBe(true);
  });

  test('on a listing page: hides the sponsored block, keeps the listing, seller, and Message', async ({ page }) => {
    await openCapture(page, 'listingChat');
    await setCleanup(page, ['ads'], false, true);
    const adLinksInDetail = await page.$$eval(
      '[role="dialog"] a[href^="/l.php"]',
      (els) => els.map((el) => el.checkVisibility()),
    );
    expect(adLinksInDetail.length).toBeGreaterThan(0);
    expect(adLinksInDetail.every((v) => !v)).toBe(true);
    for (const selector of [
      '[role="dialog"] h1',
      '[role="dialog"] :text("Details")',
      '[role="dialog"] :text("Condition")',
      'h2:has-text("Seller information")',
      'a:has-text("Seller details")',
      '[aria-label="Send seller a message"]',
      '[aria-label="Send message"]',
      '[aria-label="Save"]',
    ]) {
      await expect(page.locator(selector).first(), selector).toBeVisible();
    }
  });

  test("never hides a seller's own link (no ad menu), even right beside an ad", async ({ page }) => {
    await openCapture(page, 'listing');
    await setCleanup(page, ALL_AREAS, true, true);
    // Find the outermost hidden block around the listing view's ad, then put a
    // seller description with an outbound link right beside it.
    await page.evaluate(() => {
      // Nested wrappers around an ad can each match; the outermost one is the block.
      let block: HTMLElement | null = null;
      for (let el = document.querySelector('[role="dialog"] a[href^="/l.php"]')?.parentElement; el; el = el.parentElement) {
        if (getComputedStyle(el).display === 'none') block = el;
      }
      const description = document.createElement('div');
      description.id = 'seller-description';
      description.innerHTML = '<span>Pickup details on my site</span> <a href="/l.php?u=x&h=y">my site</a>';
      block?.after(description);
    });
    await expect(page.locator('#seller-description')).toBeVisible();
    await expect(page.locator('#seller-description a')).toBeVisible();
    // Sanity: the real ads on the same page are hidden.
    expect(await page.$$eval(`[role="main"] ${AD_BLOCK}`, (els) => els.some((el) => !el.checkVisibility()))).toBe(true);
    expect(await page.$$eval(`[role="dialog"] ${AD_BLOCK}`, (els) => els.some((el) => !el.checkVisibility()))).toBe(true);
  });
});
