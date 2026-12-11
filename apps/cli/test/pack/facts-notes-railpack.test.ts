/**
 * I15, the note of a deploy built with Railpack, and when it shows again
 * (specs/016-build-from-source, contracts/cli.md CL5, choice B-a (b);
 * lines.md part I; tasks T238): it joins T125's rule for B21, which it
 * stands in place of for a Railpack build. It is said while `agreed.json`
 * holds no entry for the folder sent, the server and the app, and never
 * again once it does, since its words never change. lines.md's example is
 * `test/support/facts-example.ts`, its build planned by Railpack here; each
 * fact is checked by its id, never its words.
 */
import { describe, expect, test } from "bun:test"

import { factsOf, type FactsBuild, type FactsInput } from "../../src/pack/facts"
import {
  after,
  example,
  flat,
  ids,
  keptAfter,
  shopBuild,
} from "../support/facts-example"

/** The example's build, planned by Railpack: no Dockerfile, no base image of its own. */
const railpackBuild: FactsBuild = {
  ...shopBuild,
  dockerfile: "",
  railpack: "0.44.0",
  unpinned: [],
}
const railpack: FactsInput = { ...example, builds: [railpackBuild] }

describe("I15 once, as B21 is (T238)", () => {
  const first = factsOf(railpack)

  test("the first deploy from the folder says it, in B21's place", () => {
    expect(ids(first.notes).filter((id) => id === "I15")).toEqual(["I15"])
    expect(ids(first.notes)).not.toContain("B21")
  })

  test("a second deploy with nothing changed does not say it again", () => {
    const second = factsOf(after(first, railpack))
    expect(ids(flat(second).notes)).not.toContain("I15")
    expect(ids(flat(second).notes)).not.toContain("B21")
    expect(second.said).toEqual(first.said)
    expect(flat(second).rows).toEqual(flat(first).rows)
  })

  test("it is said again while no entry holds the folder: an empty or damaged agreed.json, or an entry of another folder", () => {
    for (const kept of [
      new Map<string, string>(),
      new Map([["/work/other", first.said[0]!.hash]]),
    ])
      expect(ids(factsOf({ ...railpack, kept }).notes)).toContain("I15")
  })

  test("its words never change, so an entry with another hash does not say it again, though the notes whose words changed are said", () => {
    const changed = factsOf({
      ...railpack,
      kept: new Map([["/work/shop", "0".repeat(64)]]),
    })
    expect(ids(flat(changed).notes)).not.toContain("I15")
    expect(ids(flat(changed).notes)).toContain("B20")
  })

  test("a deploy with a Dockerfile build and a Railpack build says B21 and I15, each once, and neither at the second deploy", () => {
    const both: FactsInput = {
      ...example,
      builds: [
        shopBuild,
        {
          ...railpackBuild,
          services: ["api"],
          key: "c".repeat(64),
          onlyApp: [],
        },
      ],
    }
    const facts = factsOf(both)
    expect(
      ids(facts.notes).filter((id) => id === "B21" || id === "I15")
    ).toEqual(["B21", "I15"])
    const second = factsOf({ ...both, kept: keptAfter(facts) })
    expect(ids(flat(second).notes)).not.toContain("B21")
    expect(ids(flat(second).notes)).not.toContain("I15")
  })
})
