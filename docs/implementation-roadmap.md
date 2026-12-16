# Implementation roadmap

**Status: staged implementation authorized; prelaunch text-only reading and isolated fixtures.**
Use [requirements](requirements.md), [current design](design-decisions.md),
[architecture gates](architecture.md) and the
[Shared specification](https://github.com/DaasaVaani/shared/blob/main/docs/implementation-specification.md).
Reviewed owner-text import/publication is authorized; unrestricted source
reinterpretation and first live API ingestion are not. Remaining production
gates must close before their owning slices; no phase is globally complete.
YouTube ingestion automation is deferred to a later release under
[requirements section 6](requirements.md#6-ingestion-and-review-workflow).
It and its provider clarification are not initial-release gates. Reviewed
existing-content publication remains in the initial-release scope.
The approved [lyric identity and optional media contract](https://github.com/DaasaVaani/shared/blob/main/docs/lyric-identity.md)
is the target for P1/P4/P5a/P7: text-only lyric publication, permanent UUID lookup,
typed references and versioned legacy-preserving transfers. Source/publication
schemas and separate real readers implement the initial slice. Website typed
favorites/lists/recent history/learning labels/font/density/latest recitation position, v1/v2 transfer adapters and preserving personal v9 upgrades are
implemented; Website also implements same-platform current-state backup v2.
Future personal collections, native system-backup activation and production publication remain open. Follow its
Shared-first rollout without inferred legacy mapping or identity changes.

Publication requires exact main checks, successful deployment and live HTTPS
verification. A preflight pass or main push alone is not deployment evidence.
The [guarded manual-main recovery](maintenance.md#current-operating-policy)
does not waive any validation gate.

The Website's [focused individual Recite](lyric-preview.md#focused-recite) adds
bounded REC-01/02 entry/exit/restorable controls and optional scoped screen-awake
requests to loaded canonical/fixture readers. No schema/preference/history or
content-lifecycle change accompanies it. Native independently implements the
same bounded focused-reading/scoped-awake surface. Website additionally implements
REC-03 saved-list order, repetitions/placeholders, explicit boundaries/
unavailability, cancellation/retry and conservative active-list invalidation,
preserving drafts/Back focus and one awake owner. Selected successful reads use
normal history without storing occurrence metadata. Native independently
implements the same bounded saved-list surface with the existing complete
compatible preparation gate and original list/Android Back context.
Website implements bounded REC-04 explicit exact-occurrence Continue, with
commit-gated cursor changes, preserving upgrade and missing-position recovery.
Native independently implements exact-position continuation and manual backup
position inclusion; system-backup activation is intentionally deferred.
Reviewed verse Practice and persistent offline content remain separate gates;
this is not complete recitation.

## Current implementation coverage

The [current Website settings audit](architecture.md#executable-current-website-settings-audit)
supplies complete required-field/closed-object checks for the current owned web
tree and exact fixture/public endpoint guards, reader cross-field constraints and
safety-budget boundary tests. It does not close future production settings,
native configuration or the remaining application requirement families.

The [isolated Website durable-content prerequisite](durable-content.md) maps to
OFF-06/07/11/15/16 and QUAL-06: a pinned Shared protocol, dedicated IndexedDB
checkpoints, whole-operation writer fencing, actual byte verification, atomic
activation candidates and reader-safe collection. Actual browser failures/reopen/
page-closure tests do not establish live download, complete decoded validation,
offline reader precedence, eviction/readiness or native parity. Production names/
limits and Library sequenced publication activation remain open D5/P6 work.
The [staged snapshot validator](snapshot-validation.md) additionally closes the
isolated prelaunch byte/schema admission prerequisite: tolerant metadata,
actual canonical/gzip/length/hash checks, original-object target binding and
global item/line identity checks. Original descriptor evidence is also durably
rooted for independently bounded fresh-page recovery and full revalidation before
activation. Missing evidence is an explicit error, not a fabricated descriptor.
Live support and complete production proof remain open.
GEN-03/OFF-02/04/06/15 additionally have an isolated admitted-metadata transfer
planner: independently pinned portable Shared selection, original-only requirements,
explicit unsafe-ZIP exclusions, trusted allowance/headroom caps and deterministic
individual coverage. Separate strict bundle admission now verifies actual ZIP/
member bytes against admitted references before returning independent originals.
These APIs do not fetch artifacts or activate offline content themselves;
caller-verified hashes and full decoded validation remain explicit preconditions.
An isolated one-attempt HTTPS artifact adapter supplies direct-address,
encoded-length/SHA, deadline and cancellation proof. Live orchestration, approved
retry/backoff/CORS evidence, consent and production configuration remain open;
there is no automatic retry or application import.
An isolated pure retry decision prerequisite implements total-attempt/backoff/
jitter/Retry-After ceilings and explicit failure/pause classification from supplied
evidence. Timed retries, cumulative network accounting and genuine host evidence
remain orchestration gates; no live preparation is enabled.
The isolated single-artifact attempt runner now executes bounded serial retries,
conservative encoded-length reservations and cancellable elapsed-time backoff.
Actual native retry/cancellation tests preserve active/personal data; whole-snapshot
scheduling, consent, production values and actual network accounting remain open.
An explicit shared same-instance reservation ledger additionally prevents
concurrent artifact attempts from double spending one allowance. Persistent/cross-tab
coordination and the complete selected-transfer scheduler remain open.
Selected request identities now include exact publication-relative paths from
captured admitted descriptor/manifest metadata, including original fallback and
recovered candidates. Genuine host binding and live scheduling remain open.
An [isolated serial staging coordinator](snapshot-validation.md#isolated-serial-transfer-staging)
now connects explicit HTTPS host inputs, actual-byte progress verification,
shared attempt allowance and selected artifact/original checkpoints inside one
writer scope. Successful transfer deliberately remains paused, not active/ready;
complete validator activation is separate. Production host provenance/configuration,
consent/progress UI, concurrency policy and live reader integration remain open.
Explicit original-evidence reconstruction plus staging can now share one writer
scope through the [atomic resume API](snapshot-validation.md#atomic-explicit-transfer-resume).
Fresh-page tests supply no remembered candidate/current descriptor; unsupported,
missing or corrupt evidence fails without a request, restart or active replacement.
The approved next live milestone is a visibly limited canonical-text offline
reader, while the full multilingual/search/verse requirements remain unchanged.
An [isolated pinned-reader adapter](snapshot-validation.md#isolated-pinned-canonical-reader)
now reconstructs actual stored metadata and serves copied catalog/selected items
with exact displayed-version binding and no damage/network fallback. Live
sequenced publication/state initialization, settings, consent/storage UI and
application enablement still must close before the milestone becomes usable.
The isolated adapter also offers
[complete active-snapshot verification](snapshot-validation.md#isolated-complete-active-snapshot-verification):
exact-reference, actual original bytes, full canonical decoding and global
identities under one pin, with no mutation or cached readiness flag. Same-version
repair, degraded capability/readiness evaluation and recovery UI remain open.
The [isolated canonical item inspector](snapshot-validation.md#isolated-canonical-item-damage-inspection)
now reports specific bad/missing/unsupported/identity-conflicting items without
deactivating independently verified content. Actual offline item-row eviction
and corrupt-byte cases retain literal unaffected reads. Isolated readiness
evaluation (`evaluateActiveSnapshotReadiness`, `evaluateListLyricReadiness`) and
same-version item repair (`repairActiveSnapshotItems`, `repairObject`), and
bounded-concurrency transfer scheduling with progress accounting and atomic
activation/removal (`prepareAndActivateSnapshot`, `removeOfflineSnapshot`), plus
an isolated lifecycle controller (`offline-controller.ts`) and UI component
(`OfflineLibrary.tsx`) managing consent, progress, cancel/resume, repair,
confirmed removal, and version-pinned reads are implemented as isolated
prerequisites without enabling live unsequenced-feed downloads.
Physical admission no longer globally rejects otherwise valid metadata because
one payload is short, oversized or non-Blob; actual reads and reuse reject that
object before materialization, while schema/receipt validation remains strict.

Website UX-01/07 includes [public canonical lyric links](lyric-preview.md#public-lyric-links):
explicit copy/system sharing with an always-selectable URL, exact canonical
identity, no copied lyrics/personal state, and no inferred delivery/readiness.
Canonical saved-list occurrences reuse the surface outside focused Recite;
legacy references and placeholders do not acquire canonical URLs. Native
independently implements URL-only chooser/copy and manual selection under its
unchanged preparation gate; verified App Links and real
receiving-app interoperability remain open.

Website P5a now includes [backup v2](architecture.md#same-platform-personal-backup-v2):
all currently implemented personal state, stable export, strict local preview and
explicit atomic replacement with fresh fencing. It is not a backup of future
bookmarks/Practice, native state, lyrics or readiness. The remaining-backup work in the table below refers to native system-backup
activation, transport evidence and future versioned personal fields.

Website first-use setup now implements a non-blocking, skippable flow for UI
language, theme, font size and density, with transactional save and preserving
v1..v8-to-v9 migration. Web-only backup v2 includes exact setup state and accepts
v1 imports explicitly as pending. Direct routes stay usable; no preview/content
transfer or download consent is inferred. Script/Latin/helper choices, approved
preview integration and complete offline download/size remain open UX-12 gates.

Native independently implements the same bounded skippable setup, preserving
Room8-to-Room9 migration and Android-only backup v3 with v1 imports explicitly
pending. Settings and pending list previews remain available. No setup action
prepares lyrics or changes the explicit complete-library preparation gate.
The [native implementation and validation guide](https://github.com/DaasaVaani/AndroidApp#non-blocking-first-use-setup)
owns its independent Shared pin, storage accounting and device checks; system
backup remains intentionally inactive.

| Surface | Available | Still incomplete |
| --- | --- | --- |
| P0 | npm manifests/locks, React/Vite checks, native Gradle wrapper/catalog and JVM/SDK integration | Complete selected dependency integration and production command/release matrix |
| P1 | Strict real canonical/draft source and optional authoring schemas, identity/hold/verse-range/Latin-mapping checks; separate fixture validation | Full registry/rights resolution, public metadata adapters and production diagnostics |
| P2 | Two-locale UI generation with committed web/Android resources | Reviewed five-Latin/nine-non-Latin tables, transliteration, technical grammar, plurals/escaping conformance |
| P4 | Real canonical text-only hash-addressed publication; separate fixture index producer and sampled OSA/candidate parity | Public populated-metadata/Latin/media adapters, durable ledger/receipts, semantic dates, ZIP/planner and complete language/profile index evidence |
| P5 | Verified real online metadata/catalog and on-demand UUID reading with bounded in-memory cache, literal title filter, complete paging, explicit entire-catalog Show another lyric and reader continuity; existing fixture search/preferences/themes | Complete production-profile reading, full filters/reviewed Explore groups/first-publication discovery/script/helper/video/accessibility/platform journeys |
| P5a | Transactional typed lyric/legacy web favorites/lists/preferences/recent history/learning labels with filtered local view, independent lyric font/density and skippable setup, preserving v1..v8-to-v9 upgrade, worker v1/v2 preview and saved-v2 export, optional share/copy/fallbacks, independent occurrence editing/import/management, exact verified catalog lookup and reader-to-list addition; native Room9 typed collections and bounded setup; both clients' individual/ordered-list Recite, explicit exact-occurrence Continue and manual full backups; Website v2/native v3 backups include setup | Bookmarks/verse Practice, real sharing-surface interoperability, native system-backup activation/transport evidence, future personal backup fields and remaining production migrations |
| P6 | Production-only shell precache with offline lazy-worker/manifest coverage, narrow root/open fallback, explicit support/error/retry states, normal deferred code-update notice and stable declarative installation metadata/original maskable/touch icons; isolated dedicated IndexedDB protocol/backend with checkpoints, fences, actual byte verification, activation candidates and pinned-reader-safe GC | Actual OS installation/supported-platform matrix; live sequenced publication, complete decoded validator, transport/consent/progress, production config, active-version reading/search, resume/repair UI, eviction/readiness and complete lifecycle compatibility |
| P7 | Separate native real canonical full preparation/reading and whole-prepared-catalog discovery in memory; session-local Library and independent Favorites literal filtering/complete paging/reader/Back return context, original collection/unsaved-preview/Learning context through successive choices and Settings, fixture search, Room9 typed favorites/durable lists/occurrences/preferences/recent history/learning labels and offline filtered Learning view before preparation, preserving upgrades, independent font/density/locale/theme and skippable setup, bounded v1/v2 preview/save/re-export, explicit complete-link Sharesheet handoff with copy/file fallbacks and reader/list navigation, individual/ordered Recite with exact Continue, manual backup v3, core and connected tests | Bookmarks/verse Practice, complete recitation/device evidence, system-backup activation, signed App Links/receiving-app matrix, direct file sharing, durable preparation/recovery and full parity/device matrix |
| P3/P8/P9 | Dependency-ordered Shared/fixture-publisher pins; full web fixture CI/Pages and native build/core/lint CI | Initial release: production publication/signing, device CI and release readiness. Later release: YouTube ingestion automation and its provider clarification |

Current Website UX-11/QUAL-01 evidence includes an actual
[rendered theme/keyboard baseline](testing-and-release.md#current-executable-checks):
computed text/control/selected-highlight contrast, visible focus outlines and
skip-to-main traversal for English/Kannada across Light/Dark/Warm and all
configured browser layouts. It preserves canonical text and personal state;
complete keyboard/screen-reader/scaling/platform coverage remains open, with no
formal accessibility-conformance claim.
The complete personal-backup JSON preview also uses the same themed/font/focus
control styles. Actual online/offline checks preserve read-only text, full keyboard
selection, responsive layout and unchanged personal data through cancellation;
backup schema/confirmation and offline lyric readiness are unchanged.

The fixture capability is deliberately named `fixture-catalog-v1`; all UIs label
synthetic records and unavailable features. Android bundles no lyrics and requires
explicit complete fixture preparation before reading; in-memory preparation is
not a persistent offline snapshot. Requirement families receive partial evidence,
not blanket completed IDs. No release or full153-requirement completion is claimed.

Website UX-13 coverage retains separate Library/Favorites searches, verified
indexes and result sets in memory while reading or visiting Settings. Browser
Back/Forward and the reader return link restore the originating context and
available scroll/focus; removed favorites fall back to the current valid results.
Reloading discards browsing state and requires search consent again. This is not
persistent search history, Explore continuity or Android/offline parity.
Loaded search/browse results expose all matches through explicit policy-sized
pages, preserve the expanded page on reader return and reset it when the query
changes. Configured first/second/final-page boundary journeys cover keyboard focus,
completeness and worker-failure recovery without a false no-results state.
List-origin reading retains the selected list, unsaved editor state and available
focus/scroll through return/Back/Forward in the same session; reload resets selection.
Native prepared real Library and independent Favorites retain literal title
queries, expanded configured pages and viewport through reader return/Android
Back. Canonical discovery excludes the current/session-last-opened identity from
the entire completely prepared catalog without selection requests or writes.
Catalog, Favorites, Lists, Recently opened and unsaved-preview reader origins
survive successive choices, Settings return and Android Back. Query changes
reset paging; unresolved typed favorites remain visible and filtering/navigation
does not write personal data. This state is session-only, does not implicitly
prepare/download content, and successful reader opens still obey the history
contract. Full production search/filter/Explore and offline continuity remain
incomplete; native complete preparation remains required.

XFER-01/02/03/04/05/06/08 receive partial web evidence: strict settings-derived
schema, bounded single-member gzip/raw-deflate/base64url codecs, local plain-text
preview/saved-list export, explicit cancellation and a static configured `/open/` hash entry.
Settings/preview/list management remain available when the Library endpoint fails.
Saving requires an explicit action after preview and creates a new independent
list only. Duplicate names require confirmation; revision/epoch changes require
renewed review. No lyric is fetched by transfer or saving, and no offline readiness
or signed native App Links is claimed. The [current storage protocol](architecture.md#web-typed-personal-storage-v9)
does not establish full-backup exportability, complete list/recitation journeys,
production migration coverage or native parity.
Saved-list export rechecks its read revision after encoding and refuses concurrent
changes without a write. Its gzip/link projection excludes local IDs/control,
preferences and unsaved drafts; oversized links retain a complete file fallback.
Optional browser platform APIs hand off exactly those generated links/files or
copy the link after an explicit click. Unsupported APIs/files, cancellation and
permission failures retain the manual fallbacks and never save a list. Adapter
tests are not delivery confirmation or real OS/receiving-app interoperability;
the XFER-08 platform matrix and signed App Links remain open.
Android's bounded native codec has independent Node/zlib vectors and strict
actual-ceiling rejection, plus connected preview/new-list save/re-export evidence.
It displays catalog known/pending/unavailable states without guessing matches.
Typed favorites and independently identified list occurrences persist in Room9;
v1 imports structurally become legacy references and saved lists export v2.
Actual client-generated v2 gzip/link round trips cover both codec directions,
not OS delivery. Failed/cancelled provider writes can leave an incomplete selected
destination; the warning preserves this distinction from unchanged personal data.
Official Unicode16 name matching is implemented in both consumers using Shared's
pinned tables and conformance fixtures, without platform lowercase/ICU.
Website derives keys on demand from raw names; no persisted-key cache exists
in v9. Native list-name behavior follows its
[owning storage/validation guide](https://github.com/DaasaVaani/AndroidApp/blob/main/README.md).
Existing names/identities remain unchanged; future persisted caches require
explicit profile-aware preserving migration, never automatic renaming/merging.
Durable lists do not complete full personal-state parity.

LEARN-04 receives partial Website/native evidence for self-assigned Want to
learn, Practising and Comfortable reciting labels, exact typed change/clear and
offline persisted local Learning filters/paging before content preparation.
Website pre-v7-to-v9/native pre-Room6-to-Room9 migrations initialize only empty labels while preserving
all old values and identities; complete accounting, collection limits, no-op
revisions and stale-write fences remain mandatory. Unresolved records are
retained/editable and no catalog is implicitly fetched. Reader/discovery return
retains Learning context; native explicit Read remains preparation-gated.
Minimal list exports exclude labels. Reviewed verse Practice and its Learning
shortcut remain explicitly unavailable, not fabricated from flat published lines.
See the [bounded implementation](lyric-preview.md#local-learning-labels).

The [real lyric preview](lyric-preview.md) provides partial DATA-01/02/04/05,
UX-07/13, OFF-02 and SET-01/02 evidence. It preserves canonical line/layout
identity without optional media. Website explicit favorite/list actions write
typed lyric references, never real UUIDs in fixture `videoId` fields; reading
itself performs no favorite/list/preference write; an uncached exact item requires
one pinned-object request after metadata loading. Optional
device-only recent history records successful explicit opens. Legacy discriminants are
structurally upgraded without source/identity remapping. V1 previews re-export
unchanged; confirmed imports create fresh local IDs and saved exports use v2.
It implements the initial on-demand online path, not production profile search
or persistent offline preparation. Populated source metadata remains a publisher gate
until its matching public adapters are implemented; empty authoring fields are
not invented classifications, rights grants or Source Latin eligibility.

LIB-02/03/04/08/09/10 receive partial web management evidence: plain-text
placeholder/reference entry forms, optional user fallback labels, independent
ordered occurrence identities, explicit replacement and no-write invalid/stale/
cancel paths. Replacement preserves position and identity; the form initially
offers the user's placeholder text as an editable fallback, never a guessed
catalog title. List previews and saved lists resolve titles only from the currently
available verified catalog, distinguishing unresolved-before-catalog references
from generic unavailable references/placeholders without guessing matches.
Explicit real-reference Read loads only required catalog metadata and its exact
item online; preview/save/export never initiates that read. Real/legacy maps remain
independent. Readers add fresh independent occurrences
to an explicitly chosen list using the captured revision; no catalog title is
stored as a fallback or exported. Recitation remains incomplete.

UX-11 and SET-04 receive partial Website evidence for persisted Light/Dark/Warm/
Follow device selection. System-color changes do not write personal data, and
explicit choices/locale/canonical text stay independent. Strict v1..v7-to-v9
migrations preserve favorites/lists/identities and create a fresh writer fence;
future/invalid schemas remain non-destructive refusals. Palette contrast tests
do not establish full physical-device/font/offline-shell accessibility evidence.

UX-02/03/14 and SET-04 receive partial Website/native evidence for persisted bounded
lyric-only font controls and all three densities in both canonical/fixture
readers and Settings. Default platform rendering (Website28px/native28sp,
Normal density) and literal line/layout
identities are preserved. Latest-state transactions, no-op choices, peer updates,
restart, old-history preservation and actual byte-capacity checks belong to the
v9/native Room9 slices, with independent native font units and spacing.
Both clients' bounded preference setup and manual backups are implemented;
complete onboarding/helper/script coverage, reviewed verse Practice, persistent offline
use and the complete accessibility/font/device matrix remain unimplemented or
unverified; this is not full UX-14 completion.

## Delivery sequence

Each phase delivers a verified behavior slice, current documentation and real
commands/tests. Prerequisites are explicit, not implied by row order.

| Phase | Prerequisites | Scope and exit |
| --- | --- | --- |
| P0 foundation | None | Approve final design, compatible pins/native manifests/locks and real bootstrap/build/check commands |
| P1 source/settings | P0, D2 | Exact contracts/validators, valid/incomplete/held/invalid/reference/identity/layout fixtures |
| P2 language/catalog | P1, D3 | Independent mapping/digit/alias/alignment/plural/escaping fixtures; global conversion/catalog generation; no real source-PR variants |
| P3 YouTube ingestion (later release) | P1,P2,D6 | Deferred local historical/incremental API ingestion, pagination/reconciliation/extraction/asset/review-PR failures and idempotency; provider clarification before live API access. Not an initial-release prerequisite |
| P4 publication/search | P1,P2,D4 | Canonical/hash/capability artifacts, durable ledger, full index/OSA parity, deterministic planner/limits and post-merge generation |
| P5 online PWA | P4, routing D7 | Individual online reading, explicit search-index consent, worker/IME/errors/filters/accessibility/preferences/direct routes |
| P5a personal journeys | P5,D4,D5 | Favorites/repeated lists/placeholders/recents/bookmarks/practice/recitation, portable minimal transfers and same-platform recoverable full backup |
| P6 offline PWA | P5,P5a,D5 | Explicit full activation/resume/failure/degradation/repair, reader-safe GC, safe shell updates and active-version precedence |
| P7 Android | P4,D1,D4,D5,D7 | app/core, required preparation with accessible recovery/lists, transfer/lifecycle/device/personal/routing parity; can run alongside P5/P6 |
| P8 automation | P4,P6,P7,D7 | Owning full-check gates, validated-only Pages, root association, local-signing/protected APK verification and normal branch rules; P3 integration belongs to the later ingestion release |
| P9 release | P8 | Complete applicable builds/tests and truthful supported-platform/privacy/compatibility/accessibility/capacity evidence |

## Slice rules

- Map work/tests to stable requirement IDs; preserve all approved behavior.
- Close applicable exact contracts/tables/protocols before owning implementation;
  do not confuse algorithm selection with proven/executable conformance.
- Pair success/failure/recovery paths and producer/consumer fixtures. Reuse shared
  contracts rather than inventing parallel normalization/readiness logic.
- Product configuration belongs in owned settings; native toolchain/dependency
  pins stay in manifests/locks. Personal data/secrets remain separate.
- No placeholder/mock search, downloaded JSON or hardcoded lyric sample counts
  as a completed app, search engine or offline library.
- Offline contains no images/video. Complete initial activation, explicit refresh,
  stale-writer/reader safety and previous-data preservation remain mandatory.
- Incremental tests may be focused; finalization/confirmation and every push
  require full applicable builds/all suites under [testing policy](testing-and-release.md).
  Missing required code checks block completion. Numeric performance goals are
  advisory, not an excuse to weaken correctness/safety.
- Keep current status/commands here; past phase discussions/validation records
  belong only in [HISTORY.md](../HISTORY.md). Never mark future work implemented.

## Workstream A: Operator and live publication infrastructure

- **Scope**: `live-ledger-writer-authority`, `secure-writer-setup` (`GEN-03`, `QUAL-06`).
- **Remaining tasks**: Provision the organization-owned, Library-only GitHub App (`library-snapshot-publisher` protected environment, key secret, App ID variable), prove installation selection and revocation wiring, and complete approved ledger initialization and safe legacy-to-sequenced handoff. Keep all live writes inactive until baseline/anchor gates are approved.

## Workstream B: Content, language, and metadata review

- **Scope**: `manual-source-exceptions`, `resolve-source-attributions`, `provisional-verse-boundaries` (`DATA-01`–`DATA-08`, `LANG-01`–`LANG-12`).
- **Remaining tasks**:
  - Explicitly prepare the 125 held source exceptions (122 ambiguous mixed-section, 1 encoding, 1 unsupported control, 1 missing initial Kannada) without modifying raw originals or IDs.
  - Resolve the remaining 109 not-fully-paired attributions (108 queued questions + 1 confirmed unmapped ankita) with source evidence while preserving all 886 paired items and 63 decisions.
  - Conduct genuine owner linguistic review of the 5,108 provisional verse boundary candidates in Library `reviews/verse-proposals.json`.
  - Finalize rights/registry/public adapters, reviewed 5-Latin and 9-non-Latin transliteration rules/fixtures, and Source Latin eligibility/alignment.

## Workstream C: Website and Shared product features

- **Scope**: `canonical-offline-milestone`, `production-search-reading`, `remaining-personal-recitation`, `audit-settings-coverage`.
- **Remaining tasks**:
  - **Limited canonical offline (`OFF-02`, `OFF-04`, `OFF-06`, `OFF-07`, `OFF-11`, `OFF-15`, `OFF-16`)** *(depends on Workstream A)*: wire production settings/host provenance/CORS, explicit download consent, progress/cancel/resume, full decoded validation before atomic activation, version-pinned active reads, previous-snapshot preservation, and truthful damage diagnostics (no silent network fallback or auto-repair).
  - **Full production search and reading (`SEARCH-01`–`SEARCH-15`, `UX-01`–`UX-14`)** *(depends on Workstream B + offline milestone)*: production profile indexes, scan-oracle parity, ranking/excerpts, filters/Explore/discovery, script/helper/media, and remaining accessibility journeys.
  - **Personal, Practice, and interoperability (`LIB-01`–`LIB-11`, `XFER-01`–`XFER-10`, `REC-01`–`REC-04`, `LEARN-01`–`LEARN-04`)** *(depends on Workstream B for verse Practice)*: bookmarks, reviewed verse Practice, versioned personal backup migrations for newly added fields, and receiving-app/sharing matrix verification.
  - **Settings coverage**: audit future production, Shared/Library, language, search, metadata, offline, and platform settings as each owning slice lands.

## Workstream D: Android client and device evidence

- **Scope**: Native `P7` parity (`OFF-*`, `SEARCH-*`, `UX-*`, `LIB-*`, `XFER-*`, `REC-*`, `LEARN-*`) and `native-system-backup`.
- **Remaining tasks**:
  - Implement native durable offline preparation, storage, recovery, production search/reading profiles, bookmarks, and reviewed verse Practice independently with real API 36 device/emulator evidence (no shared Web API assumptions).
  - `native-system-backup` remains intentionally disabled (`allowBackup=false`); activate only if explicitly reauthorized by the owner and proven with failed-restore clearing plus real cloud/D2D/OEM/API26+ transport evidence.

## Workstream E: Platform, release, and later-release gates

- **Scope**: `final-approval` (`PLAT-01`–`PLAT-09`, `QUAL-01`–`QUAL-06`, `CI-01`–`CI-06`) and deferred `ING-01`–`ING-11`.
- **Remaining tasks**:
  - Complete the supported browser/OS/device functional matrix, signed App Links and release signing proofs, production rights/notices, and restore normal branch/release protections before final release.
  - YouTube ingestion automation (`ING-01`–`ING-11`) and provider clarification remain deferred to a later release and are excluded from initial-release blockers.

## Slice completion criteria

Include bounded scope, affected IDs/repositories, exact prerequisites/current
contracts, owner/settings impact, acceptance/failure paths, full validation commands,
actual results/blockers and commit/push authorization. Keep Shared pins independent.
