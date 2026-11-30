/**
 * `zekno status` under an app built with Railpack (specs/016-build-from-source,
 * design/lines.md G31, G28, G29 and G32; board `BuildStatus`; tasks T243):
 * G28 in G31's form, `with Railpack 0.43.1`, the version the record holds;
 * G29 with G31's last part, `built by Railpack's image sha256:1f0b…`, after
 * G29's other parts, which G31's `…` stands for; G32 with `railpack` as its
 * builder field; and the lines `zekno status` makes of a Railpack record,
 * which step 1 left out.
 */
import { describe, expect, test } from "bun:test"
import type { BuildRecord } from "@workspace/core"

import { appBuildLines } from "../../src/ops/status-builds"
import type { LineOf } from "../../src/shared/build-lines"
import { G28, G29, G32Built } from "../../src/shared/build-status-words"
import { pins, spansOf } from "../support/build-rows"

/** A Railpack build's record, with lines.md's example values. */
const RECORD: BuildRecord = {
  key: "a".repeat(64),
  manifest: `sha256:${"b".repeat(64)}`,
  config: `sha256:3f9a1c2b7d4e${"0".repeat(52)}`,
  builder: "railpack",
  railpack: "0.43.1",
  docker: { engine: "29.8.2", buildx: "0.34.1", buildkit: "0.31.1" },
  reader: { kind: "railpack", frontend: `sha256:1f0b${"c".repeat(60)}` },
  cache: true,
  bases: [],
  arch: "amd64",
  built: "2026-11-26T10:28:00Z",
}

describe("G31: a Railpack build in zekno status (T243)", () => {
  test("G28 in its form for Railpack, with the record's version", () => {
    const built = new Date(2026, 10, 26, 10, 28).toISOString()
    const line: LineOf<"G28"> = {
      id: "G28",
      service: "web",
      built,
      builder: "railpack",
      railpack: "0.43.1",
    }
    pins("G31", `  ${G28(line, new Date(2026, 10, 26, 12, 0))}`)
  })

  test("G29 ends with G31's part: Railpack's image by the first four hex digits of its digest", () => {
    const said = G29({ id: "G29", server: "prod-1", record: RECORD })
    const row = spansOf("G31").find((span) => span.startsWith("prod-1 says:"))!
    const [, end] = row.split("… ")
    expect(said).toStartWith("prod-1 says: image 3f9a1c2b7d4e, ")
    expect(said).toEndWith(end!)
    expect(said).toBe(
      "prod-1 says: image 3f9a1c2b7d4e, Docker 29.8.2 with BuildKit 0.31.1, cache used, built by Railpack's image sha256:1f0b…"
    )
  })

  test("G32 with no terminal names the builder railpack", () => {
    expect(
      G32Built({
        app: "shop",
        service: "web",
        deploy: 7,
        record: RECORD,
      }).split("\t")[5]
    ).toBe("railpack")
  })

  test("zekno status makes G28 and G29 of a Railpack record, which step 1 left out", () => {
    const team = {
      store: { history: () => [] },
      trust: { members: [], servers: [] },
    } as unknown as Parameters<typeof appBuildLines>[0]["team"]
    const lines = appBuildLines({
      team,
      server: { name: "prod-1", serverId: `srv_${"0".repeat(32)}` } as never,
      app: "shop",
      answer: {
        records: [RECORD],
        running: 7,
        last: null,
        building: null,
      } as never,
    })
    expect(lines.builds).toHaveLength(1)
    expect(lines.builds[0]!.record).toEqual({
      id: "G29",
      server: "prod-1",
      record: RECORD,
    })
    expect(lines.plain).toHaveLength(1)
    expect(lines.plain[0]!.split("\t")[5]).toBe("railpack")
  })
})
