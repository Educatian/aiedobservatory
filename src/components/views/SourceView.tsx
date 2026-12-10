import React, { useMemo } from "react";
import { Tag } from "../ui";
import { ITEM_LABEL, urlStatus } from "../../data/provenance";
import type { PolicyRecord, SourceDocument } from "../../types";
import { fillForStrength, toDisplayState } from "../../lib/displayState";
import "./views.css";

export interface SourceViewProps {
  records: PolicyRecord[];
  onSelectState: (abbr: string) => void;
}

interface FlatSource {
  id: string;
  title: string;
  state: string;
  stateName: string;
  agency: string;
  domain: string;
  date: string;
  url?: string;
  confidence: string;
  strength: number;
  doc: SourceDocument;
}

function flattenSources(records: PolicyRecord[]): FlatSource[] {
  const out: FlatSource[] = [];
  for (const r of records) {
    const ds = toDisplayState(r);
    const docs = r.sourceDocuments ?? [];
    for (let i = 0; i < docs.length; i++) {
      const d = docs[i];
      const id = d.documentId ?? `${r.stateAbbr}-${i + 1}`;
      out.push({
        id,
        title: d.title || d.url,
        state: r.stateAbbr,
        stateName: r.stateName,
        agency: d.issuerName || ds.leadAgency,
        domain: r.policyDomains?.[0] || "Governance",
        date: d.issuedDate || d.publishedDateGuess || ds.updated,
        url: d.url,
        confidence: ds.confidence,
        strength: ds.strength,
        doc: d,
      });
    }
  }
  return out;
}

const SourceStatus: React.FC<{ url?: string }> = ({ url }) => {
  const st = urlStatus(url);
  if (!st) return <span className="aied-sources__status aied-sources__status--na">Not in audit</span>;
  return <span className={`aied-sources__status aied-sources__status--${st === "unverified" ? "no" : "ok"}`}>{ITEM_LABEL[st]}</span>;
};

const SourceView: React.FC<SourceViewProps> = ({ records, onSelectState }) => {
  const sources = useMemo(() => flattenSources(records).slice(0, 200), [records]);

  return (
    <div>
      <header className="aied-pagehead">
        <div className="aied-pagehead__col">
          <span className="aied-pagehead__kicker">Source library</span>
          <h1 className="aied-pagehead__title">{sources.length.toLocaleString()} indexed documents</h1>
          <span className="aied-pagehead__sub">Status shows whether the source was re-checked for the latest audit: reached live, in a stored snapshot, or in the web archive, with its quoted passage found.</span>
        </div>
      </header>

      <div className="aied-sources">
        <div className="aied-sources__head" role="row">
          <div>ID</div>
          <div>Title</div>
          <div>State</div>
          <div>Agency</div>
          <div>Date</div>
          <div>Verification</div>
        </div>
        {sources.map(s => (
          <div
            key={`${s.state}-${s.id}-${s.title}`}
            className="aied-sources__row"
            role="row"
            onClick={() => onSelectState(s.state)}
          >
            <div className="aied-sources__id">{s.id}</div>
            <div>
              <div className="aied-sources__title">{s.title}</div>
              <div className="aied-sources__title-sub">{s.confidence} confidence</div>
            </div>
            <div>
              <Tag kind="cool">
                <span className="aied-brief__swatch" style={{ background: fillForStrength(s.strength), width: 6, height: 6 }} />
                {s.state}
              </Tag>
            </div>
            <div className="aied-sources__agency">{s.agency}</div>
            <div className="aied-sources__date">{s.date}</div>
            <div><SourceStatus url={s.url} /></div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SourceView;
