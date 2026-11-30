/**
 * `app-answer.ts` (specs/016-build-from-source, T219; checks R1 and R2):
 * the script that runs a built image's app, the reading of what it
 * printed, and what R1's copy shows of FR-049. The printed lines here are
 * written by hand in the script's own form; nothing here runs Docker or
 * curl, and the script is only parsed (`sh -n`).
 */
import { describe, expect, test } from "bun:test"

import type { Answer } from "../host/host-docker"
import {
  ANSWER_SCRIPT,
  answerCommand,
  APP_CONTAINER,
  APP_FILE,
  appSeen,
  ignoreFilesWords,
} from "./app-answer"

const printed = (...lines: string[]): Answer => ({
  code: 0,
  stdout: `${lines.join("\n")}\n`,
  stderr: "",
})

describe("the script", () => {
  test("runs in the stand-in for one image, and parses as sh", () => {
    expect(answerCommand("zekno.invalid/web:k")).toEqual([
      "sh",
      "-c",
      ANSWER_SCRIPT,
      "sh",
      APP_CONTAINER,
      "zekno.invalid/web:k",
    ])
    expect(Bun.spawnSync(["sh", "-n", "-c", ANSWER_SCRIPT]).exitCode).toBe(0)
    // The app's file is looked for before the app starts; nothing is published on the stand-in's ports.
    expect(ANSWER_SCRIPT.indexOf(`docker cp "$name:${APP_FILE}"`)).toBeLessThan(
      ANSWER_SCRIPT.indexOf("docker start")
    )
    expect(ANSWER_SCRIPT).not.toContain("--publish")
    expect(ANSWER_SCRIPT).not.toMatch(/ -p /)
    expect(
      ANSWER_SCRIPT.trimEnd().endsWith(
        `docker rm --force "$name" > /dev/null 2>&1 || :`
      )
    ).toBe(true)
  })
})

describe("what it printed", () => {
  test("the file in the image and the fixture's answer", () => {
    expect(appSeen(printed("file: present", "answer: node-railpack"))).toEqual({
      file: true,
      answered: true,
      words: "/app/server.js in the image; answered on 8080: node-railpack",
    })
  })

  test("the file not in the image and the app stopped, with its last lines", () => {
    expect(
      appSeen(
        printed(
          "file: absent",
          "stopped: exit 1",
          "log: > node server.js",
          "log: Error: Cannot find module '/app/server.js'"
        )
      )
    ).toEqual({
      file: false,
      answered: false,
      words:
        "/app/server.js not in the image; no answer on 8080, the app stopped (exit 1); its last lines: > node server.js / Error: Cannot find module '/app/server.js'",
    })
  })

  test("no answer within the time, another answer, no container, not started", () => {
    expect(appSeen(printed("file: present", "no answer")).words).toBe(
      "/app/server.js in the image; no answer on 8080 within 30 s"
    )
    expect(appSeen(printed("file: present", "answer: other"))).toMatchObject({
      answered: false,
      words: "/app/server.js in the image; answered on 8080: other",
    })
    expect(appSeen(printed("not created: No such image"))).toEqual({
      file: undefined,
      answered: false,
      words: "no container made from the image: No such image",
    })
    expect(
      appSeen(printed("file: present", "not started: oci error")).words
    ).toBe("/app/server.js in the image; not started: oci error")
  })
})

describe("R1's copy (FR-049)", () => {
  test("built: the .rego files were not applied; the app's file says whether the .dockerignore was", () => {
    expect(ignoreFilesWords({ built: true }, true)).toBe(
      "the .dockerignore not applied, the .rego files not applied"
    )
    expect(ignoreFilesWords({ built: true }, false)).toBe(
      "the .dockerignore applied, the .rego files not applied"
    )
  })

  test("not built: a policy's stop says a .rego was applied; another stop says nothing of them", () => {
    expect(
      ignoreFilesWords(
        { built: false, error: "failed to solve: source denied by policy" },
        true
      )
    ).toBe(
      "the .dockerignore not applied, a .rego file applied (the build stopped on a policy)"
    )
    expect(
      ignoreFilesWords({ built: false, error: "exit code: 1" }, undefined)
    ).toBe(
      "the .dockerignore's effect not known (no image to look in), the .rego files' effect not known (not built for another reason)"
    )
  })
})
