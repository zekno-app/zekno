/**
 * `session.ts` (specs/016-build-from-source, T219): what checks R1, R2 and
 * R5 read once in the stand-in, how each build is made, and what is removed
 * after a part and after the last. A stand-in function answers for the
 * stand-in; nothing here runs Docker.
 */
import { describe, expect, test } from "bun:test"
import { secretsHash } from "@workspace/core"
import { readFileSync } from "node:fs"

import type { InStandIn } from "../build-runs/rb7"
import type { Answer } from "../host/host-docker"
import { APP_CONTAINER } from "./app-answer"
import { loadPin, PLAN_FILE, pinnedPlan, planText } from "./plans"
import { GONE_SCRIPT, workFiles } from "./rb8"
import {
  APP,
  build,
  cleanUp,
  closeSession,
  HOME,
  imageOf,
  newMade,
  openSession,
  railpackRefs,
  ROOT,
} from "./session"

function fakeRun(
  answer: (args: readonly string[]) => Partial<Answer> | undefined = () =>
    undefined
) {
  const calls: (readonly string[])[] = []
  const run: InStandIn = async (args) => {
    calls.push(args)
    return { code: 0, stdout: "", stderr: "", ...answer(args) }
  }
  return { run, calls }
}

const pin = loadPin()
const isInspect = (args: readonly string[]) =>
  args[0] === "docker" && args[1] === "image" && args[2] === "inspect"

describe("the session", () => {
  test("empties the check's folder and reads buildx, --policy, the processor and the image store once", async () => {
    const present = new Set([pin.frontend])
    const { run, calls } = fakeRun((args) => {
      if (args.includes("version"))
        return { stdout: "github.com/docker/buildx v0.34.1 abc\n" }
      if (args.includes("--help"))
        return { stdout: "Options:\n      --policy stringArray   Policy\n" }
      if (isInspect(args)) return { code: present.has(args.at(-1)!) ? 0 : 1 }
      if (args[0] === "uname") return { stdout: "x86_64\n" }
      return undefined
    })
    const session = await openSession(run)
    expect(calls.slice(0, 2)).toEqual([
      ["rm", "-rf", ROOT],
      ["mkdir", "-p", HOME],
    ])
    expect(calls.filter(isInspect).map((args) => args.at(-1))).toEqual(
      railpackRefs(pin)
    )
    expect(railpackRefs(pin)).toHaveLength(2 * (1 + pin.images.size))
    expect(session).toMatchObject({
      buildx: "0.34.1",
      policyReset: true,
      machine: "x86_64",
      hash: secretsHash({ args: [], secrets: [] }, []),
    })
    expect(session.committed).toEqual(new Uint8Array(readFileSync(PLAN_FILE)))
    expect(session.pinned).toBe(planText(pinnedPlan(session.plan, pin)))
    expect(session.code.map((file) => file.path)).toEqual([
      "package-lock.json",
      "package.json",
      "server.js",
    ])
    expect(session.before.get(pin.frontend)).toBe(true)
    expect([...session.before.values()].filter((was) => !was).length).toBe(
      railpackRefs(pin).length - 1
    )
  })

  test("after the last part: the Railpack images the builds added, then the folder", async () => {
    const session = await openSession(
      fakeRun((args) => (isInspect(args) ? { code: 1 } : undefined)).run
    )
    const added = [...pin.images.values()][0]!
    const { run, calls } = fakeRun((args) =>
      isInspect(args)
        ? { code: args.at(-1) === added ? 0 : 1 }
        : args[2] === GONE_SCRIPT
          ? { stdout: "gone\n" }
          : undefined
    )
    expect(await closeSession(run, session)).toEqual([])
    expect(
      calls.filter((args) => args[1] === "image" && args[2] === "rm")
    ).toEqual([["docker", "image", "rm", added]])
    expect(calls.at(-1)).toEqual(["sh", "-c", GONE_SCRIPT, "sh", ROOT])
  })
})

describe("a build and its removal", () => {
  test("each build is RB8's with the pinned frontend, the app's cache space and the session's secrets-hash", async () => {
    const session = await openSession(fakeRun().run)
    const { run, calls } = fakeRun((args) =>
      args[0] === "cat"
        ? { stdout: '{"buildx.build.ref":"default/default/abcdefghij12"}' }
        : undefined
    )
    const made = newMade()
    await build(run, session, made, "pinned", workFiles(session.code, "{}"))
    const client = calls.find((args) => args[0] === "env")!
    expect(client).toContain(`BUILDKIT_SYNTAX=${pin.frontend}`)
    expect(client).toContain(`cache-key=zekno-${APP}_`)
    expect(client).toContain(`secrets-hash=${session.hash}`)
    expect(client).toContain(imageOf("pinned"))
    expect(client.at(-1)).toBe(`${ROOT}/pinned/code`)
    expect(made).toEqual({ keys: ["pinned"], refs: ["abcdefghij12"] })
  })

  test("a part's removal: the app's container, its images, its records, its folders; what stays is said", async () => {
    const { run, calls } = fakeRun((args) =>
      args[2] === GONE_SCRIPT
        ? { stdout: args.at(-1)!.endsWith("/b") ? "left\n" : "gone\n" }
        : undefined
    )
    const result = await cleanUp(run, {
      keys: ["a", "b", "a"],
      refs: ["abcdefghij12"],
    })
    expect(calls[0]).toEqual(["docker", "rm", "--force", APP_CONTAINER])
    expect(calls.slice(1, 3)).toEqual([
      ["docker", "image", "rm", imageOf("a")],
      ["docker", "image", "rm", imageOf("b")],
    ])
    expect(calls.some((args) => args.includes("history"))).toBe(true)
    expect(result).toEqual({ left: [`${ROOT}/b left (left)`], records: [] })
  })
})
