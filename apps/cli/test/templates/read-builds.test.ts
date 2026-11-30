/**
 * A template's service runs an image, never a build (specs/012-templates;
 * specs/016-build-from-source, CL1). Since feature 016 a settings file's
 * service may build instead of naming an image, and a template's services
 * are held to the settings file's rules: a template whose service builds is
 * refused as one whose image is not pinned (TF21), and a fault of the build
 * settings is said as the template reader says a fault (C46, approved on
 * 2026-12-01): `<name> <place>: <rule>`, at its place in the template file,
 * with the template's rule. Each form is pinned word for word against its
 * row of lines.md's section "Written on 2026-12-01".
 */
import { describe, expect, test } from "bun:test"

import { TF21 } from "../../src/templates/file-words"
import {
  faultSentence,
  isTemplate,
  readTemplate,
} from "../../src/templates/read"
import type { TemplateFault } from "../../src/templates/types"
import { ON_1201, pinsIn } from "../support/build-rows-sections"

const HEX = "0123456789abcdef".repeat(4)
const IMAGE = `acme:1.2.3@sha256:${HEX}`
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`
/** acme-db's file with `db` as given, its other fields good. */
const withDb = (db: Record<string, unknown>): string =>
  json({
    template: 1,
    name: "acme-db",
    title: "Acme DB",
    about: "A test database.",
    software: "1.2",
    author: "zekno",
    services: { db },
    makes: { DB_PASSWORD: { kind: "password", length: 32 } },
    notes: ["Zekno does not back up this data."],
  })

/** The fault a text gives, or the test fails. */
function faultOf(text: string): TemplateFault {
  const read = readTemplate("acme-db.json", text)
  if (isTemplate(read)) throw new Error("a template was read")
  return read
}

describe("a template's service that builds (specs/016-build-from-source)", () => {
  test("a good service with its image still reads", () => {
    const read = readTemplate(
      "acme-db.json",
      withDb({
        source: { image: IMAGE },
        variables: { secrets: ["DB_PASSWORD"] },
      })
    )
    expect(isTemplate(read)).toBe(true)
  })

  test("a build in place of the image is TF21, at the service's image: with a Dockerfile, and (step 2, where railpack reads) with Railpack", () => {
    for (const builder of ["dockerfile", "railpack"]) {
      const fault = faultOf(
        withDb({
          build: { builder },
          variables: { secrets: ["DB_PASSWORD"] },
        })
      )
      expect(fault).toMatchObject({ kind: "form", ...TF21("db") })
    }
  })
})

describe("C46: a fault of a build's settings in a template, at its place with the template's rule (approved on 2026-12-01)", () => {
  /** The sentence `zekno add` and the checks of this zekno's own templates say of acme-db's `db` as given. */
  const said = (db: Record<string, unknown>): string =>
    faultSentence("acme-db.json", faultOf(withDb(db)))
  const NEVER =
    "a template's service runs an image and is never built from source. Leave it out."

  test("at the build section: an image and a build (C25), and every other fault of the build section", () => {
    const both = said({
      source: { image: IMAGE },
      build: { builder: "dockerfile" },
    })
    pinsIn(ON_1201, "C46", both)
    expect(both).toBe(`acme-db services.db.build: ${NEVER}`)
    for (const build of [
      { builder: "dockerfile", timeout: 0 },
      { builder: "dockerfile", network: "host" },
      { builder: "kaniko" },
      {},
      { builder: "dockerfile", dockerfile: "/etc/passwd" },
      { builder: "dockerfile", stage: "-x" },
      { builder: "dockerfile", secrets: ["NPM_TOKEN", "NPM_TOKEN"] },
    ])
      expect({ build, said: said({ build }) }).toEqual({
        build,
        said: `acme-db services.db.build: ${NEVER}`,
      })
  })

  test("at source.root and source.include, the setting's own place", () => {
    const root = said({ source: { image: IMAGE, root: "app" } })
    pinsIn(ON_1201, "C46", root)
    expect(root).toBe(`acme-db services.db.source.root: ${NEVER}`)
    // Not a list of paths (C40), and a path twice (C42), on a service that builds.
    for (const source of [{ include: "certs" }, { include: ["a", "a"] }])
      expect(said({ source, build: { builder: "dockerfile" } })).toBe(
        `acme-db services.db.source.include: ${NEVER}`
      )
    // On a service that runs an image (C39, by the setting it names).
    expect(
      said({ source: { image: IMAGE, include: ["certs/server.key"] } })
    ).toBe(`acme-db services.db.source.include: ${NEVER}`)
    expect(
      said({ source: { root: "/abs" }, build: { builder: "dockerfile" } })
    ).toBe(`acme-db services.db.source.root: ${NEVER}`)
  })

  test("C26 at the service's image: it needs one; C29 at the image with its own row's rule", () => {
    const none = said({ deploy: { restart: "always" } })
    pinsIn(ON_1201, "C46", none)
    expect(none).toBe(
      "acme-db services.db.source.image: a template's service needs an image, such as postgres:18.7@sha256:<digest>."
    )
    const reserved = said({ source: { image: "zekno.invalid/acme/db:1" } })
    pinsIn(ON_1201, "C46", reserved)
  })

  test("never the fault's id, and never a value of the file", () => {
    for (const db of [
      { source: { image: IMAGE }, build: { builder: "dockerfile" } },
      { source: { image: IMAGE, root: "secret-folder" } },
      { build: { builder: "dockerfile", stage: "-hidden-stage" } },
    ]) {
      const sentence = said(db)
      expect(sentence).not.toMatch(/C2\d|needs_build|_form|_twice/)
      expect(sentence).not.toContain("secret-folder")
      expect(sentence).not.toContain("hidden-stage")
    }
  })
})
