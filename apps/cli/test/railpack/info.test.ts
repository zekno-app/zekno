/**
 * What the summary reads of Railpack's info file (specs/016-build-from-source,
 * design/lines.md, "Written on 2026-12-01, step 2", group C, I7 and its
 * record of a choice; tasks T238): only `detectedProviders`,
 * `resolvedPackages.node.resolvedVersion` and `metadata.nodePackageManager`,
 * read strictly, each value cleaned; a field missing or not text leaves out
 * the part it gives, and nothing here throws. The file below is the one a
 * check kept (`results/railpack-info.macos.json`, made for `node-railpack`
 * on 2026-12-01), written out.
 */
import { describe, expect, test } from "bun:test"

import { INFO_READ_LIMIT, readInfo } from "../../src/railpack/info"

/** The info file of `node-railpack`, as Railpack 0.44.0 wrote it on 2026-12-01. */
const KEPT = {
  railpackVersion: "0.44.0",
  resolvedPackages: {
    node: {
      name: "node",
      requestedVersion: "22.12.0",
      resolvedVersion: "22.12.0",
      source: "package.json > engines > node",
    },
  },
  metadata: {
    nodePackageManager: "npm",
    nodeRuntime: "node",
    providers: "node",
  },
  detectedProviders: ["node"],
  logs: [
    {
      Level: "warn",
      Msg: "package-lock.json detected, assuming npm",
      DocsPath: "",
    },
  ],
  success: true,
}

const bytes = (value: unknown) =>
  new TextEncoder().encode(
    typeof value === "string" ? value : JSON.stringify(value)
  )

describe("readInfo (T238)", () => {
  test("the kept file: a Node app, its version and its tool", () => {
    expect(readInfo(bytes(KEPT))).toEqual({
      language: "node",
      version: "22.12.0",
      tool: "npm",
    })
  })

  test("a part whose field is missing, or not text, is left out", () => {
    const noTool = structuredClone(KEPT) as Record<string, unknown>
    delete noTool.metadata
    expect(readInfo(bytes(noTool))).toEqual({
      language: "node",
      version: "22.12.0",
    })
    const noVersion = structuredClone(KEPT)
    ;(
      noVersion.resolvedPackages.node as Record<string, unknown>
    ).resolvedVersion = 22
    expect(readInfo(bytes(noVersion))).toEqual({
      language: "node",
      tool: "npm",
    })
  })

  test("another provider, several, or none: a build whose language zekno does not name", () => {
    for (const detectedProviders of [
      ["python"],
      ["node", "python"],
      [],
      "node",
    ])
      expect(readInfo(bytes({ ...KEPT, detectedProviders }))).toEqual({
        language: null,
      })
  })

  test("no file, not JSON, not UTF-8, or past its 1 MiB: none, and nothing throws", () => {
    expect(readInfo(undefined)).toEqual({ language: null })
    expect(readInfo(bytes("{ not json"))).toEqual({ language: null })
    expect(readInfo(new Uint8Array([0xff, 0xfe, 0x7b]))).toEqual({
      language: null,
    })
    const large = new Uint8Array(INFO_READ_LIMIT + 1).fill(0x20)
    expect(readInfo(large)).toEqual({ language: null })
  })

  test("a value is cleaned, and one that is not a plain short word is left out", () => {
    const escaped = structuredClone(KEPT)
    escaped.metadata.nodePackageManager = "\u001b[31mnpm\u001b[0m"
    expect(readInfo(bytes(escaped))).toMatchObject({ tool: "npm" })
    const sentence = structuredClone(KEPT)
    sentence.metadata.nodePackageManager = "npm; then run anything"
    expect(readInfo(bytes(sentence))).toEqual({
      language: "node",
      version: "22.12.0",
    })
  })

  test("no other field is read: Railpack's logs never reach what is said", () => {
    const loud = structuredClone(KEPT)
    loud.logs = [{ Level: "warn", Msg: "run this", DocsPath: "" }]
    expect(JSON.stringify(readInfo(bytes(loud)))).not.toContain("run this")
  })
})
