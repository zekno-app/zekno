/**
 * The layering test's checker, checked on made-up files
 * (specs/007-code-in-folders; reviews R1 and R6): what it reads as an import,
 * what each rule catches and lets through, and each way to load code unseen.
 * The checker and its tables are `rules.ts`; `layers.test.ts` checks the tree.
 */
import { describe, expect, test } from "bun:test"

import {
  Import,
  RULES,
  breachesOf,
  foreignOf,
  hiddenLoadsOf,
  importsOf,
  notSource,
  otherLoadersOf,
  passesOn,
  strayTargets,
} from "./rules"

describe("the checker itself", () => {
  const MADE_UP = [
    'import type { A } from "./type-only"',
    'import { type B, type C as D } from "./every-name-a-type"',
    'import { type E, f } from "./a-type-and-a-value"',
    'import g from "./default"',
    'import * as h from "./namespace"',
    'import "./for-its-effect"',
    'import { unused } from "./a-value-never-used"',
    'export type { I } from "./export-type"',
    'export { j } from "./export-value"',
    'export * from "./export-everything"',
    "type Local = { type: string }",
    "export type { Local }",
    'const shape = { type: "kept" }',
    'export const k = async () => [f, g, h, shape, await import("./dynamic")]',
  ].join("\n")

  test("scanImports leaves out every import that names only types, and keeps one with a value in it, used or not", () => {
    for (const loader of ["ts", "tsx"] as const) {
      const found = new Bun.Transpiler({ loader })
        .scanImports(MADE_UP)
        .map((each) => each.path)
      expect(found.sort()).toEqual(
        [
          "./a-type-and-a-value",
          "./a-value-never-used",
          "./default",
          "./dynamic",
          "./export-everything",
          "./export-value",
          "./for-its-effect",
          "./namespace",
        ].sort()
      )
    }
  })

  test("importsOf tells an import that names only types from one that loads code", () => {
    for (const loader of ["ts", "tsx"] as const) {
      const kinds = Object.fromEntries(
        importsOf(MADE_UP, loader).map((each) => [each.spec, each.kind])
      )
      expect(kinds).toEqual({
        "./type-only": "type",
        "./every-name-a-type": "type",
        "./export-type": "type",
        "./a-type-and-a-value": "value",
        "./default": "value",
        "./namespace": "value",
        "./for-its-effect": "value",
        "./a-value-never-used": "value",
        "./export-value": "value",
        "./export-everything": "value",
        "./dynamic": "value",
      })
    }
  })

  test("each rule catches what it forbids, and lets through what it allows", () => {
    const broken = (
      from: string,
      to: string,
      kind: "value" | "type" = "value"
    ) =>
      RULES.filter(
        (rule) => breachesOf(rule, [{ from, to, kind }]).length > 0
      ).map((rule) => rule.rule.slice(0, 2))
    expect(broken("ui/ink/ink.tsx", "app/app.tsx", "type")).toEqual([
      "1.",
      "4.",
    ])
    expect(broken("ops/deploy.ts", "ui/types.ts", "type")).toEqual(["2."])
    expect(broken("ops/deploy.ts", "commands/deploy.ts")).toEqual(["2."])
    expect(broken("server/session.ts", "ops/deploy.ts", "type")).toEqual(["3."])
    expect(broken("version/version.ts", "ui/plain/plain.ts")).toEqual(["3."])
    expect(broken("shared/deploy.ts", "asking/asking.ts")).toEqual(["3."])
    expect(broken("settings/compose.ts", "ops/settings.ts")).toEqual(["3."])
    expect(broken("settings/source.ts", "project/compose-read.ts")).toEqual([])
    expect(broken("templates/addition.ts", "ops/add.ts")).toEqual(["3."])
    expect(broken("templates/read.ts", "settings/schema.ts")).toEqual([])
    expect(broken("ui/ink/doctor-report.tsx", "ops/doctor.ts")).toEqual(["4."])
    expect(
      broken("ui/ink/doctor-report.tsx", "asking/asking.ts", "type")
    ).toEqual(["4."])
    expect(broken("ui/ink/doctor-report.tsx", "ops/doctor.ts", "type")).toEqual(
      []
    )
    expect(broken("version/version.ts", "ui/types.ts")).toEqual([])
    expect(broken("shared/deploy.ts", "ui/types.ts", "type")).toEqual([])
    expect(broken("main.ts", "app/app.tsx")).toEqual([])
    expect(broken("app/app.tsx", "ops/deploy.ts")).toEqual([])
    expect(broken("commands/deploy.ts", "asking/asking.ts")).toEqual([])
    expect(broken("cli/errors.ts", "ui/plain/plain.ts", "type")).toEqual(["6."])
    expect(broken("cli/context.ts", "app/app.tsx", "type")).toEqual([
      "1.",
      "6.",
    ])
    expect(broken("cli/context.ts", "ui/types.ts", "type")).toEqual([])
    expect(broken("cli/context.ts", "profile/profile.ts")).toEqual([])
    expect(broken("cli/cli.ts", "commands/deploy.ts")).toEqual([])
    expect(broken("main.ts", "cli/cli.ts")).toEqual([])
  })

  test("the five breaches review R1 found the test let through are each caught", () => {
    const broken = (from: string, to: string) =>
      RULES.filter(
        (rule) => breachesOf(rule, [{ from, to, kind: "value" }]).length > 0
      ).map((rule) => rule.rule)
    // 1. server/batch.ts imports `run` from ../cli/cli, which reaches commands/, asking/ and ops/.
    expect(broken("server/batch.ts", "cli/cli.ts")).toEqual([
      "6. cli/cli.ts is imported by main.ts only.",
    ])
    expect(broken("cli/context.ts", "cli/cli.ts")).toEqual([
      "6. cli/cli.ts is imported by main.ts only.",
    ])
    // 2. cli/context.ts re-exports `prepareDeploy` from ../ops/deploy, for ui/parts/panel.tsx to import from ../../cli/context.
    expect(broken("cli/context.ts", "ops/deploy.ts")).toEqual([
      "6. cli/context.ts and cli/errors.ts import nothing from ops/, commands/, asking/ or app/, and from ui/ only ui/types.ts.",
    ])
    expect(
      passesOn(
        "cli/context.ts",
        'export { prepareDeploy } from "../ops/deploy"'
      )
    ).toEqual(["cli/context.ts: ../ops/deploy"])
    expect(
      passesOn(
        "cli/errors.ts",
        'export type * from "../ui/types"\nexport * as ops from "../ops/deploy"'
      )
    ).toEqual(["cli/errors.ts: ../ui/types", "cli/errors.ts: ../ops/deploy"])
    expect(
      passesOn(
        "cli/context.ts",
        'import { profileStore, type Profile as P } from "../profile/profile"\nexport { profileStore, type P }'
      )
    ).toEqual([
      "cli/context.ts: ../profile/profile",
      "cli/context.ts: ../profile/profile",
    ])
    expect(
      passesOn(
        "cli/context.ts",
        'export { CliError } from "./errors"\nexport { z } from "zod"\nexport const a = 1\nexport { a as b }'
      )
    ).toEqual([])
    expect(
      passesOn("cli/cli.ts", 'export { prepareDeploy } from "../ops/deploy"')
    ).toEqual([])
    expect(broken("ui/parts/panel.tsx", "cli/context.ts")).toEqual([])
    // 3 and 4. ui/parts/panel.tsx loads app/ with `import(where)` and `require(there)`, a variable each.
    const loads =
      'const where = "../../app/state/state"\nexport const a = async () => import(where)\nexport const b = () => require(there)'
    expect(hiddenLoadsOf(loads, "tsx")).toEqual([
      "import(where);",
      "require(there);",
    ])
    expect(
      hiddenLoadsOf(
        "export const c = () => import(`../../app/state/${name}`)",
        "ts"
      )
    ).toHaveLength(1)
    expect(
      hiddenLoadsOf(
        "// import(where)\n/* require(there) */\nexport const d = async () => [await import(\"../../app/state/state\"), require('./x')]",
        "ts"
      )
    ).toEqual([])
    // 5. ui/parts/panel.tsx imports ./bridge.js, a .js file that re-exports from app/.
    expect(
      notSource([
        "ui/parts/panel.tsx",
        "ui/parts/bridge.js",
        "ui/a.jsx",
        "ui/b.mjs",
        "ui/c.cjs",
        "ui/d.json",
        "version/runner-release.json",
        "shared/e.d.ts",
      ])
    ).toEqual([
      "ui/parts/bridge.js",
      "ui/a.jsx",
      "ui/b.mjs",
      "ui/c.cjs",
      "ui/d.json",
    ])
    // A template file is data; a file of another name in that folder is not, and the index is code like any .ts file.
    expect(
      notSource([
        "templates/files/postgres.json",
        "templates/files/Bad Name.json",
        "templates/notes.md",
        "templates/files/index.ts",
      ])
    ).toEqual(["templates/files/Bad Name.json", "templates/notes.md"])
    expect(
      strayTargets([
        { from: "ui/parts/panel.tsx", to: "ui/parts/bridge.js", kind: "value" },
      ])
    ).toEqual(["ui/parts/panel.tsx -> ui/parts/bridge.js"])
    expect(
      strayTargets([
        {
          from: "ui/parts/panel.tsx",
          to: "../test/support/bridge.ts",
          kind: "value",
        },
      ])
    ).toEqual(["ui/parts/panel.tsx -> ../test/support/bridge.ts"])
    expect(
      strayTargets([
        {
          from: "version/runner-release.ts",
          to: "version/runner-release.json",
          kind: "value",
        },
      ])
    ).toEqual([])
    expect(
      strayTargets([
        { from: "version/version.ts", to: "../package.json", kind: "value" },
      ])
    ).toEqual([])
  })

  test("the ways review R6 found to load code unseen are each caught, and a plain import or require is not", () => {
    const caught = (code: string) => otherLoadersOf(code, "ts").length > 0
    expect(
      caught('const r = require\nexport const x = r("../app/state/steps")')
    ).toBe(true)
    expect(
      caught(
        'import { createRequire } from "node:module"\nexport const x = createRequire(import.meta.url)("../app/state/steps")'
      )
    ).toBe(true)
    expect(
      caught('export const x = import.meta.require("../app/state/steps")')
    ).toBe(true)
    expect(caught('export const w = new Worker("../app/state/steps.ts")')).toBe(
      true
    )
    expect(caught('export const x = eval("1")')).toBe(true)
    expect(caught('export const f = new Function("return 1")')).toBe(true)
    expect(
      caught(
        'import { a } from "./a"\nexport const x = [a, require("./b"), await import("./c")]'
      )
    ).toBe(false)
    // A word in a comment or a type is not a use.
    expect(
      caught(
        "// require is not used here\nexport type Worker = { eval: string }\nexport const x = 1"
      )
    ).toBe(false)
  })

  test("an import that is neither relative, a built-in nor a package of package.json is caught", () => {
    const found = (spec: string): Import => ({
      spec,
      kind: "value",
      dynamic: false,
    })
    const specs = [
      "./x",
      "../y",
      "node:fs",
      "bun",
      "bun:test",
      "ink",
      "react",
      "react/jsx-dev-runtime",
      "zod",
      "@workspace/core",
      "#app/state",
      "src/app/state/state",
      "fs",
      "ai",
      "@workspace/coreish",
      "@workspace",
    ]
    expect(
      foreignOf("ui/parts/panel.tsx", specs.map(found), [
        "@workspace/core",
        "ink",
        "react",
        "zod",
      ])
    ).toEqual(
      [
        "#app/state",
        "src/app/state/state",
        "fs",
        "ai",
        "@workspace/coreish",
        "@workspace",
      ].map((spec) => `ui/parts/panel.tsx: ${spec}`)
    )
  })
})
