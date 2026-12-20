# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.13.0] — 2026-12-20

### Added

- Drafted changes in the AI chat can be edited before saving: change any field
  in place and the draft is checked again. Cards show values with units, colour
  add/change/remove and fold into a one-line receipt once saved.
- Illness and medication pages have Edit and Delete; Escape on a detail page
  goes back one level.
- A new Soma mark: the S on a living-cell glow with a three-cell nucleus, used
  for the app icon and as the animated Soma AI mark.

- Customize the dashboard: drag cards by their name, switch each between half
  and full width, hide cards and quick-action tiles, and reset in one click. New
  cards show what is going on now (ongoing illness with "Recovered", current
  medications), weight with its 30-day change and blood pressure with its stage,
  illness this year by month, the last 7 days of lifestyle logs and re-tests due
  soon. Cards without data stay hidden instead of showing empty banners.
- Log from anywhere: W, B, S, I and M open the weight, blood pressure, symptom,
  illness and medication forms on any screen, "/" opens search and "?" lists all
  shortcuts. Typing "weight 77.4" or "125/82 64" into ⌘K saves the reading with
  one Enter, and new entries can be undone from the toast.
- ⌘K finds settings sections by everyday words ("theme", "password", "units").
- The symptom form offers a catalog of 95 common symptoms in both languages,
  one-click chips for frequent ones and a coloured 1–10 severity scale.
- Connect an AI provider right on the AI page or during import: pick a provider,
  open its key page, paste the key, and Soma checks it and turns AI on.
- Settings let you choose the first day of the week and the page the app opens
  on. The date picker follows the interface language.

- Log bouts of illness with when you fell ill and recovered. "Ill now" shows the
  day count and a one-click "Recovered", and past illnesses are grouped by year
  with how many times and days you were ill. The dashboard and the AI assistant
  know about ongoing illnesses, and the MCP `add_diagnosis` tool takes
  `kind: "episode"`.
- Pick illnesses and diagnoses from a built-in catalog of about 360 conditions in
  25 categories, from colds and mycoplasma to tropical and tick-borne infections.
  Search understands everyday names in both languages ("простуда", "ветрянка",
  "strep throat"), typos and ICD codes, and fills the ICD code for you. You can
  still add your own name, and Soma points out when it matches an existing one.
- Quick entry on the Journal: log weight, blood pressure or a symptom in one line
  from the overview, with checks for typos, the wrong unit, implausible jumps and
  a repeated entry for the same day.
- Search lab panels by date, place, lab, specimen, biomarker alias or printed label.
  Open matching readings directly and filter for pending reviews, out-of-range
  readings or results without an assessment. The archive remembers the selection
  when navigating back.
- Select two panels from the archive, swap them, or show only shared markers.
  Each reading now has its own status. The dashboard opens the remaining review
  or the filtered queue, and finishing a panel links to the next pending one.
- Edit the lab's printed reference range on an existing result.
- Load each AI provider's current model list from its API, so new models show up
  without an app update. Recommended models are picked automatically (newest
  Sonnet, Gemini Flash, GPT and so on). Models are grouped into "reads documents",
  "text only" and "unknown". Embedding, speech and image models sit behind
  "Show all". Any model id can still be typed. Deprecated, retiring or delisted
  selections are flagged, and the list is cached for offline use. Keys are read
  from the keychain only when you save, test or refresh.
- Add DeepSeek as a provider. DeepSeek Flash reads photos; PDFs are not supported.
  Requests run in non-thinking mode, which tool calls in chat require.
- Run models locally with Ollama or LM Studio. Set the server address (this
  computer only), detect installed models with their vision and tool support,
  and test the connection. Ollama cloud models are hidden, so documents never
  leave the machine. Ollama runs with a 16k context and LM Studio loads a model
  with 16k when it isn't loaded yet, so long lab reports aren't cut off; a
  report that still overflows is reported instead of half-read.

### Changed

- The Soma AI chat no longer jumps when switching or starting chats: the
  transcript cross-fades, the chat list and panel animate, and the composer,
  messages and thinking indicator are redesigned.

- Dialogs no longer blur the background, focus the first text field on open and
  resize smoothly with their content; button groups became a sliding segmented
  control.

- Keep OpenRouter reasoning models' thinking across tool calls in chat.
- Allow text-only models for chat. Document import explains when the selected
  model can't read images, and hides PDFs when the model reads photos only.
- Check the vault files before requesting Keychain access and fetch the key once
  per unlock attempt. Explain the system dialog and offer a retry on denial.
- Read AI keys only for AI actions or an explicit key test. Delay overdue backup
  checks by 15 seconds so they do not compete with database unlock.
- Match active medication cards to the timeline colors, with notes below the dose
  and compact actions next to the dates.

- The dashboard groups pending reviews and alerts. Recent activity and timeline
  events open the corresponding records.
- Compact windows keep lab values, status and actions in view. Long lists of
  changes expand on demand. Verification makes room for results when no source
  file is attached.

### Fixed

- The AI health overview crashed with "e.trim is not a function": queries that
  joined tables with same-named columns lost a value and shifted the rest.
- The assistant gives a partial answer instead of "AI tool-call limit
  exceeded", and "7 January" without a year means the most recent one, not next
  year's.

- The dashboard surfaces out-of-range results even on the first draw. Panels
  containing only findings no longer enter the review queue. Search opens the
  right finding even when a numeric result has the same ID.
- Thresholds retain their precision and no longer appear as exact readings on
  biomarker cards. Changes are suppressed when units cannot be normalized.
  Panel reference ranges reflect the profile at collection. Editing a date
  preserves alternate-scale flags.
- Editing a finding updates its numeric value. Undo restores panel rows and
  findings together. Expiring a search highlight no longer resets open forms.
- The biomarker list loads histories in one query. The dashboard reuses timeline
  records instead of fetching the same lists twice.
- The macOS packaging script avoids stripping Rust build dependencies by default
  to prevent misaligned Mach-O string tables on macOS 27.

## [0.12.0] — 2026-10-17

### Added

- **Saved lab panels can be corrected and extended.** The result editor can
  move a result to another biomarker while keeping its value, source page and
  history. "Add result" and "Add finding" put a row the import missed into the
  existing panel instead of a new one. "Review mappings" reopens the
  verification screen even when every row is already reviewed. A second result
  for a biomarker the panel already has is refused, so a trend never shows the
  same draw twice.
- **MCP can edit lab panels in place.** New tools `add_lab_result`,
  `update_lab_result`, `add_lab_finding`, `update_lab_finding` and
  `create_custom_biomarker`, each with `dryRun` and duplicate checks; writes
  still require `SOMA_MCP_ALLOW_WRITES=1`. `get_lab_panel` now returns row ids.

### Fixed

- **Threshold lab results keep their operator.** A report value like "<5.6"
  used to be saved as an exact 5.6 — the extraction prompt told the model to
  drop the "<". Results now store the operator and the value as printed, show
  "<0.5" everywhere (panel, review, lists, comparison, CSV, doctor PDF, the
  assistant and the MCP server), draw hollow on the trend chart, and are flagged
  only when even the bound is out of range. A threshold is never treated as a
  change from or to an exact value. The operator can be corrected on the import
  review screen and in the result editor ("<0.5", "≥90").
- **The lab's own reference range is kept.** The range printed next to each
  result is stored and shown beside Soma's range, including risk-category
  ranges. Flags still use Soma's range, one policy across labs.
- **Urinalysis rows land on urine markers.** On Russian-language reports a bare
  "Глюкоза" or "Лейкоциты" under the urine header was matched to blood glucose
  or the blood white-cell count. Rows are now tagged with their specimen and
  urine rows matched inside urinalysis only, marked for review.
- **Fewer "unit?" rows.** Field-of-view units ("в п/зр", "/HPF"), eGFR written
  "мл/мин/1,73кв.м", unitless specific gravity, and urine glucose and ketones
  in mmol/L now convert. eGFR (CKD-EPI), relative density, ketone bodies and
  squamous epithelium are recognised.

## [0.11.0] — 2026-10-05

### Added

- **Vaccine reminders can be hidden.** Each due or overdue booster, late dose
  and lapsed certificate on the Vaccines page has a Hide button. A hidden
  reminder disappears from the page, the dashboard count, the notification bell
  and the assistant, and stays listed under "Hidden reminders" to be shown
  again. The choice is stored on the profile, so it survives a backup and the
  MCP server sees it too. It covers that occurrence only: once a newer dose
  lapses, the reminder comes back.
- **Vaccines in the notification feed.** Overdue boosters, the next dose of a
  started course and lapsed certificates appear in the bell, with their own
  mute switch. Dismissing one there hides it everywhere.
- **Courses started in adulthood are tracked to completion.** HPV (0, 2, 6
  months), rabies pre-exposure (day 0 and 7) and adult hepatitis B (0, 1, 6
  months) time the remaining doses from the first recorded one, so a started
  course shows what is next and flags a late dose.

### Fixed

- **A fresh Td booster still showed DTP as overdue.** The booster clock ran on
  birthday cycles (18 → 28 → 38 years) instead of from the last shot, so a Td
  given in July 2026 left the booster "due since May 2019"; the assistant
  quoted that date back. Boosters are now timed from the most recent shot.
- Every old dose with a past expiry was listed as "Expired" even after a later
  dose renewed it. Superseded doses are marked "Renewed" and no longer count as
  something to act on, on the page, the timeline, the emergency card and in
  the MCP server.
- Vaccine names were matched by substring: "Ltd" in a manufacturer made
  typhoid, yellow fever and HPV shots count as tetanus, "mRNA" counted as
  rubella and Japanese encephalitis as tick-borne. Matching is by whole word
  now.
- The assistant could not find a Td dose when asked about Tdap or DTP, and
  asked for dates already on record. Vaccine lookups match by antigen, every
  record carries the diseases it covers, its country and the printed product
  name, and the context lists the latest shot per antigen.
- An annual flu shot got a one-year "certificate" expiry that later showed up
  as a lapse on top of the reminder.
- Importing a combination vaccine (MMR, Pentaxim) stored it as a single
  antigen, losing the others it protects against.

## [0.10.0] — 2026-10-05

### Added

- **The assistant edits and deletes records, not only adds them.** Asked to
  fix a wrong vaccine date, it used to send the user to "an administrator".
  Every record type can now be corrected field by field, and records can be
  removed. The model locates the exact record first, the draft is checked on
  the row it would produce, and it is shown as a card with the old value next
  to the new one; nothing is written before Save. Anaphylactic allergies still
  cannot be deleted, only resolved.
- **Saved changes can be undone.** The card of a saved change has an Undo
  button that puts the records back exactly as they were, in one transaction.
  It refuses when the record has been edited since, and is unavailable for
  deletions that took linked data with them (a medication's intake log, a
  visit's links, a panel's results).
- **Tool calls are visible.** Each lookup and draft appears as it runs, with
  its arguments, result and duration, and stays with its turn afterwards.
- **Answers stream and read like documents.** Text appears as it is written
  for every provider, Markdown is rendered, and cited records show their name
  ("DTP, 10 May 2019") instead of a type and an id.
- **The last question can be edited and resent** (pencil or ↑), a document
  dropped on the chat opens the importer with it, and the model can be
  switched from the chat header.
- **Import review goes result by result.** Each flagged row says why it needs
  checking, the biomarker can be re-mapped in place, and progress is shown. A
  panel with unverified results links straight to the review. Additional
  findings have their own view with search, sorting and earlier results.

### Fixed

- Units written in ASCII ("umol/L", "ug") are recognised as µmol/L and µg, and
  mmol/L converts to µmol/L; affected results are re-evaluated once.
- Gemini 3 models failed on the assistant's second tool round because the
  thought signature of each call was not sent back.
- A draft created before the user pressed Stop, or before the turn failed,
  stayed hidden until the chat was reopened.
- Regenerating an older answer hid the later conversation without deleting it;
  only the latest answer can be regenerated now.
- References the model wrote in a stray format (`[vaccine:29]`,
  `[history:1, vaccine:29]`) reached the reader as raw brackets.

### Changed

- The "not medical advice" notice is shown once, under the message field,
  instead of under every answer; the model list badge is gone from the chat
  list.

## [0.9.0] — 2026-09-02

### Added

- **Biomarkers can be sorted and filtered.** The list had a search box and one
  toggle; ordering was fixed in code. There are now five orderings — including
  "not measured in a long time", which this domain needs and the interface never
  offered — and filters by status and category, remembered between visits. An
  empty result names the filter responsible and offers to clear it.
- **Trends answer the pointer.** Hovering a card's sparkline shows the date, the
  value with its unit, the change against the previous reading in both absolute
  and percentage terms, and a flag when the point sits outside the range.
- **The assistant keeps separate chats.** There was one conversation and a
  button that wiped it. Chats are now a list with rename, archive, restore and
  delete, each carrying its own metadata: the models that answered, the records
  it read, and the changes it saved to the record. A chat lives at its own URL,
  so a conversation can be linked to, and it is searchable by title and by the
  questions asked in it. Clearing is replaced by archiving, which is reversible.
- **The assistant can be asked what to pay attention to.** Three tools replace
  what previously took a dozen guesses: an overview that pairs each
  out-of-range result with its previous value and classifies the move, marks
  results inside the reference range but outside the optimal one for the
  profile's sex and age, and surfaces markers that were abnormal and have not
  been retaken in a year; a since-last-time diff; and a vaccination status that
  keeps "not recorded" and "overdue" apart, because they are not the same
  situation. The system prompt now forbids any number, date or name that did
  not come from a tool in the same turn.
- **⌘K searches the record instead of a fraction of it.** The index grew from
  ten entity types to nineteen — most usefully individual lab results, so a
  biomarker name finds the measured values and not only the dictionary entry,
  in either language through its aliases. Also indexed: unmapped findings,
  prescriptions, retest schedules, attachment file names and chat threads.
  Weight, blood-pressure and lifestyle rows join only when they carry a note; a
  bare number has nothing to match on. The palette opens on sections and recent
  records rather than a blank list, offers section navigation and quick
  actions, tolerates typos, and opens the record itself instead of the list it
  sits on.
- **Deleting says what it will take with it.** Eleven of sixteen delete points
  removed data on a single click. Every one now names the record and counts its
  cascade from the database: a medication states how many intake entries go
  with it, a lab panel names its results, findings and source file, a visit
  distinguishes what is unlinked from what is erased. The confirm button is
  never the focused one.
- **Duplicate imports are caught before they land.** Re-importing the same
  report used to create a second panel and double every point in the trend.
  Import now reports a likely or possible duplicate with the date, the lab and
  how many biomarkers overlap, and lets you continue anyway — two draws on one
  day are legitimate.

### Fixed

- **Soma could show onboarding while your records sat encrypted on disk.** The
  database can be encrypted at rest with the key held in the system keychain, and
  the key is bound to the application's code signature. Soma is ad-hoc signed on
  purpose — it has no Apple certificate — so every build signs differently and an
  update can make macOS refuse the key. That alone is survivable; what followed
  was not. Five paths through the startup gate treated a vault it could not open
  as no vault at all, created an empty database and offered to set the app up
  again, which looks exactly like a deleted medical record. A vault on disk now
  means the user has data: if Soma cannot open it, it stops and says so, names
  the signing cause, and offers a retry, a recovery key, or the command that
  reads the key out of the keychain. Turning keychain encryption on shows that
  recovery key up front and keeps it available in settings.
- **`soma-recover`, a recovery tool that does not depend on the app.** The vault
  format, key derivation, archive and keychain lookup now live in their own crate
  with a command-line binary, so extracting a database and its documents needs
  rustc and nothing else — no webkit, no Tauri codegen, no frontend bundle. It
  refuses to write into Soma's own data directory and never modifies a source
  file. See `docs/recovery.md`.
- **Locking could delete the documents it was meant to protect.** Sealing packed
  whatever was in the attachments directory over the existing vault, and removed
  the vault entirely when that directory was empty — so an unlock that failed
  halfway erased every sealed document on the next clean exit. A surviving vault
  is now folded back in before packing.
- **The assistant could write records into a file nobody would ever read.** The
  MCP sidecar refuses to open a locked database, but it held its handle across a
  lock: the plaintext file is unlinked while SQLite keeps writing to an inode
  that no future launch will open. Writes now verify the file's identity before
  committing and refuse with an explicit message rather than reporting success.
- **Disabling encryption could orphan the documents.** It removed the key while
  an attachments vault could still exist, leaving those files permanently
  unreadable. It now restores them first and refuses if it cannot.
- **The whole encryption path logged nothing,** so a failure left no trace to
  read afterwards. Every state read, unlock, lock, seal and restore is recorded.
- **Back went to the wrong place.** The hierarchy registry was never consulted:
  `resolveParent()` had no callers and every page hardcoded its back target as a
  literal string, so a biomarker opened from a lab panel always returned to the
  biomarker list. Back was also a link, which pushed a new history entry instead
  of unwinding one — and because scroll is restored only on a real back, the page
  returned to always landed at the top. Navigation now keeps a session journal of
  the path actually taken, falling back to the hierarchy only for a deep link or
  a reload. Spent import wizards are skipped on the way back, a highlight from
  search is not replayed, and switching chat threads no longer fills the history.
- **Breadcrumbs and back are allowed to disagree.** A trail extends only across
  links that are real containment, so opening a record from search shows where it
  sits in the structure while back still returns where you came from.
- **Card grids were ragged.** A card with no data drew two rows against three,
  the date-and-trend row collapsed when a trend had fewer than two points, and
  the status, the tag and the edit button each claimed the right edge with no
  rule between them. Cards now share one anatomy: status beside the name, the
  value row always reserved, a single action pinned bottom-right and outside the
  link. Tables had the same problem in column form — the actions column was three
  different widths across the app and numbers were left-aligned.
- **Three strings were still English in a Russian interface** — the biomarker
  flag badge, "no dose set" and "Onset:".
- **Search returned no records at all.** `db.all()` on raw SQL carries no
  drizzle field map, so rows arrived as positional arrays and the reader took
  `entity_type` off them, which was always undefined. Every record query failed
  silently and looked like an empty library.
- **Undo restored the row and quietly dropped the rest.** A restored visit came
  back without the diagnoses, symptoms and imaging that deletion had unlinked,
  and the attachment had already been erased from disk. Those are relinked now,
  and where restoration is still incomplete the confirmation and the toast name
  the missing part instead of offering the same button as a full undo. The undo
  toast holds ten seconds and pauses while hovered, so reading the caveat does
  not cost the button.
- **Multi-step deletes could stop halfway.** They ran as separate statements on
  a pooled connection, so an interruption could leave a panel without its
  results. They now use the transaction path the chat code already used, in
  child-first order. Panel creation writes its results and findings in the same
  transaction, which removes the compensating rollback that relied on a cascade
  rather than repairing it.
- **Deleting left attachments behind.** Four of six delete paths never removed
  the linked file or its row, and allergy and prescription imports never
  attached the document to anything, orphaning a file on every run. Cleanup is
  guarded: one imported certificate can be shared by several vaccine doses, and
  the obvious version would erase a file still in use.
- **Deleting a prescription failed or broke a reference.** A medication tracked
  from it holds a foreign key with no cascade. The dialog now lists the
  medications by name and period and asks to detach them explicitly.
- **The "full" export was not full.** Findings, health notes, retest schedules
  and lifestyle logs were missing entirely. They are included, along with record
  provenance, and a test now compares the export list against the schema so a
  new table has to be either exported or excluded with a reason. Attachment
  files are still names only, and the description says so.
- **Search results went stale after any edit made outside the palette.** A
  deleted record kept appearing until the palette was reopened. Writes now mark
  the index stale and it refreshes on the next read; a test parses the source
  and fails if a new write path forgets to.
- **The MCP sidecar had drifted into a second implementation.** It writes the
  same database, deleted a medication without cleaning its attachment, and
  carried its own copy of the panel-insert order. It now imports the shared
  statement plans, and its read-modify-write updates run in one immediate
  transaction — two of them could previously duplicate a retest schedule
  silently.
- **A tooltip near the right edge collapsed to one word per line.** A fixed
  element positioned by `left` gets only the space remaining to the viewport
  edge. Tooltips are now measured and shifted rather than squeezed, and the
  vaccination tooltip is laid out as a record instead of a run-on string.

### Changed

- **Motion is a system rather than an effect.** Three durations, two curves, and
  a written rule for what does not move. Opening a lab result was abrupt because
  the page returned nothing behind its delayed spinner and discarded everything
  the list already knew; the title, ranges and metadata now carry across the
  navigation and paint in the same frame, so what was clicked survives the
  transition and the query only fills in the rest. Direction comes from the
  navigation journal — drilling in and stepping back read differently. Lists
  reorder in place when sorted, stagger in when filtered, and a deleted row fades
  before the delete is written. Five different popup characters were reduced to
  two, and reduced-motion now degrades every one of them.
- **Navigation stopped jerking.** The page wrapper animated while it was still
  empty: the route remounted, the animation played on a container holding only a
  spinner, and the content then appeared in one hard frame. A local database
  read takes milliseconds, so the spinner was pure flicker with a height
  collapse on either side. Loading is delayed past 180ms, the animation belongs
  to the content that arrives, and everything reduces to a fade under
  `prefers-reduced-motion`.
- **Light theme stopped washing out.** Muted text and borders sat too close to
  the background, and the success and warning colors are tuned as fills — below
  4.5:1 as text, which is how they were used in forty-one places. Text now has
  its own darker variants.
- **The vaccination screen leads with what needs doing.** What required action
  was a badge in the corner with unlabeled red dots while two reference tiers
  sat open by default. It is now a block at the top with the action attached,
  statuses read as a system with icons rather than color alone, and four
  near-identical descriptions were cut.
- **Copy and regenerate are icons.** The labels are gone; hovering explains
  what each does.

## [0.8.0] — 2026-08-30

### Added

- **A lab result's value can be corrected.** Until now only dictionary ranges
  and unmapped findings were editable, so a value the AI importer misread was
  frozen in the record. Each result row now has an edit action for the value and
  its unit; a value whose unit is not recognized is saved raw and unflagged
  rather than refused.
- **Lp(a) in mass units.** The importer expected nmol/L while many labs report
  mg/dL or g/L, and no universal conversion exists — apo(a) isoform size varies
  between people. Mass results are now kept on their own scale with its own
  reference range (30 mg/dL = 0.30 g/L) instead of being converted with an
  invented factor; g/L → mg/dL still converts, mg/dL → nmol/L still refuses.
- **Chat: copy, regenerate, and message times.** Every answer can be copied or
  re-asked, and each message shows when it was sent.

### Fixed

- **eGFR import failed on its own unit.** The dictionary spells the unit with a
  superscript (`mL/min/1.73m²`), so a lab writing `m2` produced "No known
  conversion mL/min/1.73m2 → mL/min/1.73m2". Unit normalization now folds
  superscript digits, caret exponents and decimal commas, which also lets
  `10⁹/L` and `10³/µL` reach the aliases they always had.
- **Data export did nothing on macOS.** `writeTextFile` calls a Tauri command
  that the granted `fs:allow-write-file` permission does not cover, so JSON, CSV
  and emergency-card HTML exports were rejected on every platform while the PDF
  exports kept working. The export card also swallowed the failure and showed a
  generic message; it now reports the real error. The same missing-permission
  bug silently failed every attachment-file deletion.
- **The chat composer floated above dead space.** The page measured its own
  height in JavaScript and then subtracted the page padding. It now fills the
  main area through the layout, so only the transcript scrolls and the input
  sits on the bottom edge.
- **A saved change card hung under every later answer.** Change sets were
  rendered after the whole transcript instead of with the turn that produced
  them, expanded, with no way to put them away. They now sit in their own turn
  and collapse to a one-line receipt once saved or discarded, expandable on
  demand.
- **Auto-scroll no longer yanks the transcript down** while an earlier answer is
  being read — a jump button offers the move instead — and Enter no longer sends
  a message mid-IME-composition.
- **Clearing the chat asks first.** It archives the thread, which was one
  unconfirmed click away.
- **Trends and prompts no longer mix scales.** A biomarker charted on two
  incompatible scales drew both on one axis with the dictionary bands applied to
  either; the chart now plots one unit at a time and the interpretation prompt
  labels each reading with its own unit.

### Changed

- **Every dialog uses the same footer.** Twelve forms drew their own
  cancel/confirm row: three never wired ⌘/Ctrl+Enter and two editable forms had
  no unsaved-changes guard, so a stray backdrop click discarded a half-filled
  form in silence.
- **Change cards read like records, not payloads.** Empty fields and internal
  identifiers are hidden and field names are translated instead of being
  de-camel-cased on screen.
- **Twenty-four form placeholders were hardcoded English** in an otherwise fully
  localized interface, and the composer's paperclip — which opens the document
  importer rather than attaching to a message — now says so.

## [0.7.1] — 2026-07-29

### Added

- **Vaccine records can be deleted.** A dose recorded by mistake — or one the
  certificate importer read wrong — could be edited but never removed. The
  vaccine table now has a delete action with undo, backed by a new repository
  function.
- **Prescriptions on a visit can be deleted.** The visit page could add
  prescriptions but never remove one; each row now has a delete action with
  undo.

### Fixed

- **Four dialogs had no save button.** `Dialog` renders no footer of its own —
  each form supplies one — and the allergy, diagnosis, vaccine and health-note
  forms never did, so the only way to submit them was ⌘/Ctrl+Enter, which is
  undiscoverable. The cancel/save footer is now a shared `DialogActions`
  component used by every form (the journal's private copy was folded into it),
  so a form can no longer ship without one by omission.

## [0.7.0] — 2026-07-29

### Added

- **Health notes page.** Free-form notes — family history, a concern, a symptom
  pattern, a treatment story — now have a home of their own under Records
  instead of existing only as rows the assistant wrote and nobody could see.
  Filter by category, search across text and tags, add, edit and delete with
  undo. Dates render at the precision they were recorded with (`≈`, a year, a
  month, or the user's own phrase such as "last spring"), so a vague memory
  never masquerades as a specific day.
- **Soma AI can read notes back.** A new `get_health_notes` read tool lists
  notes (optionally by category), and the health context handed to every turn
  now includes them. Previously the assistant saved a note and forgot it existed
  by the next message; only a full-text search could surface it again.

### Changed

- **The built-in assistant is now called Soma AI** across navigation, the chat
  page, onboarding and its system prompt. The MCP integration keeps its own name
  — that one is about *external* assistants reading your record.

### Fixed

- **Health-note links no longer dead-end.** Command-palette results and the
  "open record" link on a saved change card pointed at the chat page (or at
  nothing); both now open the note on the Health notes page. Those links also
  used plain hrefs, which under the app's hash routing navigated out of the
  application shell — they are real router links now.
- **Dead space under the chat composer.** The chat column's height was a fixed
  `calc(100vh - 12rem)` guess that undershot the actual layout; it now measures
  its own offset and fills the window exactly, so the input sits on the bottom
  edge.

## [0.6.0] — 2026-07-21

### Added

- **MCP: edit and delete medications.** Two new write tools round out the
  medication lifecycle: `update_medication` edits any field of an existing row
  (correct a dose, rename, fix a start/end date, or re-open a course by passing
  `endDate=null`), and `delete_medication` removes a mistaken entry along with
  its cascade of adherence logs. Both support `dryRun` previews with a
  before/after diff. Previously a planned course end could not be shortened and
  a bad row could not be removed through MCP at all.
- **MCP write access toggle in Settings.** The MCP write tools were opt-in via
  a `SOMA_MCP_ALLOW_WRITES` env var that had to be hand-edited into a client's
  config file. Settings → AI → AI assistant access (MCP) now has an **Allow
  write access** switch that writes (or clears) that flag directly into every
  already-installed client's config — no manual JSON/TOML editing — and shows
  a read-only/read+write badge per client.

### Changed

- **MCP: `add_medication` accepts a future `startDate`.** A course can now be
  planned before it begins (e.g. a supplement that starts after another one
  finishes) instead of being rejected as a future date.

## [0.5.0] — 2026-07-20

### Added

- **MCP server: full record coverage** (22 new tools). AI assistants connected
  over MCP can now read and write every major record type, not just labs:
  medications as intake periods (`add_medication` / `stop_medication`, with a
  duplicate-active guard), diagnoses with status transitions (`add_diagnosis` /
  `update_diagnosis_status`), doctor visits whose id links diagnoses, symptoms
  and imaging (`add_visit`), home measurements (`log_weight`,
  `log_blood_pressure` with the normal/stage2/crisis flag), daily lifestyle
  context with one merged row per day (`log_lifestyle` / `get_lifestyle_trend`),
  free-form journal notes with vague-date support (`add_health_note` /
  `list_health_notes`), imaging studies (`add_imaging_record`), re-test
  reminders with computed due status (`set_retest_schedule` /
  `list_retest_schedules`), lab browsing (`list_lab_panels` / `get_lab_panel`),
  full vaccination history (`list_vaccines`), profile lifestyle fields
  (`update_profile`), and list tools for medications, diagnoses, visits and
  imaging. Every write validates dates and enums, refuses instead of guessing,
  and supports `dryRun` previews (updates show a before/after diff);
  `log_symptom` can now link to a visit.

### Changed

- **Settings redesign**: the settings page is now organised into four tabs —
  General (appearance and updates side by side, sidebar sections, dashboard
  layout), AI, Profile (profile and emergency info), and Data (backup,
  encryption, export, logs). Reset personalization moved to a separated danger
  zone at the end. All existing deep links into settings sections keep working.

### Fixed

- **MCP server wrongly went read-only** after the app ran a one-time data
  backfill: `task:`-prefixed markers in `__migrations` were treated as unknown
  schema migrations, so every write tool refused on an up-to-date database.
  The schema check now ignores task markers.
- **AI assistant chat failed with Gemini** (HTTP 400): tool schemas were sent
  verbatim, but Gemini's function-calling API accepts only a strict OpenAPI
  subset and rejected keywords like `additionalProperties`, `oneOf` and
  `const`, so every chat request with tools failed. Schemas are now lowered to
  Gemini's subset, empty-parameter tools omit the schema entirely, and history
  entries that would produce empty message parts are skipped.
- **AI error logs** now include the provider's error message for HTTP failures
  instead of only the status code.

## [0.4.0] — 2026-07-19

### Added

- **Additional findings**: analytes the biomarker dictionary doesn't know and
  qualitative results ("negative", titres) are no longer dropped at import —
  they are saved as structured, editable findings attached to the panel
  (new `lab_finding` table), shown on the panel page, aggregated across all
  panels on the labs page, and included in the AI assistant's health context.
  Unmapped rows are saved as findings by default (per-row opt-out on the review
  screen); the custom-biomarker dialog is now pre-filled by an AI-drafted
  definition (name/category/unit/direction + aliases).
- **Import review ordering**: rows sort by review need (unmatched → broken unit
  conversion → fuzzy → AI → translated → exact); duplicate groups nest their
  alternates under the kept row with a one-click swap.
- **Lab location extraction**: city/country are read from the report letterhead
  and prefill the panel metadata.

### Fixed

- **Source document preview** falsely reported "file could not be found": the
  availability check used the fs `exists` command without granting
  `fs:allow-exists`, so it always failed for stored attachments.

## [0.3.0] — 2026-07-19

## [0.2.1] — 2026-07-19

### Fixed

- **Actionable Settings links** now open, scroll to and highlight the exact requested section;
  AI setup links land directly on the expanded provider and API-key controls.
- **All-time Timeline navigation** now uses a horizontally scrollable, density-aware canvas with
  sticky lane labels instead of compressing decades of events into the viewport.

## [0.2.0] — 2026-07-18

### Fixed

- **Attachments are backed up and encrypted**: imported PDFs/photos are now
  bundled into the encrypted backup (new v3 `.somabk` archive format; v1/v2 files
  still restore) and sealed alongside the database under at-rest encryption (a
  sibling `attachments.vault`), instead of being left out of backups and in
  cleartext on disk.
- **Failed loads no longer spin forever**: a rejected data query now surfaces an
  inline "couldn't load — retry" card (via a new per-route error boundary) instead
  of an endless spinner, and `reload()` resolves only after the refetch settles.
- **Failed writes are no longer silent**: added an error-toast variant and a global
  safety net that surfaces otherwise-swallowed write failures (DB locked, disk
  full, guard rejections) instead of leaving the UI silently stale.
- **AI import — large documents**: oversized files are rejected before the API
  call with clear guidance; a response the model truncated at the token cap now
  salvages its complete rows instead of failing the whole import; provider 413/400
  errors map to actionable messages.
- **AI import — discharge allergies** are categorised (drug/food/environmental/
  other) instead of all being saved as drug allergies.
- **AI import — biomarker mapping** runs with bounded concurrency and surfaces a
  retryable error on rate-limit/network failures instead of silently leaving rows
  unmapped.
- **Full-text search restored**: the `fts_records` FTS5 table (lost in a migration
  squash) is now created by a real migration, so global search and the ⌘K palette
  return results on fresh installs again; the "no such table" error is no longer
  swallowed silently.
- **Crash-safe at-rest encryption and backups**: the vault lock, the vault→plaintext
  unlock and the backup/staging writes now write to a temp file, fsync, and rename
  atomically before removing any source — a power loss mid-write can no longer leave
  a truncated vault with the plaintext already deleted.
- **Backups survive an Argon2 default change**: the vault and backup formats (now v2)
  store their Argon2id parameters in the header; older v1 files still decrypt under
  the pinned legacy parameters. Previously a crate-default change would have made
  every existing backup and vault permanently unreadable.
- **Restore of older backups**: `schemaVersion` is now an explicit constant instead
  of the count of migration files, so backups written by pre-squash builds are no
  longer wrongly rejected as "newer than the app".
- **Attachment files are deleted with their records**: removing a record now removes
  the backing imported PDF/photo from disk instead of leaking it forever.

### Security

- **MCP write tools are opt-in**: `add_lab_panel`, `add_allergy`, `add_vaccine` and
  `log_symptom` are disabled unless `SOMA_MCP_ALLOW_WRITES=1` is set for the server,
  so a connected assistant can no longer silently insert safety-critical health
  records. Rows written via MCP are stamped `import_method = "mcp"` for provenance,
  and a locked (encrypted) database now reports "unlock the app" instead of "not
  found".

### Added

- **One-field GitHub releases**: maintainers can enter the next SemVer in Actions → Release; the
  workflow updates version files and changelog, creates the commit and tag atomically, validates
  the project, builds every desktop installer, adds checksums and publishes only after all jobs pass.
- **In-app update check**: Settings now shows the installed version, checks the latest published
  stable GitHub Release and opens the release page for manual download and installation.
- **Lifestyle context** (v0.3): a dedicated `/lifestyle` page with daily sleep / training /
  stress-and-energy cards and a recent-entries table; the rolling-window summary is folded into the
  AI health context so chat and trend interpretation account for it. Ships with a forward-looking
  Apple Health / Google Fit / Health Connect integration design (`docs/health-data-integrations.md`,
  file-import-first); entry is manual for now, but the schema is already shaped for device sync.
- **Doctor report** (v1.0): an on-device PDF summary (`/report`) of current problems, medications,
  allergies, out-of-range markers and recent labs / visits / imaging / vaccines / lifestyle, with a
  configurable time range and per-section toggles. Carries the not-medical-advice disclaimer.
- **In-app reminders feed** (v1.0): a `/notifications` page plus a header bell surfacing
  medication-intake nudges and **scheduled re-testing** (every N months) as passive, in-app items —
  no OS notifications, nothing leaves the device. Re-test cadences are user-managed.
- **Optional at-rest database encryption** (v1.0): an encrypt-when-closed vault
  (Argon2id + AES-256-GCM) that keeps the live database encrypted on disk while the app is closed,
  with two unlock modes — automatic via the OS keychain, or a passphrase typed at launch.
- **AI assistant** (v0.3, bring-your-own-key): a health-context chat (`/assistant`) and one-tap
  **trend interpretation** on any biomarker, both through the shared vendor-agnostic provider
  interface; every answer carries the not-medical-advice disclaimer.
- **Side-by-side comparison** of two lab dates (`/labs/compare`) with per-marker deltas.
- **Medication adherence log**: mark a med taken/skipped, with a trailing-window % and a streak.
- **In-app dictionary editor**: edit any biomarker's reference/optimal ranges and aliases; edits to
  seeded entries survive the on-launch dictionary sync (new `is_user_modified` flag + migration).
- **Per-lab unit memory** (recall a lab's unit when a report prints none) and **16 added molar
  conversions** (total/free T3 & T4, BUN vs. urea, PTH, C-peptide, vitamins A/C/E, trace metals…).
- **Automated tests**: a Vitest suite for the critical pure-logic core (unit conversions, biomarker
  mapping, import validation, repo guards) plus `cargo test` for the backup round-trip — both in CI.
- **Allergies** section: severity-aware allergy records (mild → anaphylactic); anaphylactic
  entries are protected from hard-deletion (must be resolved). Drug-allergy interaction warnings
  surfaced on medications.
- **Vaccines** section: dose series, manufacturer/batch and expiry tracking; a WHO childhood
  immunization calendar; childhood-vs-actionable split with travel-vaccine guidance.
- **Imaging** section: X-ray / CT / MRI / ultrasound / … records, entered manually or AI-imported.
- **Journal**: weight, blood pressure and symptom logs; weight goals with a glide-path projection
  and an overview chart.
- **Emergency Card**: a printable/exportable summary of blood type, conditions, medications and
  allergies for emergencies.
- **Encrypted backups**: AES-256-GCM snapshots (Argon2id key from a passphrase in the OS keychain)
  written into a cloud-synced folder (iCloud / Google Drive / Dropbox / OneDrive), with scheduled
  runs, rotation and restore. The live database never leaves the device.
- **Search & Command Palette**: SQLite FTS5 full-text search across all records, with a ⌘K palette.
- **Local MCP server** (`mcp/`): typed stdio tools over `soma.db` for AI assistants, with one-click
  setup from Settings.
- **AI import for every document type** via a doc-type registry: lab reports, vaccine certificates,
  discharge summaries, imaging reports, prescriptions/medication lists and allergy records.
- **Multilingual lab parsing**: the model returns an English `analyte_en` translation key so
  non-English reports map against the English dictionary; safer mapping + model guidance.
- **Reference explanations** for every biomarker (what high/low means, what affects it), EN + RU.
- **Sex/age-specific reference ranges**; per-result provenance (source page, mapping confidence,
  review state); source-file linking; persistent "needs review".
- **Navigation**: route registry, breadcrumbs, hierarchical back and scroll restoration; detail
  pages for diagnoses and medications with related-entity links.
- First-run **onboarding** wizard and profile fields; dashboard **attention digest** with a health
  verdict and safety banner.
- UI **localization (EN/RU)**, settings information-architecture overhaul, searchable unit
  comboboxes, attachment viewer.
- Dev fake-data seeder (`pnpm seed:dev`).

### Changed

- AI-import transport hardened: an explicit request timeout (AbortController), `Retry-After`
  handling, and a PII-free failure log, on top of the existing retry/backoff.
- Biomarker dictionary expanded from ~65 to **178 markers**.
- **Clinically-aware critical flags**: per-analyte panic thresholds replace blind multipliers, so a
  benign extreme (e.g. 0% eosinophils) is no longer reported as critical; unit-integrity hardening
  and biomarker sparklines on the labs view.
- Chrome text is non-selectable by default; data opts in. Migrations consolidated into a single
  initial schema.

### Fixed

- Domain-logic, data-integrity and memory-leak hardening across the stack.
- Hardened corner cases across onboarding, import, CRUD and export flows.
- Vaccines: dropped false "overdue" flags; childhood vs actionable split.
- Weight glide-path rendering in WKWebView; weight-chart fit; dropdown jitter/positioning.
- CI: declare `tsx` as a devDependency for the import gates; stub the MCP sidecar binary for the
  clippy job.

> **Note:** the breadth of work above (new sections, encrypted backups, MCP server, 178-marker
> dictionary, all-section AI import) warrants cutting a **`0.2.0`** release tag.

## [0.1.0] — 2026-06-09

### Added

- Drizzle/SQLite schema and migrations for all core entities: profiles, biomarkers,
  lab panels & results, medications (+ adherence log), visits, diagnoses,
  prescriptions, attachments.
- Seeded biomarker dictionary (~65 markers) with reference/optimal ranges and
  multilingual aliases (EN/RU).
- Manual lab panel entry; trend charts with reference/optimal bands and
  out-of-range markers.
- Medication & supplement tracking with dose, schedule and intake periods;
  medication overlay on biomarker trend charts.
- Visits, diagnoses and prescriptions CRUD.
- Unified horizontal timeline of all health events.
- AI settings: provider/model registry (multimodal-only), custom model override,
  API keys in the OS keychain, key validation.
- AI import pipeline (PDF/photo): strict structured extraction → deterministic
  dictionary mapping (exact → alias → fuzzy → narrow AI disambiguation) →
  mandatory human review with confidence indicators, duplicate detection and
  unit-conversion flags.
- Cyrillic-aware unit normalization and per-analyte molar conversion table.
- Full JSON export and lab results CSV export.
- Light/dark theme, responsive desktop UI.
