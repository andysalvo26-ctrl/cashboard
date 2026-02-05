# Threadline — Current Version State

**Last Updated:** 2026-01-30  
**Purpose:** Single source of truth for which versions are active.

---

## Active Versions

| Layer | Version | Canonical File |
|-------|---------|----------------|
| **Product Spec** | V6.1 | `specs/versions/v6/Threadline_V6_MVP_Product_Spec.md` |
| **Codebase Alignment** | V4 | `specs/versions/v4/Threadline_Build_Spec_v4_codebase_aligned.md` |
| **Build Contract** | V7.0 | `specs/Threadline_V7_Build_Contract.md` |

---

## Version Definitions

### Product Spec (V6.1)
- **Status:** FROZEN
- **Contains:** System guarantees, UI & Interaction Constitution, non-goals, failure modes
- **Authority:** Defines what the product IS and what patterns are forbidden

### Codebase Alignment (V4)
- **Status:** Snapshot (reflects code as of 2026-01-30)
- **Contains:** Actual routing, data structures, implemented features, known discrepancies
- **Authority:** Describes what EXISTS in code (not aspirational)

### Build Contract (V7.0)
- **Status:** BINDING FOR IMPLEMENTATION
- **Contains:** Allowed surfaces, core loop, data model, UI constitution, copy deck, implementation slices
- **Authority:** Defines what to BUILD next

---

## Current Implementation

**V7.4** — Complete (2026-02-01)

- Implementation Plan: `docs/versions/V7.4_Implementation_Plan.md`
- ChangeLog: `docs/versions/V7.4_ChangeLog.md`

### Previous Versions
- V7.3: `docs/versions/V7.3_Implementation_Plan.md` (Complete)
- V7.2: `docs/versions/V7.2_Implementation_Plan.md` (Complete)
- V7.1: `docs/versions/V7.1_Implementation_Plan.md` (Complete)

When next version is needed:
1. Create `docs/versions/V7.5_Implementation_Plan.md`
2. Create `docs/versions/V7.5_ChangeLog.md`
3. Update this file and `index.json`

---

## How to Use This File

1. **Before making changes:** Read CURRENT.md to know which specs are authoritative
2. **When specs conflict:** V7 Build Contract > V6.1 Spec > V4 Codebase (newer overrides older for build decisions)
3. **When unclear:** Check `docs/decisions/` for logged decisions
4. **Verify docs integrity:** Run `npm run verify:docs`

---

## How to Update Versions (Checklist)

When releasing a new version, follow these steps:

1. [ ] Create `docs/versions/VX.X_Implementation_Plan.md` with goals, scope, file plan
2. [ ] Create `docs/versions/VX.X_ChangeLog.md` with Added/Changed/Fixed/Removed
3. [ ] Run audit if needed → create `docs/audits/AUDIT_YYYY-MM-DD_HHMM.md`
4. [ ] Implement code changes per the plan
5. [ ] Update `docs/versions/index.json` with new version numbers and paths
6. [ ] Update the "Current Implementation" section in this file
7. [ ] Run `npm run verify:docs` to confirm all paths are valid
8. [ ] Commit docs and code together

---

## Strict Rule

> **No code changes without a version doc plan and changelog entry.**
>
> Every implementation must have:
> - A `VX.X_Implementation_Plan.md` created BEFORE coding
> - A `VX.X_ChangeLog.md` updated DURING coding
> - `index.json` updated AFTER coding to reflect new active versions

---

## Brand

- **Organization:** ASalvoCreative
- **Brand DNA:** `lib/brand/brand.ts`
- **Logo:** `public/brand/asalvo-logo.svg`
- **Constraint:** No yellow anywhere in the product

---

**End of CURRENT.md**
