/**
 * What stays, and what the builder is given (specs/016-build-from-source,
 * T100; contracts/runner.md, "Tests" ninth and tenth bullets, RB4, RB7;
 * SC-007, SC-008; FR-031, FR-033; quickstart.md US4), against the real
 * runner program and the stand-in for Docker:
 *
 * - a piece changed on disk after K14d: the client is stopped before any
 *   byte of it reaches the builder;
 * - a marker in a source file, printed by a step, is in no file under
 *   `<home>`, and nothing is left in the work folders;
 * - the argument list and the environment the builder got are RB7's, and
 *   nothing RB7 never passes.
 *
 * What is signed is `build-signed.test.ts`'s.
 */
import { describe, expect, test } from "bun:test"
import { builtImageName, LIMITS } from "@workspace/core"
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { basename, join } from "node:path"

import { strayTags } from "../support/docker/model"
import {
  APP,
  buildingFolder,
  ready,
  stage,
  stateOf,
} from "../support/build-checks"
import { file, project } from "../support/code-packs"
import { deployV2 } from "../support/deploy-v2"
import { filesUnder } from "../support/helpers"
import {
  filesHolding,
  inputOf,
  newMarker,
  oneByteChanged,
  printedStep,
  signedBuild,
  signedDocker,
  timedPrefixAt,
} from "../support/signed-builds"

describe("the second pass (RB7, standard input)", () => {
  test("a piece changed on disk after K14d: the client gets only bytes of the pieces before it, is stopped, and the build fails as step_failed; nothing is started", async () => {
    const w = await ready()
    const signed = await signedBuild(w, [
      ...project(),
      file("zeros.bin", new Uint8Array(LIMITS.chunkBytes)),
      file("zz.txt", "after the first piece\n"),
    ])
    expect(signed.pieces).toHaveLength(2)
    stage(w, signed.envelope, 1, signed.pieces)
    const apps = filesUnder(join(w.home, "apps"))
    const docker = signedDocker(w.home, w.docker.path)
    // The first `image inspect` is the look for a leftover under the tag: after K14d and K17, before the client starts.
    docker.hold("image inspect")
    const answer = deployV2(
      { home: w.home, docker },
      inputOf(w, signed.envelope, signed.records),
      { env: { ZEKNO_RUNNER_UNPACKED: w.unpacked } }
    )
    const second = join(buildingFolder(w), signed.pieces[1]!.fingerprint)
    let from: number
    try {
      for (let waited = 0; !docker.held(); waited += 20) {
        if (waited > 30_000)
          throw new Error("the look for a leftover never came")
        await Bun.sleep(20)
      }
      writeFileSync(second, oneByteChanged(readFileSync(second), 7))
      from = Math.floor(Date.now() / 1000)
    } finally {
      docker.go()
    }
    const { result, events } = await answer
    const to = Math.ceil(Date.now() / 1000)

    expect(result).toEqual({
      outcome: "build_failed",
      app: APP,
      sequence: 2,
      build: { key: signed.build.key, reason: "step_failed" },
    })
    expect(events.filter((each) => each.event === "build")).toEqual([
      { event: "build", key: signed.build.key, state: "building" },
      { event: "build", key: signed.build.key, state: "failed" },
    ])
    const [run] = w.docker.model().builds
    expect(run!.ended).not.toBe("built")
    // Only bytes of the first piece, as the runner gave them, each header timed.
    expect(run!.input.bytes).toBeGreaterThan(0)
    expect(run!.input.bytes).toBeLessThanOrEqual(LIMITS.chunkBytes)
    expect(timedPrefixAt(signed.pack.tar, run!.input, from, to)).toBeDefined()

    // Nothing started; the running app's Compose file as it was.
    expect(docker.seen().some((call) => call.args.startsWith("compose "))).toBe(
      false
    )
    expect(filesUnder(join(w.home, "apps"))).toEqual(apps)
    const state = stateOf(w.home)
    expect(state.lastSequence).toEqual({ [APP]: 2 })
    expect(strayTags(w.docker.model(), state as never)).toEqual([])
    expect(readdirSync(w.unpacked)).toEqual([])
  }, 60_000)
})

/** The names of RB7's options a build is never given, in either spelling, `--opt value` or `--opt=value`. */
const NEVER = [
  ...["--allow", "--ssh", "--build-context", "--output", "-o", "--load"],
  ...["--push", "--attest", "--cgroup-parent", "--security-opt", "--secret"],
  ...["--platform", "--iidfile", "--cache-from", "--cache-to", "--add-host"],
]
/** Item 13 (a): both cases of the five proxy names. */
const PROXIES = [
  ...["HTTP_PROXY", "HTTPS_PROXY", "FTP_PROXY", "NO_PROXY", "ALL_PROXY"],
  ...["http_proxy", "https_proxy", "ftp_proxy", "no_proxy", "all_proxy"],
]
/** What Docker needs of the runner's environment (today's `dockerEnv`). */
const PASSED = ["PATH", "HOME", "DOCKER_HOST", "DOCKER_CONFIG"]
const PASSED_TOO = ["DOCKER_CONTEXT", "XDG_RUNTIME_DIR"]

/** The word after each `flag` in `args`, in order. */
const valuesOf = (args: readonly string[], flag: string) =>
  args.flatMap((word, at) => (word === flag ? [args[at + 1]!] : []))

describe("what stays, and what the builder is given", () => {
  test("a marker in a source file, printed by a step: said in the build's lines, in no file under <home> during the build or after it, not in the deploy; the work folders left empty (SC-007, FR-031)", async () => {
    const w = await ready()
    const marker = newMarker()
    const signed = await signedBuild(w, [
      ...project(),
      file("src/marker.txt", `${marker}\n`),
    ])
    expect(
      JSON.stringify(inputOf(w, signed.envelope, signed.records))
    ).not.toContain(marker)
    stage(w, signed.envelope, 1, signed.pieces)
    const printed = printedStep(marker)
    const needles = [marker, printed.base64]
    expect(filesHolding(w.home, needles)).toEqual([])

    const docker = signedDocker(w.home, w.docker.path)
    docker.print(printed.lines)
    // B2's removal of Docker's record: the build has ended, its pieces are still in building/.
    docker.hold("buildx history rm")
    const answer = deployV2(
      { home: w.home, docker },
      inputOf(w, signed.envelope, signed.records),
      { env: { ZEKNO_RUNNER_UNPACKED: w.unpacked } }
    )
    try {
      for (let waited = 0; !docker.held(); waited += 20) {
        if (waited > 30_000) throw new Error("B2 never came")
        await Bun.sleep(20)
      }
      expect(readdirSync(buildingFolder(w))).toEqual(
        signed.pieces.map((piece) => piece.fingerprint)
      )
      expect(filesHolding(w.home, needles)).toEqual([])
      expect(filesHolding(w.unpacked, needles)).toEqual([])
    } finally {
      docker.go()
    }
    const { result, events } = await answer

    expect(result).toEqual({ outcome: "started", app: APP, sequence: 2 })
    const lines = events
      .filter((each) => each.event === "build_line")
      .map((each) => String(each.line))
    expect(lines.some((line) => line.includes(marker))).toBe(true)
    expect(filesHolding(w.home, needles)).toEqual([])
    expect(readdirSync(w.unpacked)).toEqual([])
  }, 60_000)

  test("the argument list is RB7's, exactly, with none of what RB7 never passes and both cases of the five proxy names; the environment is RB7's, exactly (SC-008)", async () => {
    const w = await ready()
    const signed = await signedBuild(w, project(), {
      builder: { name: "dockerfile", dockerfile: "Dockerfile", target: "prod" },
      // Sorted by name, as core signs them; a value is one argument, spaces and all.
      args: [
        { name: "APP_TITLE", value: "a b=c --push" },
        { name: "NODE_ENV", value: "production" },
      ],
      network: "none",
      fresh: 2,
    })
    stage(w, signed.envelope, 1, signed.pieces)
    const docker = signedDocker(w.home, w.docker.path)
    const { result } = await deployV2(
      { home: w.home, docker },
      inputOf(w, signed.envelope, signed.records),
      { env: { ZEKNO_RUNNER_UNPACKED: w.unpacked } }
    )
    expect(result).toEqual({ outcome: "started", app: APP, sequence: 2 })

    const [run] = w.docker.model().builds
    const work = join(w.unpacked, basename(run!.cwd))
    expect(basename(run!.cwd)).toMatch(/^[0-9a-f]{24}$/)
    expect(run!.args).toEqual([
      ...["buildx", "build", "--builder", "default"],
      ...["--file", "Dockerfile", "--target", "prod", "--network", "none"],
      ...["--build-arg", `BUILDKIT_CACHE_MOUNT_NS=zekno-${APP}`],
      ...PROXIES.flatMap((name) => ["--build-arg", `${name}=`]),
      ...["--build-arg", "APP_TITLE=a b=c --push"],
      ...["--build-arg", "NODE_ENV=production"],
      ...["--no-cache", "--pull", "--policy", "reset=true"],
      ...["--provenance=false", "--sbom=false"],
      ...["--tag", builtImageName(APP, signed.build.key)],
      ...["--metadata-file", join(work, "meta.json")],
      ...["--progress=rawjson", "-"],
    ])

    // Read again for what RB7 never passes, whatever the list above says.
    const flags = run!.args
      .filter((word) => word.startsWith("-") && word !== "-")
      .map((word) => word.split("=")[0]!)
    for (const flag of flags)
      expect([flag, NEVER.includes(flag)]).toEqual([flag, false])
    expect(valuesOf(run!.args, "--network")).toEqual(["none"])
    expect(valuesOf(run!.args, "--policy")).toEqual(["reset=true"])
    expect(valuesOf(run!.args, "--file")).toEqual(["Dockerfile"])
    expect(run!.args.filter((word) => word === "-")).toEqual(["-"])
    expect(run!.args.at(-1)).toBe("-")
    expect(run!.args.some((word) => word.includes("BUILDKIT_SYNTAX"))).toBe(
      false
    )
    const given = valuesOf(run!.args, "--build-arg")
    for (const name of PROXIES) expect(given).toContain(`${name}=`)

    // The environment: what Docker needs of the runner's, and the five a build adds, nothing else.
    const atBuild = docker
      .seen()
      .find((call) => call.args.startsWith("buildx build --builder "))!
    const token = (atBuild.state.building as { run: string }).run
    expect(token).toMatch(/^[0-9a-f]{32}$/)
    const passed = Object.fromEntries(
      [...PASSED, ...PASSED_TOO]
        .filter((name) => process.env[name] !== undefined)
        .map((name) => [name, process.env[name]!])
    )
    expect(run!.env).toEqual({
      ...passed,
      BUILDX_CONFIG: join(w.home, "buildx"),
      BUILDX_GIT_INFO: "0",
      BUILDX_GIT_LABELS: "0",
      ZEKNO_BUILD_RUN: token,
      EXPERIMENTAL_BUILDKIT_SOURCE_POLICY: join(work, "source-policy.json"),
    })
    for (const name of [...PROXIES, "BUILDKIT_SYNTAX"])
      expect(Object.keys(run!.env)).not.toContain(name)
  }, 60_000)
})
