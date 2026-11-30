/**
 * The request `builder` of protocol 6 (specs/016-build-from-source,
 * contracts/core.md CO12; FR-034a, FR-078, FR-079, item 28): what the server
 * can build with, its Docker versions and driver, its processor, memory and
 * disk, the refs whose Docker record could not be removed, and, only when
 * asked, what images and the build cache take. Versions and numbers only,
 * every field held to a pattern or a list, within a frame of 16 KiB. Step 1b
 * adds `covered`, the versions the runner was checked with (item 12 (i)),
 * optional, so a step-1 runner's answer still reads. Step 2 adds
 * `docker.store`, the image store (pick 7 of 2026-12-01), optional too.
 */
import { describe, expect, test } from "bun:test"

import { ARCHES } from "../../src/deploy/build-record"
import {
  RunnerBuilderRequestSchema,
  RunnerBuilderSchema,
} from "../../src/protocol/build-messages"
import { LIMITS } from "../../src/protocol/limits"
import { parseMessage } from "../../src/protocol/protocol"
import {
  SESSION_COMMANDS,
  SESSION_FRAME_BYTES,
  SessionRequestSchema,
} from "../../src/protocol/session"

const reads = (schema: Parameters<typeof parseMessage>[0], value: unknown) =>
  parseMessage(schema, value).ok

/** Bytes of a value written out as one JSON line. */
const written = (value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value)).length

const GiB = 1024 * 1024 * 1024

/** The answer of a server that can build. */
const answer = (fields: Record<string, unknown> = {}) => ({
  docker: {
    engine: "27.3.1",
    buildx: "0.17.1",
    buildkit: "0.16.0",
    driver: "docker",
  },
  arch: "amd64",
  memory: 4 * GiB,
  disk: { free: 40 * GiB, floor: LIMITS.diskFloorBytes },
  can: "yes",
  stale: 0,
  ...fields,
})

const docker = (fields: Record<string, unknown>) => ({
  docker: { ...answer().docker, ...fields },
})

/** The versions a runner of step 1b was checked with (the first, of 2026-11-28). */
const COVERED = { engine: "29.10.1", buildx: "0.39.1" }

describe("the command builder", () => {
  test("is a command of a session, with an answer frame of 16 KiB", () => {
    expect(SESSION_COMMANDS).toContain("builder")
    expect(reads(SessionRequestSchema, { command: "builder" })).toBe(true)
    expect(SESSION_FRAME_BYTES.builder).toBe(16 * 1024)
  })
})

describe("the request", () => {
  test("strict: no input, or { usage: true }", () => {
    for (const request of [{}, { usage: true }])
      expect([request, reads(RunnerBuilderRequestSchema, request)]).toEqual([
        request,
        true,
      ])
    for (const request of [
      { usage: false },
      { usage: "true" },
      { usage: 1 },
      { usage: null },
      { usage: true, apps: ["shop"] },
      { cache: true },
      null,
      [],
    ])
      expect([request, reads(RunnerBuilderRequestSchema, request)]).toEqual([
        request,
        false,
      ])
  })
})

describe("the answer", () => {
  test("reads in full, and for a server with no Docker", () => {
    expect(reads(RunnerBuilderSchema, answer())).toBe(true)
    expect(
      reads(
        RunnerBuilderSchema,
        answer({
          docker: { engine: null, buildx: null, buildkit: null, driver: null },
          memory: null,
          disk: { free: null, floor: LIMITS.diskFloorBytes },
          can: "no_docker",
        })
      )
    ).toBe(true)
  })

  test("docker: engine, buildx and BuildKit each a version or null; the driver a name or null", () => {
    for (const field of ["engine", "buildx", "buildkit"]) {
      for (const value of [null, "27.3.1", "0.17.1-desktop.1", "1.2.3+azure-1"])
        expect([
          field,
          value,
          reads(RunnerBuilderSchema, answer(docker({ [field]: value }))),
        ]).toEqual([field, value, true])
      for (const value of ["v27.3.1", "27.3", "", "27.3.1 (build)", 27])
        expect([
          field,
          value,
          reads(RunnerBuilderSchema, answer(docker({ [field]: value }))),
        ]).toEqual([field, value, false])
    }
    for (const driver of [
      null,
      "docker",
      "docker-container",
      "remote",
      `d${"a".repeat(31)}`,
    ])
      expect(reads(RunnerBuilderSchema, answer(docker({ driver })))).toBe(true)
    for (const driver of [
      "",
      "Docker",
      "1docker",
      "-docker",
      "docker_container",
      "docker container",
      `d${"a".repeat(32)}`,
    ])
      expect([
        driver,
        reads(RunnerBuilderSchema, answer(docker({ driver }))),
      ]).toEqual([driver, false])
    const { driver: _driver, ...noDriver } = answer().docker
    for (const wrong of [
      { docker: noDriver },
      docker({ name: "default" }),
      { docker: null },
    ])
      expect(reads(RunnerBuilderSchema, answer(wrong))).toBe(false)
  })

  test("arch from the list, memory in bytes or null", () => {
    for (const arch of ARCHES)
      expect(reads(RunnerBuilderSchema, answer({ arch }))).toBe(true)
    for (const arch of ["x86_64", "aarch64", "", null])
      expect(reads(RunnerBuilderSchema, answer({ arch }))).toBe(false)
    for (const memory of [null, 0, Number.MAX_SAFE_INTEGER])
      expect(reads(RunnerBuilderSchema, answer({ memory }))).toBe(true)
    for (const memory of [-1, 1.5, "4G", Number.MAX_SAFE_INTEGER + 2])
      expect([memory, reads(RunnerBuilderSchema, answer({ memory }))]).toEqual([
        memory,
        false,
      ])
  })

  test("disk: the free bytes or null, and the floor", () => {
    for (const disk of [
      { free: 0, floor: 0 },
      { free: null, floor: LIMITS.diskFloorBytes },
      { free: Number.MAX_SAFE_INTEGER, floor: Number.MAX_SAFE_INTEGER },
    ])
      expect(reads(RunnerBuilderSchema, answer({ disk }))).toBe(true)
    for (const disk of [
      { free: -1, floor: 0 },
      { free: 0, floor: null },
      { free: 0 },
      { free: 0, floor: 0, used: 1 },
      { free: 1.5, floor: 0 },
      null,
    ])
      expect([disk, reads(RunnerBuilderSchema, answer({ disk }))]).toEqual([
        disk,
        false,
      ])
  })

  test("can: yes, no_docker, docker_too_old or no_build_plugin; stale a whole number from 0", () => {
    for (const can of ["yes", "no_docker", "docker_too_old", "no_build_plugin"])
      expect(reads(RunnerBuilderSchema, answer({ can }))).toBe(true)
    for (const can of ["no", "low_disk", "docker_unchecked", true, null])
      expect([can, reads(RunnerBuilderSchema, answer({ can }))]).toEqual([
        can,
        false,
      ])
    for (const stale of [0, 3, Number.MAX_SAFE_INTEGER])
      expect(reads(RunnerBuilderSchema, answer({ stale }))).toBe(true)
    for (const stale of [-1, 1.5, "0", null])
      expect([stale, reads(RunnerBuilderSchema, answer({ stale }))]).toEqual([
        stale,
        false,
      ])
  })

  test("usage only as images and cache in bytes, or null", () => {
    for (const usage of [
      null,
      { images: 0, cache: 0 },
      { images: 3 * GiB, cache: 10 * GiB },
    ])
      expect(reads(RunnerBuilderSchema, answer({ usage }))).toBe(true)
    for (const usage of [
      { images: -1, cache: 0 },
      { images: 0 },
      { images: 0, cache: 0, volumes: 0 },
      { images: "3G", cache: 0 },
      true,
    ])
      expect([usage, reads(RunnerBuilderSchema, answer({ usage }))]).toEqual([
        usage,
        false,
      ])
  })

  test("strict: a field added, or one left out, is refused", () => {
    for (const field of Object.keys(answer())) {
      const without: Record<string, unknown> = { ...answer() }
      delete without[field]
      expect([field, reads(RunnerBuilderSchema, without)]).toEqual([
        field,
        false,
      ])
    }
    for (const wrong of [
      answer({ version: "0.1.2" }),
      answer({ images: [] }),
      answer({ line: "ERROR: no builder" }),
      { outcome: "ok" },
    ])
      expect(reads(RunnerBuilderSchema, wrong)).toBe(false)
  })

  test("covered (step 1b, item 12 (i)): the answer reads with it and without it", () => {
    // Without it: a runner of step 1, whose answer still reads.
    expect(reads(RunnerBuilderSchema, answer())).toBe(true)
    expect(reads(RunnerBuilderSchema, answer({ covered: COVERED }))).toBe(true)
    expect(
      reads(
        RunnerBuilderSchema,
        answer({ covered: COVERED, usage: { images: 0, cache: 0 } })
      )
    ).toBe(true)
    // Beside a server with no Docker: the runner's own value, whatever the server has.
    expect(
      reads(
        RunnerBuilderSchema,
        answer({
          docker: { engine: null, buildx: null, buildkit: null, driver: null },
          can: "no_docker",
          covered: COVERED,
        })
      )
    ).toBe(true)
  })

  test("covered: engine and buildx each by DOCKER_VERSION, both there, nothing else", () => {
    for (const field of ["engine", "buildx"]) {
      for (const value of ["29.10.1", "0.39.1-desktop.1", "1.2.3+azure-1"])
        expect([
          field,
          value,
          reads(
            RunnerBuilderSchema,
            answer({ covered: { ...COVERED, [field]: value } })
          ),
        ]).toEqual([field, value, true])
      for (const value of [
        "v29.10.1",
        "29.10",
        "",
        "29.10.1 (build)",
        `29.10.1-${"x".repeat(65)}`,
        null,
        29,
      ])
        expect([
          field,
          value,
          reads(
            RunnerBuilderSchema,
            answer({ covered: { ...COVERED, [field]: value } })
          ),
        ]).toEqual([field, value, false])
      const without: Record<string, unknown> = { ...COVERED }
      delete without[field]
      expect([
        field,
        reads(RunnerBuilderSchema, answer({ covered: without })),
      ]).toEqual([field, false])
    }
    for (const covered of [
      null,
      "29.10.1",
      {},
      { ...COVERED, buildkit: "0.25.0" },
      [COVERED],
    ])
      expect([
        covered,
        reads(RunnerBuilderSchema, answer({ covered })),
      ]).toEqual([covered, false])
  })

  test("docker.store (step 2, pick 7): containerd, other, null or left out", () => {
    // Left out: a runner of step 1, whose answer still reads.
    expect(reads(RunnerBuilderSchema, answer())).toBe(true)
    for (const store of ["containerd", "other", null])
      expect([
        store,
        reads(RunnerBuilderSchema, answer(docker({ store }))),
      ]).toEqual([store, true])
    // Beside a server with no Docker: Docker did not say.
    expect(
      reads(
        RunnerBuilderSchema,
        answer({
          docker: {
            engine: null,
            buildx: null,
            buildkit: null,
            driver: null,
            store: null,
          },
          can: "no_docker",
        })
      )
    ).toBe(true)
    for (const store of [
      "overlay2",
      "Containerd",
      "containerd ",
      "io.containerd.snapshotter.v1",
      "classic",
      "",
      true,
      0,
      ["containerd"],
      { name: "containerd" },
    ])
      expect([
        store,
        reads(RunnerBuilderSchema, answer(docker({ store }))),
      ]).toEqual([store, false])
    // Only under docker.
    expect(reads(RunnerBuilderSchema, answer({ store: "containerd" }))).toBe(
      false
    )
  })

  test("can does not change with the store: a Dockerfile build is the same on both", () => {
    for (const can of ["yes", "no_docker", "docker_too_old", "no_build_plugin"])
      expect(
        reads(
          RunnerBuilderSchema,
          answer({ ...docker({ store: "other" }), can })
        )
      ).toBe(true)
    expect(
      reads(RunnerBuilderSchema, answer({ can: "no_containerd_store" }))
    ).toBe(false)
  })

  test("the longest answer with covered and the store, times 1.5, still fits 16 KiB", () => {
    const version = `9999.9999.999999-${"x".repeat(64)}`
    const longest = {
      docker: {
        engine: version,
        buildx: version,
        buildkit: version,
        driver: `d${"a".repeat(31)}`,
        store: "containerd",
      },
      arch: "amd64",
      memory: Number.MAX_SAFE_INTEGER,
      disk: { free: Number.MAX_SAFE_INTEGER, floor: Number.MAX_SAFE_INTEGER },
      can: "no_build_plugin",
      stale: Number.MAX_SAFE_INTEGER,
      usage: {
        images: Number.MAX_SAFE_INTEGER,
        cache: Number.MAX_SAFE_INTEGER,
      },
      covered: { engine: version, buildx: version },
    }
    expect(reads(RunnerBuilderSchema, longest)).toBe(true)
    expect(written({ result: longest }) * 1.5).toBeLessThan(
      SESSION_FRAME_BYTES.builder
    )
  })

  test("the longest answer with covered, times 1.5, still fits 16 KiB", () => {
    const version = `9999.9999.999999-${"x".repeat(64)}`
    const longest = {
      docker: {
        engine: version,
        buildx: version,
        buildkit: version,
        driver: `d${"a".repeat(31)}`,
      },
      arch: "amd64",
      memory: Number.MAX_SAFE_INTEGER,
      disk: { free: Number.MAX_SAFE_INTEGER, floor: Number.MAX_SAFE_INTEGER },
      can: "no_build_plugin",
      stale: Number.MAX_SAFE_INTEGER,
      usage: {
        images: Number.MAX_SAFE_INTEGER,
        cache: Number.MAX_SAFE_INTEGER,
      },
      covered: { engine: version, buildx: version },
    }
    expect(reads(RunnerBuilderSchema, longest)).toBe(true)
    expect(written({ result: longest }) * 1.5).toBeLessThan(
      SESSION_FRAME_BYTES.builder
    )
  })

  test("the longest answer, times 1.5, fits 16 KiB", () => {
    const version = `9999.9999.999999-${"x".repeat(64)}`
    const longest = {
      docker: {
        engine: version,
        buildx: version,
        buildkit: version,
        driver: `d${"a".repeat(31)}`,
      },
      arch: "amd64",
      memory: Number.MAX_SAFE_INTEGER,
      disk: { free: Number.MAX_SAFE_INTEGER, floor: Number.MAX_SAFE_INTEGER },
      can: "no_build_plugin",
      stale: Number.MAX_SAFE_INTEGER,
      usage: {
        images: Number.MAX_SAFE_INTEGER,
        cache: Number.MAX_SAFE_INTEGER,
      },
    }
    expect(reads(RunnerBuilderSchema, longest)).toBe(true)
    expect(written({ result: longest }) * 1.5).toBeLessThan(
      SESSION_FRAME_BYTES.builder
    )
  })
})
