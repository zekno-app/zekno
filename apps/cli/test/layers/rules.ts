/**
 * The layering test's tables and its checker (specs/007-code-in-folders;
 * `layers.test.ts` says what is checked and why): `LAYOUT`, the folders of
 * apps/cli/src; `BASE`, the folders rule 3 lets any folder import;
 * `DATA_FILES`, the files of src that are not code; the rules; and the
 * reading of every .ts and .tsx file of apps/cli/src with Bun's own parser.
 * Nothing is run or imported. `layers.test.ts` checks the tree with it, and
 * `layers-checker.test.ts` checks the checker on made-up files.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { basename, dirname, join, relative, resolve, sep } from "node:path"

export const ROOT = resolve(import.meta.dir, "../../../..")
export const SRC = join(ROOT, "apps/cli/src")

/** The packages src may import, by name: those apps/cli/package.json names in `dependencies`. */
export const DEPENDENCIES = Object.keys(
  (
    JSON.parse(readFileSync(join(ROOT, "apps/cli/package.json"), "utf8")) as {
      dependencies?: Record<string, string>
    }
  ).dependencies ?? {}
)

/**
 * Files of data, not code, that src holds or imports, relative to src, each
 * with what imports it. Any other must be .ts or .tsx. Beside the list, one
 * rule (`TEMPLATE_FILE`): every `templates/files/<name>.json` whose `<name>`
 * is a template's name, imported as text by templates/files/index.ts
 * (specs/012-templates, research R1), so a new template needs no line here.
 */
export const DATA_FILES = [
  "version/runner-release.json", // The runner release this zekno carries, imported by version/runner-release.ts.
  "railpack/railpack-release.json", // Railpack's pin (T216), for the strict reader of railpack/release.ts.
  "../package.json", // apps/cli/package.json, whose version version/version.ts builds into zekno.
]

/** A template file: `templates/files/<name>.json`, `<name>` held to a template's name rule. */
export const TEMPLATE_FILE = /^templates\/files\/[a-z][a-z0-9-]{0,31}\.json$/

/** Whether a path, relative to src, is a data file: one `DATA_FILES` names, or a template file. */
export const isDataFile = (path: string): boolean =>
  DATA_FILES.includes(path) || TEMPLATE_FILE.test(path)

/** The folders of apps/cli/src, as plan.md lays them out. A folder added or renamed is a change to the plan and its rules. */
export const LAYOUT = [
  "app",
  "asking",
  "cli",
  "commands",
  "dockerfile",
  "domains",
  "git",
  "ops",
  "pack",
  "profile",
  "project",
  "railpack",
  "secrets",
  "server",
  "settings",
  "shared",
  "templates",
  "ui",
  "version",
]

/** One import of a source file, as written. `value`: it loads code. `type`: it names types only, and TypeScript erases it. */
export type Import = { spec: string; kind: "value" | "type"; dynamic: boolean }

/** The same text with the `type` of each import and export taken off, so that the parser keeps the imports that name only types. */
export const withTypesAsValues = (code: string): string =>
  code
    .replace(/\bimport\s+type\s+/g, "import ")
    .replace(/\bexport\s+type\s+(?=[{*])/g, "export ")
    .replace(/([{,]\s*)type\s+(?=[A-Za-z_$])/g, "$1")

/**
 * The imports of a source text. `scanImports` leaves out what TypeScript
 * erases: `import type`, `export type … from`, and an import whose every name
 * is marked `type`; an import with one value in it stays (the checker's own
 * test below shows it). So what it reports loads code, and what it reports
 * only once the `type` of each import is taken off names types only.
 */
export function importsOf(code: string, loader: "ts" | "tsx"): Import[] {
  const parser = new Bun.Transpiler({ loader })
  const values = parser.scanImports(code)
  const loads = new Set(values.map((found) => found.path))
  const types = parser
    .scanImports(withTypesAsValues(code))
    .filter((found) => !loads.has(found.path))
  return [
    ...values.map((found): Import => ({
      spec: found.path,
      kind: "value",
      dynamic: found.kind === "dynamic-import",
    })),
    ...types.map((found): Import => ({
      spec: found.path,
      kind: "type",
      dynamic: found.kind === "dynamic-import",
    })),
  ]
}

/** An import between two files of src: paths relative to src, `/` between folders. */
export type Edge = { from: string; to: string; kind: "value" | "type" }

/** A file's path relative to src, `/` between folders, or `../…` outside it. */
export const underSrc = (path: string): string =>
  relative(SRC, path).split(sep).join("/")

/** The folder of src a file is in: its first folder, or the file's own name at the root (`main.ts`). */
export const folderOf = (path: string): string => path.split("/")[0]!

/** The file a relative import lands on, as Bun resolves it here (the path as written, or with `.ts`, `.tsx` or `.json`), or none. */
export function landsOn(from: string, spec: string): string | undefined {
  const base = resolve(dirname(from), spec)
  return ["", ".ts", ".tsx", ".json"]
    .map((ending) => base + ending)
    .find((path) => existsSync(path) && statSync(path).isFile())
}

/** Every file of apps/cli/src, relative to src. Finder's own file, which git ignores, is not code. */
export const FILES = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter(
    (path) =>
      statSync(join(SRC, path)).isFile() && basename(path) !== ".DS_Store"
  )
  .map((path) => path.split(sep).join("/"))
  .sort()

/** Every .ts and .tsx file of apps/cli/src. */
export const SOURCES = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((path) => /\.tsx?$/.test(path))
  .map((path) => join(SRC, path))
  .sort()

/** Of `paths` (relative to src), those the parser does not read: neither .ts nor .tsx, nor a data file (`isDataFile`). */
export const notSource = (paths: readonly string[]): string[] =>
  paths.filter((path) => !/\.tsx?$/.test(path) && !isDataFile(path))

/**
 * The `import(…)` and `require(…)` of a source text whose argument is not a
 * plain string: where they lead cannot be read, so no rule could check it.
 * They are looked for in the text Bun's transpiler gives back, without
 * comments and types, so a word in a comment is not one; one in a string
 * would be, and fails the test rather than passing unseen.
 */
export function hiddenLoadsOf(code: string, loader: "ts" | "tsx"): string[] {
  const text = new Bun.Transpiler({ loader }).transformSync(code)
  return [...text.matchAll(/\b(?:import|require)\s*\(/g)]
    .filter(
      (found) =>
        !/^\s*(?:"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')\s*[,)]/.test(
          text.slice(found.index + found[0].length)
        )
    )
    .map((found) => text.slice(found.index).split("\n")[0]!.slice(0, 80))
}

/**
 * Other ways to load code that no rule could follow (review R6): `require`
 * used as a value (`const r = require`), `createRequire`,
 * `import.meta.require`, a `Worker`, `eval` and `new Function`. None is used
 * in src, and none is allowed: each is looked for in the transpiled text, as
 * `hiddenLoadsOf` does.
 */
export const OTHER_LOADERS: readonly RegExp[] = [
  /\brequire\b(?!\s*\()/g,
  /\bcreateRequire\b/g,
  /\bimport\.meta\.require\b/g,
  /\bnew\s+Worker\b/g,
  /\beval\s*\(/g,
  /\bnew\s+Function\b/g,
]
export function otherLoadersOf(code: string, loader: "ts" | "tsx"): string[] {
  const text = new Bun.Transpiler({ loader }).transformSync(code)
  return OTHER_LOADERS.flatMap((pattern) =>
    [...text.matchAll(pattern)].map((found) =>
      text.slice(found.index).split("\n")[0]!.slice(0, 80)
    )
  )
}

/** The package a specifier names, without a subpath: `react/jsx-runtime` is `react`, `@workspace/core/x` is `@workspace/core`. */
export const packageOf = (spec: string): string =>
  spec
    .split("/")
    .slice(0, spec.startsWith("@") ? 2 : 1)
    .join("/")

/** Of a file's imports, those that are neither relative, nor a `node:` or `bun` built-in, nor a package of `dependencies`, as `file: spec`. */
export const foreignOf = (
  file: string,
  imports: readonly Import[],
  dependencies: readonly string[]
): string[] =>
  imports
    .filter(
      ({ spec }) =>
        !spec.startsWith(".") &&
        !spec.startsWith("node:") &&
        spec !== "bun" &&
        !spec.startsWith("bun:") &&
        !dependencies.includes(packageOf(spec))
    )
    .map(({ spec }) => `${file}: ${spec}`)

/**
 * What a source text passes on from other modules, by specifier: each
 * `export … from "…"` (a list, `*` or `* as name`, `type` or not), and each
 * name of an `export { … }` without `from` that one of its imports brought in.
 */
export function reExportsOf(code: string): string[] {
  const passed = [
    ...code.matchAll(
      /\bexport\s+(?:type\s+)?(?:\*(?:\s+as\s+[\w$]+)?|\{[^}]*\})\s*from\s*["']([^"']+)["']/g
    ),
  ].map((found) => found[1]!)
  // The names each import brings in, as this file calls them.
  const brought = new Map<string, string>()
  for (const [, clause, spec] of code.matchAll(
    /\bimport\s+([^"';]*?)\s*from\s*["']([^"']+)["']/g
  )) {
    for (const part of clause!.replace(/^type\s+/, "").split(/[{},]/)) {
      const name = part
        .trim()
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/)
        .pop()!
      if (name !== "" && name !== "*") brought.set(name, spec!)
    }
  }
  for (const [, list] of code.matchAll(
    /\bexport\s+(?:type\s+)?\{([^}]*)\}(?!\s*from)/g
  )) {
    for (const part of list!.split(",")) {
      const spec = brought.get(
        part
          .trim()
          .replace(/^type\s+/, "")
          .split(/\s+as\s+/)[0]!
      )
      if (spec !== undefined) passed.push(spec)
    }
  }
  return passed
}

/** Each file's text and its imports, read once. A `#!` line is not TypeScript, and is left out. */
export const READ = SOURCES.map((file) => {
  const code = readFileSync(file, "utf8").replace(/^#!.*\n/, "")
  return {
    file: underSrc(file),
    code,
    imports: importsOf(code, file.endsWith(".tsx") ? "tsx" : "ts"),
  }
})

/** Every relative import of src, with the file it lands on; and those that land on nothing, which would escape the rules. */
export const EDGES: Edge[] = []
export const UNRESOLVED: string[] = []
for (const { file, imports } of READ) {
  for (const found of imports) {
    if (!found.spec.startsWith(".")) continue
    const target = landsOn(join(SRC, file), found.spec)
    if (target === undefined) UNRESOLVED.push(`${file}: ${found.spec}`)
    else EDGES.push({ from: file, to: underSrc(target), kind: found.kind })
  }
}

/** The folders of rule 3: what the rest is built on. */
export const BASE = [
  "shared",
  "server",
  "project",
  "profile",
  "secrets",
  "settings",
  "templates",
  "version",
  // specs/015-domains-https: its rules, words and routes load no screen.
  "domains",
  // specs/016-build-from-source (contracts/cli.md CL14): readers of files, with no screen.
  "git",
  "pack",
  "dockerfile",
  "railpack",
]

/**
 * Known and allowed, each with its reason:
 *
 * - `main.ts`, the entry point, may import anything: it puts the program
 *   together, and loads the full-screen app (`./app/…`) and the terminal
 *   interface (`./ui/ink/ink`) with `import()`, only once DEV is out of the
 *   environment (rule 5).
 * - `ui/types.ts`, the shapes a Ui draws, may be imported by the folders of
 *   rule 3, as rule 3 itself says: `shared/deploy.ts` names the `Ui` a deploy
 *   is said through, and `version/version.ts` builds the cells of `zekno
 *   version` with `plainCell` and `quiet`.
 */
export const allowed = (edge: Edge): boolean => edge.from === "main.ts"

/**
 * The files of cli/ (plan.md, rule 6): cli.ts, arguments and dispatch, which
 * reaches every command; and context.ts and errors.ts, which every folder may
 * import. A file added to cli/ is held to the rule of the second kind, and
 * changes this list: help.ts and options.ts, split from cli.ts before it grew
 * (specs/015-domains-https, tasks T044).
 */
export const CLI_FILES = [
  "cli/cli.ts",
  "cli/context.ts",
  "cli/errors.ts",
  "cli/help.ts",
  "cli/options.ts",
]

/** A file of cli/ that every folder may import: any but cli/cli.ts. */
export const isSharedCli = (file: string): boolean =>
  folderOf(file) === "cli" && file !== "cli/cli.ts"

/** plan.md's rules 1 to 4 and 6, as written there. Rules 1 to 3 and 6 count every import; rule 4 lets types through. */
export const RULES: { rule: string; breaks(edge: Edge): boolean }[] = [
  {
    rule: "1. Nothing outside app/ imports from app/.",
    breaks: (edge) =>
      folderOf(edge.from) !== "app" && folderOf(edge.to) === "app",
  },
  {
    rule: "2. ops/ imports nothing from ui/, app/, asking/ or commands/.",
    breaks: (edge) =>
      folderOf(edge.from) === "ops" &&
      ["ui", "app", "asking", "commands"].includes(folderOf(edge.to)),
  },
  {
    rule: "3. shared/, server/, project/, profile/, secrets/, settings/, templates/, version/, domains/, git/, pack/, dockerfile/ and railpack/ import nothing from app/, commands/, asking/ or ops/, and from ui/ only ui/types.ts.",
    breaks: (edge) =>
      BASE.includes(folderOf(edge.from)) &&
      (["app", "commands", "asking", "ops"].includes(folderOf(edge.to)) ||
        (folderOf(edge.to) === "ui" && edge.to !== "ui/types.ts")),
  },
  {
    rule: "4. ui/ imports from ops/ only types, and nothing from app/, commands/ or asking/.",
    breaks: (edge) =>
      folderOf(edge.from) === "ui" &&
      ((folderOf(edge.to) === "ops" && edge.kind === "value") ||
        ["app", "commands", "asking"].includes(folderOf(edge.to))),
  },
  {
    rule: "6. cli/cli.ts is imported by main.ts only.",
    breaks: (edge) => edge.to === "cli/cli.ts",
  },
  {
    rule: "6. cli/context.ts and cli/errors.ts import nothing from ops/, commands/, asking/ or app/, and from ui/ only ui/types.ts.",
    breaks: (edge) =>
      isSharedCli(edge.from) &&
      (["ops", "commands", "asking", "app"].includes(folderOf(edge.to)) ||
        (folderOf(edge.to) === "ui" && edge.to !== "ui/types.ts")),
  },
]

/** What a file of cli/ other than cli/cli.ts re-exports from another folder of src (rule 6), as `file: spec`. */
export const passesOn = (file: string, code: string): string[] =>
  isSharedCli(file)
    ? reExportsOf(code)
        .filter(
          (spec) =>
            spec.startsWith(".") &&
            folderOf(underSrc(resolve(dirname(join(SRC, file)), spec))) !==
              "cli"
        )
        .map((spec) => `${file}: ${spec}`)
    : []

/**
 * Imports that land where no rule follows them, as `from -> to`: on a file
 * that is not .ts or .tsx (a .js file beside the code would carry its imports
 * past every rule), or on a file outside src, whose imports are not read; a
 * data file (`isDataFile`) excepted.
 */
export const strayTargets = (edges: readonly Edge[]): string[] =>
  edges
    .filter(
      (edge) =>
        !isDataFile(edge.to) &&
        (edge.to.startsWith("../") || !/\.tsx?$/.test(edge.to))
    )
    .map((edge) => `${edge.from} -> ${edge.to}`)

/**
 * Imports that break a rule today, each named with why it is left as it is.
 * None: a breach found later is listed here with its reason, never let
 * through by loosening a rule.
 */
export const EXCEPTIONS: readonly { from: string; to: string; why: string }[] =
  []
export const excepted = (edge: Edge): boolean =>
  EXCEPTIONS.some(
    (exception) => exception.from === edge.from && exception.to === edge.to
  )

/** The imports of `edges` that break `rule`, as `from -> to (kind)`. */
export const breachesOf = (
  rule: (typeof RULES)[number],
  edges: readonly Edge[]
): string[] =>
  edges
    .filter((edge) => !allowed(edge) && rule.breaks(edge))
    .map((edge) => `${edge.from} -> ${edge.to} (${edge.kind})`)
