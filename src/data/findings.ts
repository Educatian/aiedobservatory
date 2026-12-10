/// <reference types="vite/client" />
import demo from "./findings-demo.json";

/**
 * Paper findings shown in the Findings view. The manuscript results stay private
 * until co-authors agree (owner decision 2026-12-10): they live in the gitignored
 * data/private/aje-findings.json and are bundled only when that file exists locally.
 * Otherwise the committed demo fixture (placeholder values, flagged is_demo) is used.
 */
export type LensId = "institutional" | "diffusion" | "mobility";
export type ClaimStatus = "verified" | "verified_package_log" | "unverified" | "contradicted";
type Num = number | number[] | null;

export interface Findings {
  dataset: string;
  is_demo: boolean;
  built_at: string;
  source: string;
  workbook: string;
  visibility: {
    searched: number; visible: number; states: number;
    by_locale: { locale: string; visible: number; n: number }[];
    by_enrollment_quartile: { q: number; visible: number; n: number }[];
    by_poverty_quartile: { q: number; visible: number; n: number }[];
  };
  model: { label: string; n: number; visible: number; states: number;
    terms: { term: string; label: string; or_: number; lo: number; hi: number }[];
    wald: { chi2: number; df: number; p: number } };
  mn_features: { code: string; label: string; dimension: string; present: number; absent: number; held: number }[];
  mn_contrasts: { different: number; same: number; held: number };
  relations: { type: string; count: number }[];
  claims: { id: string; claim: string; reported: Num; recomputed: Num; source_table: string; manuscript_location: string; status: ClaimStatus; note: string }[];
  episodes: { id: string; title: string; actor: string; state: string | null; kind: string; lenses: LensId[];
    steps: [string, string][]; shows: string; limits: string; refs: string; claim_ids: string[]; status: string }[];
}

const privateFiles = import.meta.glob("../../data/private/aje-findings.json", { eager: true, import: "default" });
export const findings = (Object.values(privateFiles)[0] ?? demo) as Findings;
