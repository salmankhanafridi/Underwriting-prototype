# Web review stage (AI web scraping) - design

## Intent
After intake is accepted, an AI agent reviews the prospective business from web sources, flags good and bad indicators, and estimates claim potential. At 4 or more estimated claims the application is declined, because high claim probability means insurance is not offered.

## Goals
- New stepper stage "Web review" between Intake and Market placement.
- Runs automatically on "Accept submission"; "Re-scan" available on demand.
- Verdict card (risk level, estimated claims), good and bad indicators with source, date and link, short reasoning for bad indicators.
- 4+ estimated claims moves the case to the Decline Center; underwriter may override with a mandatory reason.
- Decline drafts a broker email with the reason.
- Simulated, realistic findings per demo case, including one decline scenario.

## Non-goals
- Real scraping or network calls.
- Replacing the on-demand OFAC check or underwriter-run paid data pulls.

## Anti-goals
- No filler help text; no inconsistent data across screens.
- No silent decline without a visible reason and broker communication.

## Constraints
- Existing flow lives in src/App.tsx (STEPPER_STEPS, MAIN_STAGES, stepperIndex gating, Decline Center via INITIAL_DECLINED_CASES).
- Adding a stage shifts stepperIndex numbering; all gates keyed on numbers need review.

## Approaches
1. New stepper stage before Market placement (chosen, user's pick): a high-claims insured never reaches product selection.
2. Stage after Market placement: wastes product selection on declined insureds.
3. Panel inside Intake: user asked for its own screen.

## Decisions
- Own component src/WebReview.tsx; data and rule in src/webReviewModel.ts (pure, unit-tested); simulated findings per case in demo data.
- Decline threshold constant: 4 estimated claims.
