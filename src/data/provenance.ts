import ledger from "../../data/canonical/provenance-ledger.json";

/** Output of scripts/verify_provenance.py: one entry per canonical record. */
export type ItemStatus = "verified_live" | "verified_snapshot" | "verified_archive" | "unverified";
export interface ProvenanceItem {
  kind: "evidence_span" | "source_document";
  field?: string;
  title?: string;
  quote: string | null;
  quote_origin?: "extracted_anchor" | null;
  status: ItemStatus;
  url: string;
  retrieved_at: string;
  http_status: number | null;
  final_url?: string | null;
  snapshot_path?: string;
  snapshot_sha256?: string;
  archive_url?: string;
  archive_timestamp?: string;
  failure?: string;
  match_score?: number;
}
export interface ProvenanceRecord {
  record_id: string;
  state_abbr: string;
  jurisdiction_name: string;
  prior_status: string;
  status: "verified" | "partially_verified" | "unverified";
  items_checked: number;
  items_verified: number;
  items: ProvenanceItem[];
  note?: string;
}

export const provenance = ledger as { generated_at: string; method: string; records: ProvenanceRecord[] };

const byState = new Map(provenance.records.filter(r => r.record_id.startsWith("state-")).map(r => [r.state_abbr, r]));
export const provenanceForState = (abbr: string) => byState.get(abbr);

const RANK: Record<ItemStatus, number> = { verified_live: 3, verified_snapshot: 2, verified_archive: 1, unverified: 0 };
const byUrl = new Map<string, ItemStatus>();
for (const r of provenance.records)
  for (const i of r.items) {
    const prev = byUrl.get(i.url);
    if (prev === undefined || RANK[i.status] > RANK[prev]) byUrl.set(i.url, i.status);
  }
/** Best status any check reached for this URL; undefined when the URL was never checked. */
export const urlStatus = (url?: string) => (url ? byUrl.get(url) : undefined);

export const ITEM_LABEL: Record<ItemStatus, string> = {
  verified_live: "Verified · live source",
  verified_snapshot: "Verified · stored snapshot",
  verified_archive: "Verified · web archive",
  unverified: "Unverified",
};
