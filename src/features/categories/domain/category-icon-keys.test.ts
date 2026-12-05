import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isCategoryIconKey } from "./category-icon-keys";

describe("category icon allow-list", () => {
  it("covers every icon used by the seeded categories", () => {
    const sql = readFileSync(join(process.cwd(), "database/seeds/0001_reference_data.sql"), "utf8");
    const block = sql.slice(
      sql.indexOf("insert into public.categories"),
      sql.indexOf("on conflict (slug) do nothing;", sql.indexOf("insert into public.categories")),
    );
    const icons = [...block.matchAll(/\}',\s*'([a-z0-9-]+)'/g)].map((m) => m[1]!);
    expect(icons).toHaveLength(16);
    expect(icons.filter((icon) => !isCategoryIconKey(icon))).toEqual([]);
  });
});
