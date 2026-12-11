/**
 * Where code lives, and which way its imports point (specs/007-code-in-folders):
 * each package's `src` holds its entry point and folders only (spec FR-001),
 * and the folders of apps/cli/src import each other only in the directions of
 * plan.md, "Which way imports point", rules 1 to 4 and 6 (FR-007), with the
 * folder settings/ placed among them by specs/010-app-settings/plan.md,
 * "Which way imports point", the folder templates/ by
 * specs/012-templates/plan.md, "Which way imports point", the folder
 * domains/ by specs/015-domains-https/plan.md, "Structure Decision", and the
 * folders git/, pack/, dockerfile/ and railpack/ by
 * specs/016-build-from-source, contracts/cli.md CL14. Rule 5,
 * nothing cli/cli.ts imports statically loads Ink or React, is the walk of
 * main.ts's static imports in test/asking/asking.test.ts.
 * Imports are read with Bun's own parser (`Bun.Transpiler`, `scanImports`)
 * from every .ts and .tsx file of apps/cli/src. Nothing is run or imported.
 * What would let a breach pass unseen is refused too (review R1): a file of
 * src the parser does not read (a .js file could import anything), an
 * `import(…)` or `require(…)` of a path that is not written out, and an
 * import that is neither relative nor a built-in or a package the CLI names.
 * The tables and the checker are `rules.ts`; the checker's own tests are
 * `layers-checker.test.ts`.
 */
import { describe, expect, test } from "bun:test"
import { existsSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

import {
  CLI_FILES,
  DATA_FILES,
  DEPENDENCIES,
  EDGES,
  EXCEPTIONS,
  FILES,
  LAYOUT,
  READ,
  ROOT,
  RULES,
  SRC,
  UNRESOLVED,
  breachesOf,
  excepted,
  folderOf,
  foreignOf,
  hiddenLoadsOf,
  notSource,
  otherLoadersOf,
  passesOn,
  strayTargets,
} from "./rules"

describe("which way imports point in apps/cli/src (plan.md, rules 1 to 4 and 6)", () => {
  test("every file was read, in the folders of plan.md, and every relative import lands on a file", () => {
    expect(READ.length).toBeGreaterThan(100)
    expect(EDGES.length).toBeGreaterThan(300)
    const folders = [...new Set(READ.map(({ file }) => folderOf(file)))]
      .filter((folder) => folder !== "main.ts")
      .sort()
    expect(folders).toEqual(LAYOUT)
    expect(UNRESOLVED).toEqual([])
  })

  test("every import is relative or names a package: none reaches a file by a path of its own", () => {
    const elsewhere = READ.flatMap(({ file, imports }) =>
      imports
        .filter(
          (found) => found.spec.startsWith("/") || found.spec.startsWith("src/")
        )
        .map((found) => `${file}: ${found.spec}`)
    )
    expect(elsewhere).toEqual([])
  })

  test('no import hides in a type: each `import("…")` in a file is one the parser reads as a dynamic import', () => {
    // `typeof import("../app/…")` names a folder without an import the parser keeps; none is allowed, so none escapes the rules.
    const hidden = READ.filter(
      ({ code, imports }) =>
        (code.match(/\bimport\(\s*["'`]/g) ?? []).length !==
        imports.filter((found) => found.dynamic).length
    ).map(({ file }) => file)
    expect(hidden).toEqual([])
  })

  test("every file of src is .ts or .tsx, or a data file named here, and every import lands on a .ts or .tsx file of src or on a data file named here", () => {
    expect(FILES.filter((path) => /\.tsx?$/.test(path))).toEqual(
      READ.map(({ file }) => file)
    )
    expect(notSource(FILES)).toEqual([])
    expect(DATA_FILES.filter((path) => !existsSync(join(SRC, path)))).toEqual(
      []
    )
    expect(strayTargets(EDGES)).toEqual([])
  })

  test("every `import(…)` and `require(…)` names its file as a plain string, so the parser reads where it leads", () => {
    expect(
      READ.flatMap(({ file, code }) =>
        hiddenLoadsOf(code, file.endsWith(".tsx") ? "tsx" : "ts").map(
          (found) => `${file}: ${found}`
        )
      )
    ).toEqual([])
  })

  test("no file loads code another way: require as a value, createRequire, import.meta.require, a Worker, eval or new Function (review R6)", () => {
    expect(
      READ.flatMap(({ file, code }) =>
        otherLoadersOf(code, file.endsWith(".tsx") ? "tsx" : "ts").map(
          (found) => `${file}: ${found}`
        )
      )
    ).toEqual([])
  })

  test("every import that is not relative is a node: or bun built-in, or a package apps/cli/package.json names in dependencies", () => {
    expect(DEPENDENCIES.length).toBeGreaterThan(0)
    expect(
      READ.flatMap(({ file, imports }) =>
        foreignOf(file, imports, DEPENDENCIES)
      )
    ).toEqual([])
  })

  for (const rule of RULES) {
    test(rule.rule, () => {
      expect(
        breachesOf(
          rule,
          EDGES.filter((edge) => !excepted(edge))
        )
      ).toEqual([])
    })
  }

  test("6. cli/ holds cli.ts, context.ts, errors.ts, help.ts and options.ts, and none but cli/cli.ts re-exports from another folder.", () => {
    expect(
      READ.map(({ file }) => file).filter((file) => folderOf(file) === "cli")
    ).toEqual(CLI_FILES)
    expect(READ.flatMap(({ file, code }) => passesOn(file, code))).toEqual([])
  })

  test("each exception is still a breach of a rule, so none outlives the reason it was named for", () => {
    const stale = EXCEPTIONS.filter(
      (exception) =>
        !EDGES.some(
          (edge) =>
            edge.from === exception.from &&
            edge.to === exception.to &&
            RULES.some((rule) => breachesOf(rule, [edge]).length > 0)
        )
    )
    expect(stale).toEqual([])
  })
})

describe("each package's src holds its entry point and folders only (FR-001)", () => {
  const PACKAGES = [
    ["apps/cli", "main.ts"],
    ["apps/runner", "main.ts"],
    ["packages/core", "index.ts"],
  ] as const

  for (const [where, entry] of PACKAGES) {
    test(`${where}/src: ${entry}, and folders`, () => {
      const root = join(ROOT, where, "src")
      // Finder's own file, which git ignores, is not code.
      const names = readdirSync(root).filter((name) => name !== ".DS_Store")
      const files = names.filter(
        (name) => !statSync(join(root, name)).isDirectory()
      )
      expect(files).toEqual([entry])
      expect(names.length).toBeGreaterThan(1)
    })
  }
})
