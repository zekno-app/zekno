/**
 * `history-keys.ts` (check L20): the keys of `docker buildx history inspect
 * --format json` and the values that name the frontend or a version, and
 * nothing else of a value. The JSON here is written by hand in the shape
 * buildx's inspect output is remembered to have (`Name`, `Ref`, `Config`,
 * lists of `Name` and `Value`): it is this file's reading of the format,
 * not output captured from buildx. Nothing here runs Docker.
 */
import { describe, expect, test } from "bun:test"

import { historyKeys, historyWords } from "./history-keys"

const LINE = "a line the builder printed: zekno-check-secret-marker"

const INSPECTED = {
  Name: "check-history",
  Ref: "kcf12h1o0p8v2vw7ly89cnofl",
  Context: "-",
  Dockerfile: "Dockerfile",
  StartedAt: "2026-11-28T10:00:00Z",
  Status: "completed",
  NumCompletedSteps: 2,
  NumTotalSteps: 2,
  BuildArgs: [
    { Name: "BUILDKIT_CACHE_MOUNT_NS", Value: "zekno-check-history" },
    { Name: "HTTP_PROXY", Value: "" },
  ],
  Config: {
    Network: "default",
    RestRaw: [
      { Name: "frontend", Value: "dockerfile.v0" },
      { Name: "filename", Value: "Dockerfile" },
    ],
  },
  Frontend: "dockerfile.v0",
  FrontendVersion: "1.20.0",
  Materials: [
    { URI: "pkg:docker/docker/dockerfile@1.20", Digests: ["sha256:ab"] },
  ],
  Error: { Message: "frontend dockerfile.v0 failed", Logs: [LINE, "frontend"] },
  Errors: ["dockerfile.v0"],
}

describe("the keys and the values", () => {
  test("every key as a path, lists marked [], each once, in the order met", () => {
    const read = historyKeys(JSON.stringify(INSPECTED))
    if ("unread" in read) throw new Error(read.unread)
    expect(read.keys).toEqual([
      "Name",
      "Ref",
      "Context",
      "Dockerfile",
      "StartedAt",
      "Status",
      "NumCompletedSteps",
      "NumTotalSteps",
      "BuildArgs",
      "BuildArgs[].Name",
      "BuildArgs[].Value",
      "Config",
      "Config.Network",
      "Config.RestRaw",
      "Config.RestRaw[].Name",
      "Config.RestRaw[].Value",
      "Frontend",
      "FrontendVersion",
      "Materials",
      "Materials[].URI",
      "Materials[].Digests",
      "Error",
      "Error.Message",
      "Error.Logs",
      "Errors",
    ])
  })

  test("only the values that name the frontend or a version, and none under an error", () => {
    const read = historyKeys(JSON.stringify(INSPECTED))
    if ("unread" in read) throw new Error(read.unread)
    expect(read.values).toEqual([
      "Config.RestRaw[frontend]=dockerfile.v0",
      "Frontend=dockerfile.v0",
      "FrontendVersion=1.20.0",
      "Materials[].URI=pkg:docker/docker/dockerfile@1.20",
    ])
    expect(JSON.stringify(read)).not.toContain(LINE)
    expect(JSON.stringify(read)).not.toContain("zekno-check-history")
  })

  test("a value with a space or of more than 120 characters is named by its length, never shown", () => {
    const read = historyKeys(
      JSON.stringify({
        Frontend: "dockerfile v0 with spaces",
        Version: "1".repeat(121),
      })
    )
    expect(read).toEqual({
      keys: ["Frontend", "Version"],
      values: [
        "Frontend=(25 characters, not shown)",
        "Version=(121 characters, not shown)",
      ],
    })
  })

  test("an answer that is not a JSON object is unread, and its text is never said", () => {
    expect(historyKeys(LINE)).toEqual({ unread: "not JSON" })
    expect(historyKeys("[1, 2]")).toEqual({ unread: "not an object" })
    expect(historyKeys("")).toEqual({ unread: "empty" })
  })
})

describe("the words", () => {
  test("the keys, then the values or none", () => {
    expect(historyWords({ keys: ["Name", "Ref"], values: [] })).toBe(
      "keys Name, Ref; the values that name the frontend or a version: none"
    )
    expect(
      historyWords({ keys: ["Frontend"], values: ["Frontend=dockerfile.v0"] })
    ).toBe(
      "keys Frontend; the values that name the frontend or a version: Frontend=dockerfile.v0"
    )
    expect(historyWords({ unread: "not JSON" })).toBe(
      "its answer was not read (not JSON)"
    )
  })
})
