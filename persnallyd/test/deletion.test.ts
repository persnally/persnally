/**
 * Deletion is the load-bearing promise of the trust posture: the README says
 * "no tombstones, no residue", and the dashboard tells the user that forgetting
 * a topic removes its events and everything derived from them. Both claims are
 * falsifiable with `strings` and with a two-deep derivation chain, so they are
 * tested against the bytes on disk rather than against the query layer that
 * would happily hide a surviving row.
 */

import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, test } from "node:test";
import { newEvent } from "../src/events.js";
import { EventStore } from "../src/store.js";
import { ProfileSuperseded, synthesizeProfile, synthesizeScopedProfile } from "../src/profile.js";

const dirs: string[] = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

function freshStore(): { store: EventStore; path: string } {
  const dir = mkdtempSync(join(tmpdir(), "persnally-deletion-"));
  dirs.push(dir);
  const path = join(dir, "test.db");
  return { store: new EventStore(path), path };
}

/** Every byte SQLite persists for this database: the file, plus the WAL that
    holds pre-delete copies of pages until a checkpoint. */
function onDiskBytes(path: string): string {
  let raw = readFileSync(path).toString("latin1");
  for (const sidecar of [`${path}-wal`, `${path}-shm`]) {
    if (existsSync(sidecar)) raw += readFileSync(sidecar).toString("latin1");
  }
  return raw;
}

const topic = (name: string) =>
  newEvent("signal.topic", "import:claude", {
    topic: name, weight: 0.9, intent: "building", sentiment: "positive",
    depth: "deep", category: "health", entities: [],
  }, { kind: "import", batch: "batch-1", file: "conversations.json" });

describe("a forgotten topic leaves no residue on disk", () => {
  // A string that cannot collide with schema text, another test's data, or the
  // SQLite header — if it survives, it survived because the row did.
  const SECRET = "quokkazoomancy-diagnosis-9f3a";

  test("forgetTopic removes the content from the database file itself", () => {
    const { store, path } = freshStore();
    store.append([topic(SECRET)]);
    store.rebuild();
    assert.ok(onDiskBytes(path).includes(SECRET), "precondition: it is on disk while stored");

    store.forgetTopic(SECRET);

    assert.equal(
      onDiskBytes(path).includes(SECRET), false,
      "`strings persnally.db` must not find a topic the user forgot",
    );
    store.close();
  });

  test("forgetAll removes the content from the database file itself", () => {
    const { store, path } = freshStore();
    store.append([topic(SECRET)]);
    store.rebuild();
    assert.ok(onDiskBytes(path).includes(SECRET));

    store.forgetAll();

    assert.equal(onDiskBytes(path).includes(SECRET), false);
    store.close();
  });

  test("forgetBatch removes the content from the database file itself", () => {
    const { store, path } = freshStore();
    store.append([topic(SECRET)]);
    store.rebuild();
    assert.ok(onDiskBytes(path).includes(SECRET));

    store.forgetBatch("batch-1");

    assert.equal(onDiskBytes(path).includes(SECRET), false);
    store.close();
  });

  test("a forgotten style pattern leaves no residue either", () => {
    const { store, path } = freshStore();
    const pattern = "always says quokkazoomancy";
    store.append([newEvent("signal.style", "import:claude", {
      dimension: "emphasis", pattern, polarity: "does",
      confidence: 0.9, evidence: "seen often", basis: "stylometry",
    }, { kind: "import", batch: "batch-1", file: "conversations.json" })]);
    assert.ok(onDiskBytes(path).includes("quokkazoomancy"));

    store.forgetStyle("emphasis", pattern);

    // The tombstone deliberately survives (that is what keeps it from being
    // re-learned) and it stores a lowercased key — but the signal, its
    // evidence, and its original casing must be gone.
    const remaining = onDiskBytes(path);
    assert.equal(remaining.includes("seen often"), false, "the evidence text is gone");
    assert.equal(remaining.includes("stylometry"), false, "the signal row is gone");
    store.close();
  });
});

describe("deletion follows the whole derivation chain", () => {
  test("a grandchild derived from a derived event is deleted too", () => {
    const { store } = freshStore();
    const base = topic("kubernetes");
    store.append([base]);

    // child ← base, grandchild ← child. The nightly reflection genuinely
    // produces this shape: assertions derived from earlier assertions.
    const child = newEvent("signal.assertion", "system",
      { claim: "runs clusters", kind: "skill", confidence: 0.8, evidence: "topics" },
      { kind: "derived", from: [base.id] });
    store.append([child]);
    const grandchild = newEvent("signal.assertion", "system",
      { claim: "is an infra person", kind: "behavior", confidence: 0.7, evidence: "assertions" },
      { kind: "derived", from: [child.id] });
    store.append([grandchild]);
    store.rebuild();

    const deleted = store.forgetTopic("kubernetes");

    assert.equal(deleted, 3, "base, child, and grandchild");
    assert.equal(store.getEvents([grandchild.id]).length, 0, "the grandchild did not survive its source");
    assert.equal(store.stats().total, 0);
    store.close();
  });

  test("the walk is order-independent, not a single lucky pass", () => {
    const { store } = freshStore();
    const base = topic("postgres");
    const child = newEvent("signal.assertion", "system",
      { claim: "tunes databases", kind: "skill", confidence: 0.8, evidence: "topics" },
      { kind: "derived", from: [base.id] });
    const grandchild = newEvent("signal.assertion", "system",
      { claim: "is a backend person", kind: "behavior", confidence: 0.7, evidence: "assertions" },
      { kind: "derived", from: [child.id] });

    // Inserted grandchild-first, so a single pass over the derived rows sees
    // the grandchild before its parent is known to be doomed.
    store.append([grandchild]);
    store.append([child]);
    store.append([base]);
    store.rebuild();

    assert.equal(store.forgetTopic("postgres"), 3);
    assert.equal(store.stats().total, 0, "insertion order must not decide what survives");
    store.close();
  });

  test("events outside the chain are untouched", () => {
    const { store } = freshStore();
    const target = topic("rust");
    const bystander = topic("gardening");
    const derivedFromBystander = newEvent("signal.assertion", "system",
      { claim: "grows tomatoes", kind: "fact", confidence: 0.9, evidence: "topics" },
      { kind: "derived", from: [bystander.id] });
    store.append([target, bystander, derivedFromBystander]);
    store.rebuild();

    store.forgetTopic("rust");

    assert.equal(store.getEvents([bystander.id]).length, 1);
    assert.equal(store.getEvents([derivedFromBystander.id]).length, 1, "an unrelated derivation survives");
    store.close();
  });
});

describe("derived state goes with what it was derived from", () => {
  const profile = (body: string) => ({
    headline: "Builds things", generated_at: new Date().toISOString(), model: "test",
    sections: [{ title: "Focus", body, evidence_event_ids: [] }],
  });

  test("forgetBatch deletes assertions derived from the batch, and their search entries", () => {
    const { store, path } = freshStore();
    const base = topic("kubernetes");
    store.append([base]);
    const claim = "orchestrates quokkazoomancy clusters";
    const derived = newEvent("signal.assertion", "system",
      { claim, kind: "behavior", confidence: 0.8, evidence: "topics" },
      { kind: "derived", from: [base.id] });
    store.append([derived]);
    store.rebuild();

    assert.equal(store.forgetBatch("batch-1"), 2, "the batch's event and its derived assertion");
    assert.equal(store.getEvents([derived.id]).length, 0);
    assert.equal(onDiskBytes(path).includes("quokkazoomancy"), false, "no copy left in events or the search index");
    store.close();
  });

  test("forgetTopic drops every synthesized profile, which may quote it", () => {
    const { store, path } = freshStore();
    store.append([topic("kubernetes")]);
    store.rebuild();
    store.saveProfile(profile("Lives in quokkazoomancy and kubernetes."));
    store.saveScopedProfile("health", profile("Scoped quokkazoomancy narrative."));

    store.forgetTopic("kubernetes");

    assert.equal(store.getProfile(), null);
    assert.equal(store.getScopedProfile("health"), null);
    assert.equal(onDiskBytes(path).includes("quokkazoomancy"), false);
    store.close();
  });

  test("forgetBatch drops the profiles too", () => {
    const { store } = freshStore();
    store.append([topic("kubernetes")]);
    store.rebuild();
    store.saveProfile(profile("Runs kubernetes."));
    store.forgetBatch("batch-1");
    assert.equal(store.getProfile(), null);
    store.close();
  });

  test("a forget that deletes nothing keeps the profile", () => {
    const { store } = freshStore();
    store.append([topic("kubernetes")]);
    store.rebuild();
    store.saveProfile(profile("Runs kubernetes."));
    assert.equal(store.forgetTopic("never-seen"), 0);
    assert.equal(store.forgetBatch("no-such-batch"), 0);
    assert.ok(store.getProfile());
    store.close();
  });
});

describe("a forget during synthesis wins over the synthesis", () => {
  const written = { headline: "Lives in kubernetes", sections: [{ title: "Focus", body: "kubernetes, all day", evidence_event_ids: [] }] };

  test("a forget during the model call discards the profile instead of saving it", async () => {
    const { store } = freshStore();
    store.append([topic("kubernetes")]);
    store.rebuild();
    await assert.rejects(
      () => synthesizeProfile(store, async () => { store.forgetTopic("kubernetes"); return written; }),
      ProfileSuperseded,
    );
    assert.equal(store.getProfile(), null);
    store.close();
  });

  test("the scoped synthesis is guarded the same way", async () => {
    const { store } = freshStore();
    store.append([topic("kubernetes")]);
    store.rebuild();
    await assert.rejects(
      () => synthesizeScopedProfile(store, ["health"], async () => { store.forgetBatch("batch-1"); return written; }),
      ProfileSuperseded,
    );
    assert.equal(store.getScopedProfile("health"), null);
    store.close();
  });

  test("a forget from another connection (a CLI process) is seen too", () => {
    const { store, path } = freshStore();
    store.append([topic("kubernetes")]);
    store.rebuild();
    const generation = store.forgetGeneration();
    const cli = new EventStore(path);
    cli.forgetTopic("kubernetes");
    cli.close();
    const p = { ...written, generated_at: new Date().toISOString(), model: "test" };
    assert.equal(store.saveProfile(p, generation), false);
    assert.equal(store.getProfile(), null);
    store.close();
  });

  test("a second forget of the same batch deletes nothing and keeps a newer profile", () => {
    const { store } = freshStore();
    store.append([topic("kubernetes")]);
    store.rebuild();
    assert.equal(store.forgetBatch("batch-1"), 1);
    store.saveProfile({ ...written, generated_at: new Date().toISOString(), model: "test" });
    assert.equal(store.forgetBatch("batch-1"), 0);
    assert.ok(store.getProfile());
    store.close();
  });
});

describe("forgetting a topic takes the claims an import wrote about it", () => {
  const at = (conversation?: string) => ({
    kind: "import" as const, batch: "batch-1", file: "conversations.json",
    ...(conversation ? { conversation_uuid: conversation } : {}),
  });
  const topicIn = (name: string, conversation: string, source = "import:claude") =>
    newEvent("signal.topic", source, {
      topic: name, weight: 0.9, intent: "building", sentiment: "positive", depth: "deep", category: "health", entities: [],
    }, at(conversation));
  const claim = (text: string, conversation?: string, source = "import:claude", evidence = "said so") =>
    newEvent("signal.assertion", source, { claim: text, kind: "fact", confidence: 0.8, evidence }, at(conversation));
  const left = (store: EventStore, ...events: { id: string }[]) => events.map((e) => store.getEvents([e.id]).length);

  test("a paraphrased claim from the same conversation goes, on disk too", () => {
    const { store, path } = freshStore();
    const paraphrase = claim("is rehabbing a quokkazoomancy", "c1");
    store.append([topicIn("knee surgery", "c1"), paraphrase]);
    store.rebuild();
    assert.equal(store.forgetTopic("knee surgery"), 2);
    assert.deepEqual(left(store, paraphrase), [0]);
    assert.equal(onDiskBytes(path).includes("quokkazoomancy"), false);
    store.close();
  });

  test("a claim derived from one of those goes too", () => {
    const { store } = freshStore();
    const direct = claim("prefers morning rehab", "c1");
    const derived = newEvent("signal.assertion", "system",
      { claim: "plans around recovery", kind: "behavior", confidence: 0.8, evidence: "pattern" },
      { kind: "derived", from: [direct.id] });
    store.append([topicIn("knee surgery", "c1"), direct, derived]);
    store.rebuild();
    assert.equal(store.forgetTopic("knee surgery"), 3);
    assert.deepEqual(left(store, derived), [0]);
    store.close();
  });

  test("a memory-snapshot claim goes when its claim or evidence names the topic", () => {
    const { store } = freshStore();
    const named = claim("is recovering from Knee-Surgery");
    const cited = claim("is off running", undefined, "import:claude", "mentioned knee surgery in May");
    store.append([topicIn("knee surgery", "c1"), named, cited]);
    store.rebuild();
    store.forgetTopic("knee surgery");
    assert.deepEqual(left(store, named, cited), [0, 0]);
    store.close();
  });

  test("a claim left by an earlier forget is found by name alone", () => {
    const { store } = freshStore();
    const orphan = claim("is recovering from knee surgery");
    store.append([orphan]);
    store.rebuild();
    assert.equal(store.forgetTopic("knee surgery"), 1);
    store.close();
  });

  test("a topic spread over hundreds of conversations loses the claims from all of them", () => {
    const { store } = freshStore();
    const pairs = Array.from({ length: 600 }, (_, i) => [topicIn("knee surgery", `c${i}`), claim(`note ${i}`, `c${i}`)]);
    store.append(pairs.flat());
    store.rebuild();
    assert.equal(store.forgetTopic("knee surgery"), 1200);
    store.close();
  });

  test("claims from other conversations and other sources stay", () => {
    const { store } = freshStore();
    const other = claim("chose SQLite over Postgres", "c2");
    const sameIdOtherSource = claim("prefers tabs", "c1", "import:chatgpt");
    const partOfAWord = claim("reads about trust");
    store.append([topicIn("rust", "c1"), other, sameIdOtherSource, partOfAWord]);
    store.rebuild();
    assert.equal(store.forgetTopic("rust"), 1);
    assert.deepEqual(left(store, other, sameIdOtherSource, partOfAWord), [1, 1, 1]);
    store.close();
  });

  test("a two-letter topic is not matched against prose", () => {
    const { store } = freshStore();
    const prose = claim("likes to go slowly");
    store.append([topicIn("go", "c1"), prose]);
    store.rebuild();
    assert.equal(store.forgetTopic("go"), 1);
    assert.deepEqual(left(store, prose), [1]);
    store.close();
  });
});
