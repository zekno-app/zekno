/**
 * zekno.json in use: what single commands and the app take from a folder's
 * project file, whoever wrote it. This file: a signed zekno.json on the happy
 * paths. The tests are in nine files: project-flow.test.tsx (single commands in
 * a linked folder), project-flow-unsigned.test.tsx (a file not signed by the
 * team), project-flow-copy.test.tsx (a signed file copied into another folder),
 * project-flow-signed.test.tsx (the happy paths), project-flow-app.test.tsx,
 * project-flow-app-values.test.tsx and project-flow-app-other.test.tsx (the app
 * in a project folder), and project-flow-screens.test.tsx and
 * project-flow-screens-questions.test.tsx (the two screens and the reducer's
 * part).
 */
import { describe, expect, test } from "bun:test"

import { ready, twin } from "../support/helpers"
import { signerOfFolder } from "./project-flow-app-helpers"

describe("a zekno.json signed by the team, on the happy paths", () => {
  test("`zekno link` then `zekno deploy`: no question", async () => {
    const m = await ready()
    const asked: string[] = []
    m.deps.ui.confirm = async (question) => (asked.push(question), false)
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    expect(await m.zekno("deploy")).toBe(0)
    expect(m.lastOut()).toBe(
      "Deploy 1 of web is running on dev with no secrets."
    )
    expect(asked).toEqual([])
  })

  test("a second machine of the same member meets the file: asked once, then not again; an edit by `zekno link --force` is signed, used where it was made, and asked about once on the other", async () => {
    const m = await ready()
    expect(await m.zekno("link", "--app", "web", "--server", "dev")).toBe(0)
    expect(await m.zekno("deploy")).toBe(0)
    const other = await twin(m)
    other.deps.cwd = m.project
    const asked: string[] = []
    other.deps.ui.confirm = async (question) => (asked.push(question), true)
    expect(await other.zekno("deploy")).toBe(0)
    expect(other.lastOut()).toBe(
      "Deploy 2 of web is running on dev with no secrets."
    )
    expect(await other.zekno("deploy")).toBe(0)
    expect(asked).toEqual([
      "Ada linked this folder to web on dev. Use it here?",
    ])

    // Changed on the first machine with --force: signed there, and used there with no question.
    const own: string[] = []
    m.deps.ui.confirm = async (question) => (own.push(question), false)
    expect(await m.zekno("link", "--app", "api", "--force")).toBe(0)
    expect(await signerOfFolder(m)).toMatchObject({ name: "Ada" })
    expect(await m.zekno("deploy")).toBe(0)
    expect(m.lastOut()).toBe(
      "Deploy 1 of api is running on dev with no secrets."
    )
    expect(own).toEqual([])
    // On the second machine its bytes are new: asked once more.
    expect(await other.zekno("status")).toBe(0)
    expect(asked).toEqual([
      "Ada linked this folder to web on dev. Use it here?",
      "Ada linked this folder to api on dev. Use it here?",
    ])
  })
})
