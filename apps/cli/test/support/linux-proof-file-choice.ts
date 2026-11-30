/**
 * Check L17's comparison (specs/016-build-from-source, T163; contracts/cli.md
 * CL2 and CL3, "Checked against BuildKit"; quickstart.md US2, GitHub L17):
 * for each `ignore-*` fixture, what BuildKit copied out of it in the stand-in
 * against zekno's pass 1 of the same fixture on this machine, and the stages
 * `--call=targets` lists against those zekno's Dockerfile reader finds.
 *
 * In the stand-in, the check's own two commands of `checks/file-choice.ts`
 * (T019), never the runner's: a `FROM scratch` build that copies the context
 * out with `--output type=local`, then `find` of what it wrote; and
 * `docker buildx build --call=targets`. Here, the same fixture and the same
 * run-time entries written to a temporary folder, then `pack/ignore.ts` and
 * `pack/walk.ts` as a deploy runs them, and `dockerfile/instructions.ts`.
 *
 * zekno agrees with BuildKit when every entry it sends was copied, but the
 * Dockerfile and the ignore file in use, which it always sends, and every
 * entry BuildKit copied that zekno does not send is left out by one of
 * zekno's own rules (a link, a secret-looking file, `.git`, zekno's folder),
 * never by the ignore file. A fixture whose ignore file holds a pattern zekno
 * cannot reproduce is refused by zekno (`IgnoreStop`), never guessed.
 */
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import {
  buildxVersionOf,
  firstError,
  type InStandIn,
  newRunToken,
  rb7Command,
  rb7Env,
  refOf,
} from "../../../runner/test/support/linux-server/build-runs/rb7"
import {
  COPY_OUT,
  COPY_OUT_DOCKERFILE,
  copiedList,
  copyOutArgs,
  type FileChoiceMade,
  FIXTURES,
  fixtureFiles,
  fixtureNames,
  HOME,
  listArgs,
  ROOT,
  RUN_TIME,
  targetsArgs,
  targetsOf,
  writeScript,
} from "../../../runner/test/support/linux-server/checks/file-choice"
import { firstLine } from "../../../runner/test/support/linux-server/host/host-lists"
import { must } from "../../../runner/test/support/real-build-calls"
import { readDockerfile } from "../../src/dockerfile/instructions"
import { IgnoreStop, readIgnoreFile } from "../../src/pack/ignore"
import { type LeftOut, walkFolder } from "../../src/pack/walk"

const MINUTE = 60_000
const BUILD_SECONDS = 300
const DOCKERFILE = "Dockerfile"

/** One entry BuildKit copied out: its path, and a link's target. */
export type Entry = {
  readonly path: string
  readonly kind: "file" | "folder" | "link" | "other"
  readonly target?: string
}

const byPath = (a: Entry, b: Entry) =>
  a.path < b.path ? -1 : a.path > b.path ? 1 : 0

/** The entries `listArgs` printed, one `%y<TAB>%P<TAB>%l` a line, sorted by path. */
export function entriesOf(stdout: string): Entry[] {
  const entries: Entry[] = []
  for (const line of stdout.split("\n")) {
    if (line === "") continue
    const [type = "", path = "", target = ""] = line.split("\t")
    entries.push(
      type === "f"
        ? { path, kind: "file" }
        : type === "d"
          ? { path, kind: "folder" }
          : type === "l"
            ? { path, kind: "link", target }
            : { path, kind: "other" }
    )
  }
  return entries.sort(byPath)
}

/** An entry as `copiedList` words it, read back (`a/`, `a -> b`, `a`), for a record line kept from an earlier run. */
export function entryOfWords(words: string): Entry {
  const link = words.indexOf(" -> ")
  if (link > 0)
    return {
      path: words.slice(0, link),
      kind: "link",
      target: words.slice(link + 4),
    }
  if (words.endsWith("/")) return { path: words.slice(0, -1), kind: "folder" }
  return { path: words, kind: "file" }
}

export type ZeknoSent = {
  readonly kind: "sent"
  /** The names pass 1 sends, a folder's with its `/`. */
  readonly sent: readonly string[]
  readonly leftOut: readonly LeftOut[]
  /** The Dockerfile and the ignore file in use: always sent. */
  readonly always: readonly string[]
}

export type ZeknoChoice =
  ZeknoSent | { readonly kind: "refused"; readonly why: string }

/** zekno's pass 1 of `folder` for a build with its `Dockerfile`, or why it refused the ignore file. */
export function zeknoChoice(folder: string, zeknoHome: string): ZeknoChoice {
  let ignore
  try {
    ignore = readIgnoreFile(folder, {
      builder: "dockerfile",
      dockerfile: DOCKERFILE,
    })
  } catch (error) {
    if (!(error instanceof IgnoreStop)) throw error
    const { line } = error
    return {
      kind: "refused",
      why: `${line.id} ${line.why} in ${line.file}${line.at === null ? "" : ` at line ${line.at}`}`,
    }
  }
  const walk = walkFolder(folder, {
    dockerfile: DOCKERFILE,
    ignore,
    include: [],
    agreed: () => false,
    zeknoHome,
    // The check's fixtures hold no settings file or zekno.json: Docker's rule alone is compared.
    own: [],
  })
  return {
    kind: "sent",
    sent: walk.entries.map((entry) => entry.name),
    leftOut: walk.leftOut,
    always: [
      DOCKERFILE,
      ...(walk.ignoreFile === null ? [] : [walk.ignoreFile]),
    ],
  }
}

/** What differs between what BuildKit copied and what zekno sends, one line a difference; empty when they agree. */
export function choiceDiff(
  copied: readonly Entry[],
  zekno: ZeknoSent
): string[] {
  const nameOf = (entry: Entry) =>
    entry.kind === "folder" ? `${entry.path}/` : entry.path
  const copiedNames = new Set(copied.map(nameOf))
  const sent = new Set(zekno.sent)
  const own = zekno.leftOut.filter((entry) => entry.rule !== "ignore_file")
  const ownRule = (path: string) =>
    own.find(
      (entry) => path === entry.path || path.startsWith(`${entry.path}/`)
    )
  const differences: string[] = []
  for (const name of zekno.sent)
    if (!copiedNames.has(name) && !zekno.always.includes(name))
      differences.push(`zekno sends ${name}, which BuildKit did not copy`)
  for (const entry of copied) {
    const name = nameOf(entry)
    if (sent.has(name) || ownRule(entry.path) !== undefined) continue
    const left = zekno.leftOut.find((each) => each.path === entry.path)
    differences.push(
      `BuildKit copied ${name}, which zekno ${left === undefined ? "does not send" : `leaves out by ${left.rule}`}`
    )
  }
  return differences
}

/** The stages zekno's reader finds in a Dockerfile, worded as `targetsOf` words BuildKit's. */
export function zeknoStages(bytes: Uint8Array): string[] {
  const { stages } = readDockerfile(bytes, DOCKERFILE)
  return stages.map(
    (stage, at) =>
      `${stage.name ?? "(unnamed)"} from ${stage.base}${at === stages.length - 1 ? " (default)" : ""}`
  )
}

/** Writes the fixture `name` and the run-time entries into `into` on this machine, as `writeScript` writes them in the stand-in. */
export function writeFixture(
  name: string,
  into: string,
  fixtures: string = FIXTURES
): void {
  for (const entry of [...fixtureFiles(join(fixtures, name)), ...RUN_TIME]) {
    const path = join(into, entry.path)
    const kind = "kind" in entry ? entry.kind : "file"
    if (kind === "folder") {
      mkdirSync(path, { recursive: true })
      continue
    }
    mkdirSync(dirname(path), { recursive: true })
    if (kind === "link" && "target" in entry) symlinkSync(entry.target, path)
    else if ("data" in entry) writeFileSync(path, entry.data)
  }
}

/** What BuildKit did with one fixture in the stand-in: what it copied and the stages it lists, or why it could not. */
export type BuildKitSeen = {
  readonly name: string
  readonly copied:
    { readonly entries: Entry[]; readonly words: string[] } | string
  readonly stages: readonly string[] | string
}

/** One fixture in the stand-in: written, copied out and listed; and its stages. */
async function observeOne(
  run: InStandIn,
  env: Record<string, string>,
  name: string,
  made: FileChoiceMade,
  fixtures: string
): Promise<BuildKitSeen> {
  const context = `${ROOT}/ctx/${name}`
  const out = `${ROOT}/out/${name}`
  const metadata = `${ROOT}/meta/${name}.json`
  const files = [...fixtureFiles(join(fixtures, name)), ...RUN_TIME]
  await must(run, ["sh", "-c", writeScript(context, files)])
  const timed = { timeoutMs: BUILD_SECONDS * 1000 + MINUTE }
  const build = (args: string[]) =>
    run(rb7Command(args, env, { timeoutSeconds: BUILD_SECONDS }), timed)
  const copiedOut = await build(copyOutArgs({ context, out, metadata }))
  const meta = await run(["cat", metadata])
  if (meta.code === 0) {
    try {
      made.refs.push(refOf(JSON.parse(meta.stdout) as Record<string, unknown>))
    } catch {
      // A meta.json that is not JSON names no record; the check's folder goes all the same.
    }
  }
  let copied: BuildKitSeen["copied"] = `not copied: ${firstError(copiedOut)}`
  if (copiedOut.code === 0) {
    const listed = (await must(run, listArgs(out))).stdout
    copied = { entries: entriesOf(listed), words: copiedList(listed) }
  }
  const called = await build(targetsArgs(context))
  const listedStages = targetsOf(called.stdout)
  return {
    name,
    copied,
    stages:
      called.code !== 0
        ? `--call=targets failed: ${firstError(called)}`
        : (listedStages ??
          `--call=targets printed ${firstLine(called) || "nothing"}`),
  }
}

/** Each `ignore-*` fixture in the stand-in, with the buildx that copied it; the records its builds left go in `made`. */
export async function observeBuildKit(
  run: InStandIn,
  made: FileChoiceMade,
  fixtures: string = FIXTURES
): Promise<{ buildx: string; seen: BuildKitSeen[] }> {
  const env = rb7Env({ home: HOME, run: newRunToken() })
  await must(run, ["rm", "-rf", ROOT])
  await must(run, ["mkdir", "-p", HOME, `${ROOT}/meta`])
  const version = await run(rb7Command(["docker", "buildx", "version"], env))
  if (version.code !== 0)
    throw new Error(`the stand-in has no buildx: ${firstLine(version)}`)
  const copyOut = [{ path: "Dockerfile", data: COPY_OUT_DOCKERFILE }]
  await must(run, ["sh", "-c", writeScript(COPY_OUT, copyOut)])
  const seen: BuildKitSeen[] = []
  for (const name of fixtureNames(fixtures))
    seen.push(await observeOne(run, env, name, made, fixtures))
  return { buildx: buildxVersionOf(version.stdout) ?? firstLine(version), seen }
}

/** One fixture compared: the differences (none when zekno agrees or refuses), and what the record line says of it. */
export type Compared = {
  readonly name: string
  readonly refused: boolean
  readonly differences: readonly string[]
  readonly words: string
}

/** BuildKit's view of a fixture against zekno's pass 1 and reader, the fixture written in a temporary folder here. */
export function compareFixture(
  seen: BuildKitSeen,
  fixtures: string = FIXTURES
): Compared {
  const root = mkdtempSync(join(tmpdir(), "zekno-l17-"))
  try {
    const folder = join(root, "context")
    writeFixture(seen.name, folder, fixtures)
    const choice = zeknoChoice(folder, join(root, "zekno-home"))
    const stages = zeknoStages(readFileSync(join(folder, DOCKERFILE)))
    const differences: string[] = []
    if (typeof seen.copied === "string")
      differences.push(`BuildKit ${seen.copied}`)
    else if (choice.kind === "sent")
      differences.push(...choiceDiff(seen.copied.entries, choice))
    if (typeof seen.stages === "string") differences.push(seen.stages)
    else if (seen.stages.join(" | ") !== stages.join(" | "))
      differences.push(`zekno reads the stages ${stages.join(", ")}`)
    const copiedWords =
      typeof seen.copied === "string"
        ? seen.copied
        : `copied ${seen.copied.words.length} (${seen.copied.words.join(", ")})`
    const stageWords =
      typeof seen.stages === "string"
        ? seen.stages
        : `stages ${seen.stages.join(", ")}`
    const verdict =
      choice.kind === "refused"
        ? `zekno refuses its ignore file (${choice.why})`
        : differences.length === 0
          ? "zekno sends the same and reads the same stages"
          : `zekno differs: ${differences.join("; ")}`
    return {
      name: seen.name,
      refused: choice.kind === "refused",
      differences,
      words: `${seen.name}: ${copiedWords}; ${stageWords}; ${verdict}`,
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}
