/**
 * `syntax-runner.ts` (specs/016-build-from-source, T158; item 11 (a), as
 * check L2 settled it on 2026-11-28): each of the three forms names the
 * check registry's frontend, and core's `syntaxLinesOf`, the function the
 * runner refuses them with before the number (RB4), finds each; the rego
 * pack holds none, and its deny-all policy is L2's. The buildx floor the
 * runner holds is the build plugin pins.json gives the floor engine, and the
 * engine floor is that engine's. Pure.
 */
import { describe, expect, test } from "bun:test"
import { syntaxLinesOf } from "@workspace/core"

import { BUILDX_FLOOR, ENGINE_FLOOR } from "../../../../src/builder/facts"
import { BASE } from "../../real-build"
import { inRegistry } from "../build-runs/registry"
import { loadPins } from "../pins"
import { KEEP_RUNNING } from "./reuse-runner"
import {
  bodyOf,
  DENY_ALL,
  FRONTEND_NAME,
  regoFiles,
  syntaxForms,
} from "./syntax-runner"

const text = (data: Uint8Array) => new TextDecoder().decode(data)
const dockerfileOf = (files: { name: string; data: Uint8Array }[]) =>
  text(files.find((each) => each.name === "Dockerfile")!.data)

describe("L2's packs", () => {
  test("three forms, each naming the registry's frontend, each found by the runner's own rule", () => {
    const forms = syntaxForms(BASE)
    expect(forms.map((form) => form.form)).toEqual([
      "# syntax=",
      "//syntax=",
      '{"syntax": ...}',
    ])
    for (const form of forms) {
      const dockerfile = dockerfileOf(form.files)
      expect(dockerfile).toContain(inRegistry(FRONTEND_NAME))
      expect({ form: form.form, lines: syntaxLinesOf(dockerfile) }).toEqual({
        form: form.form,
        lines: [1],
      })
      expect(form.files.map((each) => each.name)).toEqual([
        "Dockerfile",
        "hello.txt",
      ])
    }
    expect(dockerfileOf(forms[0]!.files)).toBe(
      `# syntax=127.0.0.1:5000/check/frontend:1\nFROM ${BASE}\nCOPY hello.txt /hello.txt\n${KEEP_RUNNING}\n`
    )
    expect(JSON.parse(dockerfileOf(forms[2]!.files))).toEqual({
      syntax: "127.0.0.1:5000/check/frontend:1",
    })
  })

  test("the rego pack: no syntax line, the deny-all policy beside its Dockerfile", () => {
    const files = regoFiles(BASE)
    expect(files.map((each) => each.name)).toEqual([
      "Dockerfile",
      "Dockerfile.rego",
      "hello.txt",
    ])
    expect(syntaxLinesOf(dockerfileOf(files))).toEqual([])
    expect(dockerfileOf(files)).toBe(bodyOf(BASE))
    expect(text(files[1]!.data)).toBe(DENY_ALL)
    expect(DENY_ALL).toContain("default allow := false")
  })
})

describe("the floors the runner holds (item 11 (a))", () => {
  test("buildx 0.34.1, the build plugin the floor engine was checked with, and that engine's version", () => {
    const floor = loadPins().engines.floor
    expect(BUILDX_FLOOR).toBe("0.34.1")
    expect(floor.buildx).toBe(BUILDX_FLOOR)
    expect(floor.engine).toBe(ENGINE_FLOOR)
  })
})
