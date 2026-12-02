---
name: plan-feature
description: Critical architecture interrogation and unambiguous implementation planning across Web and Mobile. Use ONLY when designing or planning changes. Do NOT modify files or run builds.
---

# Feature Planning Protocol

> **STRICTLY READ-ONLY:** Never create, edit, or delete files, and never run builds, tests, or mutations during planning.

1. **Read Canonical Registries First (Token Optimization & Zero Hallucination):**
   * Ground all architectural choices in `AGENTS.md` and read the MECE registries **before** scanning the codebase:
     - `FUNCTIONAL_CAPABILITIES_INVENTORY.md`: Web/Mobile routes, Modals/Drawers/Confirm Dialogs, Screen-by-Screen Parity Matrix, `@kaesava/ui` primitives, and `@kaesava/i18n` dictionary namespaces.
     - `TECHNICAL_SPEC.md` (`§9–§10`): All tRPC routers/procedures, HTTP/webhook endpoints, Inngest workflows, and feature flags.
     - `SCHEMA_DATA_DICTIONARY.md`: Drizzle tables, columns, RLS policies (`ENABLE`/`FORCE`), session variables, and table consumers.
     - `FUNCTIONAL_SPEC.md`: Two-Horizon Waterfall math, 12-Month projection rules, and simulation formulas.
2. **Interrogate First (`/grill-me`):**
   * **Do not make assumptions.** Before writing the plan, run a `/grill-me` pass to surface and resolve all ambiguities using `ask_question` (for design/scope choices) or concise direct questions.
   * Challenge: target scope (`Web`, `Mobile`, or both), Ring 1/2/3 boundaries (`AGENTS.md` §2), RLS tenant & stealth-privacy isolation (`AGENTS.md` §3), `@kaesava/i18n` key reuse, and dead-code removal.
3. **Cross-Platform & i18n Scope:**
   * Design changes for **both Web (`apps/<product>/web`) and Mobile (`apps/<product>/mobile`)** simultaneously unless explicitly scoped with `Web:` or `Mobile:`.
   * Map exact `en.ts` i18n keys to reuse, rationalise, or cull.
   * Identify unused files, DB columns/tables, and dead code to delete.
   * Check `ProductTourContext` anchors (`data-tour` / `MOBILE_TOUR_STEPS`) if any targeted screen or layout changes.
   * Verify target route files (`apps/<product>/web/src/app/**/page.tsx` and `apps/<product>/mobile/src/app/**`), shared header/layout wrappers (`dashboard/layout.tsx` vs `AppScreenWrapper`), and actual URL query-param handlers before finalizing cross-screen navigation or deep-link prefill steps.
   * For Mobile screens, plan navigation and actions per the **Mobile Interaction Invariant** (`AGENTS.md` §4): chevron rows, detail-sheet link rows, cards instead of wide tables, 44dp targets.
4. **Output Format:**
   * Deliver **only** a step-by-step, unambiguous implementation plan grouped by workspace package (`packages/db` -> `types` -> `i18n` -> `capabilities` -> `api` -> `ui` -> `web` -> `mobile` -> `docs`), explicitly listing which rows in `FUNCTIONAL_CAPABILITIES_INVENTORY.md`, `TECHNICAL_SPEC.md`, `SCHEMA_DATA_DICTIONARY.md`, and `FUNCTIONAL_SPEC.md` will be updated.
   * **Zero fluff:** No executive summaries, no walkthroughs, and no code modifications during this phase.
