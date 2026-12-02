import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const resultsPath = new URL("./results.json", import.meta.url);
const expectedIds = ["S1", "S2", "S3", "S4", "S5", "S6", "S7"];
const allowedStatuses = ["pass", "fail", "not-run"];

const loadRows = async () => {
  const parsed = JSON.parse(await readFile(resultsPath, "utf8"));
  return parsed.results;
};

test("results.json has a row for every probe S1..S7", async () => {
  const rows = await loadRows();
  for (const id of expectedIds) {
    assert.ok(
      rows.some((row) => row.id === id),
      `missing row ${id}`,
    );
  }
});

test("each row has a valid status and non-empty evidence", async () => {
  const rows = await loadRows();
  for (const id of expectedIds) {
    const row = rows.find((candidate) => candidate.id === id);
    assert.ok(allowedStatuses.includes(row.status), `${id} status: ${row.status}`);
    assert.equal(typeof row.evidence, "string", `${id} evidence type`);
    assert.ok(row.evidence.trim().length > 0, `${id} evidence is empty`);
  }
});
