/**
 * A deploy built with Railpack (specs/016-build-from-source, step 2;
 * contracts/cli.md CL1, CL7, CL10, "Refused before signing"; FR-008,
 * FR-036d, FR-037h, FR-082; picks 1, 3, 7 and 8; tasks T239, and T236's
 * scene of the network). Through the operations, with stand-ins for
 * Railpack's release (a fetch that serves it from a table) and for the
 * `railpack` program (a script that writes the committed plan of
 * `node-railpack`), a temporary profile folder and a temporary folder in
 * place of `/tmp/railpack`, so nothing reaches the network and no real
 * Railpack or mise runs:
 *
 * - the signed entry `{ name: "railpack", version, frontend, images, plan }`
 *   with its plan piece, the build's plain variables with their values,
 *   B9's Railpack row, B20's form and I15; the pinned addresses fetched once
 *   in two deploys (T236's scene); I15 not said again at a second deploy
 *   with nothing changed (T238);
 * - before the session: I36, H15, I37, I26, each by its id, nothing fetched;
 * - in the session: F2 against a runner of protocol 6; I39 when `builder`
 *   says another image store, and none when it says nothing; R12c for the
 *   runner's `no_containerd_store`;
 * - `zekno settings compose`: the placeholder, with G22's Railpack note.
 *
 * `builder`, `builds` and `deploy` are answered as CO12 gives them
 * (test/support/build-events.ts); every other request goes to this
 * repository's runner with the stand-in Docker. The runner's own Railpack
 * side is its tests' (apps/runner/test/scenarios/build-railpack.test.ts).
 */
import { afterEach, describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"

import { buildKey } from "@workspace/core"

import { composeForFolder } from "../../src/ops/settings"
import { prepareDeploy } from "../../src/ops/deploy"
import { CliError } from "../../src/cli/errors"
import { BuildStop, lineText } from "../../src/shared/build-lines"
import { deployOnce } from "../support/build-events"
import { standInSessions } from "../support/build-session"
import {
  cleanRailpackMachines,
  railpackMachine,
  startedServer,
} from "../support/railpack-machine"
import { railpackUrl } from "../railpack/stand-ins"

afterEach(cleanRailpackMachines)

describe("a deploy built with Railpack: the signed entry (T239)", () => {
  test("its builder, its plan piece, its plain variables with their values, and B9, B20 and I15 in the summary", async () => {
    const { m, release, args } = await railpackMachine({
      variables: {
        plain: {
          API_URL: "https://api.shop.example.com",
          HTTP_PROXY: "http://p",
        },
        secrets: ["SESSION_KEY"],
      },
    })
    const run = startedServer(m, {
      docker: {
        engine: "29.5.0",
        buildx: "0.34.1",
        buildkit: "0.25.1",
        driver: "docker",
        store: "containerd",
      },
    })
    const plan = await prepareDeploy(m.deps, { app: "shop", server: "dev" })
    const prepared = plan.build!.builds[0]!
    expect(prepared.builder.name).toBe("railpack")
    if (prepared.builder.name !== "railpack") return
    expect(prepared.builder.version).toBe(release.pin.version)
    expect(prepared.builder.frontend).toBe(
      `${release.pin.frontend.tag}@${release.pin.frontend.digest}`
    )
    expect(existsSync(prepared.plan!.file)).toBe(true)
    expect(prepared.builder.plan.piece).toBe(prepared.plan!.fingerprint)
    // Railpack was given the plain variables with their values, sorted, as `--env`; HTTP_PROXY is never given (B16, security review S3-14).
    const given = readFileSync(args, "utf8").split("\n")
    expect(given.filter((_, at) => given[at - 1] === "--env")).toEqual([
      "API_URL=https://api.shop.example.com",
      "PORT=3000",
    ])
    expect(plan.build!.facts.rows[0]).toEqual({
      id: "B9",
      builds: [{ services: ["web"], railpack: release.pin.version }],
    })
    expect(plan.build!.facts.warnings).toContainEqual({
      id: "B16",
      service: "web",
      name: "HTTP_PROXY",
    })
    expect(plan.build!.facts.notes).toContainEqual({
      id: "B20",
      service: "web",
      names: ["SESSION_KEY"],
      railpack: true,
    })
    expect(plan.build!.facts.notes).toContainEqual({ id: "I15" })
    expect(plan.build!.facts.notes).not.toContainEqual({ id: "B21" })
    plan.build!.run.remove()

    const { result } = await deployOnce(m)
    expect(result).toMatchObject({ outcome: "started" })
    const [payload] = run.payloads()
    const build = payload!.builds[0]!
    expect(build.builder.name).toBe("railpack")
    if (build.builder.name !== "railpack") return
    expect(build.args).toEqual([
      { name: "API_URL", value: "https://api.shop.example.com" },
      { name: "PORT", value: "3000" },
    ])
    expect(build.secrets).toEqual([])
    expect(build.network).toBe("default")
    expect(build.fresh).toBeNull()
    expect(build.builder.images.length).toBeGreaterThan(0)
    expect(build.key).toBe(buildKey(build, []))
    run.stand.restore()
  }, 60_000)

  test("two deploys: Railpack and mise fetched from their pinned addresses once, the second deploy fetches nothing (T236)", async () => {
    const { m, release, network, system } = await railpackMachine()
    const run = startedServer(m)
    expect((await deployOnce(m)).result).toMatchObject({ outcome: "started" })
    const first = [...network.asked]
    expect((await deployOnce(m)).result).toMatchObject({ outcome: "started" })
    expect(
      first.filter((url) => url === railpackUrl(release.pin, system))
    ).toHaveLength(1)
    expect(network.asked).toEqual(first)
    // The same folder, the same plan: one key, signed twice.
    const [one, two] = run.payloads()
    expect(two!.builds[0]!.key).toBe(one!.builds[0]!.key)
    run.stand.restore()
  }, 60_000)

  test("I15 is said at the first deploy from the folder and not at a second with nothing changed; a deploy never sent does not count (T238)", async () => {
    const { m } = await railpackMachine()
    const run = startedServer(m)
    const said = (plan: Awaited<ReturnType<typeof prepareDeploy>>) =>
      plan.build!.facts.notes.filter((line) => line.id === "I15")
    // Prepared and not sent: agreed.json holds nothing yet, so the next deploy still says it.
    const unsent = await prepareDeploy(m.deps, { app: "shop", server: "dev" })
    expect(said(unsent)).toEqual([{ id: "I15" }])
    unsent.build!.run.remove()
    const first = await deployOnce(m)
    expect(first.result).toMatchObject({ outcome: "started" })
    expect(said(first.plan)).toEqual([{ id: "I15" }])
    const second = await deployOnce(m)
    expect(second.result).toMatchObject({ outcome: "started" })
    expect(said(second.plan)).toEqual([])
    expect(second.plan.build!.facts.notes).not.toContainEqual({ id: "B21" })
    run.stand.restore()
  }, 60_000)
})

describe("refused before signing, nothing fetched or run (CL10)", () => {
  test.each([
    [{ build: { builder: "railpack", network: "none" } }, "I36"],
    [{ build: { builder: "railpack", stage: "runner" } }, "I36"],
    [{ build: { builder: "railpack", secrets: ["NPM_TOKEN"] } }, "H15"],
    [
      {
        variables: { plain: { RAILPACK_BUILD_CMD: "make" } },
      },
      "I37",
    ],
  ] as const)("%o: %s", async (web, id) => {
    const { m, network } = await railpackMachine(web)
    let stopped: unknown
    try {
      await prepareDeploy(m.deps, { app: "shop", server: "dev" })
    } catch (error) {
      stopped = error
    }
    expect(stopped).toBeInstanceOf(BuildStop)
    expect((stopped as BuildStop).line.id).toBe(id)
    expect(network.asked).toEqual([])
  })

  test("--fresh: I26", async () => {
    const { m, network } = await railpackMachine()
    let stopped: unknown
    try {
      await prepareDeploy(m.deps, { app: "shop", server: "dev", fresh: true })
    } catch (error) {
      stopped = error
    }
    expect((stopped as BuildStop).line).toEqual({ id: "I26", service: "web" })
    expect(network.asked).toEqual([])
  })
})

describe("in the session", () => {
  test("I39 when the server's Docker uses another image store; nothing signed", async () => {
    const { m } = await railpackMachine()
    const run = startedServer(m, {
      docker: {
        engine: "29.5.0",
        buildx: "0.34.1",
        buildkit: "0.25.1",
        driver: "docker",
        store: "other",
      },
    })
    const { result } = await deployOnce(m)
    expect(result).toBeInstanceOf(BuildStop)
    expect((result as BuildStop).line).toEqual({
      id: "I39",
      server: "dev",
      service: "web",
    })
    expect(run.stand.commands()).not.toContain("deploy")
    run.stand.restore()
  }, 60_000)

  test("a store not said (left out): left to the runner, whose no_containerd_store is R12c, exit status 1", async () => {
    const { m } = await railpackMachine()
    const run = startedServer(m, {}, { reason: "no_containerd_store" })
    const { result } = await deployOnce(m)
    expect(result).toBeInstanceOf(CliError)
    expect((result as Error).message).toBe(lineText({ id: "R12c" }))
    expect(run.stand.commands()).toContain("deploy")
    run.stand.restore()
  }, 60_000)

  test("F2: a runner of protocol 6 (step 1) is too old to build with Railpack; nothing signed", async () => {
    const { m } = await railpackMachine()
    const sessions = standInSessions(m.deps, {
      rewrite: {
        version: (result) => ({
          ...(result as object),
          version: "0.1.2-dev.1",
          protocol: 6,
        }),
      },
    })
    const { result } = await deployOnce(m)
    expect((result as BuildStop).line).toEqual({
      id: "F2",
      server: "dev",
      version: "0.1.2-dev.1",
    })
    expect(sessions.asked.map((each) => each.command)).toEqual(["version"])
    sessions.restore()
  }, 60_000)

  test("compose: the placeholder, with G22's Railpack note, and nothing fetched", async () => {
    const { m, network } = await railpackMachine()
    const { text, lines } = await composeForFolder(m.deps)
    // This folder has no zekno.json: the app's part is its placeholder too (G22's form for it, D6).
    expect(text).toContain('image: "zekno.invalid/<app>:<made at deploy>"')
    expect(lines).toEqual([
      { id: "G22", service: "web", server: "", made: "railpack" },
      { id: "G22", service: "web", server: "", made: "no_zekno_json" },
    ])
    expect(network.asked).toEqual([])
  }, 60_000)
})
