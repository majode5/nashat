import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parsePlatformSetting, platformSettingKeys } from "./platform-settings";

const seedSql = readFileSync(join(process.cwd(), "database/seeds/0001_reference_data.sql"), "utf8");

/** Extracts `('key', 'json value', …)` tuples from the platform_settings seed block. */
function seededSettings(): Map<string, unknown> {
  const block = seedSql.slice(seedSql.indexOf("insert into public.platform_settings"));
  const entries = [...block.matchAll(/\(\s*'([a-z_.]+)',\s*'([^']*)'/g)];
  return new Map(entries.map(([, key, value]) => [key!, JSON.parse(value!)]));
}

describe("platform settings registry", () => {
  it("is seeded with a valid value for every registered key, and nothing else", () => {
    const seeded = seededSettings();
    expect([...seeded.keys()].sort()).toEqual([...platformSettingKeys].sort());
    for (const [key, value] of seeded) {
      expect(() => parsePlatformSetting(key as never, value)).not.toThrow();
    }
  });

  it("seeds the business defaults from the specification", () => {
    const seeded = seededSettings();
    expect(seeded.get("billing.commission_rate_bps")).toBe(1000);
    expect(seeded.get("trial.duration_months")).toBe(6);
  });

  it("rejects malformed admin edits", () => {
    expect(() => parsePlatformSetting("billing.commission_rate_bps", 10.5)).toThrow();
    expect(() => parsePlatformSetting("billing.commission_rate_bps", 20_000)).toThrow();
    expect(() => parsePlatformSetting("trial.enabled", "yes")).toThrow();
    expect(parsePlatformSetting("trial.duration_months", 3)).toBe(3);
  });
});
