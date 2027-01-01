import assert from "node:assert/strict";

import { loadView, type ViewSpec } from "@sincpro/web-composer/domain/index";
import { afterEach, beforeEach, test, vi } from "vitest";

/**
 * Context: a view's code comes when it is opened. What a person sees of one that does not come is
 * the notice in its place; here, when it is asked for again.
 */

const Dues = () => null;
const spec = (load: ViewSpec["load"]): ViewSpec => ({
  domain: "billing",
  kind: "dues",
  title: () => "Dues",
  load,
});

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** What each browser and each bundler says of a file that did not come. */
const DID_NOT_COME = [
  "Failed to fetch dynamically imported module: https://app.bo/assets/Dues.js",
  "error loading dynamically imported module: https://app.bo/assets/Dues.js",
  "Importing a module script failed.",
  "Loading chunk 418 failed. (error: https://app.bo/418.js)",
  "Failed to load chunk /_next/static/chunks/0p2hz.js from module 623210",
];

test("a view that did not come because the signal blinked is asked for again", async () => {
  for (const said of DID_NOT_COME) {
    let asked = 0;
    const loading = loadView(
      spec(async () => {
        asked += 1;
        if (asked < 3) throw new TypeError(said);
        return Dues;
      }),
    );
    await vi.advanceTimersByTimeAsync(5_000);
    assert.equal(await loading, Dues, said);
    assert.equal(asked, 3, said);
  }
});

test("one that came and broke is told at once, and asked for when it is opened again", async () => {
  let asked = 0;
  const broken = spec(async () => {
    asked += 1;
    if (asked === 1) throw new ReferenceError("Iterator is not defined");
    return Dues;
  });
  await assert.rejects(loadView(broken), /Iterator is not defined/);
  assert.equal(asked, 1);
  assert.equal(await loadView(broken), Dues);
});
