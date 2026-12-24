# Knowledge Base Maintenance

## Purpose

The Charts knowledge base uses the repository's existing documentation as its authoritative corpus. It does not
maintain a second manually edited `knowledge/` content tree. User documentation lives under `website/docs/`,
contributor documentation lives under `docs/`, API pages are generated from TypeScript and JSDoc, and version
history lives in `CHANGELOG.md`.

`docs/derived-knowledge/` contains reviewed synthesis that fills cross-cutting gaps in the public and contributor
documentation. These Markdown files are maintained incrementally by `$sync-chart-knowledge` and committed to Git.

For document-only systems such as PageIndex, `npm run knowledge:prepare` generates plain Markdown under
`generated-corpus/`. That ignored directory is the read-only delivery root: every file contains its source path
and an auto-generated marker. Update the source document and regenerate instead of editing or committing the delivery
copy.

`knowledge-sources.yml` is the machine-readable maintenance contract. It defines:

- which documents belong to the corpus;
- which source has authority for each kind of fact;
- which documents are affected by a source change;
- constraints that human and AI editors must follow;
- contradictions that must not be resolved automatically.

`knowledge-sync-state.yml` is the shared incremental checkpoint. Its `last_synced_commit` is the latest committed
snapshot whose knowledge impact has been reviewed successfully.

## Source of truth

Use the following precedence when sources disagree:

1. `SUPPORTED_CHARTS` defines chart types that can be instantiated at runtime.
2. Public TypeScript types and enums define API names, accepted types, callbacks, and event payloads.
3. Implementations and defaults define runtime behavior and default values.
4. Tests define verified edge cases.
5. Generated API pages expose the current public reference.
6. Tutorials and examples explain recommended usage.
7. `CHANGELOG.md` describes historical changes and must be interpreted with its version.

Do not silently resolve a contradiction. Add it to `known_conflicts` in `knowledge-sources.yml`, include the relevant
source paths, and request an owner decision when the correct behavior is unclear.

## Incremental update workflow

Knowledge updates are driven by public impact, not by every code edit.

1. Read and validate the shared checkpoint.
2. Inspect commits in `last_synced_commit..HEAD`, then inspect staged, unstaged, and relevant untracked changes.
3. Decide whether the change affects a public name, accepted input, output, default, callback, event, visual behavior,
   lifecycle, installation step, or troubleshooting outcome.
4. Find matching entries under `mappings` in `knowledge-sources.yml`.
5. Verify each proposed fact against the authoritative source.
6. Review mapped derived knowledge and identify cross-cutting gaps.
7. Update only the affected source and derived documents.
8. Regenerate TypeDoc when public JSDoc or exported TypeScript declarations change.
9. Run `npm run knowledge:prepare`, then `npm run knowledge:check`.
10. Validate links, API spelling, examples, defaults, and version statements.
11. Advance the checkpoint only when its update rules are satisfied.
12. Record unresolved conflicts rather than guessing.

Internal refactoring with no public effect does not require user-documentation changes. Update architecture
documentation only when the documented architecture or contributor workflow changes.

## Shared sync checkpoint

Use the checkpoint when the user does not provide an explicit PR, commit, or range:

```text
knowledge-sync-state.yml:last_synced_commit..HEAD
```

Before using it:

1. Verify that the commit object exists locally.
2. Verify that it is an ancestor of the target commit.
3. Stop and report a shallow clone, rewritten history, or unrelated branch instead of guessing a replacement.
4. Include working-tree changes in the review, but never represent an uncommitted change with the checkpoint.

After a successful sync:

- advance `last_synced_commit` to the analyzed committed target, normally `HEAD`;
- update `last_synced_at`;
- advance only after required validation passes;
- advance only on `tracking_branch` by default;
- do not advance when commits since the checkpoint change only knowledge documents or checkpoint metadata;
- do not create a commit or push the checkpoint unless the user requested those Git actions.

The checkpoint will normally point to the code commit reviewed by the sync, while the documentation and checkpoint
update are committed afterward. The next run may therefore see that documentation-only commit in its range. Ignore
it as already-produced knowledge output and keep the checkpoint unchanged until another relevant committed change is
reviewed.

On a feature branch, the checkpoint may still be used as a baseline when it is an ancestor of the branch. Do not
advance the shared value from the feature branch unless explicitly authorized; advance it after integration into the
configured tracking branch.

## Change impact guide

| Change                                                           | Required knowledge action                                                       |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Add or remove a public property, method, callback, type, or enum | Update JSDoc, regenerate API, and update affected guides                        |
| Change a default value                                           | Update the implementation source and every guide that states that default       |
| Add a registered chart type                                      | Add its tutorial, API references, data format, and chart-selection entry        |
| Change accepted chart data                                       | Update the chart type, data-format guide, examples, and error guidance          |
| Change event names or payloads                                   | Update event types, event guide, examples, and framework integrations           |
| Fix an internal bug without changing the public contract         | Update release history; add troubleshooting only when useful                    |
| Change themes, colors, accessibility, or performance behavior    | Update the mapped advanced guide                                                |
| Refactor implementation only                                     | No public knowledge update unless architecture documentation becomes inaccurate |
| Introduce a breaking change                                      | Update all affected docs and add explicit migration and release notes           |

## API and tutorial responsibilities

API pages should answer:

- What is the exact symbol name?
- What type does it accept or return?
- Is it optional?
- What does the callback payload contain?

Tutorials should answer:

- When should the feature be used?
- What is the smallest correct example?
- What constraints or interactions matter?
- What common mistake should users avoid?

Do not duplicate full API tables manually when the same information is already generated by TypeDoc. Link to the API
page and keep the tutorial focused on usage.

`website/docs/tutorials/getting-started.md` is generated from `README.md` by `npm run website:prepare`. Update the
README as its source, then use the repository preparation workflow when the website copy must be refreshed.

## Derived knowledge

Use `docs/derived-knowledge/` for knowledge that synthesizes several authoritative sources and does not belong in a
single tutorial or generated API page. Appropriate topics include cross-chart capability matrices, event-routing
indexes, source-ownership maps, known limitations, and multi-step troubleshooting paths.

Derived knowledge is maintained source content:

- commit it to Git and review it like other documentation;
- declare `knowledge_kind`, `managed_by`, and `source_paths` in frontmatter;
- add a source-to-document mapping in `knowledge-sources.yml`;
- update it only when mapped evidence changes;
- link to tutorials and TypeDoc rather than copying them;
- never use it as stronger evidence than code, types, tests, or authoritative source documentation.

The shared checkpoint records the committed baseline for the corpus. Do not add per-document commit metadata that
would imply uncommitted changes are already part of repository history.

## PageIndex delivery workflow

`website/docs/`, `docs/` (excluding `docs/derived-knowledge/`), `docs/derived-knowledge/`, and repository-root
`README.md`, `DEBUG.md`, and `CHANGELOG.md` are maintained sources. `generated-corpus/` is an ignored generated
delivery root for PageIndex and must never be edited or committed.

For a normal synchronization or initialization:

1. Update the affected Markdown, MDX, and public JSDoc sources.
2. Regenerate the Getting Started page when `README.md` changed.
3. Build the documentation site when TypeDoc output must be refreshed.
4. Run `npm run knowledge:prepare`.
5. Run `npm run knowledge:check`.

For a read-only audit, run only `npm run knowledge:check`. Report stale generated files without rewriting them.
Generation or validation failure blocks checkpoint advancement.

The delivery generator preserves the relative `website/docs/` structure, converts MDX to plain Markdown, includes
existing Markdown and TypeDoc API pages, places contributor docs under `generated-corpus/contributor/`, places
derived knowledge under `generated-corpus/derived/`, and copies `README.md`, `DEBUG.md`, and `CHANGELOG.md` to the
delivery root. It adds source metadata and only overwrites files carrying its generated marker. Refreshing this
delivery does not authorize broad rewrites of the maintained source documents.

On a clean checkout where the ignored output directory does not exist, `npm run knowledge:check` validates that all
sources can be converted without writing the delivery.

## AI-assisted synchronization

AI may draft and validate knowledge changes, but it must not treat its own previous output as an authoritative source.
Human review is required.

Use this prompt for a normal incremental update:

```text
Update the Charts documentation knowledge base from its shared sync checkpoint.

1. Read AGENTS.md, knowledge-sources.yml, knowledge-sync-state.yml, and
   docs/KNOWLEDGE_MAINTENANCE.md.
2. Validate last_synced_commit and inspect last_synced_commit..HEAD plus working-tree changes.
3. Classify whether the changes affect public API or behavior.
4. Resolve affected documents using knowledge-sources.yml.
5. Verify API names and types in TypeScript, defaults in implementations, and edge behavior in tests.
6. Review mapped derived knowledge and create new synthesis only for confirmed cross-cutting gaps.
7. Make the smallest necessary documentation changes. Do not regenerate unrelated documents.
8. Preserve existing Docusaurus examples and formatting unless they are affected.
9. Regenerate and validate the PageIndex delivery after source and TypeDoc documents are current.
10. Advance the checkpoint only when its branch and validation rules permit it.
11. Report conflicts or uncertain facts instead of guessing.
12. Summarize changed documents, derived knowledge, source evidence, analyzed range, PageIndex status, and checkpoint
    result.
```

Use this prompt for an audit:

```text
Audit the Charts knowledge base without changing files first.

Check supported chart types, public API names, accepted data shapes, defaults, event payloads, links, examples, and
version statements against the authorities in knowledge-sources.yml. Report stale, missing, duplicated, or
contradictory knowledge. Separate confirmed defects from items that need an owner decision.
```

## Adding constraints

Add a new entry under `constraints` in `knowledge-sources.yml`:

```yaml
- id: concise-stable-id
  severity: required
  rule: A testable instruction written as one unambiguous sentence.
```

Use `required` when violating the rule would make knowledge incorrect, unsafe, or inconsistent. Use `recommended`
for style and presentation preferences. Avoid constraints that cannot be verified from the repository.

When the constraint applies to a specific subject, add or update a mapping so AI editors know which source files and
documents it covers.

## Adding mappings

Each mapping connects source paths with documents that may need review:

```yaml
- id: feature-name
  source_paths:
    - src/path/to/source/**
  document_paths:
    - website/docs/path/to/guide.mdx
```

A mapping is a review trigger, not an instruction to modify every listed document. The actual diff still determines
which documents need changes.

## Pull request checklist

- [ ] Public knowledge impact has been classified.
- [ ] The sync checkpoint exists, resolves, and is an ancestor of the target commit.
- [ ] Affected documents were resolved from `knowledge-sources.yml`.
- [ ] Exact API names and accepted types match TypeScript.
- [ ] Documented defaults match the implementation.
- [ ] Callback examples use JavaScript properties rather than JSON attributes.
- [ ] New examples avoid secrets and unsafe user-provided HTML.
- [ ] TypeDoc was regenerated when exported declarations or JSDoc changed.
- [ ] Mapped derived knowledge was reviewed and updated only where evidence changed.
- [ ] New derived documents declare source paths and do not duplicate API/tutorial content.
- [ ] PageIndex Markdown was regenerated after source documentation changes.
- [ ] `npm run knowledge:check` passes.
- [ ] Historical behavior is version-qualified.
- [ ] Unresolved contradictions were added to `known_conflicts`.
- [ ] Only the smallest necessary document set changed.
- [ ] The checkpoint was advanced only when its validation and branch rules allowed it.

## Knowledge-base synchronization

Generate and validate the PageIndex-ready corpus with:

```bash
npm run knowledge:prepare
npm run knowledge:check
```

The external document knowledge base should ingest `generated-corpus/**/*.md` as its single corpus root.
The maintained source documents remain the files declared under `corpus.sources` in `knowledge-sources.yml`; the
generated delivery directory is explicitly excluded as an authoring source. Synchronize after a documentation change
merges or as part of a release workflow.

The repository stores document files only. It does not store chunks, embeddings, vectors, indexes, or other
retrieval-system artifacts.
