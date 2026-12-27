/**
 * Where the data bundle is downloaded from. The setup file points MDM_CDN_BASE at a dead port,
 * so the default is read here from a fresh copy of the module. Nothing is downloaded.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

async function freshPaths(base: string | undefined) {
  vi.stubEnv("MDM_CDN_BASE", base);
  vi.resetModules();
  return import("../data/paths.js");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("data address", () => {
  it("is cdn.eyalmizrachi.com unless MDM_CDN_BASE is set", async () => {
    const { CDN_BASE, manifestUrl } = await freshPaths(undefined);
    expect(CDN_BASE).toBe("https://cdn.eyalmizrachi.com");
    expect(manifestUrl()).toBe("https://cdn.eyalmizrachi.com/manifest.json");
  });

  it("follows MDM_CDN_BASE", async () => {
    const { manifestUrl } = await freshPaths("https://mirror.example/dict");
    expect(manifestUrl()).toBe("https://mirror.example/dict/manifest.json");
  });
});
