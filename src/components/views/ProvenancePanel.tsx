import React from "react";
import { ITEM_LABEL, provenance, provenanceForState } from "../../data/provenance";
import "./findings.css";

const FIELD_LABEL: Record<string, string> = {
  ai_use_allowed: "AI use", assessment_policy: "Assessment", privacy_policy: "Privacy", teacher_pd_support: "Teacher PD",
  implementation_stage: "Implementation stage", policy_orientation: "Policy orientation",
};
const RECORD_LABEL = { verified: "Verified", partially_verified: "Partly verified", unverified: "Unverified" } as const;
const FAILURE: Record<string, string> = {
  quote_not_found: "Source reached, but the stored quote was not found in it.",
  source_unreachable: "Source not reachable live, in the repository snapshot, or in the web archive.",
  no_ai_text_in_source: "Source reached, but no AI-related passage could be located.",
  paraphrase_not_in_source: "The stored text is a paraphrase: no passage in the source matches it closely.",
  no_readable_text: "The source blocked automated reading or renders its text with scripts.",
};

/** Per-record provenance: status, then one expandable row per checked quote or document. */
const ProvenancePanel: React.FC<{ stateAbbr: string }> = ({ stateAbbr }) => {
  const rec = provenanceForState(stateAbbr);
  if (!rec) return null;
  return (
    <section className="aied-provpanel" aria-label="Provenance">
      <div className="aied-provpanel__head">
        <span className="aied-provpanel__kicker">Provenance</span>
        <span className={`aied-claim-badge aied-claim-badge--${rec.status === "verified" ? "verified" : rec.status === "unverified" ? "unverified" : "verified_package_log"}`}>
          {RECORD_LABEL[rec.status]}
        </span>
        <span className="aied-provpanel__count">{rec.items_verified}/{rec.items_checked} checks passed</span>
      </div>
      {rec.note && <p className="aied-provpanel__note">{rec.note}</p>}
      {rec.items.map((i, k) => (
        <details key={k} className="aied-provpanel__item">
          <summary>
            <span className={`aied-provpanel__dot aied-provpanel__dot--${i.status === "unverified" ? "no" : "ok"}`} aria-hidden />
            <span className="aied-provpanel__what">{i.field ? FIELD_LABEL[i.field] ?? i.field.replace(/_/g, " ") : i.title ?? "Source document"}</span>
            <span className="aied-provpanel__status">{ITEM_LABEL[i.status]}</span>
          </summary>
          {i.quote && (
            <blockquote className="aied-provpanel__quote">
              “{i.quote}”
              {i.quote_origin === "extracted_anchor" && <cite>Passage extracted from the source during this check.</cite>}
            </blockquote>
          )}
          <dl className="aied-provpanel__meta">
            <dt>Source</dt><dd><a href={i.url} target="_blank" rel="noopener noreferrer">{new URL(i.url).hostname}</a></dd>
            <dt>Retrieved</dt><dd>{i.retrieved_at}{i.http_status ? ` · HTTP ${i.http_status}` : ""}</dd>
            {i.archive_url && <><dt>Archive</dt><dd><a href={i.archive_url} target="_blank" rel="noopener noreferrer">Wayback {i.archive_timestamp?.slice(0, 8)}</a></dd></>}
            {i.snapshot_path && <><dt>Snapshot</dt><dd className="mono">{i.snapshot_sha256?.slice(0, 12)}…</dd></>}
            {i.match_score != null && <><dt>Match</dt><dd>{i.match_score}% with the closest source passage</dd></>}
            {i.failure && <><dt>Issue</dt><dd>{FAILURE[i.failure] ?? i.failure}</dd></>}
          </dl>
        </details>
      ))}
      <p className="aied-provpanel__foot">Checked {provenance.generated_at.slice(0, 10)}. {provenance.method}</p>
    </section>
  );
};

export default ProvenancePanel;
