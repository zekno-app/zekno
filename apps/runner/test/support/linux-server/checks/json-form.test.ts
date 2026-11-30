/**
 * `json-form.ts` (check L19), branch by branch: the Dockerfiles it builds
 * and the words it says of a build's `--progress=rawjson` answer. The
 * answers here are written by hand, in the form `build-progress.ts` reads
 * (a vertex's name, its error, its logs in base64): they are this file's
 * reading of buildx's output, not output captured from a builder. Nothing
 * here runs Docker.
 */
import { describe, expect, test } from "bun:test"

import type { Answer } from "../host/host-docker"
import {
  BODY_MARK,
  formCases,
  formWords,
  MARK,
  processOf,
  RUN_ARG,
  stepCount,
} from "./json-form"
import { progressOf } from "../build-runs/build-progress"
import { rb7Args } from "../build-runs/rb7-args"

const BASE = `busybox@sha256:${"7".repeat(64)}`
const cases = formCases(BASE)
const named = (key: string) => cases.find((item) => item.key === key)!
const dockerfileOf = (key: string) =>
  String(named(key).files.find((file) => file.path === "Dockerfile")!.data)

const b64 = (text: string) => Buffer.from(text).toString("base64")
const vertex = (digest: string, name: string, more: object = {}) =>
  JSON.stringify({
    vertexes: [{ digest, name, started: "2026-11-28T10:00:00Z", ...more }],
  })
const done = { completed: "2026-11-28T10:00:01Z" }
const log = (digest: string, text: string) =>
  JSON.stringify({ logs: [{ vertex: digest, stream: 1, data: b64(text) }] })
const answer = (code: number, ...lines: string[]): Answer => ({
  code,
  stdout: "",
  stderr: `${lines.join("\n")}\n`,
})

const FROM2 = vertex("sha256:a", `[1/2] FROM docker.io/library/${BASE}`, done)

describe("the Dockerfiles", () => {
  test("each holds one line in the JSON form followed by more text, after FROM and the run's ARG", () => {
    expect(cases.map((item) => [item.key, item.line, item.control])).toEqual([
      ["control", `RUN ["echo", "${MARK}"]`, true],
      ["trailing", `RUN ["echo", "${MARK}"] trailing`, false],
      ["heredoc", `RUN ["echo", "${MARK}"] <<#x`, false],
      ["copy", 'COPY ["a", "/a"] #x', false],
      ["add", 'ADD ["a", "/x"] x', false],
    ])
    for (const item of cases) {
      const lines = dockerfileOf(item.key).split("\n")
      expect(lines.slice(0, 3)).toEqual([
        `FROM ${BASE}`,
        `ARG ${RUN_ARG}`,
        item.line,
      ])
    }
    expect(dockerfileOf("heredoc")).toBe(
      `FROM ${BASE}\nARG ${RUN_ARG}\nRUN ["echo", "${MARK}"] <<#x\nRUN ["echo", "${BODY_MARK}"]\n#x\n`
    )
    expect(dockerfileOf("copy")).toContain('\nRUN ["cat", "/a"]\n')
    expect(dockerfileOf("add")).toContain('\nRUN ["cat", "/x"]\n')
    // Read zekno's way, the file `a` is what prints the marker.
    expect(named("copy").files).toContainEqual({ path: "a", data: `${MARK}\n` })
  })

  test("a base not named by digest is refused", () => {
    expect(() => formCases("busybox:1.36.1")).toThrow("does not fit the check")
  })

  test("the run's token is a plain build argument RB7's list takes", () => {
    const args = rb7Args({
      app: "check-json-form",
      key: "control",
      dockerfile: "Dockerfile",
      network: "default",
      args: [[RUN_ARG, "0123456789abcdef0123456789abcdef"]],
      work: "/tmp/zekno-check-json-form/control",
    })
    expect(args.join(" ")).toContain(
      `--build-arg ${RUN_ARG}=0123456789abcdef0123456789abcdef`
    )
  })
})

describe("reading an answer", () => {
  test("the steps the builder numbered, from any step's name", () => {
    expect(
      stepCount(
        progressOf(
          [FROM2, vertex("sha256:b", '[2/3] RUN ["echo", "x"]')].join("\n")
        )
      )
    ).toBe(3)
    expect(
      stepCount(
        progressOf(vertex("sha256:c", "[internal] load build definition"))
      )
    ).toBe(0)
    expect(
      stepCount(progressOf(vertex("sha256:d", "[stage-1 4/5] COPY a /a")))
    ).toBe(5)
  })

  test("the process a failed step ran, unquoted as Go quoted it", () => {
    expect(
      processOf(
        '[2/2] RUN ["echo", "m"] trailing: process "/bin/sh -c [\\"echo\\", \\"m\\"] trailing" did not complete successfully: exit code: 127'
      )
    ).toBe('/bin/sh -c ["echo", "m"] trailing')
    expect(
      processOf('process "echo m" did not complete successfully: exit code: 1')
    ).toBe("echo m")
    expect(processOf("failed to calculate checksum: not found")).toBe(undefined)
  })
})

describe("the words", () => {
  test("the JSON form when a step printed the marker", () => {
    const built = answer(
      0,
      FROM2,
      vertex("sha256:b", `[2/2] RUN ["echo", "${MARK}"]`, done),
      log("sha256:b", `${MARK}\n`)
    )
    expect(formWords(named("control"), { answer: built, built: true })).toBe(
      `RUN ["echo", "${MARK}"] (the control): the JSON form, as zekno reads it; 2 steps numbered`
    )
  })

  test("the shell form, with the error, when the failed step's process is /bin/sh -c", () => {
    const error = `process "/bin/sh -c [\\"echo\\", \\"${MARK}\\"] trailing" did not complete successfully: exit code: 127`
    const failed = answer(
      1,
      FROM2,
      vertex("sha256:b", `[2/2] RUN ["echo", "${MARK}"] trailing`, {
        ...done,
        error,
      }),
      log("sha256:b", "/bin/sh: [echo,: not found\n")
    )
    const first = `[2/2] RUN ["echo", "${MARK}"] trailing: ${error}`
    expect(
      formWords(named("trailing"), {
        answer: failed,
        built: false,
        error: first,
      })
    ).toBe(
      `RUN ["echo", "${MARK}"] trailing: the shell form, not built: ${first}; 2 steps numbered`
    )
  })

  test("the heredoc's next line as a step of its own, when it printed its marker", () => {
    const built = answer(
      0,
      vertex("sha256:a", `[1/3] FROM ${BASE}`, done),
      vertex("sha256:b", `[2/3] RUN ["echo", "${MARK}"] <<#x`, done),
      log("sha256:b", `${MARK}\n`),
      vertex("sha256:c", `[3/3] RUN ["echo", "${BODY_MARK}"]`, done),
      log("sha256:c", `${BODY_MARK}\n`)
    )
    expect(formWords(named("heredoc"), { answer: built, built: true })).toBe(
      `RUN ["echo", "${MARK}"] <<#x: the JSON form, as zekno reads it, its next line ran as a step; 3 steps numbered`
    )
  })

  test("not parsed, with the builder's error, when no step was numbered", () => {
    const failed = answer(
      1,
      vertex(
        "sha256:z",
        "[internal] load build definition from Dockerfile",
        done
      ),
      "ERROR: failed to build: failed to solve: dockerfile parse error on line 3: unterminated heredoc"
    )
    expect(
      formWords(named("heredoc"), {
        answer: failed,
        built: false,
        error:
          "failed to build: failed to solve: dockerfile parse error on line 3: unterminated heredoc",
      })
    ).toBe(
      `RUN ["echo", "${MARK}"] <<#x: not parsed: failed to build: failed to solve: dockerfile parse error on line 3: unterminated heredoc`
    )
    expect(
      formWords(named("copy"), {
        answer: answer(1, "ERROR: failed to solve: something else"),
        built: false,
        error: "failed to solve: something else",
      })
    ).toBe(
      'COPY ["a", "/a"] #x: not built before any step: failed to solve: something else'
    )
  })

  test("a COPY that failed without a process: no step printed the marker, with the error", () => {
    const error = 'failed to calculate checksum of ref x::y: "/[a,": not found'
    const failed = answer(
      1,
      vertex("sha256:a", `[1/3] FROM ${BASE}`, done),
      vertex("sha256:b", '[2/3] COPY ["a", "/a"] #x', { error })
    )
    expect(
      formWords(named("copy"), {
        answer: failed,
        built: false,
        error: `[2/3] COPY ["a", "/a"] #x: ${error}`,
      })
    ).toBe(
      `COPY ["a", "/a"] #x: no step printed the marker, not built: [2/3] COPY ["a", "/a"] #x: ${error}; 3 steps numbered`
    )
  })

  test("a build with no marker printed, and a JSON form whose process failed, each say so", () => {
    const quiet = answer(
      0,
      vertex("sha256:a", `[1/3] FROM ${BASE}`, done),
      vertex("sha256:b", '[3/3] RUN ["cat", "/x"]', done)
    )
    expect(formWords(named("add"), { answer: quiet, built: true })).toBe(
      'ADD ["a", "/x"] x: built, and no step printed the marker; 3 steps numbered'
    )
    const error =
      'process "echo zekno" did not complete successfully: exit code: 1'
    expect(
      formWords(named("trailing"), {
        answer: answer(1, FROM2, vertex("sha256:b", "[2/2] RUN x", { error })),
        built: false,
        error,
      })
    ).toBe(
      `RUN ["echo", "${MARK}"] trailing: the JSON form, and its process failed, not built: ${error}; 2 steps numbered`
    )
  })
})
