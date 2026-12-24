---
name: sync-chart-knowledge
description: Synchronize and audit the Charts repository's document knowledge base from code, API, behavior, PR, commit, or working-tree changes. Use when asked to update or check knowledge/docs after a change, discover and maintain Git-tracked derived knowledge, reconcile documentation with code, add constraints or source mappings, prepare PageIndex content, or run a knowledge consistency audit.
---

# Sync Charts Knowledge

Maintain the repository's existing Markdown, MDX, TypeDoc, and release documents as one knowledge corpus. Make
evidence-based, incremental updates and preserve the single source of truth.

## Load the contract

Work from the repository root. Before analyzing or editing, read these files completely:

1. `AGENTS.md`
2. `knowledge-sources.yml`
3. `knowledge-sync-state.yml`
4. `docs/KNOWLEDGE_MAINTENANCE.md`

If any file is missing, stop and report that this repository is not initialized for this skill. Do not reconstruct
the contract from memory.

## Select the operation

Choose the operation from the user's request:

- **Sync**: inspect a diff and update only affected knowledge documents.
- **Audit**: compare documents with authoritative sources and report issues. Do not edit unless the user asks to fix
  them.
- **Add constraint**: update `constraints` in `knowledge-sources.yml`, assess its affected mappings, and apply it to
  existing documents only when the user requests synchronization or remediation.
- **Add mapping**: connect new source paths and authoritative documents without duplicating content.
- **Full audit or regeneration**: perform only when explicitly requested. Produce an audit report before broad edits.

Treat a request such as "update knowledge" as Sync. Treat "check", "review", or "audit knowledge" as read-only Audit
unless the same request explicitly asks for fixes.

## Establish the change scope

Prefer a user-specified PR, commit, or commit range. Otherwise use the shared checkpoint.

Read `last_synced_commit` and `tracking_branch` from `knowledge-sync-state.yml`. Before using the checkpoint:

1. Verify that `last_synced_commit` resolves to a local commit.
2. Verify that it is an ancestor of `HEAD`.
3. Inspect committed changes in `last_synced_commit..HEAD`.
4. Also inspect current staged, unstaged, and relevant untracked changes.

Use these checks conceptually, substituting the resolved full SHA:

```text
git cat-file -e <last_synced_commit>^{commit}
git merge-base --is-ancestor <last_synced_commit> HEAD
git log --oneline <last_synced_commit>..HEAD
git diff <last_synced_commit>..HEAD
```

If the commit is absent because of a shallow clone, request authorization to fetch the necessary history or ask for
an explicit available baseline. If it is not an ancestor because history was rewritten or the branch is unrelated,
stop and report the condition. Do not guess another commit.

Inspect:

```text
git status --short
git diff --stat
git diff
git diff --cached
```

Do not assume that current branch history is in scope when the user asked about the working tree. Do not overwrite or
reformat unrelated user changes.

When the user asks to compare a branch or release, resolve the exact baseline before editing. If the baseline cannot
be determined safely, request it.

The checkpoint represents committed history only. Review working-tree changes, but do not advance the checkpoint to
represent them.

## Classify knowledge impact

Decide whether the change affects any public:

- chart registration or availability;
- property, option, method, callback, event, enum, type, or data shape;
- default or runtime behavior;
- installation or framework integration;
- lifecycle, accessibility, performance, theme, or troubleshooting outcome;
- version or migration statement.

Also decide whether the change creates or invalidates cross-cutting derived knowledge, such as a capability matrix,
event index, source-ownership map, limitation, or multi-step troubleshooting path.

If there is no public impact, do not manufacture a user-documentation change. Update contributor architecture only
when the documented architecture changed.

Use `mappings` in `knowledge-sources.yml` to find documents that require review. A mapping is a review trigger, not a
requirement to modify every listed document.

## Verify every fact

Apply the `authority.precedence` order in `knowledge-sources.yml`.

In particular:

- use `SUPPORTED_CHARTS` for instantiable chart types;
- use exported TypeScript declarations for exact API names and accepted types;
- use implementations and merged defaults for behavior and default values;
- use tests for verified edge cases;
- use tutorials for recommended usage, not as stronger evidence than code;
- treat `CHANGELOG.md` as versioned history, not current behavior.

Do not infer library support from Chart.js, an enum, or an installed dependency alone. Do not silently resolve entries
under `known_conflicts`; report or update their status with source evidence.

## Apply a minimal update

Make the smallest coherent documentation change:

1. Update public JSDoc when an exported API fact changed.
2. Update the mapped tutorial, example, troubleshooting, or architecture document when user guidance changed.
3. Add a new document only when no authoritative document owns the topic.
4. Link to generated API reference instead of duplicating full API tables.
5. Preserve exact identifiers and version boundaries.
6. Keep callback functions in JavaScript property examples; never serialize them into JSON attributes.
7. Preserve Docusaurus live-example wrappers unless the example itself is affected.

Do not edit `website/docs/api/**` manually. It is generated by TypeDoc during the website build.

Do not edit `website/docs/tutorials/getting-started.md` as an independent source. Update `README.md` and use the
repository's website preparation workflow when the generated page must be synchronized.

Unless the user explicitly authorizes implementation fixes, limit a knowledge-sync task to documentation, public
JSDoc, and knowledge configuration. Report code defects rather than changing behavior.

## Maintain derived knowledge

Maintain `docs/derived-knowledge/` as reviewed source content committed to Git. Do not treat it as generated delivery
output.

During Sync, inspect mapped derived documents and determine whether the change exposes a confirmed knowledge gap.
Create or extend a derived document only when it:

- synthesizes facts from multiple authoritative sources;
- provides a cross-cutting matrix, index, limitation, ownership map, or troubleshooting path;
- is useful to retrieval but does not belong in one existing tutorial or API page.

Before creating a file, search `website/docs/`, `docs/`, and existing derived knowledge. Prefer linking to an existing
API page or tutorial over repeating its API table, example, or narrative. Do not create a derived document for every
feature change.

Every derived document must:

1. use Markdown under `docs/derived-knowledge/`;
2. include frontmatter with `knowledge_kind: derived`, `managed_by: sync-chart-knowledge`, and non-empty
   `source_paths`;
3. keep exact public identifiers and cite repository paths close to the synthesized claim;
4. have a mapping in `knowledge-sources.yml`;
5. receive only the smallest update required by the changed evidence;
6. remain subject to human review.

Treat the central checkpoint as the committed-history marker. Do not add a per-document commit that claims to include
uncommitted work. During Audit, report missing or stale derived knowledge without editing unless the user requests
fixes.

## Synchronize the PageIndex delivery

Treat `website/docs/`, `docs/`, `docs/derived-knowledge/`, and repository-root `README.md`, `DEBUG.md`, and
`CHANGELOG.md` as maintained sources and `generated-corpus/` as an ignored, generated, read-only PageIndex delivery
root. Never edit or commit a file under `generated-corpus/` directly.

Use the following behavior for each operation:

- **Sync**: after all affected source documents and generated TypeDoc pages are current, run
  `npm run knowledge:prepare`, then `npm run knowledge:check`.
- **Audit**: run `npm run knowledge:check` without first generating. Report stale delivery files and do not modify
  them unless the user also asked to fix or synchronize the knowledge base.
- **Initialization, regeneration, release preparation, or external knowledge-base preparation**: run
  `npm run knowledge:prepare`, then `npm run knowledge:check`.
- **Add constraint or mapping**: run `npm run knowledge:check`. If the same task changes `website/docs/`, also run
  `npm run knowledge:prepare` first.

Respect this generation order:

1. Update authoritative Markdown, MDX, or public JSDoc.
2. When `README.md` changed, regenerate `website/docs/tutorials/getting-started.md` through the repository's website
   preparation workflow.
3. When exported declarations or public JSDoc changed, run the Docusaurus production build so
   `website/docs/api/**` is current.
4. Run `npm run knowledge:prepare`.
5. Run `npm run knowledge:check`.

The PageIndex generator converts `website/docs/**/*.mdx` to plain Markdown, copies normalized
`website/docs/**/*.md`, copies top-level `docs/*.md` under `generated-corpus/contributor/`, copies
`docs/derived-knowledge/**/*.md` under `generated-corpus/derived/`, and copies `README.md`, `DEBUG.md`, and
`CHANGELOG.md` to the delivery root. It strips MDX-only syntax, adds a generated marker and source path, refuses to
overwrite non-generated files, and removes stale generated files. When the ignored output directory does not exist,
`npm run knowledge:check` validates source convertibility without materializing it.

Refreshing this deterministic delivery is not a full knowledge-authoring regeneration: authoritative documents still
receive incremental, evidence-based edits. Do not advance the checkpoint if PageIndex generation or validation
fails. Generated delivery changes alone are knowledge-only output and never justify advancing the checkpoint.

## Advance the checkpoint

After completing document updates and all required validation:

1. Resolve the full SHA of the committed target that was analyzed, normally `HEAD`.
2. Confirm the current branch matches `tracking_branch`.
3. Confirm the range contains a relevant committed change, not only documentation, generated knowledge, Skill, or
   checkpoint metadata.
4. Update `last_synced_commit` and `last_synced_at`.

Do not advance the shared checkpoint on a feature branch unless the user explicitly authorizes it. It may still be
used as a baseline there when it is an ancestor.

Do not advance after failed or incomplete validation. Do not advance to include staged, unstaged, or untracked
changes. Do not commit or push the state file unless the user explicitly requests Git actions.

When the only commits after the checkpoint are knowledge-sync output, leave the checkpoint unchanged. This avoids a
self-perpetuating checkpoint-only commit loop.

## Add or change a constraint

Write one testable rule:

```yaml
- id: stable-kebab-case-id
  severity: required
  rule: One unambiguous sentence that can be checked against repository evidence.
```

Use `required` for correctness, safety, or consistency. Use `recommended` for presentation preferences.

After changing a constraint:

1. Identify affected mappings and documents.
2. Add or adjust a mapping when the scope is not represented.
3. Report existing violations.
4. Do not rewrite historical documents unless the user asked to apply the new rule retroactively.
5. Update `docs/KNOWLEDGE_MAINTENANCE.md` only when the workflow or explanation also changed.

## Add or change a mapping

Connect sources to existing authoritative documents:

```yaml
- id: feature-name
  source_paths:
    - src/path/to/source/**
  document_paths:
    - website/docs/path/to/guide.mdx
```

Verify that every literal document exists and every source pattern resolves. Prefer extending an existing mapping over
creating overlapping entries.

## Validate

Run checks proportional to the change:

1. Parse `knowledge-sources.yml`.
2. Parse `knowledge-sync-state.yml` and validate its commit and ancestry.
3. Verify every mapped document exists and every mapped source pattern resolves.
4. Run Prettier on changed Markdown, MDX, YAML, and scoped instruction files.
5. Run `git diff --check`.
6. Run the Docusaurus production build when website documentation or public JSDoc changed:

   ```text
   npm run build --prefix website
   ```

7. Synchronize or check the PageIndex delivery according to the selected operation:

   ```text
   npm run knowledge:prepare
   npm run knowledge:check
   ```

8. Inspect generated changes and restore nothing destructively.
9. Separate pre-existing build warnings from warnings introduced by the current diff.

Do not install dependencies, publish documentation, synchronize an external system, or modify generated output beyond
the task without the required user authorization.

## Report completion

Lead with the result, then report:

- the change scope and public impact;
- documents and constraints changed;
- derived knowledge created, updated, reviewed, or found missing;
- source evidence used;
- analyzed commit range and working-tree scope;
- checkpoint validation and whether it advanced;
- validation performed and its outcome;
- whether PageIndex delivery was regenerated or checked;
- unresolved conflicts or pre-existing warnings;
- whether external knowledge-base synchronization still needs to run.

When an audit finds no required changes, say so explicitly and leave the working tree unchanged.
