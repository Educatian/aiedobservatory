import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const ledger = JSON.parse(readFileSync(new URL("../data/canonical/provenance-ledger.json", import.meta.url), "utf8"));
const records = JSON.parse(readFileSync(new URL("../data/canonical/policy-records.json", import.meta.url), "utf8"));
const demo = JSON.parse(readFileSync(new URL("../src/data/findings-demo.json", import.meta.url), "utf8"));

test("provenance ledger covers every canonical record and never upgrades one", () => {
  assert.equal(ledger.records.length, records.length);
  const prior = new Map(records.map((r) => [r.record_id, r.verification_status]));
  for (const r of ledger.records) {
    if (r.status !== "unverified") assert.equal(prior.get(r.record_id), "supported", `${r.record_id} upgraded without prior support`);
    assert.equal(r.items_verified, r.items.filter((i) => i.status !== "unverified").length);
  }
});

test("every verified provenance item carries a source URL, retrieval date and quote; every failure says why", () => {
  for (const r of ledger.records)
    for (const i of r.items) {
      assert.ok(i.url && i.retrieved_at, `${r.record_id}: missing url/date`);
      if (i.status === "unverified") assert.ok(i.failure, `${r.record_id}: unverified item without a reason`);
      else assert.ok(i.quote, `${r.record_id}: verified item without a quote`);
      if (i.status === "verified_archive") assert.ok(i.archive_url, `${r.record_id}: archive status without archive URL`);
    }
});

test("committed findings fixture is placeholder data, flagged as demo", () => {
  assert.equal(demo.is_demo, true);
  assert.match(demo.dataset, /DEMO/);
  for (const e of demo.episodes) assert.match(e.actor, /^Demo /);
});
