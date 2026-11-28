# Changelog

All notable changes to MarketplaceOnly are recorded here.

## [1.1.0] - 2026-11-28

### Added
- **Sponsored listings** switch (hidden by default): hides ads in the Marketplace feed, search and category results, and the sponsored block in the listing view. Existing users see it with a "New" badge, and the tray opens once to announce it.
- An ad is only hidden if it has both Facebook's outbound ad link and the ad menu, and contains no listing, listing title, seller info, Message/Send button, or search. A seller's own link in a description is never hidden. This is the single, tested exception to "never hide anything in Marketplace" (see CLAUDE.md).
- Browser tests on the real captures: all 37 listings stay visible while the 4 feed ads are hidden, the listing view keeps its title, details, seller info, and Message button, and nothing else in Marketplace content is ever hidden in any of the 64 settings combinations.

### Changed
- Store description mentions sponsored listings.
- Website, README, store copy, promo images, and the manual checklist cover the new switch.

### Added (between releases; website and launch materials, not in the extension)
- Website (`site/`), published to GitHub Pages by `.github/workflows/pages.yml`: a one-page overview plus a privacy page. No web fonts, scripts, or tracking.
- Launch post drafts for Show HN, Reddit, and Product Hunt (`docs/launch/`).
- Chrome Web Store link on the website, README, and launch posts.

## [1.0.1] - 2026-10-23

### Changed
- Store name is now "MarketplaceOnly: Marketplace, Hide Feed & Reels". Store search treated "MarketplaceOnly" as one word, so "marketplace" searches missed it. The toolbar still shows the short name, MarketplaceOnly.
- The description shown in store search results now lists what it hides.

### Added
- Store promo images (440×280 search tile and 1400×560 marquee) showing the tray, rendered by `tools/render-promo.mjs`.

## [1.0.0] - 2026-10-22 (Chrome Web Store)

First release. Everything below this line, from Milestones 1–5.

### Added (Milestone 5: ship prep)
- Navy price tag icon set (deliberately darker than Facebook's blue, so it can't be mistaken for Facebook's own icon) (`public/icon/`, store icon in `assets/store/`), rendered from SVG by `tools/render-icons.mjs`.
- GitHub "Report a problem" issue form (`.github/ISSUE_TEMPLATE/problem.yml`); the tray's Report a problem fills in its technical fields.
- README, PRIVACY.md (plain language: nothing collected, nothing sent), MIT LICENSE.
- Store listing copy for the Chrome Web Store and Firefox Add-ons (`docs/store/`), including permission justifications and reviewer build notes.
- Manual test checklist covering every user story (`docs/manual-test-checklist.md`).
- `build:chrome` and `build:firefox` scripts; the Firefox source package rebuilds to an identical add-on.

### Added (Milestone 4: tray)
- In-page tray in a shadow root on `<html>`: a slim edge tab (with a dot when something is broken or new) that opens a 300px panel with the master switch, one switch per area with its status and "New" badge, "Show the side tab", Reset to defaults (with confirm), Report a problem, and the version.
- Opens by itself only on first install, once per new breakage, and when a new setting ships; otherwise it remembers the last choice.
- Toolbar icon toggles the tray on Facebook tabs and opens Marketplace in a new tab elsewhere (or the setup page if facebook.com access is missing).
- Matches Facebook's light and dark mode. Keyboard accessible: switches are real buttons with `role="switch"`, focus moves into the tray when opened and back to the tab when closed, Esc closes, and typing in the tray never triggers Facebook shortcuts.
- Report a problem opens a prefilled GitHub issue with version, browser, page type, and rules that couldn't find their target; never URLs or page content.
- Options page (right-click the icon → Options) with the same settings and the latest tab's status; a way back in if the tray ever breaks.
- Playwright tests driving the real tray in the built extension.

### Changed (Milestone 4)
- The debug popup became the Options page.

### Added (Milestone 3: cleanup layer)
- Rule registry (`src/cleanup/rules.ts`): top-bar icons for Feed, Video, Groups, and Gaming; left-side shortcuts; the notifications bell, count, and pop-up.
- Hiding by one generated stylesheet plus attributes on `<html>`. Nothing is removed from the page, and toggles apply instantly.
- Guardrails in the stylesheet itself: nothing inside the main content, and nothing containing Marketplace links, Messenger, search, or Message Seller/Send, is ever hidden.
- Status per rule (Hidden, Not on this page, Couldn't find it, Off) and per-device breakage history; a rule only counts as broken after 3 page loads in a row. Top-bar rules don't alarm when someone's top bar simply lacks an icon.
- Debug popup shows each rule's status for the current tab.
- Playwright tests against sanitized captures of real pages (every settings combination), plus end-to-end tests running the built extension against them.
- `/fb-answers/` pages are recognized as a Facebook section, not a profile.

### Changed
- Reels and Watch are now one "Video" switch. Facebook opens Watch links in the Reels player, so two switches couldn't work independently. Settings migrate automatically (schema v2): if either was on, Video starts on.

### Added
- Developer tool `tools/capture-page-structure.js` that captures a privacy-safe skeleton of a Facebook page for building test fixtures, with a Playwright test proving it strips personal data (`npm run test:e2e`).
- Milestone 2: redirect backbone.
  - Network rules redirect full page loads of switched-off areas to `/marketplace/` (same host). Rules are generated from the route map and rebuilt whenever settings change.
  - In-app navigation watcher: a page-world hook on `pushState`/`replaceState` plus `popstate` redirects with `location.replace`, capped at 3 redirects per tab per 10 seconds.
  - Settings changes apply live, including redirecting away from an area the moment it's switched off.
  - Onboarding page asks for facebook.com access when the browser hasn't granted it (Firefox, or if revoked).
  - Temporary debug popup with the master switch and area toggles (replaced by the tray in Milestone 4).
  - Tests proving network rules and the classifier agree on every test URL, and that Marketplace, Messenger, and always-allowed routes are never redirected in any settings combination.
- Milestone 1: project scaffold.
  - WXT + TypeScript project that builds Manifest V3 extensions for Chrome (120+) and Firefox (128+).
  - Minimal permissions (`storage`, `declarativeNetRequestWithHostAccess`, two Facebook hosts), each justified in `wxt.config.ts`.
  - Firefox declares that it collects no data (`data_collection_permissions: none`).
  - Settings schema with migrations: synced settings, per-device breakage history, automatic "new" flags when a toggle ships.
  - Route classifier (`classifyRoute`) with a declarative route map and 100+ URL test cases.
  - `CLAUDE.md` with the product principles, guardrails, and engineering rules.
