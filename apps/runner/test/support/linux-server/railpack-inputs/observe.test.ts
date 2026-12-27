/**
 * `observe.ts` (specs/016-build-from-source, T220): each of R4, R7 to R10
 * run against a stand-in function that plays the stand-in and a frontend
 * whose behaviour the test chooses: it gives each build secret to the step
 * as an environment variable, ignores plain build arguments, keys each
 * cache folder by `cache-key`, runs the build step again only when its code
 * or `secrets-hash` changed or the build is fresh, and has no network with
 * `--network none`. This shows the checks read and say what happened; it
 * says nothing of what Railpack's frontend does, which only the stand-in
 * shows. Nothing here runs Docker or Railpack.
 */
import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"

import { committedPin } from "../../../../../cli/test/support/railpack/kept-program"
import type { InStandIn } from "../build-runs/rb7"
import { WRITE_SCRIPT } from "../build-runs/stand-in-files"
import type { Answer, RunOptions } from "../host/host-docker"
import { saltedHash } from "./inputs-app"
import {
  observeR10,
  observeR4,
  observeR7,
  observeR8,
  observeR9,
  type Values,
} from "./observe"
import {
  LIST_SCRIPT,
  PLAN_SCRIPT,
  RUN_SCRIPT,
  UNPACK_SCRIPT,
} from "./prepare-vars"
import { IMAGE_FILE_SCRIPT, SAVED_SEARCH_SCRIPT, WORK_SCRIPT } from "./rb8"
import { newMade, type World } from "./world"

const PLAN = readFileSync(
  `${import.meta.dir}/../fixtures/node-railpack/plan.macos.json`,
  "utf8"
)
const values: Values = {
  given: "zekno-r7-prepare-00000000000000000000000000000001",
  r7: "zekno-r7-build-00000000000000000000000000000002",
  r8: [
    "zekno-r8-one-00000000000000000000000000000003",
    "zekno-r8-two-00000000000000000000000000000004",
    "zekno-r8-three-00000000000000000000000000000005",
  ],
  standIn: "zekno-r10-stand-in-00000000000000000000000000000006",
  secret: "zekno-r10-secret-00000000000000000000000000000007",
}
const ALL = [
  values.given,
  values.r7,
  ...values.r8,
  values.standIn,
  values.secret,
]

const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes)

/** The files of a tar packOf wrote, by name. */
function untar(tar: Uint8Array): Record<string, string> {
  const files: Record<string, string> = {}
  for (let at = 0; at + 512 <= tar.length;) {
    const name = decode(tar.subarray(at, at + 100)).replace(/\0.*$/s, "")
    if (name === "") break
    const size = parseInt(decode(tar.subarray(at + 124, at + 135)), 8)
    files[name] = decode(tar.subarray(at + 512, at + 512 + size))
    at += 512 + Math.ceil(size / 512) * 512
  }
  return files
}

/** The stand-in and a frontend that behaves as the header says. */
function simulated() {
  const works = new Map<string, Record<string, string>>()
  const waiting = new Map<string, string>()
  const caches = new Map<string, string[]>()
  const steps = new Map<string, string>()
  const images = new Map<string, string>()
  const ok = (stdout = ""): Answer => ({ code: 0, stdout, stderr: "" })

  function build(
    words: readonly string[],
    files: readonly string[],
    script?: string
  ): Answer {
    const after = (flag: string) => words[words.indexOf(flag) + 1]!
    const arg = (prefix: string) =>
      words.find((word) => word.startsWith(prefix))?.slice(prefix.length)
    const work = after("--metadata-file").replace(/\/meta\.json$/, "")
    const config = JSON.parse(works.get(work)!["code/zekno-check.json"]!)
    const given = new Map<string, string>()
    words.forEach((word, at) => {
      if (words[at - 1] !== "--secret") return
      const [, name, variable] = /^id=([A-Z_]+),env=(\S+)$/.exec(word)!
      const index = new RegExp(`"${variable}=\\$v(\\d+)"`).exec(script ?? "")
      given.set(name!, waiting.get(files[Number(index![1])]!)!)
    })
    const key = `${works.get(work)!["code/zekno-check.json"]}|${arg("secrets-hash=")}`
    const fresh = words.includes("--no-cache")
    const tag = after("--tag")
    let ran = false
    if (fresh || !steps.has(key)) {
      ran = true
      const seen: Record<string, unknown> = { token: config.token, reads: {} }
      for (const name of config.reads ?? []) {
        const value = given.get(name)
        ;(seen.reads as Record<string, unknown>)[name] = {
          env: value === undefined ? null : saltedHash(config.salt, value),
          file: null,
        }
      }
      if (config.cache !== undefined) {
        const folder = caches.get(arg("cache-key=")!) ?? []
        seen.cache = [...folder].sort()
        caches.set(arg("cache-key=")!, [...folder, config.cache])
      }
      if (config.probe !== undefined)
        seen.network =
          after("--network") === "none" ? "not reached (EAI_AGAIN)" : "reached"
      steps.set(key, JSON.stringify(seen))
    }
    images.set(tag, steps.get(key)!)
    const log = Buffer.from(`zekno-check-seen ${steps.get(key)}\n`).toString(
      "base64"
    )
    const status = {
      vertexes: [
        {
          digest: "a",
          name: "[internal] load build definition",
          started: "t",
          completed: "t",
        },
        {
          digest: "b",
          name: "npm run build",
          cached: !ran,
          started: "t",
          completed: "t",
        },
      ],
      ...(ran ? { logs: [{ vertex: "b", data: log }] } : {}),
    }
    return { code: 0, stdout: "", stderr: `${JSON.stringify(status)}\n` }
  }

  const calls: string[][] = []
  const run: InStandIn = async (
    args: readonly string[],
    options?: RunOptions
  ) => {
    calls.push([...args])
    const input = options?.stdin
    const script = args[0] === "sh" ? args[2] : undefined
    if (script === LIST_SCRIPT || script === UNPACK_SCRIPT) return ok()
    if (script === RUN_SCRIPT) return ok("planned")
    if (script === PLAN_SCRIPT) return ok(PLAN)
    if (script === WORK_SCRIPT && input && "file" in input) {
      works.set(args[4]!, untar(new Uint8Array(readFileSync(input.file))))
      return ok()
    }
    if (script === WRITE_SCRIPT && input && "text" in input) {
      waiting.set(args[4]!, input.text)
      return ok()
    }
    if (script === IMAGE_FILE_SCRIPT) {
      const seen = images.get(args[4]!)
      return seen ? ok(`${seen}\n`) : { code: 2, stdout: "", stderr: "" }
    }
    if (script === SAVED_SEARCH_SCRIPT && input && "text" in input)
      return ok("none\n".repeat(input.text.split("\n").filter(Boolean).length))
    if (args[0] === "/usr/bin/timeout") return build(args, [])
    if (script?.startsWith("set -eu\nv0="))
      return build(
        [...script.matchAll(/'([^']*)'/g)].map((match) => match[1]!),
        args.slice(4),
        script
      )
    if (args[0] === "cat")
      return ok('{"buildx.build.ref":"default/default/r1abcdefghij"}')
    return ok(args[1] === "history" ? "{}" : "[]")
  }
  const world: World = {
    run,
    pin: committedPin(),
    system: "linux-x64",
    program: new Uint8Array([0]),
    frontend: `${committedPin().frontend.tag}@${committedPin().frontend.digest}`,
    policyReset: true,
    buildx: "buildx 0.34.1",
    token: "0123456789abcdef0123456789abcdef",
    cacheBefore: [],
    imagesBefore: [],
    plans: new Map(),
  }
  return { world, calls }
}

/** No line holds a value the run made. */
function expectNoValue(lines: readonly string[]) {
  for (const line of lines)
    for (const value of ALL) expect(line.includes(value)).toBe(false)
}

describe("each check against a frontend the test plays", () => {
  test("R4: the network-default build, the fresh one and --network none, with what the build step reached", async () => {
    const { world } = simulated()
    const lines = await observeR4(world, newMade())
    expect(lines).toHaveLength(4)
    expect(lines[0]).toStartWith(
      "Railpack 0.44.0 (linux-x64) made the plan of a Node app with a build step, run as CL10 runs it: exit 0 in"
    )
    expect(lines[1]).toContain("network default: built in")
    expect(lines[1]).toContain(
      "the build step ran: yes; its connection to github.com:443: reached"
    )
    expect(lines[2]).toContain("fresh (--no-cache --pull): built in")
    expect(lines[2]).toContain("2 vertexes, 0 cached")
    expect(lines[3]).toContain(
      "its connection to github.com:443: not reached (EAI_AGAIN)"
    )
    expectNoValue(lines)
  })

  test("R7: the two plans, and what the step read in each of the three forms", async () => {
    const { world } = simulated()
    const lines = await observeR7(world, newMade(), values)
    expect(lines[0]).toContain("the two plans are the same bytes")
    expect(lines[1]).toBe(
      "the plan made with it holds the name nowhere, and the value given nowhere"
    )
    expect(lines.slice(2).map((line) => line.split(": built in")[0])).toEqual([
      "from the plan made with it, as a build secret (--secret id=API_URL,env=ZEKNO_BUILD_VAR_0)",
      "from the plan made without it, as a build secret",
      "from the plan made without it, as --build-arg API_URL=<the value>",
    ])
    expect(lines[2]).toEndWith(
      "the build step read API_URL from its environment: the value given to the build; from /run/secrets/API_URL: nothing"
    )
    expect(lines[4]).toEndWith(
      "the build step read API_URL from its environment: nothing; from /run/secrets/API_URL: nothing"
    )
    expectNoValue(lines)
  })

  test("R8: the step runs again when the secrets-hash changes, and not when only the value does", async () => {
    const { world } = simulated()
    const lines = await observeR8(world, newMade(), values)
    expect(lines).toHaveLength(4)
    expect(lines[1]).toContain(
      "the build step ran: yes; the image holds what it read: API_URL from its environment: value 1"
    )
    expect(lines[2]).toContain(
      "the build step ran: yes; the image holds what it read: API_URL from its environment: value 2"
    )
    expect(lines[3]).toStartWith(
      "value 3, the secrets-hash left at value 2's: built in"
    )
    expect(lines[3]).toContain(
      "the build step ran: no; the image holds what it read: API_URL from its environment: value 2"
    )
    expectNoValue(lines)
  })

  test("R9: each app's cache folder by its cache-key, and the same key's folder read again", async () => {
    const { world } = simulated()
    const lines = await observeR9(world, newMade())
    expect(lines[0]).toEndWith("(the plan's cache node-modules): nothing")
    expect(lines[1]).toStartWith(
      "check-rp-cache-b (cache-key=zekno-check-rp-cache-b_), its build: built in"
    )
    expect(lines[1]).toEndWith("(the plan's cache node-modules): nothing")
    expect(lines[2]).toEndWith(
      "(the plan's cache node-modules): the mark of check-rp-cache-a's first build"
    )
    expect(lines[3]).toBe(
      "check-rp-cache-b read check-rp-cache-a's cache folder: no; check-rp-cache-a's later build read its own: yes"
    )
  })

  test("R10: the secret as a build secret, and each value searched in the image, its history, its metadata and the output", async () => {
    const { world, calls } = simulated()
    const lines = await observeR10(world, newMade(), values)
    expect(lines[1]).toContain(
      "the build step read CHECK_TOKEN from its environment: the value given to the build; from /run/secrets/CHECK_TOKEN: nothing"
    )
    expect(lines.slice(2).map((line) => line.split(":")[0])).toEqual([
      "the value",
      "the value's SHA-256",
      "the stand-in",
      "the stand-in's SHA-256",
      "the secrets-hash given",
    ])
    for (const line of lines.slice(2))
      expect(line.split(": ")[1]).toBe(
        "in the image's files and config (docker image save) not found, its history not found, docker image inspect not found, meta.json not found, the build's output not found"
      )
    // The secret's value reached the stand-in only on standard input.
    expect(
      calls.some((call) => call.some((arg) => arg.includes(values.secret)))
    ).toBe(false)
    expectNoValue(lines)
  })
})
