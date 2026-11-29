/**
 * A build's named secrets and its salt in the build command (specs/016-
 * build-from-source, T194, T197; contracts/runner.md RB7 the `--secret` and
 * `--add-host` slots, "Never passed", "Environment", and the "Names" table;
 * FR-033a, FR-037, FR-037a, FR-037d, SC-022). Each secret the build names
 * is `--secret id=<NAME>,env=ZEKNO_BUILD_SECRET_<i>`, in the signed order,
 * and its value reaches the client under that variable only, never under
 * its own name. A build with secrets gets `--add-host
 * zekno-<salt>:127.0.0.1`, the salt core's `buildSalt` of the app and the
 * listed fingerprints (item 12 (a)); a build without gets none.
 *
 * Item 12 (a) as check L15 settled it on 2026-11-28 (GitHub `ubuntu-24.04`,
 * x86-64, run 46113655947 on `bfb4efb`, the floor and the newest, both
 * stores): two salts never shared a step, and the same salt reused its own.
 * Real Docker: L12 (the value reaches its step and stays out of the image,
 * its history, its metadata and the cache), L14 (a credential name never
 * reaches the builder), L15 (the salt). Nothing here starts a process. The
 * values are markers made for the test.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { buildSalt, LIMITS, type ListedSecret } from "@workspace/core"
import { createHash } from "node:crypto"
import { join, resolve } from "node:path"

import {
  buildEnv,
  dockerfileArgs,
  PROXY_NAMES,
  secretValues,
  secretVariable,
} from "../../src/builder/args"
import { SOURCE_POLICY_FILE } from "../../src/builder/policy"
import { tempDir } from "../support/helpers"
import {
  combinations,
  input,
  KEY,
  neverPassed,
  SEQUENCE,
  WORK,
} from "./args-lists"

const TOKEN = "0123456789abcdef0123456789abcdef"

/** A marker made for this run: no value of the test is a word a list could hold by chance. */
const marker = (label: string) =>
  `${label}-${Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("hex")}`

/** The fingerprint the listing gives `name` when set for the `round`th time. */
const hashOf = (name: string, round = 1) =>
  createHash("sha256").update(`${name}/${round}`).digest("hex")

/** The deploy's listing of `names`, each set `round` times. */
const listing = (names: readonly string[], round = 1): ListedSecret[] =>
  names.map((name) => ({ name, hash: hashOf(name, round) }))

const ONE_SECRET = ["NPM_TOKEN"]
const MANY_SECRETS = Array.from(
  { length: LIMITS.buildSecretsPerBuild },
  (_, index) => `SECRET_${String(index).padStart(2, "0")}`
)

/** The values of the `--secret` options of `list`, in order. */
const secretsIn = (list: readonly string[]) =>
  list.filter((_, at) => list[at - 1] === "--secret")
/** The values of the `--add-host` options of `list`, in order. */
const hostsIn = (list: readonly string[]) =>
  list.filter((_, at) => list[at - 1] === "--add-host")

const saved = { ...process.env }
afterEach(() => {
  for (const name of Object.keys(process.env))
    if (!(name in saved)) delete process.env[name]
  Object.assign(process.env, saved)
})

describe("dockerfileArgs with named secrets (RB7, T194, T197)", () => {
  test("one secret: its --secret and the salt host in their slots, exactly and in RB7's order", () => {
    const listed = listing(ONE_SECRET)
    const salt = buildSalt("web", { secrets: ONE_SECRET }, listed)
    expect(
      dockerfileArgs(
        input({ dockerfile: "Dockerfile", secrets: ONE_SECRET, listed })
      )
    ).toEqual([
      ...["buildx", "build", "--builder", "default"],
      ...["--file", "Dockerfile", "--network", "default"],
      ...["--build-arg", "BUILDKIT_CACHE_MOUNT_NS=zekno-web"],
      ...PROXY_NAMES.flatMap((name) => ["--build-arg", `${name}=`]),
      ...["--secret", "id=NPM_TOKEN,env=ZEKNO_BUILD_SECRET_0"],
      ...["--add-host", `zekno-${salt}:127.0.0.1`],
      ...["--provenance=false", "--sbom=false"],
      ...["--tag", `zekno.invalid/web:${KEY}`],
      ...["--metadata-file", `${WORK}/meta.json`],
      ...["--progress=rawjson", "-"],
    ])
  })

  test("after the signed arguments and before a fresh build's --no-cache --pull, with --policy reset=true", () => {
    const secrets = ["API_KEY", "NPM_TOKEN"]
    const listed = listing(secrets)
    const list = dockerfileArgs(
      input({
        target: "runtime",
        network: "none",
        fresh: SEQUENCE,
        args: [{ name: "A", value: "1" }],
        secrets,
        listed,
        policy: true,
      })
    )
    const from = list.indexOf("A=1") + 1
    expect(list.slice(from, from + 10)).toEqual([
      ...["--secret", "id=API_KEY,env=ZEKNO_BUILD_SECRET_0"],
      ...["--secret", "id=NPM_TOKEN,env=ZEKNO_BUILD_SECRET_1"],
      ...[
        "--add-host",
        `zekno-${buildSalt("web", { secrets }, listed)}:127.0.0.1`,
      ],
      ...["--no-cache", "--pull", "--policy", "reset=true"],
    ])
  })

  test("every combination of RB7's list with 0, 1 and 32 secrets: nothing RB7 never passes, never src=, the ids the signed names in order, one salt host only with secrets", () => {
    let count = 0
    for (const secrets of [[], ONE_SECRET, MANY_SECRETS])
      for (const each of combinations()) {
        const listed = listing([...secrets, "OTHER"])
        const list = dockerfileArgs(input({ ...each, secrets, listed }))
        count += 1
        expect(neverPassed(list)).toEqual([])
        expect(secretsIn(list)).toEqual(
          secrets.map((name, i) => `id=${name},env=ZEKNO_BUILD_SECRET_${i}`)
        )
        expect(secretsIn(list).some((value) => value.includes("src="))).toBe(
          false
        )
        expect(hostsIn(list)).toEqual(
          secrets.length === 0
            ? []
            : [`zekno-${buildSalt("web", { secrets }, listed)}:127.0.0.1`]
        )
        // The listing's fingerprints go into the salt, never into the list.
        for (const { hash } of listed)
          expect(list.some((word) => word.includes(hash))).toBe(false)
        expect(list.at(-1)).toBe("-")
      }
    expect(count).toBe(216)
  })

  test("the signed names, not the listing's order: each id is the build's name at its place", () => {
    const listed = listing(["Z_LAST", "A_FIRST", "M_MIDDLE"]).reverse()
    const list = dockerfileArgs(
      input({ secrets: ["A_FIRST", "M_MIDDLE"], listed })
    )
    expect(secretsIn(list)).toEqual([
      "id=A_FIRST,env=ZEKNO_BUILD_SECRET_0",
      "id=M_MIDDLE,env=ZEKNO_BUILD_SECRET_1",
    ])
  })

  test("a name core would not sign, a secret the listing does not name, or more than 32, throws", () => {
    const bad: { secrets: string[]; listed?: ListedSecret[] }[] = [
      { secrets: ["GIT_AUTH_TOKEN"] },
      { secrets: ["git_auth_header"] },
      { secrets: ["HTTP_AUTH_TOKEN_github_com"] },
      { secrets: ["http_auth_header_x"] },
      { secrets: ["A-B"] },
      { secrets: ["1X"] },
      { secrets: ["A,src=/etc/shadow"] },
      { secrets: ["NPM_TOKEN", "NPM_TOKEN"] },
      { secrets: [...MANY_SECRETS, "SECRET_32"] },
      { secrets: ONE_SECRET, listed: [] },
      { secrets: ONE_SECRET, listed: listing(["NPM_TOKENS"]) },
    ]
    for (const each of bad)
      expect(() =>
        dockerfileArgs(
          input({ ...each, listed: each.listed ?? listing(each.secrets) })
        )
      ).toThrow()
    // A build with secrets and no listing at all has no salt to make.
    expect(() => dockerfileArgs(input({ secrets: ONE_SECRET }))).toThrow()
  })
})

describe("the salt of item 12 (a) (T197)", () => {
  /** The salt host of a build of `app` with `secrets`, listed `round` times; undefined for none. */
  const hostOf = (app: string, secrets: string[], round = 1) =>
    hostsIn(
      dockerfileArgs({
        ...input({ secrets, listed: listing(secrets, round) }),
        app,
      })
    )[0]

  test("it is core's buildSalt for the same inputs, 32 lowercase hex, and none for a build without secrets", () => {
    for (const secrets of [ONE_SECRET, MANY_SECRETS]) {
      const listed = listing(secrets)
      expect(hostOf("web", secrets)).toBe(
        `zekno-${buildSalt("web", { secrets }, listed)}:127.0.0.1`
      )
      expect(hostOf("web", secrets)).toMatch(
        /^zekno-[0-9a-f]{32}:127\.0\.0\.1$/
      )
    }
    expect(hostOf("web", [])).toBeUndefined()
    const list = dockerfileArgs(input({ listed: listing(ONE_SECRET) }))
    expect(list).not.toContain("--add-host")
  })

  test("the same app and fingerprints give the same salt, which the next build reuses; another app, another fingerprint or another name gives another", () => {
    const first = hostOf("web", ONE_SECRET)
    expect(hostOf("web", ONE_SECRET)).toBe(first)
    const others = [
      hostOf("api", ONE_SECRET),
      hostOf("web", ONE_SECRET, 2),
      hostOf("web", ["GH_TOKEN"]),
      hostOf("web", ["GH_TOKEN", "NPM_TOKEN"]),
    ]
    for (const other of others) expect(other).not.toBe(first)
    expect(new Set(others).size).toBe(others.length)
  })
})

describe("buildEnv with named secrets (RB7 'Environment', T194)", () => {
  const policy = join(WORK, SOURCE_POLICY_FILE)

  test("with NPM_TOKEN in the runner's own environment, the client's holds ZEKNO_BUILD_SECRET_0 and never NPM_TOKEN", () => {
    const home = tempDir("args-home")
    const own = marker("runner-own")
    const value = marker("npm")
    Object.assign(process.env, {
      PATH: "/usr/local/bin:/usr/bin:/bin",
      HOME: "/home/runner",
      NPM_TOKEN: own,
      ZEKNO_BUILD_SECRET_1: marker("left-in-the-runner"),
    })
    for (const name of ["DOCKER_HOST", "DOCKER_CONFIG", "DOCKER_CONTEXT"])
      delete process.env[name]
    delete process.env.XDG_RUNTIME_DIR
    const env = buildEnv({ dir: home, run: TOKEN, policy, secrets: [value] })
    expect(env).toEqual({
      PATH: "/usr/local/bin:/usr/bin:/bin",
      HOME: "/home/runner",
      BUILDX_CONFIG: join(resolve(home), "buildx"),
      BUILDX_GIT_INFO: "0",
      BUILDX_GIT_LABELS: "0",
      ZEKNO_BUILD_RUN: TOKEN,
      EXPERIMENTAL_BUILDKIT_SOURCE_POLICY: policy,
      ZEKNO_BUILD_SECRET_0: value,
    })
    expect(Object.values(env)).not.toContain(own)
    expect(env).not.toHaveProperty("NPM_TOKEN")
  })

  test("32 values, each under its place from 0; none for a build without secrets", () => {
    const home = tempDir("args-home")
    const values = MANY_SECRETS.map((name) => marker(name))
    const env = buildEnv({ dir: home, run: TOKEN, policy, secrets: values })
    const named = Object.keys(env).filter((name) =>
      name.startsWith("ZEKNO_BUILD_SECRET_")
    )
    expect(named).toEqual(values.map((_, i) => `ZEKNO_BUILD_SECRET_${i}`))
    values.forEach((value, i) => expect(env[secretVariable(i)]).toBe(value))
    const none = buildEnv({ dir: home, run: TOKEN, policy, secrets: [] })
    expect(
      Object.keys(none).some((name) => name.startsWith("ZEKNO_BUILD_SECRET_"))
    ).toBe(false)
  })

  test("a value with a NUL, or more than 32 values, throws, and the error names no value", () => {
    const home = tempDir("args-home")
    const value = marker("held")
    for (const secrets of [
      [`${value}\0rest`],
      [...MANY_SECRETS.map(() => value), value],
    ]) {
      let error: unknown
      try {
        buildEnv({ dir: home, run: TOKEN, policy, secrets })
      } catch (thrown) {
        error = thrown
      }
      expect(error).toBeInstanceOf(Error)
      expect(String(error)).not.toContain(value)
    }
  })
})

describe("secretValues: the values K16 opened, in the build's order (T194)", () => {
  test("by the build's names, in its order, from an object without a prototype as core opens them", () => {
    const opened = Object.assign(
      Object.create(null) as Record<string, string>,
      {
        NPM_TOKEN: marker("npm"),
        API_KEY: marker("api"),
        GREETING: marker("not-named"),
      }
    )
    expect(secretValues({ secrets: ["API_KEY", "NPM_TOKEN"] }, opened)).toEqual(
      [opened.API_KEY, opened.NPM_TOKEN]
    )
    expect(secretValues({ secrets: [] }, opened)).toEqual([])
  })

  test("a build secret K16 did not open throws, naming no value; an inherited name is not one", () => {
    const value = marker("opened")
    for (const name of ["MISSING", "constructor", "toString", "__proto__"]) {
      let error: unknown
      try {
        secretValues({ secrets: [name] }, { NPM_TOKEN: value })
      } catch (thrown) {
        error = thrown
      }
      expect(error).toBeInstanceOf(Error)
      expect(String(error)).not.toContain(value)
    }
  })

  test("the names the client gets values under are the runner's (RB7 'Names')", () => {
    expect(secretVariable(0)).toBe("ZEKNO_BUILD_SECRET_0")
    expect(secretVariable(31)).toBe("ZEKNO_BUILD_SECRET_31")
  })
})
