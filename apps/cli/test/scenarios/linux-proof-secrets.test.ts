/**
 * The proof of step 1b, build secrets (specs/016-build-from-source, T206;
 * quickstart.md US12, "GitHub (job proof, SC-021 and SC-022)"; B4's proof
 * part), in job `proof` at the floor and the newest, and on the Mac in the
 * stand-in. It runs only through ZEKNO_LINUX_SERVER and says in one line
 * when it skips; without the switch it starts nothing.
 *
 * zekno of this commit, in this process with no terminal and a throwaway
 * profile (`support/linux-proof.ts`), deploys the fixture `dockerfile-web`
 * whose Dockerfile, from the fixtures' base by digest, first runs check
 * L12's step: it mounts the build secret NPM_TOKEN and prints only whether
 * its SHA-256 is the marker's (`support/linux-proof-builds.ts`). Its
 * settings name NPM_TOKEN for the build of `web`, and NPM_TOKEN is set for
 * the app with a marker made in the run as its value.
 *
 * - With no yes on this machine the deploy stops with H9, exit status 1,
 *   before anything is signed or sent: no `deploy`, no `pack`.
 * - The test then writes H4's yes into the throwaway profile's
 *   `agreed.json`, as zekno writes it after a yes at a terminal
 *   (`agreeBuildSecret`, a test seam, never an option of zekno). The same
 *   deploy starts: the step read the value as given, the app answers on its
 *   port, and the marker is in none of the image's files (`docker export`
 *   of its container), its history, its metadata, what zekno said, or the
 *   throwaway profile.
 *
 * Lines are compared with the CLI's word functions by their row ids, never
 * typed here. Afterwards no build is under way, no `zekno.invalid/*` tag is
 * left that the state does not name, and the app and its image are removed
 * with everything the runner made (`support/linux-proof-stand-in.ts`).
 * Docker's build records are counted only on an engine at or above the
 * buildx floor (`readsBuilds`).
 *
 * To run it on the Mac (the runner placed by `up` compiled after the last
 * change to `apps/runner/src`):
 *
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts up --engine floor --store containerd
 *   cd apps/cli && ZEKNO_LINUX_SERVER=zekno-check-<id>-server bun --no-env-file test test/scenarios/linux-proof-secrets.test.ts
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts down --id <id>
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import {
  newMarker,
  sha256Hex,
} from "../../../runner/test/support/linux-server/build-runs/marker-search"
import { newRunToken } from "../../../runner/test/support/linux-server/build-runs/rb7"
import {
  legOf,
  record,
} from "../../../runner/test/support/linux-server/jobs/record"
import { loadPins } from "../../../runner/test/support/linux-server/pins"
import { readsBuilds } from "../../../runner/test/support/linux-server/through-runner/world"
import { must } from "../../../runner/test/support/real-build-calls"
import { lineText } from "../../src/shared/build-lines"
import { startedSentence } from "../../src/shared/deploy"
import {
  agreeBuildSecret,
  copyFixture,
  DEPLOY_MS,
  newAppName,
  proofGate,
  proofMachine,
  type ProofMachine,
  SERVER_NAME,
} from "../support/linux-proof"
import {
  historyOf,
  secretRead,
  secretWebDockerfile,
} from "../support/linux-proof-builds"
import { builderLines } from "../support/linux-proof-lines"
import {
  type StandInWorld,
  standInWorld,
  tagOf,
} from "../support/linux-proof-stand-in"

const PROOF = "The proof of step 1b, build secrets (T206)"
const MINUTE = 60_000
const SECRET = "NPM_TOKEN"

const open = proofGate(PROOF)
if (!open.ready) console.log(open.skip)

/** Every file under `folder`, as text. */
function filesUnder(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: "utf8" }).flatMap(
    (name) => {
      const path = join(folder, name)
      return statSync(path).isFile() ? [readFileSync(path, "latin1")] : []
    }
  )
}

describe.skipIf(!open.ready)(`${PROOF}, in the Linux stand-in`, () => {
  const app = newAppName()
  const where = ["--app", app, "--server", SERVER_NAME]
  const value = newMarker("zekno-proof-secret")
  const seen: string[] = []
  let world: StandInWorld | undefined
  let machine: ProofMachine | undefined
  let folder = ""
  const m = () => machine!
  const stand = () => world!
  const run = () => {
    if (!open.ready) throw new Error("no stand-in")
    return open.inStandIn
  }

  beforeAll(async () => {
    if (!open.ready) return
    world = standInWorld(open.inStandIn, "secrets")
    await world.setUp()
    machine = proofMachine(open)
    await machine.addServer()
    folder = machine.appFolder(app)
    copyFixture("dockerfile-web", folder)
    writeFileSync(
      join(folder, "Dockerfile"),
      secretWebDockerfile(
        loadPins().images.fixtures.image,
        SECRET,
        sha256Hex(value),
        newRunToken()
      )
    )
    writeFileSync(
      join(folder, "zekno.app.json"),
      `${JSON.stringify(
        {
          zekno: 1,
          services: {
            web: {
              build: {
                builder: "dockerfile",
                dockerfile: "Dockerfile",
                secrets: [SECRET],
              },
              networking: { port: 8080 },
            },
          },
        },
        null,
        2
      )}\n`
    )
    // `zekno secret set` reads the value as a person types it; with no terminal the proof hands it over here.
    const ui = machine.deps.ui
    machine.deps.ui = { ...ui, askSecret: () => Promise.resolve(value) }
    try {
      const code = await machine.zeknoIn(
        folder,
        "secret",
        "set",
        SECRET,
        ...where
      )
      if (code !== 0)
        throw new Error(
          `zekno secret set ended with ${code}: ${machine.err.at(-1)}`
        )
    } finally {
      machine.deps.ui = ui
    }
  }, 5 * MINUTE)

  afterAll(async () => {
    const left = world === undefined ? [] : await world.cleanUp([app])
    machine?.remove()
    expect(left).toEqual([])
  }, 10 * MINUTE)

  test(
    "no yes on this machine: H9, exit status 1, before anything is signed or sent",
    async () => {
      m().clear()
      expect(await m().zeknoIn(folder, "deploy", ...where)).toBe(1)
      expect(m().out).toEqual([])
      expect(m().err.at(-1)).toBe(
        lineText({ id: "H9", service: "web", secret: SECRET })
      )
      expect(m().requests).not.toContain("deploy")
      expect(m().requests).not.toContain("pack")
      expect(await stand().builtTags(app)).toEqual([])
      seen.push("no yes: H9, nothing signed or sent")
    },
    2 * MINUTE
  )

  test(
    "H4's yes written as zekno writes it: the step read NPM_TOKEN as given, the deploy starts and the app answers; the marker in neither the image nor its history, nor anything zekno said or kept",
    async () => {
      agreeBuildSecret(m(), { app, service: "web", name: SECRET })
      m().clear()
      expect(await m().zeknoIn(folder, "deploy", ...where)).toBe(0)
      expect(m().out).toEqual([
        startedSentence({ sequence: 1, app, server: SERVER_NAME, secrets: 1 }),
      ])
      expect(m().requests).toContain("pack")
      expect(builderLines(m().err).length).toBeGreaterThan(0)
      expect(secretRead(m().err)).toBe(
        "a step read the secret, its value as given"
      )
      expect(
        await stand().until(() => stand().insideBody(app), "hello v1\n")
      ).toBe("hello v1\n")
      const keys = await stand().keptKeys(app)
      expect(keys).toHaveLength(1)
      const tag = tagOf(app, keys[0]!)
      const history = await historyOf(run(), tag)
      expect(history.length).toBeGreaterThan(0)
      const container = await stand().appContainer(app)
      const exported = await must(run(), ["docker", "export", container], {
        timeoutMs: 5 * MINUTE,
      })
      const inspected = await must(run(), ["docker", "image", "inspect", tag])
      const places = {
        "the image's files": exported.stdout,
        "its history": history.join("\n"),
        "its metadata": inspected.stdout,
        "what zekno said": [...m().out, ...m().err].join("\n"),
        "the throwaway profile": filesUnder(m().home).join("\n"),
      }
      const found = Object.entries(places)
        .filter(([, text]) => text.includes(value))
        .map(([place]) => place)
      expect(found).toEqual([])
      seen.push(
        `with the yes: started, the step read the value, the marker found in none of ${Object.keys(places).join(", ")}`
      )
    },
    DEPLOY_MS
  )

  test(
    "afterwards: no build under way, no zekno.invalid tag the state does not name, Docker's build records as before",
    async () => {
      expect((await stand().stateNow()).building).toBeNull()
      expect(await stand().strayTags(app)).toEqual([])
      if (readsBuilds(legOf(process.env).engine))
        expect(await stand().recordCount()).toBe(stand().w.records)
      record("B4 (proof part)", `linux-proof-secrets: ${seen.join("; ")}`)
    },
    2 * MINUTE
  )
})
