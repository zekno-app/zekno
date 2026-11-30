/**
 * A ready machine whose folder `web` is built with Railpack
 * (specs/016-build-from-source, step 2; tasks T239 to T241), for the CLI's
 * scenarios: stand-ins for Railpack's release (a fetch that serves it from a
 * table) and for the `railpack` program (a script that keeps its arguments
 * and writes the plan at `plan`, at first the committed plan of
 * `node-railpack`, once the checked mise is placed, and the info file at
 * `info` when a test wrote one), a temporary folder in place of
 * `/tmp/railpack`, and the stand-in runner of test/support/build-events.ts.
 * Nothing reaches the network and no real Railpack or mise runs.
 */
import { copyFileSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { Envelope, RunnerBuilder } from "@workspace/core"

import {
  railpackFileFor,
  type RailpackSystem,
} from "../../src/railpack/release"
import { releaseFetch, standInRelease } from "../railpack/stand-ins"
import { answer, folderWith, type Machine, server } from "./build-events"
import { payloadOf } from "./build-session"

export const COMMITTED = join(
  import.meta.dir,
  "../../../runner/test/support/linux-server/fixtures/node-railpack/plan.macos.json"
)

/** A stand-in Railpack that writes `plan` where it is told, once the checked mise is placed, and `info` when there is one, and keeps its arguments. */
const railpackWriting = (
  mise: string,
  args: string,
  plan: string,
  info: string
) =>
  [
    "#!/bin/sh",
    `printf '%s\\n' "$@" > '${args}'`,
    'out=""; infoOut=""; prev=""',
    'for a in "$@"; do [ "$prev" = "--plan-out" ] && out="$a"; [ "$prev" = "--info-out" ] && infoOut="$a"; prev="$a"; done',
    `[ -x '${mise}/mise-2026.11.12' ] || exit 9`,
    `cp '${plan}' "$out"`,
    `if [ -f '${info}' ]; then cp '${info}' "$infoOut"; fi`,
    "",
  ].join("\n")

export const PACKAGE = '{"name":"shop","scripts":{"start":"node server.js"}}\n'

const made: string[] = []

/** Removes the folders the machines of a test made; for `afterEach`. */
export function cleanRailpackMachines(): void {
  for (const path of made.splice(0))
    rmSync(path, { recursive: true, force: true })
}

/** A machine whose folder `web` is built with Railpack, `settings` merged into it, with the stand-ins in place. */
export async function railpackMachine(web: Record<string, unknown> = {}) {
  const m = await folderWith(
    {
      web: {
        build: { builder: "railpack" },
        networking: { port: 3000 },
        variables: { plain: { API_URL: "https://api.shop.example.com" } },
        ...web,
      },
    },
    { "package.json": PACKAGE, "server.js": "console.log(1)\n" }
  )
  const at = mkdtempSync(join(tmpdir(), "zekno-railpack-deploy-"))
  made.push(at)
  const folder = join(at, "railpack")
  const args = join(at, "args")
  const plan = join(at, "plan.json")
  const info = join(at, "info.json")
  copyFileSync(COMMITTED, plan)
  const release = await standInRelease(
    railpackWriting(join(folder, "mise"), args, plan, info)
  )
  const network = releaseFetch(release.files)
  m.deps.fetch = network.fetch
  m.deps.railpack = { pin: release.pin, folder }
  const found = railpackFileFor(release.pin, process.platform, process.arch)
  const system = (
    "system" in found ? found.system : "linux-x64"
  ) as RailpackSystem
  return { m, release, network, folder, args, system, plan, info }
}

/** The stand-in runner: `started` for each deploy signed, or `refuse`'s refusal; `builder` as given. */
export function startedServer(
  m: Machine,
  builder: Partial<RunnerBuilder> = {},
  refuse?: Record<string, unknown>
) {
  let last = 0
  const stand = server(
    m,
    (deploy) => {
      if (refuse !== undefined)
        return [{ result: { outcome: "refused", ...refuse } }]
      last = deploy.sequence
      return [answer(deploy, { outcome: "started" })]
    },
    { builder, number: () => last }
  )
  return {
    stand,
    payloads: () =>
      stand
        .inputs("deploy")
        .map((input) => payloadOf((input as { envelope: Envelope }).envelope)),
  }
}
