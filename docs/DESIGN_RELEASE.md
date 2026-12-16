# Spenza design release · 16 December 2026

The [public site](https://spenza-nu.vercel.app) serves [84f7627](https://github.com/vaishnavg121/Spenza/commit/84f76278bed7c2dc65aaf82349a70d4a573732a9) from Vercel production deployment `dpl_8F5NNCfkSdLwpkHfDsMGG4PYoEui`. The main project was the only release target. The API, database schema, financial engine, existing accounts and hosting plans were unchanged. The previous production deployment was `dpl_ApJ82rYyiu57B214G2nNyaC2WcZh`.

## Experience

Bricolage Grotesque sets the headings and financial figures. Manrope carries forms, participant names and transaction details. Cobalt marks the main actions. Lavender, mint, butter and melon distinguish balances, people and group artwork. The dark and OLED palettes preserve the meaning of positive and negative amounts.

1. Switch between Expense, Split and Settle on the example receipt. Toggling each example repayment updates Maya's remaining balance. This illustration never writes to the ledger.
2. Choose a currency on the dashboard to update the balance and six-month spending chart together. Use Add expense to choose the destination group.
3. Enter the amount and description, expand the date row, select payers and adjust the participant avatars. Compare the four split methods in the allocation preview. Category choices come from the group's loaded expense history and only appear when that history contains categories.
4. Review the debtor, recipient and amount under Balances. Record a payment once it has happened. Spenza does not move funds.

## Acceptance evidence

- Three rounds of local browser captures covered the visual direction, responsive hierarchy, and final form, chart, contrast and interaction details. The comparison gallery contains 15 paired views on desktop and mobile, plus the redesigned account controls, dark and OLED themes. Authenticated captures show a local disposable ledger.
- [GitHub Actions](https://github.com/vaishnavg121/Spenza/actions/runs/49756586785) passed Prisma generation and validation, lint, type checks, tests and the monorepo build. The local web suite passed 50 tests. Playwright passed 28 checks in desktop Chrome, mobile Chrome, Edge, Firefox and WebKit. Two Chromium-only offline checks were skipped in Firefox and WebKit.
- Isolated PostgreSQL journeys checked invitations, concurrent friend requests, profile persistence, all split methods, rounding, invalid percentages, duplicate replay, edits, voids, settlement reversal, authorization, private receipts, multi-payer submission, offline write protection, a seven-member zero sum, ownership transfer, archive and restoration. A separate populated-ledger run checked currency changes, quick expense entry, dates, participant toggles and all eight main routes across widths from 320 to 1920 pixels.
- The new example caught an initialization race in the public page. Clerk readiness could reset the selected step. A dedicated public query-client scope keeps the demo mounted while private session changes continue to clear account data. Unit and cross-browser tests cover both behaviors.
- Live Chrome checks passed for public redirects, service worker registration, cache restrictions, offline fallback and reconnection. Desktop login and emulated Android signup reached Google authorization with the main Clerk callback. No personal Google account was selected.

## Public financial smoke

Two new production identities completed real email verification, sign-out and password sign-in. One additional inbox never received a verification message, including after a resend. A replacement inbox succeeded. One sign-in required a retry after a browser timeout.

The two authenticated sessions tested private-group denial, invitation acceptance and a ₹15 expense. Replaying the request kept one record. Both members had a ₹7.50 share. Desktop and mobile showed the expected balances, and the mobile settlement editor opened with ₹7.50. Recording that amount returned both balances to zero. Only the recipient got the settlement notification. Search, dashboard, activity and analytics returned the expected data. A private receipt was uploaded, retrieved and compared byte for byte. The other member could not remove it, the uploader removed it, and the removed object was inaccessible.

The isolated test group was archived through Spenza. Its settled ledger remains in the production audit history. Both new Clerk identities were deleted and checked for absence. All three disposable inboxes and the local test credentials were removed. No existing user or group was modified. The deployment access token automatically created by Vercel CLI during verification was revoked and its absence confirmed.

## Motion and accessibility

Chrome sampled animation-frame callbacks while switching the example, recording repayments and scrolling the live page. The 1366-pixel run also captured a video. These are short samples on a high-refresh Windows host. They measure callback cadence, not hardware rendering on a physical phone.

| Width in pixels | Callbacks per second | 95th percentile interval | Intervals above 50 ms |
| --- | ---: | ---: | ---: |
| 320 | 165.0 | 6.2 ms | 0 |
| 360 | 165.0 | 6.2 ms | 0 |
| 390 | 165.0 | 6.2 ms | 0 |
| 412 | 165.0 | 6.3 ms | 0 |
| 1366 | 164.5 | 6.2 ms | 0 |
| 1920 | 165.0 | 6.2 ms | 0 |

All six sizes passed the landing-page overflow check, keyboard activation and reduced-motion checks. The tested transition and animation durations dropped to 0.01 ms with reduced motion enabled. Twelve computed color pairs across three themes ranged from 5.56 to 18.03 in contrast ratio. This sample covers primary and destructive buttons, muted copy and card text. Full assistive-technology testing and a physical OnePlus 13 run remain outside the recorded evidence.
