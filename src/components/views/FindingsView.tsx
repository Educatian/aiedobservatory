import React, { useMemo, useState } from "react";
import { findings, type ClaimStatus, type Findings, type LensId } from "../../data/findings";
import { SegmentControl } from "../ui";
import "./findings.css";

/* Theoretical lenses as framed in the study design. Theory text only: no study results. */
export const LENSES: { id: LensId; label: string; question: string; reads: string; cannot: string; cites: string }[] = [
  {
    id: "institutional",
    label: "Neo-institutional",
    question: "How do districts formalize AI governance, and where do written commitments stop short of instructional arrangements?",
    reads: "Formal authorization, legitimacy-seeking structures, and the gap between stated purposes and specified practice. Also which districts formalize in public view.",
    cannot: "Enacted practice. A provision absent from the text is not absent from classrooms.",
    cites: "Meyer & Rowan (1977); DiMaggio & Powell (1983); Oliver (1991); Bromley & Powell (2012)",
  },
  {
    id: "diffusion",
    label: "Policy diffusion",
    question: "Do policy decisions in one organization relate to those in another?",
    reads: "Shared wording, credited sources, co-production and offers to share materials across organizations.",
    cannot: "Transmission. Similar text is not borrowing; only acknowledged derivations carry a direction.",
    cites: "Berry & Berry (1990); Shipan & Volden (2008); Gilardi (2016)",
  },
  {
    id: "mobility",
    label: "Policy mobility",
    question: "How are circulating models translated and re-specified within local institutions?",
    reads: "Model-versus-local differences in who approves tools, who sits on oversight bodies, grade bands and conditions of use.",
    cannot: "The route by which a text moved, or when a provision was first adopted.",
    cites: "McCann & Ward (2012); Peck & Theodore (2015); Ball (2016)",
  },
];

const CLAIM_LENS: Record<string, LensId[]> = { V: ["institutional"], M: ["institutional"], S: ["institutional"], C: ["diffusion"], L: ["diffusion"], R: ["diffusion"], MN: ["mobility"], E: ["institutional", "mobility"] };
const claimLenses = (id: string): LensId[] => CLAIM_LENS[id.match(/^[A-Z]+/)?.[0] ?? ""] ?? [];

const STATUS_LABEL: Record<ClaimStatus, string> = {
  verified: "Verified · recomputed",
  verified_package_log: "Verified · reproducibility log",
  unverified: "Not recomputable",
  contradicted: "Contradicted",
};
const fmtNum = (v: unknown) => (v == null ? "—" : Array.isArray(v) ? v.join(" · ") : String(v));
const pct = (a: number, b: number) => (b ? (a / b) * 100 : 0);

type LensFilter = "all" | LensId;

function Figure({ n, title, lenses, active, note, children }: { n: number; title: string; lenses: LensId[]; active: LensFilter; note?: string; children: React.ReactNode }) {
  const dim = active !== "all" && !lenses.includes(active);
  return (
    <figure className={`aied-fig${dim ? " aied-fig--dim" : ""}`}>
      <figcaption className="aied-fig__cap">
        <span className="aied-fig__n">Figure {n}.</span> {title}
        <span className="aied-fig__lens">{lenses.map(l => LENSES.find(x => x.id === l)?.label).join(" · ")}</span>
      </figcaption>
      {children}
      {note && <p className="aied-fig__note"><em>Note.</em> {note}</p>}
    </figure>
  );
}

/* Figure 1 — visibility rate by locale and by quartile (dot + thin bar, shared 0–max axis). */
function VisibilityFigure({ v }: { v: Findings["visibility"] }) {
  const groups: { title: string; rows: { label: string; visible: number; n: number }[] }[] = [
    { title: "Locale", rows: v.by_locale.map(r => ({ label: r.locale[0].toUpperCase() + r.locale.slice(1), visible: r.visible, n: r.n })) },
    { title: "Enrollment quartile", rows: v.by_enrollment_quartile.map(r => ({ label: `Q${r.q}${r.q === 1 ? " smallest" : r.q === 4 ? " largest" : ""}`, ...r })) },
    { title: "Child-poverty quartile", rows: v.by_poverty_quartile.map(r => ({ label: `Q${r.q}${r.q === 1 ? " lowest" : r.q === 4 ? " highest" : ""}`, ...r })) },
  ];
  const max = Math.max(...groups.flatMap(g => g.rows.map(r => pct(r.visible, r.n))));
  const axisMax = Math.ceil(max / 5) * 5 || 5;
  const W = 560, L = 128, R = 116, rowH = 22;
  const x = (p: number) => L + (p / axisMax) * (W - L - R);
  let y = 8;
  const items: React.ReactNode[] = [];
  groups.forEach(g => {
    items.push(<text key={g.title} x={0} y={y + 12} className="aied-svg__group">{g.title}</text>);
    y += 20;
    g.rows.forEach(r => {
      const p = pct(r.visible, r.n);
      items.push(
        <g key={g.title + r.label} transform={`translate(0 ${y})`}>
          <title>{`${g.title}, ${r.label}: ${p.toFixed(2)}% (${r.visible.toLocaleString()} of ${r.n.toLocaleString()})`}</title>
          <rect x={0} y={0} width={W} height={rowH} fill="transparent" />
          <text x={L - 10} y={15} textAnchor="end" className="aied-svg__label">{r.label}</text>
          <line x1={x(0)} x2={x(p)} y1={11} y2={11} className="aied-svg__bar" />
          <circle cx={x(p)} cy={11} r={4.5} className="aied-svg__dot" />
          <text x={W - R + 10} y={15} className="aied-svg__value">{p.toFixed(2)}% <tspan className="aied-svg__muted">({r.visible.toLocaleString()}/{r.n.toLocaleString()})</tspan></text>
        </g>,
      );
      y += rowH;
    });
    y += 8;
  });
  const ticks = Array.from({ length: axisMax / 5 + 1 }, (_, i) => i * 5);
  return (
    <svg viewBox={`0 0 ${W} ${y + 24}`} className="aied-svg" role="img" aria-label="Dot plot of visibility rates by locale, enrollment quartile and child-poverty quartile">
      {ticks.map(t => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={4} y2={y} className="aied-svg__grid" />
          <text x={x(t)} y={y + 16} textAnchor="middle" className="aied-svg__tick">{t}%</text>
        </g>
      ))}
      {items}
    </svg>
  );
}

/* Figure 2 — forest plot of odds ratios on a log axis, reference line at 1. */
function ForestFigure({ m }: { m: Findings["model"] }) {
  const W = 560, L = 210, R = 112, rowH = 26;
  const lo = 0.4, hi = 2.5;
  const x = (v: number) => L + ((Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * (W - L - R);
  const H = m.terms.length * rowH + 36;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="aied-svg" role="img" aria-label="Forest plot of adjusted odds ratios with 95% confidence intervals">
      {[0.5, 1, 2].map(t => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={4} y2={H - 24} className={t === 1 ? "aied-svg__ref" : "aied-svg__grid"} />
          <text x={x(t)} y={H - 8} textAnchor="middle" className="aied-svg__tick">{t}</text>
        </g>
      ))}
      {m.terms.map((t, i) => {
        const y = 8 + i * rowH;
        const crosses = t.lo <= 1 && t.hi >= 1;
        return (
          <g key={t.term} transform={`translate(0 ${y})`}>
            <title>{`${t.label}: OR ${t.or_.toFixed(2)} [${t.lo.toFixed(2)}, ${t.hi.toFixed(2)}]`}</title>
            <rect x={0} y={0} width={W} height={rowH} fill="transparent" />
            <text x={L - 12} y={15} textAnchor="end" className="aied-svg__label">{t.label}</text>
            <line x1={x(Math.max(t.lo, lo))} x2={x(Math.min(t.hi, hi))} y1={11} y2={11} className="aied-svg__ci" />
            <rect x={x(t.or_) - 4.5} y={6.5} width={9} height={9} className={crosses ? "aied-svg__est aied-svg__est--open" : "aied-svg__est"} />
            <text x={W - R + 12} y={15} className="aied-svg__value">{t.or_.toFixed(2)} <tspan className="aied-svg__muted">[{t.lo.toFixed(2)}, {t.hi.toFixed(2)}]</tspan></text>
          </g>
        );
      })}
    </svg>
  );
}

/* Figure 3 — feature matrix: one row per coded feature, eight cells per row (present / stated absence / held). */
function FeatureMatrix({ rows }: { rows: Findings["mn_features"] }) {
  const total = rows[0] ? rows[0].present + rows[0].absent + rows[0].held : 8;
  const W = 560, L = 230, cell = 18, gap = 3, rowH = 22;
  const H = rows.length * rowH + 10;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="aied-svg" role="img" aria-label="Matrix of coded features across the comparison policies">
      <defs>
        <pattern id="aied-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" className="aied-svg__held-bg" />
          <line x1="0" y1="0" x2="0" y2="5" className="aied-svg__held-line" />
        </pattern>
      </defs>
      {rows.map((r, i) => {
        const cells = [...Array(r.present).fill("p"), ...Array(r.absent).fill("a"), ...Array(r.held).fill("h")];
        return (
          <g key={r.code} transform={`translate(0 ${4 + i * rowH})`}>
            <title>{`${r.label}: stated in ${r.present}, stated absence ${r.absent}, held ${r.held} (of ${total})`}</title>
            <text x={L - 12} y={14} textAnchor="end" className="aied-svg__label">{r.label}</text>
            {cells.map((c, j) => (
              <rect key={j} x={L + j * (cell + gap)} y={1} width={cell} height={cell} rx={2}
                className={c === "p" ? "aied-svg__cell-p" : c === "a" ? "aied-svg__cell-a" : "aied-svg__cell-h"} />
            ))}
            <text x={L + total * (cell + gap) + 10} y={14} className="aied-svg__value">{r.present}/{total}</text>
          </g>
        );
      })}
    </svg>
  );
}

function ClaimBadge({ s }: { s: ClaimStatus }) {
  return <span className={`aied-claim-badge aied-claim-badge--${s}`}>{STATUS_LABEL[s]}</span>;
}

const FindingsView: React.FC<{ data?: Findings }> = ({ data = findings }) => {
  const [lens, setLens] = useState<LensFilter>("all");
  const episodes = useMemo(() => data.episodes.filter(e => lens === "all" || e.lenses.includes(lens)), [data, lens]);
  const claims = useMemo(() => data.claims.filter(c => lens === "all" || claimLenses(c.id).includes(lens)), [data, lens]);
  const claimById = useMemo(() => new Map(data.claims.map(c => [c.id, c])), [data]);
  const counts = data.claims.reduce<Record<string, number>>((a, c) => ((a[c.status] = (a[c.status] ?? 0) + 1), a), {});
  const v = data.visibility;
  const activeLens = LENSES.find(l => l.id === lens);

  return (
    <article className="aied-findings">
      {data.is_demo && (
        <div className="aied-findings__demo" role="note">
          <strong>Demo values.</strong> The study's results are private until the co-authors agree to release them.
          The layout below uses placeholder numbers.
        </div>
      )}
      <header className="aied-findings__head">
        <div className="aied-pagehead__kicker">Study findings · {data.dataset}</div>
        <h1 className="aied-findings__title">How districts define AI governance</h1>
        <p className="aied-findings__lede">
          Results from the companion documentary study, read through three theoretical lenses. Each number names the table it was
          recomputed from, and each episode keeps the limits of its evidence beside it.
        </p>
        <dl className="aied-findings__kpis">
          <div><dt>Districts searched</dt><dd>{v.searched.toLocaleString()}</dd></div>
          <div><dt>With a visible AI policy document</dt><dd>{v.visible.toLocaleString()} <small>({pct(v.visible, v.searched).toFixed(2)}%)</small></dd></div>
          <div><dt>States</dt><dd>{v.states}</dd></div>
          <div><dt>Numbers checked</dt><dd>{(counts.verified ?? 0) + (counts.verified_package_log ?? 0)}/{data.claims.length} <small>verified</small></dd></div>
        </dl>
      </header>

      <section className="aied-findings__lenses" aria-label="Theoretical lens">
        <SegmentControl<LensFilter>
          value={lens}
          onChange={setLens}
          ariaLabel="Theoretical lens"
          options={[{ value: "all", label: "All lenses" }, ...LENSES.map(l => ({ value: l.id, label: l.label }))]}
        />
        <div className="aied-lens-cards">
          {(activeLens ? [activeLens] : LENSES).map(l => (
            <div key={l.id} className="aied-lens-card">
              <h3>{l.label}</h3>
              <p className="aied-lens-card__q">{l.question}</p>
              <p><span className="aied-lens-card__k">Reads</span>{l.reads}</p>
              <p><span className="aied-lens-card__k">Cannot show</span>{l.cannot}</p>
              <p className="aied-lens-card__cite">{l.cites}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="aied-findings__figs">
        <Figure n={1} title="Public visibility of district AI policy documents, by district context (% of searched districts)" lenses={["institutional"]} active={lens}
          note="Visibility means an analyzable document was located. It is not adoption, and a district without a located document may still have guidance.">
          <VisibilityFigure v={v} />
        </Figure>
        <Figure n={2} title={`Adjusted odds ratios for visibility, ${data.model.n.toLocaleString()} districts in ${data.model.states} states`} lenses={["institutional"]} active={lens}
          note={`${data.model.label}. Squares mark estimates; open squares have intervals crossing 1. Joint locale test χ²(${data.model.wald.df}) = ${data.model.wald.chi2.toFixed(2)}, p = ${data.model.wald.p.toFixed(3)}. Associations, not causal effects.`}>
          <ForestFigure m={data.model} />
        </Figure>
        <Figure n={3} title="Coded provisions across the model-policy family (one cell per district policy)" lenses={["mobility", "institutional"]} active={lens}
          note={`Filled: stated in the policy text. Light: complete text reviewed, provision not stated. Hatched: held as unresolved. Model–district functional comparisons: ${data.mn_contrasts.different} differences, ${data.mn_contrasts.same} matches, ${data.mn_contrasts.held} unresolved.`}>
          <div className="aied-fig__legend" aria-hidden>
            <span><i className="aied-key aied-key--p" />Stated</span>
            <span><i className="aied-key aied-key--a" />Not stated</span>
            <span><i className="aied-key aied-key--h" />Held</span>
          </div>
          <FeatureMatrix rows={data.mn_features} />
        </Figure>
        <Figure n={4} title="Documentary relations among organizations, by type" lenses={["diffusion"]} active={lens}
          note="Only acknowledged derivations and dissemination offers specify a direction; an offer does not establish use.">
          <table className="aied-fig__table">
            <thead><tr><th scope="col">Relation type</th><th scope="col" className="num">Relations</th><th scope="col">Direction</th></tr></thead>
            <tbody>
              {data.relations.map(r => (
                <tr key={r.type}>
                  <td>{r.type.replace(/_/g, " ")}</td>
                  <td className="num">{r.count}</td>
                  <td>{r.type === "attributed_derivation" || r.type === "offered_dissemination" ? "Directed" : "Undirected"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Figure>
      </div>

      <section className="aied-episodes" aria-label="Policy episodes">
        <h2 className="aied-findings__h2">Policy episodes <span className="aied-findings__count">{episodes.length}</span></h2>
        <p className="aied-findings__sub">
          An episode is one documented sequence of events in one organization or policy family: an adoption, a revision between
          editions, a credited derivation, or a local re-specification of a shared model. Cases use the study's pseudonyms.
        </p>
        <ol className="aied-episode-list">
          {episodes.map(e => (
            <li key={e.id} className="aied-episode">
              <div className="aied-episode__head">
                <span className="aied-episode__kind">{e.kind.replace(/-/g, " ")}</span>
                <h3 className="aied-episode__title">{e.title}</h3>
                <span className="aied-episode__actor">{e.actor}{e.state ? ` · ${e.state}` : ""}</span>
              </div>
              <ol className="aied-episode__steps">
                {e.steps.map(([when, what], i) => (
                  <li key={i}><span className="aied-episode__when">{when}</span><span>{what}</span></li>
                ))}
              </ol>
              <p><span className="aied-lens-card__k">Shows</span>{e.shows}</p>
              <p><span className="aied-lens-card__k">Does not show</span>{e.limits}</p>
              <div className="aied-episode__foot">
                {e.lenses.map(l => <span key={l} className="aied-episode__lens">{LENSES.find(x => x.id === l)?.label}</span>)}
                <details className="aied-prov">
                  <summary>Provenance</summary>
                  <p>Primary sources: restricted source register {e.refs}. Withheld under the study's confidentiality protocol; not re-fetched in this audit.</p>
                  {e.claim_ids.map(id => claimById.get(id)).filter(Boolean).map(c => (
                    <p key={c!.id}><ClaimBadge s={c!.status} /> {c!.claim} ({c!.source_table})</p>
                  ))}
                </details>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="aied-claims" aria-label="Verification of reported numbers">
        <h2 className="aied-findings__h2">Verification of reported numbers <span className="aied-findings__count">{claims.length}</span></h2>
        <p className="aied-findings__sub">
          Each manuscript number was recomputed from the shared analysis workbook ({data.workbook}). Rows that could not be
          recomputed stay unverified; none were upgraded without a source.
        </p>
        <div className="aied-table-wrap">
          <table className="aied-claims__table">
            <thead>
              <tr><th scope="col">Claim</th><th scope="col">Reported</th><th scope="col">Recomputed</th><th scope="col">Source table</th><th scope="col">Status</th></tr>
            </thead>
            <tbody>
              {claims.map(c => (
                <tr key={c.id}>
                  <td><span className="aied-claims__id">{c.id}</span> {c.claim}<div className="aied-claims__loc">{c.manuscript_location}{c.note ? `. ${c.note}` : ""}</div></td>
                  <td className="mono">{fmtNum(c.reported)}</td>
                  <td className="mono">{fmtNum(c.recomputed)}</td>
                  <td className="mono small">{c.source_table}</td>
                  <td><ClaimBadge s={c.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </article>
  );
};

export default FindingsView;
