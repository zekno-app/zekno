/**
 * What this core carries out (specs/016-build-from-source, contracts/core.md
 * CO7 and CO8; FR-008, FR-037, FR-037b, FR-037h, FR-081 to FR-083): the
 * table at step 2's column, the rows a deploy asks for, and the order of the
 * readers: a deploy that breaks a rule is `malformed` first, and only a
 * well-formed one that asks for a refused row is `unsupported_version`.
 *
 * Step 2 (T222) lifts `railpack` alone, with protocol 7 (CO17, T227): a
 * Railpack build with no secrets, `network: default` and `fresh` null or
 * below the deploy's `sequence` is carried out. `railpack_secrets`,
 * `railpack_fresh` and `railpack_no_network` stay refused, each later lift a
 * protocol number of its own; R4's result changes nothing here (T221).
 * `build_secrets` is as step 1b left it (T193).
 */
import { describe, expect, test } from "bun:test"

import { utf8 } from "../../src/crypto/encoding"
import {
  CARRIED_OUT,
  carriedOut,
  rowsAskedFor,
  type CarriedOutRow,
  type CarriedOutTable,
} from "../../src/deploy/carried-out"
import {
  readDeployV2Bytes,
  readDeployV2Format,
  readDeployV2Payload,
  readDeployV2PayloadBytes,
} from "../../src/deploy/message"
import { openSecrets } from "../../src/deploy/open"
import { RUNNER_PROTOCOL } from "../../src/protocol/session"
import type { SecretRecord } from "../../src/secrets/secret-record"
import {
  deployV2,
  payloadOf,
  reason,
  signV2,
  verify,
  world,
  type World,
} from "../support/deploy-v2"
import { setSecret } from "../support/helpers"
import {
  build,
  composeFor,
  hex,
  payload,
  railpackBuild,
} from "../support/payload-v2"

const ROWS: readonly CarriedOutRow[] = [
  "railpack",
  "build_secrets",
  "railpack_secrets",
  "railpack_fresh",
  "railpack_no_network",
  "predeploy",
]

/** CO7's columns, row by row: true where the row is refused. */
const COLUMNS: Record<
  "step 1" | "step 1b" | "step 2",
  Record<CarriedOutRow, boolean>
> = {
  "step 1": {
    railpack: true,
    build_secrets: true,
    railpack_secrets: true,
    railpack_fresh: true,
    railpack_no_network: true,
    predeploy: true,
  },
  "step 1b": {
    railpack: true,
    build_secrets: false,
    railpack_secrets: true,
    railpack_fresh: true,
    railpack_no_network: true,
    predeploy: true,
  },
  "step 2": {
    railpack: false,
    build_secrets: false,
    railpack_secrets: true,
    railpack_fresh: true,
    railpack_no_network: true,
    predeploy: true,
  },
}

/** The column this release carries out: step 2's, in protocol 7 (T222, T227). */
const SHIPPED = COLUMNS["step 2"]

const code = (json: unknown) => {
  const read = readDeployV2Payload(json)
  return read.ok ? "read" : read.error.code
}

/** The payload read by F4 to F6 only, as a deploy that keeps every rule. */
const formatOf = (json: unknown) => {
  const read = readDeployV2Format(json)
  if (!read.ok) throw new Error(`a fixture did not read: ${read.error.code}`)
  return read
}

/** A table with only these rows refused. */
const refusing = (...rows: CarriedOutRow[]): CarriedOutTable =>
  Object.fromEntries(
    ROWS.map((row) => [row, { refused: rows.includes(row) }])
  ) as unknown as CarriedOutTable

/** The table of one of CO7's columns. */
const tableOf = (column: Record<CarriedOutRow, boolean>) =>
  refusing(...ROWS.filter((row) => column[row]))

/** What this release answers a well-formed deploy that asks for these rows. */
const shippedAnswer = (asked: readonly CarriedOutRow[]) =>
  asked.some((row) => SHIPPED[row]) ? "unsupported_version" : "read"

const NPM_TOKEN = { name: "NPM_TOKEN", hash: hex(4), version: 1 }
const OTHER = { name: "OTHER", hash: hex(5), version: 2 }
const PREDEPLOY = { service: "web", command: ["bun", "migrate"], timeout: 60 }
/** The payload's own number: `fresh` may be at most this (CO2). */
const SEQUENCE = 42

/** Each row of CO7, a deploy that asks for it, and every row that deploy asks for. */
const CASES: [CarriedOutRow, Record<string, unknown>, CarriedOutRow[]][] = [
  ["railpack", payload({ builds: [railpackBuild()] }), ["railpack"]],
  [
    "build_secrets",
    payload({
      secrets: [NPM_TOKEN],
      builds: [build({ secrets: ["NPM_TOKEN"] }, [NPM_TOKEN])],
    }),
    ["build_secrets"],
  ],
  [
    "railpack_secrets",
    payload({
      secrets: [NPM_TOKEN],
      builds: [railpackBuild({ secrets: ["NPM_TOKEN"] }, [NPM_TOKEN])],
    }),
    ["railpack", "build_secrets", "railpack_secrets"],
  ],
  [
    "railpack_fresh",
    payload({ builds: [railpackBuild({ fresh: SEQUENCE })] }),
    ["railpack", "railpack_fresh"],
  ],
  [
    "railpack_no_network",
    payload({ builds: [railpackBuild({ network: "none" })] }),
    ["railpack", "railpack_no_network"],
  ],
  ["predeploy", payload({ predeploy: PREDEPLOY }), ["predeploy"]],
]

describe("CO7: the table at step 2", () => {
  test("one entry per row of CO7, in its order, each as step 2's column says", () => {
    expect(Object.keys(CARRIED_OUT)).toEqual([...ROWS])
    for (const row of ROWS)
      expect([row, CARRIED_OUT[row].refused]).toEqual([row, SHIPPED[row]])
  })

  test.each([
    ["step 1b", "step 1", "build_secrets"],
    ["step 2", "step 1b", "railpack"],
  ] as const)(
    "%s's column lifts one row of %s's, %s; every other row stays",
    (step, before, lifted) => {
      for (const row of ROWS)
        expect([row, COLUMNS[before][row] !== COLUMNS[step][row]]).toEqual([
          row,
          row === lifted,
        ])
      expect(COLUMNS[step][lifted]).toBe(false)
    }
  )

  test("step 2's lift ships with protocol 7; step 1b's stays, and the Railpack rows stay refused (CO17, T227)", () => {
    expect(RUNNER_PROTOCOL).toBe(7)
    expect(CARRIED_OUT.railpack.refused).toBe(false)
    expect(CARRIED_OUT.build_secrets.refused).toBe(false)
    // Secrets until FR-089a's checks, fresh whatever R4 shows, no network by point 18.
    for (const row of [
      "railpack_secrets",
      "railpack_fresh",
      "railpack_no_network",
      "predeploy",
    ] as const)
      expect([row, CARRIED_OUT[row].refused]).toEqual([row, true])
  })

  test("is frozen, all the way down", () => {
    expect(Object.isFrozen(CARRIED_OUT)).toBe(true)
    for (const row of ROWS) expect(Object.isFrozen(CARRIED_OUT[row])).toBe(true)
  })
})

describe("CO7: each row alone", () => {
  test.each(CASES)("%s", (row, json, asked) => {
    const read = formatOf(json)
    expect(rowsAskedFor(read.value)).toEqual(asked)
    // As step 2's column says.
    expect(code(json)).toBe(shippedAnswer(asked))
    // Refused by a table that refuses only this row; carried out once every row is lifted.
    expect(carriedOut(read, refusing(row))).toEqual({
      ok: false,
      error: { code: "unsupported_version", message: expect.any(String) },
    })
    expect(carriedOut(read, refusing())).toBe(read)
    // Lifting this row alone carries it out only when the deploy asks for no other.
    const others = ROWS.filter((one) => one !== row)
    expect(carriedOut(read, refusing(...others)).ok).toBe(asked.length === 1)
  })

  test("a Railpack build's fresh below the deploy's number asks for no fresh row", () => {
    const read = formatOf(
      payload({ builds: [railpackBuild({ fresh: SEQUENCE - 1 })] })
    )
    expect(rowsAskedFor(read.value)).toEqual(["railpack"])
  })
})

describe("step 2: a Railpack build with no secret, network default and fresh below the deploy's number (T222, T227)", () => {
  test("reads through readDeployV2Payload in every such combination, alone and beside a Dockerfile build", () => {
    const API_URL = { name: "API_URL", value: "https://api.example.com" }
    for (const fresh of [null, 1, SEQUENCE - 1])
      for (const args of [[], [API_URL]]) {
        const made = railpackBuild({ fresh, args })
        const json = payload({ builds: [made] })
        expect(rowsAskedFor(formatOf(json).value)).toEqual(["railpack"])
        expect([fresh, args, code(json)]).toEqual([fresh, args, "read"])
        const beside = [made, build({ args })].sort((a, b) =>
          a.key < b.key ? -1 : 1
        )
        expect(code(payload({ builds: beside }))).toBe("read")
      }
  })
})

describe("CO7: a deploy that hits two rows", () => {
  test("is still one refusal", () => {
    const json = payload({
      secrets: [NPM_TOKEN],
      builds: [
        railpackBuild({ secrets: ["NPM_TOKEN"], network: "none" }, [NPM_TOKEN]),
      ],
      predeploy: PREDEPLOY,
    })
    expect(rowsAskedFor(formatOf(json).value).length).toBeGreaterThan(2)
    expect(readDeployV2Payload(json)).toEqual({
      ok: false,
      error: { code: "unsupported_version", message: expect.any(String) },
    })
  })
})

describe("CO7: malformed before unsupported_version", () => {
  test("a Railpack build that breaks a rule is malformed", () => {
    const good = railpackBuild()
    for (const broken of [
      { ...good, key: hex(0) },
      { ...good, timeout: 0 },
      railpackBuild({
        builder: { ...good.builder, version: "1" } as typeof good.builder,
      }),
      railpackBuild({ fresh: SEQUENCE + 1 }),
    ])
      expect(code(payload({ builds: [broken] }))).toBe("malformed")
    const asking = railpackBuild({ secrets: ["NPM_TOKEN"] }, [NPM_TOKEN])
    // Its build secret not listed, with a pre-deploy command beside it.
    expect(code(payload({ builds: [asking], predeploy: PREDEPLOY }))).toBe(
      "malformed"
    )
  })
})

describe("CO7: Dockerfile builds with no secret are carried out", () => {
  const variants = [] as ReturnType<typeof build>[]
  for (const network of ["default", "none"] as const)
    for (const fresh of [null, 1, SEQUENCE])
      for (const target of [null, "prod"])
        for (const args of [[], [{ name: "NODE_ENV", value: "production" }]])
          variants.push(
            build({
              builder: { name: "dockerfile", dockerfile: "Dockerfile", target },
              network,
              fresh,
              args,
            })
          )

  test("in every allowed combination, alone", () => {
    for (const made of variants) {
      const json = payload({ builds: [made] })
      expect(rowsAskedFor(formatOf(json).value)).toEqual([])
      expect([made, code(json)]).toEqual([made, "read"])
    }
  })

  test("several together, beside routes and a health check", () => {
    const builds = variants
      .filter((_, n) => n % 3 === 0)
      .map((made, n) =>
        build({
          ...made,
          key: undefined,
          pack: { ...made.pack, hash: hex(600 + n) },
        })
      )
      .sort((a, b) => (a.key < b.key ? -1 : 1))
    expect(builds.length).toBeGreaterThan(1)
    expect(
      code(
        payload({
          builds,
          health: { timeout: 60, services: [{ service: "web", http: null }] },
          routes: [{ domain: "demo.example.com", service: "web", port: 3000 }],
        })
      )
    ).toBe("read")
  })
})

/** The listed hash of a secret record: the fingerprint of its sealed value. */
const hashOf = (record: SecretRecord) =>
  payloadOf(record.envelope).hash as string

/** Sets `name` for web in this world, at version 1. */
const setFor = (w: World, name: string, value: string) =>
  setSecret({
    relay: w.relay,
    trust: w.trust,
    server: w.server,
    signer: w.founder.signer,
    name,
    value,
  })

describe("step 1b: a Dockerfile build that reads named secrets is carried out (FR-037)", () => {
  test("reads with one secret and with two, with any network and fresh", () => {
    const secrets = [NPM_TOKEN, OTHER]
    for (const read of [["NPM_TOKEN"], ["NPM_TOKEN", "OTHER"], ["OTHER"]])
      for (const network of ["default", "none"] as const)
        for (const fresh of [null, SEQUENCE]) {
          const json = payload({
            secrets,
            builds: [build({ secrets: read, network, fresh }, secrets)],
          })
          expect(rowsAskedFor(formatOf(json).value)).toEqual(["build_secrets"])
          expect([read, network, fresh, code(json)]).toEqual([
            read,
            network,
            fresh,
            "read",
          ])
        }
  })

  test("verifyDeployV2 accepts it, and openSecrets opens its secrets; the value is in no signed or kept field", async () => {
    const w = await world()
    // A value made for this test, so a search for it finds only where it must be.
    const marker = `marker-${crypto.randomUUID()}`
    const record = await setFor(w, "NPM_TOKEN", marker)
    const made = build({ secrets: ["NPM_TOKEN"] }, [
      { name: "NPM_TOKEN", hash: hashOf(record) },
    ])
    const { envelope } = await deployV2(w, {
      statements: [record.envelope],
      builds: [made],
    })
    expect(payloadOf(envelope).builds).toEqual([made])
    const result = verify(w, envelope, { records: [record] })
    if (!result.ok) throw new Error(result.error.code)
    expect(result.value.deploy.builds).toEqual([made])
    expect(openSecrets(result.value, w.server.secretKey)).toEqual({
      ok: true,
      value: { NPM_TOKEN: marker },
    })
    for (const kept of [
      JSON.stringify(envelope),
      JSON.stringify(payloadOf(envelope)),
      JSON.stringify(record),
      JSON.stringify(result.value.nextState),
      JSON.stringify(result.value.deploy),
    ])
      expect(kept.includes(marker)).toBe(false)
  })

  test("a credential name is still malformed, read, signed or handed to the runner (FR-037b, check L14)", async () => {
    for (const name of [
      "GIT_AUTH_TOKEN",
      "git_auth_token",
      "GIT_AUTH_HEADER",
      "HTTP_AUTH_TOKEN_GITHUB",
      "Http_Auth_Header_example",
    ]) {
      const secrets = [{ name, hash: hex(9), version: 1 }]
      const made = build({ secrets: [name] }, secrets)
      expect([name, code(payload({ secrets, builds: [made] }))]).toEqual([
        name,
        "malformed",
      ])
    }
    // A near name is a secret like any other, now carried out.
    for (const name of ["HTTP_AUTH_TOKEN", "GIT_AUTH_TOKENS"]) {
      const secrets = [{ name, hash: hex(9), version: 1 }]
      const made = build({ secrets: [name] }, secrets)
      expect([name, code(payload({ secrets, builds: [made] }))]).toEqual([
        name,
        "read",
      ])
    }

    const w = await world()
    const record = await setFor(w, "GIT_AUTH_TOKEN", "a value")
    const listed = [{ name: "GIT_AUTH_TOKEN", hash: hashOf(record) }]
    const made = build({ secrets: ["GIT_AUTH_TOKEN"] }, listed)
    // zekno never signs it.
    const signing = deployV2(w, {
      statements: [record.envelope],
      builds: [made],
    })
    await expect(signing).rejects.toMatchObject({ code: "invalid_argument" })
    // Signed anyway, by a member's own program: refused, and no number used.
    const { envelope } = await deployV2(w, { statements: [record.envelope] })
    const hand = {
      ...payloadOf(envelope),
      compose: composeFor("web", [made]),
      builds: [made],
    }
    const signed = await signV2(hand, w.founder.signer)
    const refused = verify(w, signed, { records: [record] })
    expect(reason(refused)).toBe("malformed")
    // The same deploy without the build is accepted: only the build's name is refused.
    expect(reason(verify(w, envelope, { records: [record] }))).toBe("accepted")
  })

  test("a Railpack build with secrets is still unsupported_version, even at step 2's column (FR-037h)", async () => {
    const json = payload({
      secrets: [NPM_TOKEN],
      builds: [railpackBuild({ secrets: ["NPM_TOKEN"] }, [NPM_TOKEN])],
    })
    const read = formatOf(json)
    expect(rowsAskedFor(read.value)).toContain("railpack_secrets")
    expect(code(json)).toBe("unsupported_version")
    expect(carriedOut(read, tableOf(COLUMNS["step 2"]))).toMatchObject({
      ok: false,
      error: { code: "unsupported_version" },
    })

    const w = await world()
    const record = await setFor(w, "NPM_TOKEN", "a value")
    const made = railpackBuild({ secrets: ["NPM_TOKEN"] }, [
      { name: "NPM_TOKEN", hash: hashOf(record) },
    ])
    const { envelope } = await deployV2(w, {
      statements: [record.envelope],
      builds: [made],
    })
    expect(reason(verify(w, envelope, { records: [record] }))).toBe(
      "unsupported_version"
    )
  })
})

describe("CO8: the readers that do not judge what a runner carries out", () => {
  test.each(CASES)(
    "readDeployV2Format and readDeployV2Bytes read %s; the payload readers answer as step 2's column",
    (_, json, asked) => {
      const read = formatOf(json)
      const bytes = utf8(JSON.stringify(read.value))
      expect(readDeployV2Bytes(bytes).ok).toBe(true)
      const payloadRead = readDeployV2PayloadBytes(bytes)
      expect(payloadRead.ok ? "read" : payloadRead.error.code).toBe(
        shippedAnswer(asked)
      )
    }
  )
})
