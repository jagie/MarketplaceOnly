import type { RouteClass } from '@/routes/classifyRoute';
import { PAGE_AREA_IDS, type AreaId, type PageAreaId } from '@/settings/schema';
import { areaLinkSelectors } from './linkSelectors';

/**
 * Where a rule applies:
 * - "global": the top bar, which is the same on every page (including
 *   profiles and Marketplace).
 * - "page": everything else, only on general pages (see PAGE_CLEANUP_ROUTES).
 * - "marketplace": only on Marketplace pages (sponsored listings).
 */
export type RuleScope = 'global' | 'page' | 'marketplace';

export interface CleanupRule {
  id: string;
  /** Plain-language name shown in the tray's status list. */
  label: string;
  area: AreaId;
  scope: RuleScope;
  /** Elements to hide. Most stable first: link targets, then roles, then labels. */
  selectors: string[];
  /** Page types where this rule should find something. Empty = never alarm. */
  expectedOn: RouteClass[];
  /**
   * Where the item would appear. If this is on the page but the item isn't,
   * Facebook simply isn't showing that item to this user (top bars differ
   * between people), so it's "Not on this page" rather than broken.
   */
  container?: string;
  /** Extra guards on top of GLOBAL_GUARDS. */
  neverMatchInside?: string[];
  /**
   * THE one exception to "never hide anything in Marketplace's content" (the
   * feed and the listing view). Only the sponsored-listings rule may set
   * this, and a test enforces that.
   * The rule must still pass every "contains" guard, so a hidden block can
   * never hold a listing, seller info, Message/Send, or search.
   */
  insideMainContent?: true;
}

/** The top bar's list of area icons (Home, Reels, Groups, …). */
const TOP_BAR_ITEM = '[role="banner"] [role="navigation"] li';

/** Page types that show the top bar. Login and security pages don't. */
const TOP_BAR_ROUTES: RouteClass[] = [
  'marketplace',
  'profile-or-page',
  'other',
  'events',
  'pages',
  'friends',
  ...PAGE_AREA_IDS,
];

/**
 * Page-scope rules run only here. Never on Marketplace, Messenger, or
 * profiles and Pages (untouched in v1), or on Events, Pages, and Friends
 * (allowed but untouched in v1).
 */
export const PAGE_CLEANUP_ROUTES: readonly RouteClass[] = ['other', ...PAGE_AREA_IDS];

/**
 * Principle 1, enforced in CSS: a hidden element may never be inside, or
 * contain, anything people need to buy and sell.
 */
export const GLOBAL_GUARDS = {
  /** Never hide anything inside these. */
  inside: ['[role="dialog"][aria-label="Messenger"]'],
  /** The page's main content; only an `insideMainContent` rule may hide in it. */
  mainContent: '[role="main"]',
  /** Never hide an element that contains one of these. */
  contains: [
    'a[href^="/marketplace"]',
    'a[href*="facebook.com/marketplace"]',
    'a[href^="/messages"]',
    '[aria-label^="Messenger"]',
    '[role="combobox"]',
    'input[type="search"]',
    '[aria-label="Send seller a message"]',
    '[aria-label="Send message"]',
    '[aria-label="Message"]',
  ],
};

function topBarRule(area: PageAreaId, label: string): CleanupRule {
  const links = areaLinkSelectors(area).join(', ');
  return {
    id: `${area}-top-bar`,
    label,
    area,
    scope: 'global',
    selectors: [`${TOP_BAR_ITEM}:has(${links})`],
    expectedOn: TOP_BAR_ROUTES,
    container: `${TOP_BAR_ITEM}:has(a[href])`,
  };
}

function shortcutsRule(area: PageAreaId, label: string): CleanupRule {
  const links = areaLinkSelectors(area).join(', ');
  return {
    id: `${area}-shortcuts`,
    label,
    area,
    scope: 'page',
    // Left-side shortcut lists outside the top bar.
    selectors: [`[role="navigation"]:not([role="banner"] *) li:has(${links})`],
    // Shortcut lists are personal and often collapsed; their absence is
    // normal, so these never raise "Couldn't find it".
    expectedOn: [],
  };
}

/** Facebook's outbound-link redirector; ads link to advertisers through it. */
const AD_LINK = 'a[href^="/l.php"], a[href*="facebook.com/l.php"]';
/** The ad's "why am I seeing this" menu. English only; elsewhere ads stay (fail open). */
const AD_MENU = '[role="button"][aria-label="Open Menu"]';
/** A real Marketplace listing. */
const LISTING_LINK = 'a[href*="/marketplace/item/"]';

/**
 * Where Marketplace shows ads: the feed (main content) and the listing view,
 * which opens as a pop-up over the feed, outside the main content. The
 * pop-up is recognised by its Message Seller button.
 */
const MARKETPLACE_CONTENT = [
  '[role="main"]',
  '[role="dialog"]:has([aria-label="Send seller a message"], [aria-label="Message"])',
];

/**
 * Sponsored listings: a block with both ad signs (an outbound ad link and
 * the ad menu) and no real listing or listing title. A seller's own link in
 * a description has no ad menu, so it never matches.
 */
const SPONSORED_BLOCKS = MARKETPLACE_CONTENT.map(
  (area) => `${area} :is(div, span):has(${AD_LINK}):has(${AD_MENU}):not(:has(${LISTING_LINK}, h1))`,
);

/**
 * The registry: every cleanup rule lives here. To fix a broken rule, change
 * its selectors here and add a fixture test.
 */
export const RULES: readonly CleanupRule[] = [
  topBarRule('feed', 'Home icon in the top bar'),
  shortcutsRule('feed', 'Feeds shortcut'),

  topBarRule('video', 'Reels icon in the top bar'),
  shortcutsRule('video', 'Reels and video shortcuts'),

  topBarRule('groups', 'Groups icon in the top bar'),
  shortcutsRule('groups', 'Groups shortcuts'),

  topBarRule('gaming', 'Gaming icon in the top bar'),
  shortcutsRule('gaming', 'Gaming shortcuts'),

  {
    id: 'notifications-bell',
    label: 'Notifications bell and count',
    area: 'notifications',
    scope: 'global',
    // The bell is a button with no link, so this is the one rule that must
    // use an accessibility label (English only in v1). The guard keeps the
    // Messenger button, which sits right next to it, visible.
    selectors: [
      '[role="banner"] [role="navigation"] > div:has([role="button"][aria-label^="Notifications"]):not(:has([aria-label^="Messenger"]))',
    ],
    expectedOn: TOP_BAR_ROUTES,
  },
  {
    id: 'notifications-panel',
    label: 'Notifications pop-up',
    area: 'notifications',
    scope: 'global',
    // Backup in case the pop-up opens anyway (e.g. a keyboard shortcut).
    selectors: ['[role="dialog"][aria-label="Notifications"]'],
    expectedOn: [],
  },

  {
    id: 'ads-marketplace',
    label: 'Sponsored listings',
    area: 'ads',
    scope: 'marketplace',
    selectors: SPONSORED_BLOCKS,
    // Some pages simply have no ads, so missing ads never raise an alarm.
    expectedOn: [],
    insideMainContent: true,
  },
];
