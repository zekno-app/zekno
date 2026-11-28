/**
 * `reuse-runner.ts` (specs/016-build-from-source, T159): the packs of L3,
 * L4 and L4b as the runner's deploys carry them, each kept running once
 * started; the reading of an L3 step's line among a deploy's build lines in
 * the runner's plain form, never its name line; what the runner's state
 * recorded of an image; a file's time. Pure.
 */
import { describe, expect, test } from "bun:test"

import { BASE } from "../../real-build"
import { BUILD_ARG, CACHE_TAG } from "./build-reuse"
import {
  cachePack,
  identityFiles,
  KEEP_RUNNING,
  keptDigests,
  sawIn,
  secondsIn,
  stepText,
  timesFiles,
  withKeepRunning,
} from "./reuse-runner"

const TOKEN = "abcdef012345"
const text = (data: Uint8Array) => new TextDecoder().decode(data)

describe("the packs, as the runner builds them", () => {
  test("each Dockerfile is build-reuse.ts's, with a command that keeps its container running", () => {
    expect(withKeepRunning("FROM x")).toBe(`FROM x\n${KEEP_RUNNING}\n`)
    expect(withKeepRunning("FROM x\n")).toBe(`FROM x\n${KEEP_RUNNING}\n`)
    const [cache] = cachePack(BASE, TOKEN)
    expect(cache!.name).toBe("Dockerfile")
    expect(text(cache!.data)).toContain(`ARG ${BUILD_ARG}`)
    expect(text(cache!.data)).toContain("--mount=type=cache,target=/cache")
    expect(text(cache!.data).endsWith(`${KEEP_RUNNING}\n`)).toBe(true)

    const identity = identityFiles(BASE, TOKEN)
    expect(identity.map((each) => each.name)).toEqual([
      "Dockerfile",
      "hello.txt",
    ])
    expect(text(identity[1]!.data)).toBe(`zekno check L4 ${TOKEN}\n`)

    const times = timesFiles(BASE, TOKEN)
    expect(times.map((each) => each.name)).toEqual(["Dockerfile", "a.txt"])
    expect(text(times[0]!.data)).toBe(
      `FROM ${BASE}\nCOPY a.txt /a.txt\n${KEEP_RUNNING}\n`
    )
    expect(text(times[1]!.data)).toBe(`zekno check L4b ${TOKEN}\n`)
  })
})

describe("an L3 step's line among a deploy's build lines", () => {
  const NAME = `#7 [2/2] RUN --mount=type=cache,target=/cache echo "${CACHE_TAG} $(ls -1 /cache | grep '^${TOKEN}-' | tr '\\n' ' ')" && touch "/cache/${TOKEN}-$ZEKNO_CHECK_BUILD"`

  test("is read from the step's own line, its number and seconds left out", () => {
    expect(stepText("#7 0.215 hello")).toBe("hello")
    expect(stepText("#12 hello")).toBe("hello")
    expect(stepText("#7 CACHED")).toBe("CACHED")
    expect(stepText("no number")).toBeUndefined()
    expect(
      sawIn(
        [
          NAME,
          `#7 0.215 ${CACHE_TAG} ${TOKEN}-a1 ${TOKEN}-b9 `,
          "#7 DONE 0.3s",
        ],
        TOKEN
      )
    ).toEqual(["a1", "b9"])
    expect(sawIn([NAME, `#7 0.101 ${CACHE_TAG} `], TOKEN)).toEqual([])
  })

  test("the step's name line holds the tag too, and is never read as what it saw", () => {
    expect(sawIn([NAME], TOKEN)).toBeUndefined()
    expect(sawIn([], TOKEN)).toBeUndefined()
  })
})

describe("what the runner recorded", () => {
  const KEY = "c".repeat(64)
  const image = {
    key: KEY,
    manifest: `sha256:${"1".repeat(64)}`,
    config: `sha256:${"2".repeat(64)}`,
  }

  test("an image's two digests from the state's builds, by app and key", () => {
    const state = { builds: { "check-identity": { images: [image] } } }
    expect(keptDigests(state, "check-identity", KEY)).toEqual({
      manifest: image.manifest,
      config: image.config,
    })
    expect(keptDigests(state, "check-identity", "d".repeat(64))).toBeUndefined()
    expect(keptDigests(state, "check-other", KEY)).toBeUndefined()
    expect(keptDigests({ builds: {} }, "check-identity", KEY)).toBeUndefined()
  })

  test("a file's time as stat printed it", () => {
    expect(secondsIn("1764300000\n")).toBe(1764300000)
    expect(secondsIn("")).toBeUndefined()
    expect(secondsIn("stat: no")).toBeUndefined()
  })
})
