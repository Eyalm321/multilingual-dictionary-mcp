import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";

/**
 * The other tests run without data, so they pass even when better-sqlite3 cannot
 * load: the store then answers undefined, as if nothing were installed. These
 * build small databases with the tables of data-pipeline/scripts and read them
 * through the real driver.
 */
let dataDir: string;
let store: typeof import("../data/local-store.js");
const savedDataDir = process.env.MDM_DATA_DIR;

function build(file: string, schema: string, insert: string, rows: unknown[][], journalMode: "WAL" | "OFF") {
  const db = new Database(join(dataDir, file));
  db.exec(schema);
  const statement = db.prepare(insert);
  for (const row of rows) statement.run(...row);
  db.pragma(`journal_mode = ${journalMode}`);
  db.close();
}

beforeAll(async () => {
  dataDir = mkdtempSync(join(tmpdir(), "mdm-sqlite-"));

  build(
    "conceptnet.sqlite",
    `CREATE TABLE edges (
      rel TEXT NOT NULL, start_uri TEXT NOT NULL, end_uri TEXT NOT NULL,
      start_lang TEXT NOT NULL, end_lang TEXT NOT NULL,
      start_label TEXT NOT NULL, end_label TEXT NOT NULL,
      weight REAL NOT NULL, surface_text TEXT
    );
    CREATE INDEX idx_start ON edges(start_uri, rel);
    CREATE INDEX idx_end ON edges(end_uri, rel);`,
    "INSERT INTO edges VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      ["Synonym", "/c/en/happy", "/c/en/glad", "en", "en", "happy", "glad", 1.5, null],
      ["Synonym", "/c/en/joyful", "/c/en/happy", "en", "en", "joyful", "happy", 4.25, "[[joyful]] is like [[happy]]"],
      ["Synonym", "/c/en/happy", "/c/fr/heureux", "en", "fr", "happy", "heureux", 2, null],
      ["Antonym", "/c/en/happy", "/c/en/sad", "en", "en", "happy", "sad", 3, null],
    ],
    "WAL"
  );

  build(
    "cmudict.sqlite",
    `CREATE TABLE pron (
      word TEXT NOT NULL, phones TEXT NOT NULL, rhyme_key TEXT NOT NULL,
      near_rhyme_key TEXT NOT NULL, sound_key TEXT NOT NULL, num_syllables INTEGER NOT NULL
    );
    CREATE INDEX idx_word ON pron(word);`,
    "INSERT INTO pron VALUES (?, ?, ?, ?, ?, ?)",
    [
      ["night", "N AY1 T", "AY1 T", "AY1 T", "N AY T", 1],
      ["knight", "N AY1 T", "AY1 T", "AY1 T", "N AY T", 1],
      ["light", "L AY1 T", "AY1 T", "AY1 T", "L AY T", 1],
      ["nightly", "N AY1 T L IY0", "AY1 T L IY0", "L IY0", "N AY T L IY", 2],
    ],
    "OFF"
  );

  build(
    "wiktextract-all.sqlite",
    `CREATE TABLE entries (
      word TEXT NOT NULL, lang_code TEXT NOT NULL, pos TEXT, senses_json TEXT NOT NULL,
      etymology TEXT, ipa TEXT, translations_json TEXT
    );
    CREATE INDEX idx_word_lang ON entries(word, lang_code);`,
    "INSERT INTO entries VALUES (?, ?, ?, ?, ?, ?, ?)",
    [
      ["gift", "en", "noun", '[{"glosses":["a present"]}]', null, "/ɡɪft/", "[]"],
      ["gift", "de", "noun", '[{"glosses":["poison"]}]', "from Old High German", null, "[]"],
      ["gifted", "en", "adj", "[]", null, null, "[]"],
    ],
    "WAL"
  );

  // paths.ts reads the folder once, when it is imported.
  process.env.MDM_DATA_DIR = dataDir;
  store = await import("../data/local-store.js");
});

afterAll(() => {
  if (savedDataDir === undefined) delete process.env.MDM_DATA_DIR;
  else process.env.MDM_DATA_DIR = savedDataDir;
  rmSync(dataDir, { recursive: true, force: true });
});

describe("local-store on real SQLite files", () => {
  it("reads ConceptNet edges in both directions, the heaviest first", () => {
    const edges = store.localConceptNetEdges({ word: "Happy", language: "en", rel: "Synonym", limit: 10 });
    expect(edges?.map((e) => e.weight)).toEqual([4.25, 2, 1.5]);
    expect(edges?.[0]).toEqual({
      rel: "Synonym",
      start: "/c/en/joyful",
      end: "/c/en/happy",
      startLang: "en",
      endLang: "en",
      startLabel: "joyful",
      endLabel: "happy",
      weight: 4.25,
      surfaceText: "[[joyful]] is like [[happy]]",
    });
    expect(edges?.[1].surfaceText).toBeNull();
  });

  it("filters ConceptNet edges by direction, language and limit", () => {
    const ends = (opts: object) =>
      store.localConceptNetEdges({ word: "happy", language: "en", limit: 10, ...opts })?.map((e) => e.endLabel);
    expect(ends({ direction: "start" })).toEqual(["sad", "heureux", "glad"]);
    expect(ends({ direction: "end" })).toEqual(["happy"]);
    expect(ends({ otherLanguage: "fr" })).toEqual(["heureux"]);
    expect(ends({ direction: "start", limit: 1 })).toEqual(["sad"]);
  });

  it("returns an empty list, not undefined, for a word the data does not have", () => {
    expect(store.localConceptNetEdges({ word: "zzz", language: "en", limit: 10 })).toEqual([]);
    expect(store.localRhymes("zzz", true, 10)).toEqual([]);
    expect(store.localWiktextractByWord("zzz")).toEqual([]);
  });

  it("reads rhymes, homophones and spelling patterns from the CMU dictionary", () => {
    const words = (rows: Array<{ word: string }> | undefined) => rows?.map((r) => r.word).sort();
    expect(words(store.localRhymes("Night", true, 10))).toEqual(["knight", "light"]);
    expect(words(store.localSoundsLike("night", 10))).toEqual(["knight"]);
    expect(words(store.localSpelledLike("?ight", 10))).toEqual(["light", "night"]);
    expect(store.localSuggest("nig", 10)).toEqual([
      { word: "night", numSyllables: 1, phones: "N AY1 T" },
      { word: "nightly", numSyllables: 2, phones: "N AY1 T L IY0" },
    ]);
  });

  it("reads Wiktextract entries by word, prefix and at random", () => {
    expect(store.localWiktextractByWord("Gift", "de")).toEqual([
      {
        word: "gift",
        lang_code: "de",
        pos: "noun",
        senses_json: '[{"glosses":["poison"]}]',
        etymology: "from Old High German",
        ipa: null,
        translations_json: "[]",
      },
    ]);
    expect(store.localWiktextractByWord("gift")).toHaveLength(2);
    expect(store.localWiktextractSearch("gif", "en")?.map((r) => r.word)).toEqual(["gift", "gifted"]);
    expect(store.localWiktextractRandom("de")?.word).toBe("gift");
    expect(store.localWiktextractRandom("xx")).toBeNull();
  });
});
