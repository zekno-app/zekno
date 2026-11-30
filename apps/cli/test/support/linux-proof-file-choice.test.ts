/**
 * Check L17's comparison (linux-proof-file-choice.ts; T163), with no Docker:
 * zekno's pass 1 and Dockerfile reader against what BuildKit copied and
 * listed on GitHub on 2026-11-28 (results/phase-0-github.md, the record of
 * the floor on containerd), each fixture written in a temporary folder; a
 * difference either way found; and the commands it runs in the stand-in,
 * answered by a stand-in for `inStandIn`.
 */
import { describe, expect, test } from "bun:test"
import {
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  statSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { InStandIn } from "../../../runner/test/support/linux-server/build-runs/rb7"
import {
  type FileChoiceMade,
  fixtureNames,
  HOME,
  ROOT,
} from "../../../runner/test/support/linux-server/checks/file-choice"
import {
  type BuildKitSeen,
  choiceDiff,
  compareFixture,
  entriesOf,
  entryOfWords,
  observeBuildKit,
  writeFixture,
  zeknoChoice,
  zeknoStages,
} from "./linux-proof-file-choice"

const RESULTS = join(
  import.meta.dir,
  "../../../../specs/016-build-from-source/results/phase-0-github.md"
)
const RECORD = "GitHub ubuntu-24.04, x86-64, 2026-11-28: L17 floor containerd: "

/** What BuildKit copied and listed of each fixture, read back from the record line. */
function recorded(): Map<string, BuildKitSeen> {
  const line = readFileSync(RESULTS, "utf8")
    .split("\n")
    .find((each) => each.startsWith(RECORD))
  if (line === undefined) throw new Error("the record of L17 is not there")
  const seen = new Map<string, BuildKitSeen>()
  for (const part of line.slice(RECORD.length).split(" | ").slice(1)) {
    const found =
      /^(ignore-[a-z0-9-]+): copied \d+ \((.*)\); stages (.*)$/.exec(part)
    if (!found) throw new Error(`the record's part ${part} is not read`)
    const [, name, copied, stages] = found as unknown as [
      string,
      string,
      string,
      string,
    ]
    const words = copied.split(", ")
    seen.set(name, {
      name,
      copied: { entries: words.map(entryOfWords), words },
      stages: stages.split(", "),
    })
  }
  return seen
}

describe("zekno against BuildKit's record of 2026-11-28", () => {
  const record = recorded()

  test("the record holds every ignore-* fixture", () => {
    expect([...record.keys()]).toEqual(fixtureNames())
  })

  test("pass 1 sends what BuildKit copied, but the links it leaves out and the files it always sends; ignore-class's character class is refused, never guessed", () => {
    const compared = fixtureNames().map((name) =>
      compareFixture(record.get(name)!)
    )
    for (const each of compared)
      expect({ name: each.name, differences: each.differences }).toEqual({
        name: each.name,
        differences: [],
      })
    expect(
      compared.filter((each) => each.refused).map((each) => each.name)
    ).toEqual(["ignore-class"])
    expect(compared[0]!.words).toEndWith(
      "; zekno sends the same and reads the same stages"
    )
    expect(compared[1]!.words).toEndWith(
      "; zekno refuses its ignore file (ignore_pattern class in .dockerignore at line 3)"
    )
  })

  test("a difference either way is found: a file zekno sends that BuildKit did not copy, one the ignore file left out that BuildKit copied, another stage", () => {
    const basics = record.get("ignore-basics")!
    if (typeof basics.copied === "string") throw new Error("not copied")
    const entries = basics.copied.entries
    const fewer = entries.filter((entry) => entry.path !== "app.txt")
    const more = [...entries, { path: "notes.txt", kind: "file" as const }]
    const folder = mkdtempSync(join(tmpdir(), "zekno-l17-test-"))
    try {
      writeFixture("ignore-basics", join(folder, "context"))
      const choice = zeknoChoice(join(folder, "context"), join(folder, "home"))
      if (choice.kind !== "sent") throw new Error("refused")
      expect(choiceDiff(fewer, choice)).toEqual([
        "zekno sends app.txt, which BuildKit did not copy",
      ])
      expect(choiceDiff(more, choice)).toEqual([
        "BuildKit copied notes.txt, which zekno leaves out by ignore_file",
      ])
      // The Dockerfile and the ignore file are always sent: BuildKit may leave them out.
      const without = entries.filter(
        (entry) => entry.path !== "Dockerfile" && entry.path !== ".dockerignore"
      )
      expect(choiceDiff(without, choice)).toEqual([])
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
    const other = compareFixture({
      ...basics,
      stages: ["base from scratch (default)"],
    })
    expect(other.differences).toEqual([
      "zekno reads the stages base from ${BASE}, assets from base, (unnamed) from scratch, final from assets (default)",
    ])
    const failed = compareFixture({ ...basics, copied: "not copied: no space" })
    expect(failed.differences).toEqual(["BuildKit not copied: no space"])
  })
})

describe("reading and writing", () => {
  test("find's lines and copiedList's words read back into the same entries", () => {
    expect(
      entriesOf(
        "f\tlib/util.txt\t\nd\tlib\t\nl\tdockerfile-link\tDockerfile\np\tfifo\t\n"
      )
    ).toEqual([
      { path: "dockerfile-link", kind: "link", target: "Dockerfile" },
      { path: "fifo", kind: "other" },
      { path: "lib", kind: "folder" },
      { path: "lib/util.txt", kind: "file" },
    ])
    expect(
      ["lib/", "dockerfile-link -> Dockerfile", "#kept.txt"].map(entryOfWords)
    ).toEqual([
      { path: "lib", kind: "folder" },
      { path: "dockerfile-link", kind: "link", target: "Dockerfile" },
      { path: "#kept.txt", kind: "file" },
    ])
  })

  test("the stages as targetsOf words them: the AS name lowered, the base as written, the last the default", () => {
    const text =
      "FROM scratch AS Base-Stage\nFROM base-stage as second\nFROM second\n"
    expect(zeknoStages(new TextEncoder().encode(text))).toEqual([
      "base-stage from scratch",
      "second from base-stage",
      "(unnamed) from second (default)",
    ])
  })

  test("a fixture is written with the run-time names, a link and an empty folder", () => {
    const folder = mkdtempSync(join(tmpdir(), "zekno-l17-test-"))
    try {
      writeFixture("ignore-depth", folder)
      expect(readlinkSync(join(folder, "dockerfile-link"))).toBe("Dockerfile")
      expect(statSync(join(folder, "empty")).isDirectory()).toBe(true)
      expect(
        readFileSync(join(folder, "node_modules/pkg/index.js"), "utf8")
      ).toBe("run time: node_modules/pkg/index.js\n")
      expect(statSync(join(folder, ".dockerignore")).isFile()).toBe(true)
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  })
})

describe("in the stand-in, answered by a stand-in", () => {
  /** `inStandIn` answering from `script`, every call kept. */
  function fakeRun(
    script: (
      args: readonly string[]
    ) => { code?: number; stdout?: string; stderr?: string } | undefined
  ) {
    const calls: string[][] = []
    const run: InStandIn = async (args) => {
      calls.push([...args])
      const answer = script(args) ?? {}
      return {
        code: answer.code ?? 0,
        stdout: answer.stdout ?? "",
        stderr: answer.stderr ?? "",
      }
    }
    return { run, calls }
  }

  test("each fixture copied out, listed and its stages called, on the check's own BUILDX_CONFIG; its records kept for the removal", async () => {
    const { run, calls } = fakeRun((args) => {
      if (args.includes("version"))
        return { stdout: "github.com/docker/buildx v0.34.1 abc\n" }
      if (args[0] === "cat")
        return {
          stdout: JSON.stringify({
            "buildx.build.ref": "default/default/abcdefghij123",
          }),
        }
      if (args[0] === "find") return { stdout: "f\tapp.txt\t\nd\tempty\t\n" }
      if (args.includes("--call=targets,format=json"))
        return {
          stdout:
            '{"targets":[{"name":"one","base":"scratch","default":true}]}',
        }
      return undefined
    })
    const made: FileChoiceMade = { refs: [] }
    const { buildx, seen } = await observeBuildKit(run, made)
    expect(buildx).toBe("0.34.1")
    expect(seen.map((each) => each.name)).toEqual(fixtureNames())
    expect(seen[0]).toEqual({
      name: "ignore-basics",
      copied: {
        entries: [
          { path: "app.txt", kind: "file" },
          { path: "empty", kind: "folder" },
        ],
        words: ["app.txt", "empty/"],
      },
      stages: ["one from scratch (default)"],
    })
    expect(made.refs).toEqual(fixtureNames().map(() => "abcdefghij123"))
    expect(calls[0]).toEqual(["rm", "-rf", ROOT])
    for (const args of calls.filter((each) => each.includes("buildx")))
      expect(args).toContain(`BUILDX_CONFIG=${HOME}/buildx`)
  })

  test("a failed copy or call is said for its fixture; a stand-in with no buildx throws", async () => {
    const failing = fakeRun((args) => {
      if (args.includes("version"))
        return { stdout: "github.com/docker/buildx v0.39.1 x\n" }
      if (args.includes("--call=targets,format=json"))
        return { code: 1, stderr: "ERROR: unknown flag: --call\n" }
      if (args.some((arg) => arg.startsWith("type=local")))
        return { code: 1, stderr: "ERROR: failed to solve: no space\n" }
      return undefined
    })
    const { seen } = await observeBuildKit(failing.run, { refs: [] })
    expect(seen[0]!.copied).toBe("not copied: failed to solve: no space")
    expect(seen[0]!.stages).toBe("--call=targets failed: unknown flag: --call")
    const none = fakeRun((args) =>
      args.includes("version")
        ? { code: 1, stderr: "docker: 'buildx' is not a docker command.\n" }
        : undefined
    )
    await expect(observeBuildKit(none.run, { refs: [] })).rejects.toThrow(
      "the stand-in has no buildx"
    )
  })
})
