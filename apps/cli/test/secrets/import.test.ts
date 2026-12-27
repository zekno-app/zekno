/**
 * `zekno secret import <file>` (specs/006-cli-small-features, User Story 3,
 * contracts/import.md, mock-up 4): how the names are grouped and the limits,
 * storing every value in one write or none (FR-019), and the command at a
 * terminal, through the stand-in terminal and with no terminal. A value from
 * the file is never anywhere but in its sealed record (FR-021): every output,
 * every file of the profile and project folders, and every argument of a
 * process started are searched for each one.
 *
 * This file: storing. The command is in import-command.test.ts and
 * import-command-quiet.test.ts.
 */
import { describe, expect, spyOn, test } from "bun:test"
import { chmodSync, readdirSync, readFileSync, writeFileSync } from "node:fs"

import { importGroups } from "../../src/commands/secret"
import { openTeam, type Team } from "../../src/cli/context"
import {
  importTooMany,
  importTooManyRecords,
  importTooManySecrets,
  prepareSecretImport,
  storeSecrets,
} from "../../src/ops/secret"
import { ready } from "../support/helpers"
import {
  WEB,
  secret,
  entriesOf,
  storeOf,
  holding,
  listed,
  manyValues,
} from "./import-helpers"

describe("storing (contracts/import.md, Names and Limits; research R9)", () => {
  test("prepareSecretImport groups the names in the file's order, and gives each value its next version", async () => {
    const m = await ready()
    m.typing("hello")
    expect(
      await m.zekno(
        "secret",
        "set",
        "GREETING",
        "--app",
        "web",
        "--server",
        "dev"
      )
    ).toBe(0)
    const text = [
      `DATABASE_URL=${secret("db")}`,
      `SESSION_KEY=${secret("session")}`,
      `GREETING=${secret("greeting")}`,
      `PATH=${secret("path")}`,
      `my-var=${secret("var")}`,
      "EMPTY=",
      `${"K".repeat(129)}=${secret("long")}`,
      `STRIPE_KEY=${secret("stripe")}`,
      `BIG=${"x".repeat(65 * 1024)}`,
    ].join("\n")
    const plan = await prepareSecretImport(m.deps, WEB, entriesOf(text), ".env")
    expect(importGroups(plan)).toEqual([
      ["new", "DATABASE_URL, SESSION_KEY, STRIPE_KEY"],
      ["replaces", "GREETING"],
      [
        "left out",
        "PATH (zekno keeps this name), line 5 (not a valid name), line 6 (empty), line 7 (a name longer than 128 characters), line 9 (larger than 64 KiB)",
      ],
    ])
    expect(
      plan.values.map(({ name, version, replaces }) => ({
        name,
        version,
        replaces,
      }))
    ).toEqual([
      { name: "DATABASE_URL", version: 1, replaces: false },
      { name: "SESSION_KEY", version: 1, replaces: false },
      { name: "GREETING", version: 2, replaces: true },
      { name: "STRIPE_KEY", version: 1, replaces: false },
    ])
    // Nothing was stored: preparing writes nothing.
    expect(holding(m.home)).toEqual([])
  }, 30_000)

  test("a name whose latest change was a removal is new, and gets the version after the removal", async () => {
    const m = await ready()
    m.typing("one")
    expect(
      await m.zekno("secret", "set", "GONE", "--app", "web", "--server", "dev")
    ).toBe(0)
    expect(
      await m.zekno("secret", "rm", "GONE", "--app", "web", "--server", "dev")
    ).toBe(0)
    const plan = await prepareSecretImport(
      m.deps,
      WEB,
      entriesOf(`GONE=${secret("gone")}`),
      ".env"
    )
    expect(importGroups(plan)).toEqual([["new", "GONE"]])
    expect(plan.values.map(({ name, version }) => ({ name, version }))).toEqual(
      [{ name: "GONE", version: 3 }]
    )
  }, 30_000)

  test("storeSecrets writes the store once, one new record per value at its version; secret ls lists them", async () => {
    const m = await ready()
    m.typing("hello")
    expect(
      await m.zekno(
        "secret",
        "set",
        "GREETING",
        "--app",
        "web",
        "--server",
        "dev"
      )
    ).toBe(0)
    const plan = await prepareSecretImport(
      m.deps,
      WEB,
      entriesOf(`A=${secret("a")}\nGREETING=${secret("g")}\nB=${secret("b")}`),
      ".env"
    )
    const records = plan.secrets.records.length
    const save = spyOn(plan.team.store, "saveSecrets")
    const changes = await storeSecrets(plan)
    expect(save).toHaveBeenCalledTimes(1)
    expect(changes).toEqual([
      { name: "A", version: 1, app: "web", server: "dev" },
      { name: "GREETING", version: 2, app: "web", server: "dev" },
      { name: "B", version: 1, app: "web", server: "dev" },
    ])
    const stored = JSON.parse(readFileSync(storeOf(m).path, "utf8"))
    expect(stored.records.length).toBe(records + 3)
    expect((await listed(m)).sort()).toEqual([
      "A\tversion 1",
      "B\tversion 1",
      "GREETING\tversion 2",
    ])
    // The values are sealed: none is in any file of the profile folder in plain text.
    expect(holding(m.home)).toEqual([])
  }, 30_000)

  test("all or nothing: a signer that fails on the third record leaves the store byte for byte, and no temporary file", async () => {
    const m = await ready()
    m.typing("hello")
    expect(
      await m.zekno(
        "secret",
        "set",
        "GREETING",
        "--app",
        "web",
        "--server",
        "dev"
      )
    ).toBe(0)
    const store = storeOf(m)
    const before = readFileSync(store.path)
    const plan = await prepareSecretImport(
      m.deps,
      WEB,
      entriesOf(manyValues(5)),
      ".env"
    )
    const original = plan.team.withSigner
    let signed = 0
    const team: Team = {
      ...plan.team,
      withSigner: (work) =>
        original((signer) =>
          work({
            publicKey: signer.publicKey,
            sign(message) {
              signed++
              if (signed === 3) throw new Error("the signer stopped")
              return signer.sign(message)
            },
          })
        ),
    }
    await expect(storeSecrets({ ...plan, team })).rejects.toThrow(
      "the signer stopped"
    )
    expect(signed).toBe(3)
    expect(readFileSync(store.path).equals(before)).toBe(true)
    expect(readdirSync(store.folder)).toEqual(["web.json"])
    expect(holding(m.home)).toEqual([])
  }, 30_000)

  test("all or nothing: a store folder that cannot be written leaves the file as it was, no temporary file, and says so", async () => {
    const m = await ready()
    m.typing("hello")
    expect(
      await m.zekno(
        "secret",
        "set",
        "GREETING",
        "--app",
        "web",
        "--server",
        "dev"
      )
    ).toBe(0)
    const store = storeOf(m)
    const before = readFileSync(store.path)
    const plan = await prepareSecretImport(
      m.deps,
      WEB,
      entriesOf(manyValues(4)),
      ".env"
    )
    chmodSync(store.folder, 0o500)
    try {
      await expect(storeSecrets(plan)).rejects.toThrow(
        `Could not write ${store.path}.`
      )
    } finally {
      chmodSync(store.folder, 0o700)
    }
    expect(readFileSync(store.path).equals(before)).toBe(true)
    expect(readdirSync(store.folder)).toEqual(["web.json"])
    expect(holding(m.home)).toEqual([])
  }, 30_000)

  test("the limits stop the import before anything is sealed: 257 values, 257 secrets for the app, 4097 records", async () => {
    const m = await ready()
    const team = await openTeam(m.deps)
    const signer = spyOn(team, "withSigner")
    const deps = { ...m.deps, team: async () => team }
    await expect(
      prepareSecretImport(deps, WEB, entriesOf(manyValues(257)), ".env")
    ).rejects.toThrow(importTooMany(".env"))
    expect(importTooMany(".env")).toBe(
      ".env has more than 256 values, more than one deploy carries. Nothing was stored."
    )

    // The app has 250 secrets: 7 new names would make 257, past what one deploy carries. Names it has already do not count.
    const many = await prepareSecretImport(
      m.deps,
      WEB,
      entriesOf(manyValues(250, "OLD")),
      ".env"
    )
    await storeSecrets(many)
    signer.mockClear()
    await expect(
      prepareSecretImport(deps, WEB, entriesOf(manyValues(7)), ".env")
    ).rejects.toThrow(importTooManySecrets("web", "dev"))
    expect(importTooManySecrets("web", "dev")).toBe(
      "web on dev would have more than 256 secrets, more than one deploy carries. Nothing was stored."
    )
    const fits = await prepareSecretImport(
      deps,
      WEB,
      entriesOf(`${manyValues(6)}\n${manyValues(7, "OLD")}`),
      ".env"
    )
    expect(fits.values.length).toBe(13)

    // 4,094 records already: 3 more would pass the 4,096 past which none of them is read.
    const store = storeOf(m)
    const held = JSON.parse(readFileSync(store.path, "utf8"))
    writeFileSync(
      store.path,
      JSON.stringify({
        records: Array.from({ length: 4094 }, () => held.records[0]),
        removals: [],
      })
    )
    await expect(
      prepareSecretImport(deps, WEB, entriesOf(manyValues(3)), ".env")
    ).rejects.toThrow(importTooManyRecords("web", "dev"))
    expect(importTooManyRecords("web", "dev")).toBe(
      "web on dev would have more than 4096 secret records on this machine. Nothing was stored."
    )
    // Nothing was ever sealed for a refused import.
    expect(signer).not.toHaveBeenCalled()
  }, 60_000)
})
