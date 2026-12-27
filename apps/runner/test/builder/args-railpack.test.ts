/**
 * The build command for Railpack (specs/016-build-from-source, step 2,
 * T232; contracts/runner.md RB8 list and "Environment"; FR-034, FR-035,
 * FR-036d). Beside args.test.ts, which would pass 500 lines.
 *
 * Check R7 (record mode, the Mac's ARM64 stand-in, the floor on the
 * containerd store, 2026-12-01; results/step2-mac.md): a Railpack build
 * step reads a plain variable only when the plan names it under `secrets`
 * (which `railpack prepare` writes when it is given the variable as `--env
 * NAME=value`) and the build gives it as a build secret, `--secret
 * id=NAME,env=…`, in the step's environment; given as `--build-arg`, or
 * from a plan that does not name it, the step read nothing. Check R8: with
 * the value and `secrets-hash` changed the step ran again; with the value
 * changed and `secrets-hash` left, it did not. So, by pick 3 of 2026-12-01
 * (research/step2-decisions.md), RB8's first form: each signed arg, `i`
 * from 0 in the signed order, is `--secret id=<NAME>,env=ZEKNO_BUILD_VAR_<i>`
 * right after `secrets-hash`, its value only in `ZEKNO_BUILD_VAR_<i>` of the
 * client's environment, never `--build-arg <NAME>=<value>`, and
 * `secrets-hash` is core's `secretsHash(build, listed)` with the listing
 * empty. Real Docker: R1, R7, R8, R9 (T246). Nothing here starts a process.
 */
import { afterEach, describe, expect, test } from "bun:test"
import { secretsHash } from "@workspace/core"

import {
  buildEnv,
  PROXY_NAMES,
  railpackArgs,
  varValues,
  varVariable,
} from "../../src/builder/args"
import { SOURCE_POLICY_VARIABLE } from "../../src/builder/policy"
import { tempDir } from "../support/helpers"
import { rb8Args } from "../support/linux-server/railpack-inputs/rb8-args"
import {
  FRONTEND,
  KEY,
  MANY,
  ONE,
  railpackInput,
  SEQUENCE,
  WORK,
  type Arg,
} from "./args-lists"

const saved = { ...process.env }
afterEach(() => {
  for (const name of Object.keys(process.env))
    if (!(name in saved)) delete process.env[name]
  Object.assign(process.env, saved)
})

const PROXIES = PROXY_NAMES.flatMap((name) => ["--build-arg", `${name}=`])
const hashOf = (args: Arg[]) => secretsHash({ args, secrets: [] }, [])

/** The options of `docker buildx build` that take a value, so a value is never read as a flag. */
const WITH_VALUE = new Set([
  ...["--builder", "--file", "-f", "--target", "--network", "--build-arg"],
  ...["--secret", "--add-host", "--policy", "--tag", "-t", "--platform"],
  ...["--metadata-file", "--progress", "--label", "--output", "-o"],
  ...["--cache-from", "--cache-to", "--iidfile", "--ssh", "--allow"],
  ...["--attest", "--build-context", "--cgroup-parent", "--security-opt"],
])
const NEVER = new Set([
  ...["--allow", "--ssh", "--build-context", "--output", "-o", "--load"],
  ...["--push", "--attest", "--cgroup-parent", "--security-opt"],
  ...["--target", "--add-host", "--no-cache", "--pull", "--iidfile"],
])

/**
 * What RB8 never passes, read from a Railpack list option by option, each
 * with its value: RB7's "Never passed" but the plan's `--file` and the one
 * `BUILDKIT_SYNTAX`, and what a Railpack build never has at protocol 7 (a
 * target, a salt host, a fresh build). The context must be `<work>/code`.
 */
function neverPassed(list: readonly string[], work: string): string[] {
  const found: string[] = []
  const contexts: string[] = []
  const syntax: string[] = []
  for (let at = 2; at < list.length; at++) {
    const word = list[at]!
    if (!word.startsWith("-")) {
      contexts.push(word)
      continue
    }
    const equals = word.startsWith("--") ? word.indexOf("=") : -1
    const flag = equals > 0 ? word.slice(0, equals) : word
    const value =
      equals > 0
        ? word.slice(equals + 1)
        : WITH_VALUE.has(word)
          ? (list[++at] ?? "")
          : ""
    if (NEVER.has(flag) || /^-o./.test(word)) found.push(word)
    if (flag === "--network" && value !== "default")
      found.push(`--network ${value}`)
    if (
      flag === "--secret" &&
      !/^id=[A-Za-z_]\w*,env=ZEKNO_BUILD_VAR_\d+$/.test(value)
    )
      found.push(`--secret ${value}`)
    if (
      (flag === "--file" || flag === "-f") &&
      value !== `${work}/plan/plan.json`
    )
      found.push(`--file ${value}`)
    if (flag === "--build-arg" && /^BUILDKIT_SYNTAX=/i.test(value))
      syntax.push(value)
    if (flag === "--policy" && value !== "reset=true")
      found.push(`--policy ${value}`)
  }
  if (contexts.length !== 1 || contexts[0] !== `${work}/code`)
    found.push(`the context ${contexts.join(" ")}`)
  if (list.includes("-")) found.push("-")
  if (syntax.length !== 1 || syntax[0] !== `BUILDKIT_SYNTAX=${FRONTEND}`)
    found.push(`BUILDKIT_SYNTAX ${syntax.join(" ")}`)
  return found
}

describe("railpackArgs (RB8)", () => {
  test("the list for a build with no plain variable, exactly and in RB8's order: secrets-hash still passed", () => {
    expect(railpackArgs(railpackInput())).toEqual([
      ...["buildx", "build", "--builder", "default"],
      ...["--file", `${WORK}/plan/plan.json`],
      ...["--build-arg", `BUILDKIT_SYNTAX=${FRONTEND}`],
      ...["--build-arg", "cache-key=zekno-web_"],
      ...["--build-arg", `secrets-hash=${hashOf([])}`],
      ...PROXIES,
      ...["--network", "default"],
      ...["--provenance=false", "--sbom=false"],
      ...["--tag", `zekno.invalid/web:${KEY}`],
      ...["--metadata-file", `${WORK}/meta.json`],
      ...["--progress=rawjson", `${WORK}/code`],
    ])
  })

  test("one plain variable and 32: each a build secret of the runner's name, in the signed order, right after secrets-hash; with --policy reset=true where buildx has it", () => {
    expect(railpackArgs(railpackInput({ args: ONE, policy: true }))).toEqual([
      ...["buildx", "build", "--builder", "default"],
      ...["--file", `${WORK}/plan/plan.json`],
      ...["--build-arg", `BUILDKIT_SYNTAX=${FRONTEND}`],
      ...["--build-arg", "cache-key=zekno-web_"],
      ...["--build-arg", `secrets-hash=${hashOf(ONE)}`],
      ...["--secret", "id=NODE_ENV,env=ZEKNO_BUILD_VAR_0"],
      ...PROXIES,
      ...["--network", "default", "--policy", "reset=true"],
      ...["--provenance=false", "--sbom=false"],
      ...["--tag", `zekno.invalid/web:${KEY}`],
      ...["--metadata-file", `${WORK}/meta.json`],
      ...["--progress=rawjson", `${WORK}/code`],
    ])
    const list = railpackArgs(railpackInput({ args: MANY }))
    const after = list.indexOf(`secrets-hash=${hashOf(MANY)}`) + 1
    expect(list.slice(after, after + 64)).toEqual(
      MANY.flatMap(({ name }, i) => [
        "--secret",
        `id=${name},env=ZEKNO_BUILD_VAR_${i}`,
      ])
    )
    expect(list.slice(after + 64, after + 64 + PROXIES.length)).toEqual(PROXIES)
  })

  test("the cache key ends with `_`, which no app's name holds, so no two apps' keys make one cache folder's name, whatever a plan calls its caches (security-review.md S3-4; check R9 on 2026-12-27)", () => {
    const keyOf = (app: string) =>
      railpackArgs({ ...railpackInput(), app })
        .find((word) => word.startsWith("cache-key="))!
        .slice("cache-key=".length)
    // The frontend names a cache folder `<cache-key>-<the cache's name>`: R9 found app
    // check-rp-pre's cache fix-node-modules in app check-rp-pre-fix's node-modules.
    const folder = (app: string, cache: string) => `${keyOf(app)}-${cache}`
    expect(keyOf("check-rp-pre")).toBe("zekno-check-rp-pre_")
    expect(folder("check-rp-pre", "fix-node-modules")).not.toBe(
      folder("check-rp-pre-fix", "node-modules")
    )
    expect(folder("a", "b_-c")).not.toBe(folder("a-b", "c"))
    // An app's name holds no `_` (core's APP_NAME), and a list is made for no other name.
    expect(() => keyOf("a_")).toThrow()
    expect(() => keyOf("a_b")).toThrow()
  })

  test("is the list checks R7 and R8 ran on real Docker before args.ts existed (rb8-args.ts), for 0, 1 and 32 variables, with and without --policy", () => {
    const work = "/tmp/zekno-check-rb8/work"
    for (const args of [[], ONE, MANY])
      for (const policy of [false, true])
        expect(
          railpackArgs({ ...railpackInput({ args, policy }), work })
        ).toEqual(
          rb8Args({
            app: "web",
            key: KEY,
            work,
            frontend: FRONTEND,
            secretsHash: hashOf(args),
            reads: args.map(({ name }) => ({ name, kind: "var" as const })),
            policyReset: policy,
          }).slice(1)
        )
  })

  test("no variable is ever a build argument, and no value is ever in an argument", () => {
    const args: Arg[] = [
      { name: "API_URL", value: "https://api.example.com/zekno-marker" },
      { name: "GREETING", value: "--network=host" },
      { name: "SHELL_LIKE", value: "$(touch /tmp/pwned)" },
      { name: "SPACED", value: "a b,env=PATH" },
    ]
    const list = railpackArgs(railpackInput({ args }))
    for (const { name, value } of args) {
      expect(list.some((word) => word.startsWith(`${name}=`))).toBe(false)
      expect(list.some((word) => word.includes(value))).toBe(false)
    }
    const buildArgs = list.filter((_, i) => list[i - 1] === "--build-arg")
    expect(buildArgs.map((each) => each.split("=")[0])).toEqual([
      "BUILDKIT_SYNTAX",
      "cache-key",
      "secrets-hash",
      ...PROXY_NAMES,
    ])
  })

  test("secrets-hash is core's of the signed values: a changed value, name or order of reads changes it (R8)", () => {
    const of = (args: Arg[]) =>
      railpackArgs(railpackInput({ args })).find((word) =>
        word.startsWith("secrets-hash=")
      )
    const base = of([{ name: "API_URL", value: "one" }])
    expect(base).toBe(
      `secrets-hash=${hashOf([{ name: "API_URL", value: "one" }])}`
    )
    expect(of([{ name: "API_URL", value: "two" }])).not.toBe(base)
    expect(of([{ name: "API_URLS", value: "one" }])).not.toBe(base)
    expect(of([])).not.toBe(base)
    expect(of([{ name: "API_URL", value: "one" }])).toBe(base)
  })

  test("every combination of variables (0, 1, 32) and --policy: none of what RB8 never passes; the context <work>/code, never -; BUILDKIT_SYNTAX exactly the signed reference", () => {
    for (const args of [[], ONE, MANY])
      for (const policy of [false, true]) {
        const list = railpackArgs(railpackInput({ args, policy }))
        expect([args.length, policy, neverPassed(list, WORK)]).toEqual([
          args.length,
          policy,
          [],
        ])
        expect(list.slice(0, 2)).toEqual(["buildx", "build"])
        expect(list.at(-1)).toBe(`${WORK}/code`)
      }
  })

  test("what a deploy never signs for a Railpack build, or a list it would not make, throws", () => {
    const bad = [
      // A Dockerfile build has RB7's list.
      {
        ...railpackInput(),
        build: {
          ...railpackInput().build,
          builder: {
            name: "dockerfile" as const,
            dockerfile: "Dockerfile",
            target: null,
          },
        },
      },
      // CO7's step 2 column: secrets, no network and a fresh build stay refused.
      railpackInput({ secrets: ["NPM_TOKEN"] }),
      railpackInput({ network: "none" }),
      railpackInput({ fresh: SEQUENCE }),
      // A frontend without its digest, or under zekno.invalid.
      railpackInput({
        frontend: "ghcr.io/railwayapp/railpack-frontend:v0.44.0",
      }),
      railpackInput({ frontend: `zekno.invalid/x@sha256:${"a".repeat(64)}` }),
      // Names never given to a Railpack build (CO6, pick 3), in any case.
      ...["RAILPACK_BUILD_CMD", "railpack_x", "MISE_ENV", "Mise_x"].map(
        (name) => railpackInput({ args: [{ name, value: "x" }] })
      ),
      ...["GIT_AUTH_TOKEN", "HTTP_PROXY", "BUILDKIT_SYNTAX", "PATH"].map(
        (name) => railpackInput({ args: [{ name, value: "x" }] })
      ),
      railpackInput({ args: [{ name: "1BAD", value: "x" }] }),
      railpackInput({ args: [{ name: "A", value: "x\0y" }] }),
      railpackInput({ args: [...MANY, { name: "ZZ", value: "x" }] }),
      railpackInput({ args: [ONE[0]!, ONE[0]!] }),
      { ...railpackInput(), context: null },
      { ...railpackInput(), context: "--builder" },
      { ...railpackInput(), work: "relative/work" },
      { ...railpackInput(), app: "Web" },
    ]
    for (const each of bad) expect(() => railpackArgs(each)).toThrow()
    // A fresh build of an earlier deploy is not this one's: the list is made, with no --no-cache.
    expect(railpackArgs(railpackInput({ fresh: SEQUENCE - 1 }))).not.toContain(
      "--no-cache"
    )
  })
})

describe("buildEnv for Railpack (RB8 'Environment')", () => {
  const TOKEN = "0123456789abcdef0123456789abcdef"

  test("RB7's names, and each plain variable's value under ZEKNO_BUILD_VAR_<i> only, when the runner holds many others", () => {
    const home = tempDir("args-home")
    Object.assign(process.env, {
      HOME: "/home/runner",
      API_URL: "from the runner's own environment",
      ZEKNO_BUILD_VAR_9: "left from somewhere",
    })
    const policy = `${WORK}/source-policy.json`
    const plain = buildEnv({ dir: home, run: TOKEN, policy })
    const env = buildEnv({
      dir: home,
      run: TOKEN,
      policy,
      vars: varValues(railpackInput({ args: MANY }).build),
    })
    expect(Object.keys(env).sort()).toEqual(
      [
        ...Object.keys(plain),
        ...MANY.map((_, i) => `ZEKNO_BUILD_VAR_${i}`),
      ].sort()
    )
    for (const [i, { value }] of MANY.entries())
      expect(env[varVariable(i)]).toBe(value)
    expect(env.API_URL).toBeUndefined()
    expect(env.ZEKNO_BUILD_VAR_9).toBe(MANY[9]!.value)
    expect(
      Object.keys(env).some((name) => name.startsWith("ZEKNO_BUILD_SECRET_"))
    ).toBe(false)
    expect(env.BUILDKIT_SYNTAX).toBeUndefined()
    expect(env[SOURCE_POLICY_VARIABLE]).toBe(policy)
    expect(env).toMatchObject({
      BUILDX_GIT_INFO: "0",
      BUILDX_GIT_LABELS: "0",
      ZEKNO_BUILD_RUN: TOKEN,
    })
    // No variable: exactly RB7's environment.
    expect(buildEnv({ dir: home, run: TOKEN, policy, vars: [] })).toEqual(plain)
  })

  test("varValues gives the signed values in their order; secrets and variables together, 33 values or a NUL throw", () => {
    expect(varValues(railpackInput({ args: ONE }).build)).toEqual([
      "production",
    ])
    expect(varValues(railpackInput({ args: MANY }).build)).toEqual(
      MANY.map((arg) => arg.value)
    )
    const home = tempDir("args-home")
    const base = { dir: home, run: TOKEN, policy: `${WORK}/source-policy.json` }
    for (const bad of [
      { ...base, vars: ["x"], secrets: ["y"] },
      { ...base, vars: Array.from({ length: 33 }, () => "x") },
      { ...base, vars: ["x\0y"] },
    ])
      expect(() => buildEnv(bad)).toThrow()
    expect(varVariable(31)).toBe("ZEKNO_BUILD_VAR_31")
  })
})
