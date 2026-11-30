/**
 * A deploy whose build reads named secrets (specs/016-build-from-source,
 * step 1b; contracts/cli.md CL3, CL7; FR-037 to FR-037f; quickstart.md
 * US12's CLI tests; tasks T201): before signing, H10 for a credential name,
 * H20 for a `# syntax=` line in any of its three forms, F4b for a Docker
 * newer than the runner was checked with, H12 for a name the app has no
 * secret of and H13 for one removed; the summary's H2, H3, B19 and H7; each
 * build secret listed, its listed fingerprint in the key and the salt's
 * inputs, never its value; R12b for the runner's `docker_unchecked`;
 * `BUILD_SECRETS_PROTOCOL` 6, so F3 is never said. A rollback is
 * build-secrets-rollback.test.ts's, the question build-secrets-question's.
 *
 * Each line is checked by its id and values, and said in its row's words
 * (T203, T204; test/shared/build-secrets-words.test.ts pins them).
 * Against this repository's runner with the stand-in Docker, `builder`,
 * `builds` and `deploy` answered as CO12 gives them
 * (test/support/build-events.ts). A temporary `ZEKNO_HOME` and
 * `memoryKeyStore()`; the secret's value is a marker made for each test,
 * looked for in everything zekno wrote or said.
 */
import { describe, expect, test } from "bun:test"
import { createHash, randomUUID } from "node:crypto"
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  baseKey,
  buildKey,
  buildSalt,
  type Envelope,
  type RunnerBuilder,
} from "@workspace/core"

import {
  BUILD_PROTOCOL,
  BUILD_SECRETS_PROTOCOL,
  chooseFormat,
} from "../../src/ops/deploy-format"
import { composeForFolder } from "../../src/ops/settings"
import { MADE_AT_DEPLOY, UNNAMED_APP } from "../../src/ops/settings-build"
import { agree } from "../../src/profile/agreed"
import { H3 } from "../../src/dockerfile/words"
import {
  BuildStop,
  exitStatusOf,
  lineText,
  type LineOf,
} from "../../src/shared/build-lines"
import {
  answer,
  built,
  deployOnce,
  DOCKERFILE,
  folderWith,
  type Machine,
  server,
  WHERE,
} from "../support/build-events"
import {
  builderAnswer,
  buildsAnswer,
  payloadOf,
  standInSessions,
  started,
} from "../support/build-session"
import { serverIdOf } from "../support/helpers"

/** A secret's value made for one test, so a test can look for it everywhere. */
const marker = () => `marker-${randomUUID()}`

async function setSecret(m: Machine, name: string, value: string) {
  m.typing(value)
  expect(await m.zekno("secret", "set", name, ...WHERE)).toBe(0)
}

/** The yes H4 keeps, written as zekno writes it after a yes: the proof's seam (T206), never an option. */
const agreed = (m: Machine, service: string, name: string) =>
  agree(m.home, "secrets", {
    server: serverIdOf(m),
    app: "shop",
    service,
    name,
  })

/** The stand-in: `builder` as given, `deploy` started, or refused with `refuse`, each deploy numbered after the last. */
function stand(
  m: Machine,
  options: {
    builder?: Partial<RunnerBuilder>
    refuse?: Record<string, unknown>
  } = {}
) {
  let last = 0
  return server(
    m,
    (signed) => {
      if (options.refuse !== undefined)
        return [{ result: { outcome: "refused", ...options.refuse } }]
      last = signed.sequence
      return [answer(signed, { outcome: "started" })]
    },
    {
      number: () => last,
      ...(options.builder === undefined ? {} : { builder: options.builder }),
    }
  )
}

/** The payloads of the deploys the stand-in was handed. */
const signed = (s: ReturnType<typeof stand>) =>
  s
    .inputs("deploy")
    .map((input) => payloadOf((input as { envelope: Envelope }).envelope))

/** Every file under `folder`, as text. */
function filesUnder(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: "utf8" }).flatMap(
    (name) => {
      const path = join(folder, name)
      return statSync(path).isFile() ? [readFileSync(path, "latin1")] : []
    }
  )
}

/** What one deploy through the operations ended with, a stop before the session among them. */
async function endOf(m: Machine): Promise<unknown> {
  try {
    return (await deployOnce(m)).result
  } catch (error) {
    return error
  }
}

/** A folder building `web` with `NPM_TOKEN` named for its build, and the secret set with `value`. */
async function reading(value = marker(), build: Record<string, unknown> = {}) {
  const m = await folderWith({
    web: built({ secrets: ["NPM_TOKEN"], ...build }),
  })
  await setSecret(m, "NPM_TOKEN", value)
  return m
}

describe("a build that reads a named secret is signed with its name and listed fingerprint, never its value", () => {
  test("the build's secrets, the key with the listed fingerprint, the salt's inputs; the marker nowhere zekno wrote or said (SC-021, zekno's side)", async () => {
    const value = marker()
    const m = await reading(value)
    await setSecret(m, "DATABASE_URL", marker())
    agreed(m, "web", "NPM_TOKEN")
    const s = stand(m)
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    const [payload] = signed(s)
    const build = payload!.builds[0]!
    expect(build.secrets).toEqual(["NPM_TOKEN"])
    // Each build secret is listed, even one the running service does not read; the app's other secret too.
    const listed = (
      payload as unknown as {
        secrets: { name: string; hash: string }[]
      }
    ).secrets
    expect(listed.map(({ name }) => name).sort()).toEqual([
      "DATABASE_URL",
      "NPM_TOKEN",
    ])
    expect(build.key).toBe(buildKey(build, listed))
    // Without the listed fingerprint the key is another (FR-037e).
    expect(build.key).not.toBe(buildKey({ ...build, secrets: [] }, listed))
    // The runner's salt is made of what the deploy signed, which zekno lists (CO4, item 12 (a)).
    expect(buildSalt("shop", build, listed)).toMatch(/^[0-9a-f]{32}$/)
    // The running app reads no secret here: NPM_TOKEN never enters its Compose text.
    expect(payload!.compose).not.toContain("NPM_TOKEN")

    const plainHash = createHash("sha256").update(value).digest("hex")
    const said = [...m.out, ...m.err].join("\n")
    for (const text of [JSON.stringify(payload), said, ...filesUnder(m.home)]) {
      expect(text.includes(value)).toBe(false)
      expect(text.includes(plainHash)).toBe(false)
    }
  }, 60_000)

  test("H2 in place of B10, H3 in place of B14, B19 for an ARG naming a secret; with no terminal each its sentence (B29)", async () => {
    const m = await folderWith(
      {
        web: {
          ...built({ secrets: ["NPM_TOKEN"] }),
          variables: { plain: { API_URL: "https://api.shop.example.com" } },
        },
      },
      {
        Dockerfile:
          "FROM node:22-slim\nARG API_URL\nARG NPM_TOKEN\nARG SESSION_KEY\nCOPY . /app\n",
      }
    )
    await setSecret(m, "NPM_TOKEN", marker())
    await setSecret(m, "SESSION_KEY", marker())
    agreed(m, "web", "NPM_TOKEN")
    stand(m)
    const { plan, result } = await deployOnce(m)
    expect(result).toMatchObject({ outcome: "started" })
    const { rows, warnings } = plan.build!.facts
    expect(rows.find((row) => row.id === "H2")).toEqual({
      id: "H2",
      reads: [{ service: "web", names: ["API_URL"], secrets: ["NPM_TOKEN"] }],
    })
    expect(rows.some((row) => row.id === "B10")).toBe(false)
    expect(warnings).toContainEqual({
      id: "H3",
      service: "web",
      image: "node:22-slim",
      secrets: ["NPM_TOKEN"],
    })
    expect(warnings.some((line) => line.id === "B14")).toBe(false)
    // ARG never receives a secret: B19 says how a build reads one, for a build secret too.
    expect(warnings.filter((line) => line.id === "B19")).toMatchObject([
      { service: "web", name: "NPM_TOKEN", secrets: ["NPM_TOKEN"] },
      { service: "web", name: "SESSION_KEY", secrets: ["NPM_TOKEN"] },
    ])
    expect(plan.build!.builds[0]!.args).toEqual([
      { name: "API_URL", value: "https://api.shop.example.com" },
    ])
    // With no terminal each warning is its sentence (B29): H3 with B14's line under it, as the board draws it, then
    // B19's two sentences on one line. B29 says B10's sentence with the build secret after the plain variables
    // (lines.md, "Written on 2026-11-29" part B, approved on 2026-11-30).
    m.err.length = 0
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    const h3 = H3(warnings.find((line) => line.id === "H3") as LineOf<"H3">)
    const from = m.err.indexOf(h3.text)
    expect(m.err.slice(from, from + 4)).toEqual([
      h3.text,
      h3.dim,
      ...warnings.filter(({ id }) => id === "B19").map(lineText),
    ])
    expect(m.err).toContain(
      "The build of web reads API_URL and the build secret NPM_TOKEN."
    )
  }, 60_000)

  test("H7: set again since the latest accepted deploy, the next deploy says why it builds again, and the key changes", async () => {
    const m = await reading()
    agreed(m, "web", "NPM_TOKEN")
    const s = stand(m)
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    const first = (await deployOnce(m)).plan.build!.facts.notes
    expect(first.some((line) => line.id === "H7")).toBe(false)
    await setSecret(m, "NPM_TOKEN", marker())
    const { plan, result } = await deployOnce(m)
    expect(result).toMatchObject({ outcome: "started" })
    expect(plan.build!.facts.notes).toContainEqual({
      id: "H7",
      service: "web",
      secret: "NPM_TOKEN",
    })
    const keys = signed(s).map((payload) => payload.builds[0]!.key)
    expect(keys).toHaveLength(3)
    expect(keys[1]).toBe(keys[0])
    expect(keys[2]).not.toBe(keys[1])
  }, 90_000)

  test("a fresh build the server reports for the base made with the listed fingerprint is signed: that base comes from the listing (CL7 step 9)", async () => {
    const m = await reading()
    agreed(m, "web", "NPM_TOKEN")
    const first = stand(m)
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    const [payload] = signed(first)
    const build = payload!.builds[0]!
    expect(build.fresh).toBeNull()
    const listed = (
      payload as unknown as {
        secrets: { name: string; hash: string }[]
      }
    ).secrets
    const base = baseKey(build, listed)
    first.restore()
    // The server reports a fresh build of that base, deploy 1's: the next deploy signs it.
    const again = standInSessions(m.deps, {
      answer: {
        builder: () => builderAnswer(),
        builds: () => buildsAnswer("shop", [{ base, sequence: 1 }]),
        deploy: started,
      },
      rewrite: {
        status: (result) => {
          const status = result as { lastSequence: Record<string, number> }
          return {
            ...status,
            lastSequence: { ...status.lastSequence, shop: 1 },
          }
        },
      },
    })
    expect(await m.zekno("deploy", ...WHERE)).toBe(0)
    const next = payloadOf(
      (again.inputs("deploy").at(-1) as { envelope: Envelope }).envelope
    )
    expect(next.builds[0]!.fresh).toBe(1)
    expect(next.builds[0]!.key).toBe(buildKey({ ...build, fresh: 1 }, listed))
  }, 90_000)
})

describe("stops before signing, each by its id and in its words, exit status 1", () => {
  test("H10: a credential name, before the folder is walked or any connection", async () => {
    for (const name of ["GIT_AUTH_TOKEN", "http_auth_token_github_com"]) {
      const m = await folderWith({ web: built({ secrets: [name] }) })
      const s = stand(m)
      m.err.length = 0
      expect(await m.zekno("deploy", ...WHERE)).toBe(1)
      expect(m.err.at(-1)).toBe(lineText({ id: "H10", name }))
      expect(s.asked).toEqual([])
    }
    expect(exitStatusOf("H10")).toBe(1)
  }, 60_000)

  test("H20: a # syntax= line in a build that reads a secret, in each of its three forms, wherever it stands; B15 without secrets", async () => {
    const forms = {
      "# syntax=docker/dockerfile:1\nFROM alpine:3.20\n": [1, "#"],
      "FROM alpine:3.20\nRUN true\n  # SYNTAX = evil/frontend\n": [3, "#"],
      "FROM alpine:3.20\n// syntax=evil/frontend\n": [2, "//"],
      '{"syntax": "evil/frontend"}\n': [1, "json"],
    } as const
    for (const [text, [line, form]] of Object.entries(forms)) {
      const m = await reading(marker())
      writeFileSync(join(m.project, "Dockerfile"), text)
      agreed(m, "web", "NPM_TOKEN")
      const s = stand(m)
      const result = await endOf(m)
      expect({ text, line: (result as BuildStop).line }).toEqual({
        text,
        line: {
          id: "H20",
          service: "web",
          secrets: ["NPM_TOKEN"],
          line,
          server: "dev",
          form,
        },
      })
      expect(s.asked).toEqual([])
    }
    const m = await folderWith(
      { web: built() },
      { Dockerfile: `# syntax=docker/dockerfile:1\n${DOCKERFILE}` }
    )
    expect(((await endOf(m)) as BuildStop).line.id).toBe("B15")
  }, 90_000)

  test("H12: a name the app has no secret of on the server, found from the listing; nothing signed", async () => {
    const m = await folderWith({ web: built({ secrets: ["NPM_TOKEN"] }) })
    agreed(m, "web", "NPM_TOKEN")
    const s = stand(m)
    m.err.length = 0
    expect(await m.zekno("deploy", ...WHERE)).toBe(1)
    const h12 = {
      id: "H12",
      service: "web",
      secret: "NPM_TOKEN",
      app: "shop",
      server: "dev",
    } as const
    expect(m.err.at(-1)).toBe(lineText(h12))
    const { result } = await deployOnce(m)
    expect((result as BuildStop).line).toEqual(h12)
    expect(s.commands()).toContain("records")
    expect(s.inputs("deploy")).toEqual([])
  }, 60_000)

  test("H13: one removed with zekno secret rm; nothing signed", async () => {
    const m = await reading()
    agreed(m, "web", "NPM_TOKEN")
    expect(await m.zekno("secret", "rm", "NPM_TOKEN", ...WHERE)).toBe(0)
    const s = stand(m)
    const { result } = await deployOnce(m)
    expect((result as BuildStop).line).toEqual({
      id: "H13",
      service: "web",
      secret: "NPM_TOKEN",
      app: "shop",
    })
    expect(s.inputs("deploy")).toEqual([])
    expect(exitStatusOf("H12")).toBe(1)
    expect(exitStatusOf("H13")).toBe(1)
  }, 60_000)

  test("F4b: an engine or a build plugin newer than `covered`, compared by their three numbers; equal, older or no `covered` goes on", async () => {
    const covered = { engine: "29.10.1", buildx: "0.39.1" }
    const docker = (engine: string, buildx: string) => ({
      docker: { engine, buildx, buildkit: "0.25.1", driver: "docker" },
      covered,
    })
    type Newer = { part: "engine" | "buildx"; version: string } | null
    const cases: [Partial<RunnerBuilder>, Newer][] = [
      [docker("29.10.2", "0.39.1"), { part: "engine", version: "29.10.2" }],
      [docker("29.11.0", "0.40.0"), { part: "engine", version: "29.11.0" }],
      [docker("29.10.1", "0.39.2"), { part: "buildx", version: "0.39.2" }],
      [docker("29.10.1", "0.39.1"), null],
      [docker("29.10.1-ubuntu.1", "0.39.1-desktop.1"), null],
      [docker("29.8.0", "0.34.1"), null],
      // A runner that does not say `covered` leaves it to its own refusal (R12b).
      [{ docker: docker("30.0.0", "1.0.0").docker }, null],
    ]
    for (const [builder, newer] of cases) {
      const m = await reading()
      agreed(m, "web", "NPM_TOKEN")
      const s = stand(m, { builder })
      const { result } = await deployOnce(m)
      if (newer === null) {
        expect({ builder, result }).toMatchObject({
          builder,
          result: { outcome: "started" },
        })
        continue
      }
      expect({ builder, line: (result as BuildStop).line }).toEqual({
        builder,
        line: {
          id: "F4b",
          server: "dev",
          ...newer,
          service: "web",
          secrets: ["NPM_TOKEN"],
        },
      })
      expect(s.inputs("deploy")).toEqual([])
    }
    // A build without secrets is not affected (item 12 (i)).
    const plain = await folderWith({ web: built() })
    stand(plain, { builder: docker("30.0.0", "1.0.0") })
    expect((await deployOnce(plain)).result).toMatchObject({
      outcome: "started",
    })
    expect(exitStatusOf("F4b")).toBe(1)
  }, 180_000)
})

describe("zekno settings compose (G22)", () => {
  test("a build that reads a secret: the placeholder, its folder not packed, and G22's step-1b note; without a zekno.json the app's placeholder too, each note by its id", async () => {
    const m = await reading()
    const printed = await composeForFolder(m.deps)
    expect(printed.text).toContain(
      `image: "zekno.invalid/${UNNAMED_APP}:${MADE_AT_DEPLOY}"`
    )
    expect(printed.lines).toEqual([
      { id: "G22", service: "web", server: "", made: "secrets" },
      { id: "G22", service: "web", server: "", made: "no_zekno_json" },
    ])
    m.out.length = 0
    m.err.length = 0
    expect(await m.zekno("settings", "compose")).toBe(0)
    expect(m.err).toContain(lineText(printed.lines[0]!))
    // A credential name stops it as it stops a deploy.
    const credential = await folderWith({
      web: built({ secrets: ["GIT_AUTH_HEADER"] }),
    })
    expect(await credential.zekno("settings", "compose")).toBe(1)
    expect(credential.lastErr()).toBe(
      lineText({ id: "H10", name: "GIT_AUTH_HEADER" })
    )
  }, 60_000)
})

describe("the runner's word, and the protocol", () => {
  test("R12b: the runner's docker_unchecked, exit status 1, no number used", async () => {
    const m = await reading()
    agreed(m, "web", "NPM_TOKEN")
    stand(m, {
      refuse: {
        reason: "docker_unchecked",
        docker: { engine: "29.12.0", buildx: "0.39.1" },
      },
    })
    const { result } = await deployOnce(m)
    expect(result).toBeInstanceOf(BuildStop)
    expect((result as BuildStop).line).toEqual({ id: "R12b" })
    expect(exitStatusOf("R12b")).toBe(1)
  }, 60_000)

  test("BUILD_SECRETS_PROTOCOL is 6, step 1b shipping with step 1: F1 comes first below it, so F3 is never said", () => {
    expect(BUILD_SECRETS_PROTOCOL).toBe(6)
    expect(BUILD_SECRETS_PROTOCOL).toBe(BUILD_PROTOCOL)
    const at = (protocol: number) => () =>
      chooseFormat({
        server: "prod-1",
        mode: "session",
        runner: { version: "0.1.1", protocol },
        carried: "0.1.2-dev.1",
        builds: true,
        secrets: true,
      })
    expect(at(6)()).toEqual({ format: 2 })
    let thrown: unknown
    try {
      at(5)()
    } catch (error) {
      thrown = error
    }
    expect((thrown as BuildStop).line.id).toBe("F1")
    expect(exitStatusOf("F3")).toBe(1)
  })
})
