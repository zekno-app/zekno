/**
 * The words about a deploy's builds (specs/016-build-from-source,
 * design/lines.md parts B, C and D; tasks T141, T142, T152): each sentence written
 * with lines.md's example values (`shop`, `web` and `worker` built from one
 * `Dockerfile`, `API_URL`, `prod-1`) and pinned word for word against its
 * row, read from lines.md itself (test/support/build-rows.ts). A row is
 * pinned as the board draws it, its label padded to the panel's 10 columns.
 * Each stop's first sentence fits one line of 100 columns beside its mark.
 */
import { describe, expect, test } from "bun:test"

import { LIMITS } from "@workspace/core"

import { lineText, type LineOf } from "../../src/shared/build-lines"
import {
  andList,
  B11,
  B16,
  B17,
  B18,
  B20,
  B21,
  B22,
  B23,
  B30,
  buildsRow,
  C17,
  C21,
  C21c,
  C8,
  C9,
  count,
  D13,
  readsRows,
  sendsRow,
} from "../../src/shared/build-words"
import { drawnRow, pins, pinsRefusal } from "../support/build-rows"
import { fitsOneLine, keepsTheHabits } from "../support/line-rules"

const ONE_BUILD = [{ services: ["web", "worker"], dockerfile: "Dockerfile" }]
const TWO_RECIPES = [
  { services: ["web"], dockerfile: "Dockerfile" },
  { services: ["worker"], dockerfile: "docker/worker.Dockerfile" },
]

describe("what the sentences are written with", () => {
  test("numbers with their thousands apart, and names as a sentence lists them", () => {
    expect(count(1204)).toBe("1,204")
    expect(count(65_536)).toBe("65,536")
    expect(count(999)).toBe("999")
    expect(andList(["web"])).toBe("web")
    expect(andList(["web", "worker"])).toBe("web and worker")
    expect(andList(["deps", "build", "runner"])).toBe("deps, build and runner")
  })
})

describe("B. the summary before signing (T141)", () => {
  test("B9: one build for two services, and two recipes", () => {
    pins("B9", drawnRow(buildsRow(ONE_BUILD)))
    pins("B9", buildsRow(TWO_RECIPES).value)
  })

  test("B10: one build, a row a name with its reason; two builds, a row a build that starts with its service", () => {
    const one = readsRows({
      id: "B10",
      reads: [{ service: "web", names: ["API_URL"] }],
    })
    pins("B10", drawnRow(one[0]!))
    const two = readsRows({
      id: "B10",
      reads: [
        { service: "web", names: ["API_URL"] },
        { service: "worker", names: ["QUEUE"] },
      ],
    })
    pins("B10", two[0]!.value)
    expect(two.map((row) => row.label)).toEqual(["reads", ""])
  })

  test("B11, the PORT note", () => {
    pins("B11", B11({ id: "B11", service: "web", port: 3000 }))
  })

  test("B16 to B18, the warnings of a name a build is not given", () => {
    pins("B16", `! ${B16({ id: "B16", service: "web", name: "HTTP_PROXY" })}`)
    pins("B17", `! ${B17({ id: "B17", service: "web", name: "DOCKER_HOST" })}`)
    pins(
      "B18",
      `! ${B18({ id: "B18", service: "web", name: "SESSION_KEY", app: "shop" })}`
    )
  })

  test("B20 to B23, the notes", () => {
    pins(
      "B20",
      B20({
        id: "B20",
        service: "web",
        names: ["NODE_ENV", "PORT", "DATABASE_URL", "SESSION_KEY"],
      })
    )
    pins("B21", B21)
    pins("B22", B22({ id: "B22", service: "web" }))
    pins("B23", B23({ id: "B23", service: "web", name: "API_URL" }))
  })

  test("B28: the panel's builds row in B9's words, then sends", () => {
    pins("B28", drawnRow(buildsRow(ONE_BUILD)))
    pins("B28", drawnRow(sendsRow(1204, "18 MB")))
    const line: LineOf<"B28"> = {
      id: "B28",
      builds: ONE_BUILD,
      files: 1204,
      bytes: 18_000_000,
    }
    expect(lineText(line)).toBe(
      "builds  web and worker, one build with Dockerfile\nsends  1,204 files, 18 MB"
    )
  })
})

describe("B30: the server reports an older fresh build, or none (T152)", () => {
  test("both forms, a warning after its mark", () => {
    const older = B30({
      id: "B30",
      server: "prod-1",
      service: "web",
      reported: 3,
      signed: 5,
    })
    const none = B30({
      id: "B30",
      server: "prod-1",
      service: "web",
      reported: null,
      signed: 5,
    })
    pins("B30", `! ${older}`)
    pins("B30", `! ${none}`)
    for (const said of [older, none]) keepsTheHabits(said)
    expect(
      lineText({
        id: "B30",
        server: "prod-1",
        service: "web",
        reported: 3,
        signed: 5,
      })
    ).toBe(older)
  })
})

describe("D12 and D13: a fresh build (T141)", () => {
  test("D12, the panel's builds row; D13, the note", () => {
    pins("D12", drawnRow(buildsRow(ONE_BUILD, true)))
    pins("D13", D13({ id: "D13", service: "web" }))
  })
})

describe("C. stops before signing (T142, T152)", () => {
  test("C8, C9, C17, C21 and C21c, word for word, each first sentence on one line", () => {
    const stops: [string, string][] = [
      ["C8", C8({ id: "C8", file: "compose.yaml", service: "web" })],
      [
        "C9",
        C9({ id: "C9", file: "compose.yaml", image: "zekno.invalid/shop" }),
      ],
      [
        "C17",
        C17({ id: "C17", app: "shop", count: 9 }, LIMITS.buildsPerDeploy),
      ],
      ["C21", C21({ id: "C21", app: "shop" })],
      // T152: an app whose name ends with a hyphen.
      ["C21c", C21c({ id: "C21c", app: "shop-" })],
    ]
    for (const [id, said] of stops) {
      pinsRefusal(id, said)
      fitsOneLine(said)
      keepsTheHabits(said)
    }
    expect(lineText({ id: "C17", app: "shop", count: 9 })).toBe(stops[2]![1])
  })
})
