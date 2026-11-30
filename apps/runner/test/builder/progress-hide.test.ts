/**
 * The builder's output of a build that reads secrets
 * (specs/016-build-from-source, security review S2-2 part (a), decided on
 * 2026-11-30; lines.md K38 (b); contracts/runner.md RB9): each value a
 * step prints whole in a line reaches no `build_line`, no failing step or
 * error and no last error, but `[hidden <NAME>]` in its place, also when
 * the value comes in two pieces, when another step's lines come between,
 * and when the line's bound cuts it. A build with no secret is handed on
 * byte for byte as before. The values are markers made for the test.
 * Nothing here runs Docker.
 */
import { describe, expect, test } from "bun:test"

import { newHider, NO_SECRETS } from "../../src/builder/hide"
import {
  at,
  b64,
  encoder,
  logOf,
  rawjson,
  read,
  readHiding,
  stepOf,
} from "./progress-samples"

const TOKEN = "npm_9f3c2a7b1e5d4c8a"
const SENTRY = "sntrys_0a1b2c3d4e5f6a7b8c9d"
const hider = newHider([
  ["NPM_TOKEN", TOKEN],
  ["SENTRY_AUTH_TOKEN", SENTRY],
])
/** No part of either value that could tell it: its first five characters. */
const holdsPart = (text: string) =>
  text.includes(TOKEN.slice(0, 5)) || text.includes(SENTRY.slice(0, 5))

const RUN = "[build 2/2] RUN npm ci"

describe("a step that prints a secret", () => {
  test("a plain print, two values and one twice: each replaced by its mark", async () => {
    const { lines } = await readHiding(
      hider,
      rawjson(
        stepOf("sha256:a", RUN),
        logOf("sha256:a", `token ${TOKEN}\n${TOKEN} ${SENTRY} ${TOKEN}\n`)
      )
    )
    expect(lines).toEqual([
      `#1 ${RUN}`,
      "#1 0.001 token [hidden NPM_TOKEN]",
      "#1 0.001 [hidden NPM_TOKEN] [hidden SENTRY_AUTH_TOKEN] [hidden NPM_TOKEN]",
    ])
  })

  test("a value printed over two pieces of output is one line, replaced", async () => {
    const { lines } = await readHiding(
      hider,
      rawjson(
        stepOf("sha256:a", RUN),
        logOf("sha256:a", `token ${TOKEN.slice(0, 9)}`),
        logOf("sha256:a", `${TOKEN.slice(9)} used\n`)
      )
    )
    expect(lines).toEqual([
      `#1 ${RUN}`,
      "#1 0.001 token [hidden NPM_TOKEN] used",
    ])
  })

  test("another step's line between the two pieces: the start held back from where the value starts, the line goes on whole", async () => {
    const { lines } = await readHiding(
      hider,
      rawjson(
        stepOf("sha256:a", RUN),
        stepOf("sha256:b", "[other 2/2] RUN make"),
        logOf("sha256:a", `${"a".repeat(40)} ${TOKEN.slice(0, 9)}`, 5),
        logOf("sha256:b", "b line\n", 6),
        logOf("sha256:a", `${TOKEN.slice(9)} used\n`, 7)
      )
    )
    expect(lines.some(holdsPart)).toBe(false)
    expect(lines).toEqual([
      `#1 ${RUN}`,
      "#2 [other 2/2] RUN make",
      `#1 0.005 ${"a".repeat(40)} `,
      "#2 0.006 b line",
      "#1 0.007 [hidden NPM_TOKEN] used",
    ])
  })

  test("what was held back goes on with the step's next line; what is still held is said when the output ends", async () => {
    const { lines } = await readHiding(
      hider,
      rawjson(
        stepOf("sha256:a", RUN),
        stepOf("sha256:b", "[other 2/2] RUN make"),
        logOf("sha256:a", "a held snt", 5),
        logOf("sha256:b", "b held npm", 6),
        logOf("sha256:a", "rys and more", 7),
        {
          vertexes: [
            {
              digest: "sha256:a",
              name: RUN,
              started: at(0),
              completed: at(900),
            },
          ],
        }
      )
    )
    expect(lines).toEqual([
      `#1 ${RUN}`,
      "#2 [other 2/2] RUN make",
      "#1 0.005 a held ",
      "#2 0.006 b held ",
      "#1 0.007 sntrys and more",
      "#1 DONE 0.9s",
      "#2 0.006 npm",
    ])
  })

  test("a value across the line's bound is replaced before the cut, never said in part", async () => {
    // The value starts 6 characters before the bound of 4,096.
    const before = "x".repeat(4090 - "#1 0.001 ".length)
    const { lines } = await readHiding(
      hider,
      rawjson(
        stepOf("sha256:a", RUN),
        logOf("sha256:a", `${before}${TOKEN}yy\n`)
      ),
      `${"t".repeat(4090)}${TOKEN}\n`
    )
    expect(lines).toHaveLength(3)
    expect(lines[1]).toBe(`#1 0.001 ${before}[hidde`)
    expect(lines[2]).toBe(`${"t".repeat(4090)}[hidde`)
    expect(lines.some(holdsPart)).toBe(false)
  })

  test("a line far past its bound with a value near the cut: what is said holds no part of it", async () => {
    const before = "x".repeat(4085)
    const { lines } = await readHiding(
      hider,
      rawjson(
        stepOf("sha256:a", RUN),
        logOf("sha256:a", `${before}${TOKEN}${"z".repeat(10_000)}\nnext\n`)
      )
    )
    expect(lines.some(holdsPart)).toBe(false)
    expect(lines[1]!.length).toBeLessThanOrEqual(4096)
    expect(lines[1]).toStartWith(`#1 0.001 ${"x".repeat(4000)}`)
    expect(lines[2]).toBe("#1 0.001 next")
  })

  test("the rest of a line past its bound, cut short by another step's line, is dropped until its line feed", async () => {
    const { lines } = await readHiding(
      hider,
      rawjson(
        stepOf("sha256:a", RUN),
        stepOf("sha256:b", "[other 2/2] RUN make"),
        logOf("sha256:a", "x".repeat(5000), 5),
        logOf("sha256:b", "b line\n", 6),
        logOf("sha256:a", `${TOKEN.slice(4)} rest\nnext\n`, 7)
      )
    )
    expect(lines.some((line) => line.includes(TOKEN.slice(4, 12)))).toBe(false)
    expect(lines.slice(2)).toEqual([
      `#1 0.005 ${"x".repeat(4096 - 9)}`,
      "#2 0.006 b line",
      "#1 0.007 next",
    ])
  })
})

/** One step's own bytes on `stream`, as a `logs` entry of its vertex `digest`. */
const bytesOf = (digest: string, bytes: Uint8Array, ms = 1, stream = 1) => ({
  logs: [
    {
      vertex: digest,
      stream,
      data: Buffer.from(bytes).toString("base64"),
      timestamp: at(ms),
    },
  ],
})

describe("a value the builder's entries cut otherwise (review of 2026-11-30)", () => {
  test("a character of the value cut between two entries: a step's bytes are read as one text, so the value is whole", async () => {
    const word = "pässwört-1234567"
    const bytes = encoder.encode(`x ${word} y\n`)
    // Byte 4 is inside "ä".
    const parts = rawjson(
      stepOf("sha256:a", RUN),
      bytesOf("sha256:a", bytes.slice(0, 4)),
      bytesOf("sha256:a", bytes.slice(4))
    )
    const hiding = await readHiding(newHider([["PASSWORD", word]]), parts)
    expect(hiding.lines).toEqual([
      `#1 ${RUN}`,
      "#1 0.001 x [hidden PASSWORD] y",
    ])
    // With no secret too, the character is said as the step printed it; one cut off at the end is U+FFFD, as before.
    const plain = await read(
      parts,
      rawjson(bytesOf("sha256:a", encoder.encode("end ä").slice(0, -1), 2))
    )
    expect(plain.lines).toEqual([
      `#1 ${RUN}`,
      `#1 0.001 x ${word} y`,
      "#1 0.002 end \uFFFD",
    ])
  })

  test("the other stream's output between two pieces of the value, with a line feed or none: each stream's line goes on whole", async () => {
    for (const between of ["warn something\n", "░░"]) {
      const { lines } = await readHiding(
        hider,
        rawjson(
          stepOf("sha256:a", RUN),
          logOf("sha256:a", `token ${TOKEN.slice(0, 9)}`, 5),
          bytesOf("sha256:a", encoder.encode(between), 6, 2),
          logOf("sha256:a", `${TOKEN.slice(9)} used\n`, 7)
        )
      )
      expect(lines.some(holdsPart)).toBe(false)
      expect(lines).toEqual([
        `#1 ${RUN}`,
        "#1 0.005 token ",
        `#1 0.006 ${between.trimEnd()}`,
        "#1 0.007 [hidden NPM_TOKEN] used",
      ])
    }
  })

  test("the rest of the value after the step's end: the start held back goes on with it", async () => {
    const { lines } = await readHiding(
      hider,
      rawjson(
        stepOf("sha256:a", RUN),
        logOf("sha256:a", `token ${TOKEN.slice(0, 9)}`, 5),
        {
          vertexes: [
            {
              digest: "sha256:a",
              name: RUN,
              started: at(0),
              completed: at(900),
            },
          ],
        },
        logOf("sha256:a", `${TOKEN.slice(9)} used\n`, 7)
      )
    )
    expect(lines.some(holdsPart)).toBe(false)
    expect(lines).toEqual([
      `#1 ${RUN}`,
      "#1 0.005 token ",
      "#1 DONE 0.9s",
      "#1 0.007 [hidden NPM_TOKEN] used",
    ])
  })
})

describe("the failing step, its error and the last error", () => {
  test("each replaced before it is cut: the step to 1,024, the error to 4,096, the last error's end", async () => {
    const name = `[build 2/2] RUN ${"n".repeat(1020 - 16)}${TOKEN}`
    const error = `process did not complete: ${"e".repeat(4090 - 26)}${TOKEN}`
    const { lines, seen } = await readHiding(
      hider,
      rawjson({
        vertexes: [
          { digest: "sha256:a", name, started: at(0), completed: at(1), error },
        ],
      })
    )
    expect(seen.failed!.step).toBe(`${name.slice(0, 1020)}[hid`)
    expect(seen.failed!.error).toBe(`${error.slice(0, 4090)}[hidde`)
    expect(seen.lastError).toEndWith("e[hidden NPM_TOKEN]")
    expect(lines.some(holdsPart)).toBe(false)
    expect(holdsPart(JSON.stringify(seen))).toBe(false)
  })

  test("a value in a step's name, its error over several lines, a status and a warning; buildx's own last line", async () => {
    const { lines, seen } = await readHiding(
      hider,
      rawjson(
        stepOf("sha256:a", `[build 2/2] RUN check ${SENTRY}`),
        {
          statuses: [
            {
              id: `fetch ${TOKEN}`,
              vertex: "sha256:a",
              started: at(1),
              completed: at(200),
            },
          ],
          warnings: [{ vertex: "sha256:a", short: b64(`warned ${TOKEN}\n`) }],
        },
        {
          vertexes: [
            {
              digest: "sha256:a",
              name: `[build 2/2] RUN check ${SENTRY}`,
              started: at(0),
              completed: at(300),
              error: `exit code: 1\nwith ${TOKEN}`,
            },
          ],
        }
      ),
      `ERROR: failed to build: failed to solve: ${TOKEN}\n`
    )
    expect(lines).toEqual([
      "#1 [build 2/2] RUN check [hidden SENTRY_AUTH_TOKEN]",
      "#1 fetch [hidden NPM_TOKEN] 0.2s done",
      "#1 WARN: warned [hidden NPM_TOKEN]",
      "#1 ERROR: exit code: 1",
      "#1 with [hidden NPM_TOKEN]",
      "ERROR: failed to build: failed to solve: [hidden NPM_TOKEN]",
    ])
    expect(seen).toEqual({
      cached: false,
      failed: {
        step: "[build 2/2] RUN check [hidden SENTRY_AUTH_TOKEN]",
        error: "exit code: 1\nwith [hidden NPM_TOKEN]",
      },
      lastError: "ERROR: failed to build: failed to solve: [hidden NPM_TOKEN]",
    })
  })

  test("a cached step is still counted when its name holds a value", async () => {
    const stage = newHider([["STAGE", "build-stage-name"]])
    const { seen } = await readHiding(
      stage,
      rawjson({
        vertexes: [
          {
            digest: "sha256:a",
            name: "[build-stage-name 2/3] RUN npm ci",
            started: at(0),
            completed: at(1),
            cached: true,
          },
        ],
      })
    )
    expect(seen.cached).toBe(true)
  })
})

describe("a build with no secret: byte for byte as before", () => {
  /** Lines of two steps that cut each other short, a line past its bound, statuses, a warning, an error and text. */
  const sample = [
    '#0 building with "default" instance using docker driver\n',
    rawjson(
      stepOf("sha256:a", RUN),
      stepOf("sha256:b", "[other 2/2] RUN make"),
      logOf("sha256:a", "first part", 5),
      logOf("sha256:b", "b line\n", 6),
      logOf("sha256:a", " second part\nnext a\n", 7),
      logOf("sha256:a", "x".repeat(5000), 8),
      logOf("sha256:b", "b again\n", 9),
      logOf("sha256:a", "rest of long\nafter long\n", 10),
      {
        statuses: [
          {
            id: "resolve image",
            vertex: "sha256:a",
            started: at(1),
            completed: at(300),
          },
        ],
      },
      { warnings: [{ vertex: "sha256:b", short: b64("a warning\nsecond") }] },
      logOf("sha256:a", "dangling", 11),
      {
        vertexes: [
          {
            digest: "sha256:a",
            name: RUN,
            started: at(0),
            completed: at(1200),
          },
        ],
      },
      {
        vertexes: [
          {
            digest: "sha256:b",
            name: "[other 2/2] RUN make",
            started: at(0),
            completed: at(1300),
            error: "exit code: 2\nmore",
          },
        ],
      }
    ),
    "ERROR: failed to build: something\n",
    rawjson(
      stepOf("sha256:c", "[c 1/1] RUN end"),
      logOf("sha256:c", "no end", 12)
    ),
  ]

  /** As runner 0.1.2-dev.1 handed it on before S2-2's fix, read from it on 2026-11-30. */
  const BEFORE = [
    '#0 building with "default" instance using docker driver',
    `#1 ${RUN}`,
    "#2 [other 2/2] RUN make",
    "#1 0.005 first part",
    "#2 0.006 b line",
    "#1 0.007  second part",
    "#1 0.007 next a",
    `#1 0.008 ${"x".repeat(4096 - 9)}`,
    "#2 0.009 b again",
    "#1 0.010 rest of long",
    "#1 0.010 after long",
    "#1 resolve image 0.3s done",
    "#2 WARN: a warning",
    "#1 0.011 dangling",
    "#1 DONE 1.2s",
    "#2 ERROR: exit code: 2",
    "#2 more",
    "ERROR: failed to build: something",
    "#3 [c 1/1] RUN end",
    "#3 0.012 no end",
  ]
  const SEEN = {
    cached: false,
    failed: { step: "[other 2/2] RUN make", error: "exit code: 2\nmore" },
    lastError: "ERROR: failed to build: something",
  }

  test("with no hider, NO_SECRETS, no secret, or values all under 8 characters", async () => {
    const plain = await read(...sample)
    expect(plain.lines).toEqual(BEFORE)
    expect(plain.seen).toEqual(SEEN)
    for (const none of [
      NO_SECRETS,
      newHider([]),
      newHider([["SHORT", "abc1234"]]),
    ]) {
      const read = await readHiding(none, ...sample)
      expect(read.lines).toEqual(BEFORE)
      expect(read.seen).toEqual(SEEN)
    }
  })

  test("with secrets that never print, each line stays as it was, in the same order, but the rest of a line past its bound", async () => {
    const { lines, seen } = await readHiding(hider, ...sample)
    expect(seen).toEqual(SEEN)
    // A line past its bound and cut short: its rest is dropped until its line feed.
    expect(lines).toEqual([...BEFORE.slice(0, 9), ...BEFORE.slice(10)])
  })
})
