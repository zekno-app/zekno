/**
 * `rb8-args.ts` (specs/016-build-from-source, T220; contracts/runner.md
 * RB8): the list in RB8's order, what a check adds beside it, what it
 * never passes, the environment, and the command that hands each value on
 * from a file. Nothing here runs Docker.
 */
import { describe, expect, test } from "bun:test"

import { PROXY_NAMES } from "../../../../src/builder/args"
import { builtName, rb7Env } from "../build-runs/rb7-args"
import {
  codePath,
  neverPassedInRb8,
  planPath,
  rb8Args,
  rb8Command,
  rb8Env,
  type Rb8Options,
  valueFileOf,
  variableOf,
} from "./rb8-args"

const WORK = "/tmp/zekno-check-railpack-inputs/check-rp-vars-k1"
const HOME = "/tmp/zekno-check-railpack-inputs/home"
const TOKEN = "0123456789abcdef0123456789abcdef"
const DIGEST = `sha256:${"a".repeat(64)}`
const FRONTEND = `ghcr.io/railwayapp/railpack-frontend:v0.44.0@${DIGEST}`
const HASH = "b".repeat(64)
const BASE: Rb8Options = {
  app: "check-rp-vars",
  key: "k1",
  work: WORK,
  frontend: FRONTEND,
  secretsHash: HASH,
}
const PROXIES = PROXY_NAMES.flatMap((name) => ["--build-arg", `${name}=`])
const TAIL = [
  "--provenance=false",
  "--sbom=false",
  "--tag",
  builtName({ app: "check-rp-vars", key: "k1" }),
  "--metadata-file",
  `${WORK}/meta.json`,
  "--progress=rawjson",
  `${WORK}/code`,
]

describe("RB8's list", () => {
  test("is RB8's, in its order: the plan, the frontend by digest, cache-key, secrets-hash, the proxies, the network, the tag, the code folder", () => {
    expect(rb8Args(BASE)).toEqual([
      ...["docker", "buildx", "build", "--builder", "default"],
      ...["--file", `${WORK}/plan/plan.json`],
      ...["--build-arg", `BUILDKIT_SYNTAX=${FRONTEND}`],
      ...["--build-arg", "cache-key=zekno-check-rp-vars_"],
      ...["--build-arg", `secrets-hash=${HASH}`],
      ...PROXIES,
      ...["--network", "default"],
      ...TAIL,
    ])
  })

  test("each read is a --secret after secrets-hash, plain variables and secrets counted apart; R7's plain --build-arg after the proxies", () => {
    const list = rb8Args({
      ...BASE,
      reads: [
        { name: "API_URL", kind: "var" },
        { name: "CHECK_TOKEN", kind: "secret" },
        { name: "OTHER", kind: "var" },
      ],
      buildArgs: [["API_URL", "zekno-r7-value"]],
    })
    const at = list.indexOf(`secrets-hash=${HASH}`) + 1
    expect(list.slice(at, at + 6)).toEqual([
      ...["--secret", "id=API_URL,env=ZEKNO_BUILD_VAR_0"],
      ...["--secret", "id=CHECK_TOKEN,env=ZEKNO_BUILD_SECRET_0"],
      ...["--secret", "id=OTHER,env=ZEKNO_BUILD_VAR_1"],
    ])
    expect(list.slice(at + 6, at + 6 + PROXIES.length)).toEqual(PROXIES)
    expect(
      list.slice(at + 6 + PROXIES.length, at + 10 + PROXIES.length)
    ).toEqual(["--build-arg", "API_URL=zekno-r7-value", "--network", "default"])
  })

  test("R4's network none and fresh build, and --policy reset=true where buildx has it, at RB7's places", () => {
    const list = rb8Args({
      ...BASE,
      network: "none",
      fresh: true,
      policyReset: true,
    })
    const at = list.indexOf("--network")
    expect(list.slice(at, at + 7)).toEqual([
      ...["--network", "none", "--no-cache", "--pull"],
      ...["--policy", "reset=true", "--provenance=false"],
    ])
    expect(list.slice(-TAIL.length)).toEqual(TAIL)
  })

  test("refuses what RB8 never passes and what core would not sign", () => {
    const refused: Partial<Rb8Options>[] = [
      { frontend: "ghcr.io/railwayapp/railpack-frontend:v0.44.0" },
      { frontend: `zekno.invalid/frontend@${DIGEST}` },
      { secretsHash: "B".repeat(64) },
      { work: "/var/lib/zekno-unpacked/abc" },
      { app: "Check" },
      { builder: "a b" },
      { network: "host" as "none" },
      {
        reads: [
          { name: "API_URL", kind: "var" },
          { name: "API_URL", kind: "secret" },
        ],
      },
      { reads: [{ name: "GIT_AUTH_TOKEN", kind: "secret" }] },
      { reads: [{ name: "BUILDKIT_SYNTAX", kind: "var" }] },
      { reads: [{ name: "cache-key", kind: "var" }] },
      { buildArgs: [["HTTP_PROXY", "x"]] },
      { buildArgs: [["API_URL", "a\0b"]] },
    ]
    for (const change of refused) {
      let refusal = "none"
      try {
        rb8Args({ ...BASE, ...change })
      } catch (error) {
        refusal = (error as Error).message
      }
      expect({ change, refused: refusal !== "none" }).toEqual({
        change,
        refused: true,
      })
    }
  })

  test("neverPassedInRb8 names each flag RB8 never passes, a file other than the plan and a context other than the code folder", () => {
    const list = rb8Args(BASE)
    expect(neverPassedInRb8(list, WORK)).toEqual([])
    const head = list.slice(0, -1)
    expect(
      neverPassedInRb8(
        [
          ...head,
          ...["--output", "type=local,dest=/x", "-otype=tar", "--load"],
          ...["--network", "host", "--secret", "id=A,src=/etc/passwd"],
          ...["--ssh", "default", "--allow", "network.host"],
          ...["--file", "/etc/hostname", "-"],
        ],
        WORK
      )
    ).toEqual([
      "--output",
      "-otype=tar",
      "--load",
      "--network host",
      "--secret id=A,src=/etc/passwd",
      "--ssh",
      "--allow",
      "--file /etc/hostname",
      "a context other than the code folder",
    ])
    expect(planPath(WORK)).toBe(`${WORK}/plan/plan.json`)
    expect(codePath(WORK)).toBe(`${WORK}/code`)
  })

  test("variableOf counts plain variables and secrets apart, from 0", () => {
    const reads = [
      { name: "A", kind: "secret" },
      { name: "B", kind: "var" },
      { name: "C", kind: "secret" },
    ] as const
    expect([0, 1, 2].map((at) => variableOf(reads, at))).toEqual([
      "ZEKNO_BUILD_SECRET_0",
      "ZEKNO_BUILD_VAR_0",
      "ZEKNO_BUILD_SECRET_1",
    ])
    expect(() => variableOf(reads, 3)).toThrow("there is no read 3")
  })
})

describe("RB8's environment and command", () => {
  test("the environment is RB7's and the source policy in the work folder", () => {
    expect(rb8Env({ home: HOME, run: TOKEN, work: WORK })).toEqual({
      ...rb7Env({ home: HOME, run: TOKEN }),
      EXPERIMENTAL_BUILDKIT_SOURCE_POLICY: `${WORK}/source-policy.json`,
    })
    expect(() =>
      rb8Env({ home: HOME, run: TOKEN, work: "/var/lib/zekno-unpacked/a" })
    ).toThrow("not a folder under /tmp/zekno-check-*")
  })

  test("with no value: /usr/bin/timeout -k 2, env -i in the work folder with exactly the environment, then the list", () => {
    const env = rb8Env({ home: HOME, run: TOKEN, work: WORK })
    const list = rb8Args(BASE)
    expect(rb8Command(list, env, { work: WORK, timeoutSeconds: 900 })).toEqual([
      ...["/usr/bin/timeout", "-k", "2", "900", "env", "-i"],
      `--chdir=${WORK}`,
      ...Object.entries(env).map(([name, value]) => `${name}=${value}`),
      ...list,
    ])
  })

  test("with values: sh reads each file, removes it, and hands it on under its variable; no value is an argument", () => {
    const env = rb8Env({ home: HOME, run: TOKEN, work: WORK })
    const files = [valueFileOf(WORK, 0), valueFileOf(WORK, 1)]
    const command = rb8Command(rb8Args(BASE), env, {
      work: WORK,
      timeoutSeconds: 60,
      values: [
        { file: files[0]!, variable: "ZEKNO_BUILD_VAR_0" },
        { file: files[1]!, variable: "ZEKNO_BUILD_SECRET_0" },
      ],
    })
    expect(command.slice(0, 2)).toEqual(["sh", "-c"])
    expect(command.slice(3)).toEqual(["sh", ...files])
    const script = command[2]!
    expect(script).toContain(
      'v0=$(cat -- "${1}" && printf x); v0=${v0%x}; rm -f -- "${1}"'
    )
    expect(script).toContain(
      `exec '/usr/bin/timeout' '-k' '2' '60' 'env' '-i' '--chdir=${WORK}'`
    )
    expect(script).toContain(
      `"ZEKNO_BUILD_VAR_0=$v0" "ZEKNO_BUILD_SECRET_0=$v1" 'docker' 'buildx' 'build'`
    )
    expect(files).toEqual([`${WORK}/zekno-value-0`, `${WORK}/zekno-value-1`])
  })

  test("refuses a value under its variable in the environment, a bad limit, and a file or variable outside its form", () => {
    const env = rb8Env({ home: HOME, run: TOKEN, work: WORK })
    const list = rb8Args(BASE)
    expect(() =>
      rb8Command(
        list,
        { ...env, ZEKNO_BUILD_VAR_0: "x" },
        { work: WORK, timeoutSeconds: 60 }
      )
    ).toThrow("never in an argument")
    expect(() =>
      rb8Command(list, env, { work: WORK, timeoutSeconds: 1.5 })
    ).toThrow("whole number of seconds")
    expect(() =>
      rb8Command(list, env, {
        work: WORK,
        timeoutSeconds: 60,
        values: [{ file: "/etc/passwd", variable: "ZEKNO_BUILD_VAR_0" }],
      })
    ).toThrow("not a folder under /tmp/zekno-check-*")
    expect(() =>
      rb8Command(list, env, {
        work: WORK,
        timeoutSeconds: 60,
        values: [{ file: valueFileOf(WORK, 0), variable: "API_URL" }],
      })
    ).toThrow("does not fit RB8's list")
    expect(() =>
      rb8Command([], env, { work: WORK, timeoutSeconds: 1 })
    ).toThrow("needs a command")
  })
})
