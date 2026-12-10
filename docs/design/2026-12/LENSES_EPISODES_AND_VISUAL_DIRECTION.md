# Theoretical lenses, policy episodes, and visual direction (December 2026)

## Reading of the request

The owner asked to upgrade the dashboard with the results of the district AI policy study written with Jina Kim and Minseok, to fully verify what is already marked verified, and to build in the "lenses" discussed with the co-authors and some form of "episodes". The dictated words were ambiguous. We read them as follows.

- "Lens" means the study's three **theoretical lenses**: neo-institutionalism, policy diffusion and policy mobility. The manuscript's framework section and the co-author comments on theory linkage both use this framing. No "critical lens" appears in the manuscript, the meeting brief or the coding notes.
- "Episodes" means **policy episodes**: one documented sequence of events in one organization or policy family (an adoption, a revision between annual editions, a credited derivation, a local re-specification of a shared model). The coding notes use "bounded episodes", and the manuscript's case material (adoption sequences, edition comparisons, credited sources) maps directly onto this unit. If "edition" was meant, edition changes are one episode kind, so that reading is covered too.

## Data release rule

The manuscript is under review. Until the co-authors agree to release results (owner decision, 10 December 2026), no manuscript number is committed to this public repository. The Findings view reads `data/private/aje-findings.json`, which is gitignored and built locally from the shared analysis workbook. Without that file, the view renders a committed fixture with placeholder values and a visible "Demo values" banner.

## Lens layer: options

1. **Lens as a map recoloring.** Each lens re-colors the state map by a lens-specific index. Rejected: the study codes districts and documents, not states, and no state-level index exists for any lens. Building one would invent data.
2. **Lens as a reading frame over findings and episodes (chosen).** A lens switcher on the Findings page shows the lens's question, what it reads in the record, and what the evidence cannot show. Selecting a lens dims the figures that do not speak to it and filters the episodes and the verification table to the ones it explains.
3. **Lens tags on every state record.** Rejected: it would require new coding of each state record by lens, which nobody has done.

Option 2 was chosen because it adds no claims the evidence does not support, and because it keeps each lens's limits next to its reading. That pairing is the main argument of the paper: textual similarity is not transmission, and visibility is not adoption.

## Episodes: options

1. **Timeline of all events across organizations.** Rejected: dates mean different things (publication, adoption, retrieval), and pooling them implies a sequence the evidence does not establish.
2. **Episode cards (chosen).** One card per documented episode, with its ordered steps, what it shows, what it does not show, the lenses it bears on, and an expandable provenance block naming the restricted source-register IDs and the recomputed numbers behind it.
3. **Episodes attached to state records on the map.** Rejected for now: several cases carry no state in the manuscript, and placing pseudonymized cases on a map increases re-identification risk.

## Visual direction: options

| Direction | Screenshot | Assessment |
|---|---|---|
| A. Journal: warm paper surface, ink text, serif display type, one navy hue for all quantitative marks | `direction-a-journal.png` | Chosen |
| B. Atlas: cool gray UI, teal sequential ramp | `direction-b-atlas.png` | Clean but generic; teal on gray reads as a product dashboard |
| C. Dark instrument: dark slate surfaces | `direction-c-dark.png` | Exposes hundreds of hard-coded light colors; inverted ramp fights the light-to-dark magnitude convention |

Direction A was chosen for three reasons. It reads like a journal figure, which suits a research observatory. It drops the blue-to-purple gradient, whose mid-ramp hue switch broke the sequential encoding on the map. And it needs only token changes, so the rest of the interface inherits it.

The strength ramp (`#86b6ef → #5598e7 → #256abf → #0d366b`) passed the dataviz validator in ordinal mode: one hue (spread 4°), monotone lightness, visible steps, and a light end at 2.02:1 on the paper surface. Figures use thin marks, a dashed reference line at an odds ratio of 1, open markers where an interval crosses 1, hatching for held codes, and native hover titles on every row.

## Provenance per record

`scripts/verify_provenance.py` re-checks every record the canonical file marks as supported. Each evidence span is fetched live; if that fails or lacks the quote, the repository snapshot and then the Internet Archive's closest capture are tried. A quote counts as found when it appears verbatim after normalisation, or at 90% partial similarity for quotes of 40 characters or more (the score is recorded). Records without evidence spans have each source document checked and an AI-related passage stored as an anchor quote, marked as extracted. The script never upgrades a record. Results are in `data/canonical/provenance-ledger.json` and appear in the inspector's Provenance block and the Source library's Verification column.
