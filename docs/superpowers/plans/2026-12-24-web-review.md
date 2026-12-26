# Web Review Stage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After intake is accepted, run a simulated AI web review, show it on its own stage screen, and decline cases with 4+ estimated claims.

**Architecture:** Web review is a sub-stage like Market placement (not a new `stepperIndex`): a `webReviewCaseId` state in App.tsx shows `WebReview.tsx` between Intake and Market placement. Pure logic and simulated findings live in `src/webReviewModel.ts`; the result is stored on the case as `case.webReview`.

**Tech Stack:** React 19, TypeScript, Vite, lucide-react, `node:test` for pure-logic tests (run `node --test src/webReviewModel.test.ts`).

**Spec:** docs/superpowers/specs/2026-12-24-web-review-design.md

## Global Constraints

- Decline threshold: 4 estimated claims (`DECLINE_CLAIMS_THRESHOLD = 4`).
- Scraping is simulated; no network calls.
- Demo "today" is `DEMO_TODAY` (2026-12-08) from src/demoCases.ts.
- Realistic, internally consistent dummy data; no filler help text.
- Broker communication touchpoint on decline (draft email).
- Review runs automatically on intake accept; "Re-scan" on demand.

## Review Focus

- Case re-opened after a completed review: must not re-scan or lose the stored result.
- Exactly 3 vs 4 estimated claims: 3 continues, 4 blocks.
- Override without a reason: must be rejected.
- Re-scan on a case that was overridden: override is cleared only if the new result changes the outcome.
- Case with no simulated findings defined: falls back to a clean low-risk result, never crashes.

---

### Task 1: Web review model

**Files:**
- Create: `src/webReviewModel.ts`, `src/webReviewModel.test.ts`

**Interfaces:**
- Produces:
  - `type Indicator = { id: string; kind: 'good' | 'bad'; title: string; detail: string; source: string; sourceUrl: string; date: string; claimWeight: number }`
  - `type WebReviewResult = { scannedAt: string; sources: string[]; indicators: Indicator[]; estimatedClaims: number; risk: 'Low' | 'Moderate' | 'High'; reasoning: string; override?: { reason: string; by: string; at: string } }`
  - `const DECLINE_CLAIMS_THRESHOLD = 4`
  - `estimateClaims(indicators: Indicator[]): number` (sum of `claimWeight` of bad indicators, rounded to nearest integer, min 0)
  - `riskLevel(estimatedClaims: number): 'Low' | 'Moderate' | 'High'` (0-1 Low, 2-3 Moderate, 4+ High)
  - `shouldDecline(r: WebReviewResult): boolean` (estimatedClaims >= threshold and no override)
  - `applyOverride(r, reason: string, by: string, at: string): WebReviewResult` (throws on blank reason)
  - `runWebReview(caseId: string, insuredName: string, now: string): WebReviewResult` (looks up `SIMULATED_FINDINGS[caseId]`, else clean fallback)
  - `declineEmailDraft(insuredName: string, producerName: string, r: WebReviewResult): string`

- [ ] **Step 1: Write failing tests** in `src/webReviewModel.test.ts` (style as taskModel.test.ts): `riskLevel(3)==='Moderate'`, `riskLevel(4)==='High'`; `shouldDecline` false at 3 claims, true at 4, false at 4 with override; `applyOverride(r,'  ','x','t')` throws; `estimateClaims` ignores good indicators; `runWebReview('UNKNOWN-1','Acme Co','2026-12-08T09:00')` returns Low risk with 0 estimated claims; `declineEmailDraft` contains the insured name and the claim count.
- [ ] **Step 2:** Run `node --test src/webReviewModel.test.ts`; expect FAIL (module missing).
- [ ] **Step 3:** Implement the signatures above in `src/webReviewModel.ts`. `SIMULATED_FINDINGS` is a `Record<string, Indicator[] & { sources }>`-style map keyed by case id; fill in Task 4.
- [ ] **Step 4:** Run the tests; expect PASS.
- [ ] **Step 5:** Commit `git add src/webReviewModel.ts src/webReviewModel.test.ts && git commit -m "Add web review model"`.

### Task 2: Web review screen

**Files:**
- Create: `src/WebReview.tsx`

**Interfaces:**
- Consumes: Task 1 types and functions.
- Produces: `export default function WebReview(props: { insuredName: string; result: WebReviewResult | null; scanning: boolean; onRescan: () => void; onContinue: () => void; onDecline: () => void; onOverride: (reason: string) => void }): JSX.Element`

- [ ] **Step 1:** Build the screen using the styling of src/ProductSelection.tsx (stone/#9A3412 palette). Layout: verdict card (risk badge, "Estimated claims: N"), scanned-sources line, two columns of indicators (good / bad) each with source, date and link, then reasoning for bad indicators. While `scanning`, show a progress state listing the sources being checked.
- [ ] **Step 2:** When `shouldDecline(result)`: disable Continue and show "Decline application" (calls `onDecline`) and "Override" (inline textarea, requires non-blank reason, calls `onOverride`). Otherwise Continue enabled. "Re-scan" always available. No explanatory captions.
- [ ] **Step 3:** Run `npx vite build`; expect success.
- [ ] **Step 4:** Commit `git add src/WebReview.tsx && git commit -m "Add web review screen"`.

### Task 3: App integration

**Files:**
- Modify: `src/App.tsx` (MAIN_STAGES ~L269, `navigateCase` ~L734, `openCaseDrawer` ~L758, stepper ~L2704, screen render near L2873, queue stage filter ~L1613, footer ~L4847, decline record pattern ~L5317)

**Interfaces:**
- Consumes: Tasks 1 and 2.

- [ ] **Step 1:** Add `{ label: 'Web review', steps: [] }` after Intake in `MAIN_STAGES`; exclude it from the queue stage filter options like 'Market placement'.
- [ ] **Step 2:** Add `webReviewCaseId` state mirroring `marketPlacementCaseId` and clear it wherever `setMarketPlacementCaseId(null)` is called. Add `isWebReview` beside `isMarketPlacement`, and hide every `stepperIndex` panel and the footer when it is true (same guards as `isMarketPlacement`). Stepper: Web review is completed once `case.webReview` exists and the case is past it, active when `isWebReview`; Intake counts completed while in web review.
- [ ] **Step 3:** In `navigateCase`, when `stepperIndex === 1 && targetStep > 1`: if `!caseObj.webReview` run `runWebReview` (show scanning ~1500ms via `setTimeout`, then `updateCase(... webReview)`) and `setWebReviewCaseId`; if it exists and `shouldDecline` is true, reopen the web review screen; otherwise go to `openMarketPlacement`. Web review "Continue" calls `openMarketPlacement`.
- [ ] **Step 4:** Wire `onDecline`: open a confirmation with `declineEmailDraft` (editable), then push a record to `declinedCases` (copy the shape at ~L5317) with `declinedAtStep: 'Web review'`, `declineStatus: 'Declined - Claims Risk'`, `declineReason: 'Estimated claims: N (web review)'`, remove from `cases`, `setMainView('declined')`, toast. Wire `onOverride` to `applyOverride` and persist on the case. `onRescan` re-runs the scan; keep the override only when the new result still declines with the same claim count.
- [ ] **Step 5:** Manual check: `npm run dev`, open UW-2849, accept intake, confirm the scan shows, Continue reaches Market placement. Run `npx vite build`.
- [ ] **Step 6:** Commit `git add src/App.tsx && git commit -m "Wire web review stage into case flow"`.

### Task 4: Demo data and walkthrough

**Files:**
- Modify: `src/webReviewModel.ts` (`SIMULATED_FINDINGS`), `src/demoCases.ts`, `DEMO_SCENARIOS.md`

- [ ] **Step 1:** Fill `SIMULATED_FINDINGS` for UW-2849 (ABC Trucking: clean, 1 estimated claim, good: FMCSA satisfactory rating, 4.6 Google rating; bad: one 2024 roadside inspection violation) and UW-2852 (Brightwater Dental: 2 estimated, moderate).
- [ ] **Step 2:** Add a new intake-stage case (S10, e.g. UW-2857, a roofing contractor) to `demoCases.ts` by copying the shape of the UW-2849 case, with 4 estimated claims from findings such as OSHA citations, a 2025 jobsite-injury news report and a court-record suit. Add its findings to `SIMULATED_FINDINGS`.
- [ ] **Step 3:** Add the S10 row and a walkthrough (accept intake, scan, decline, broker email, Decline Center; plus override path) to `DEMO_SCENARIOS.md`; update S1's walkthrough to mention the web review step.
- [ ] **Step 4:** Run `node --test src/webReviewModel.test.ts` and `npx vite build`; expect pass.
- [ ] **Step 5:** Commit `git add src/webReviewModel.ts src/demoCases.ts DEMO_SCENARIOS.md && git commit -m "Add web review demo findings and scenario"`.
