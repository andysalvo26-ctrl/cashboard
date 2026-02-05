# Threadline Build Specification Versions

This folder contains sequential audit versions of the Threadline MVP Build Specification. Each version represents a refined, implementation-aligned blueprint that can be used to build or rebuild Threadline from scratch.

## Purpose

The original MVP Build Specification (`mvp_spec/`) defines the product intent and high-level requirements. However, implementation reveals ambiguities, missing details, and architectural decisions that need explicit documentation.

Each versioned specification in this folder:

1. **Resolves ambiguities** from the original spec using real implementation evidence
2. **Clarifies defaults** based on what's actually built in the codebase
3. **Documents tradeoffs** and architectural decisions made during implementation
4. **Provides executable guidance** for building without assumptions

## Version Structure

Each version (e.g., `v2/`, `v3/`) contains:

- **`Threadline_Build_Spec_v2.md`**: The complete, audited build specification
- **`spec_deltas.md`**: Exact changes from the previous version (or original MVP spec)
- **`open_questions.md`**: Remaining ambiguities or implementation tradeoffs
- **`audit_notes.md`**: Rationale for each clarification or improvement

## Version History

### v2 (Current)
First audited revision based on:
- Original MVP Build Specification (`mvp_spec/`)
- Implementation specifications (`impl_spec/`)
- Current codebase state
- Resolved ambiguities around: provenance links, summarization cadence, Page format, storage system, background jobs

### Future Versions
- **v3**: Deeper code integration, performance characteristics, edge cases
- **v4**: Production deployment patterns, scaling considerations
- **v5+**: Post-MVP features, architectural evolution

## Usage

**For Builders:**
Use the latest version (`v2/Threadline_Build_Spec_v2.md`) as the authoritative blueprint. It contains all necessary details to build Threadline without ambiguity.

**For Auditors:**
Review `spec_deltas.md` to understand what changed, `audit_notes.md` to understand why, and `open_questions.md` to identify areas needing further resolution.

**For Maintainers:**
When making significant changes, create a new version folder documenting the evolution.

## Relationship to Other Specs

- **`mvp_spec/`**: Product intent and high-level requirements (what to build)
- **`impl_spec/`**: Implementation analysis of current codebase (what exists vs. what's missing)
- **`threadline_spec_versions/`**: Audited, executable build specifications (how to build cleanly)

These specs complement each other:
- `mvp_spec/` answers "What is Threadline?"
- `impl_spec/` answers "What's implemented vs. what's missing?"
- `threadline_spec_versions/` answers "How do I build it correctly?"
