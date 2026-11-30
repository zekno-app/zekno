/**
 * Check L11, SC-003 (specs/016-build-from-source, T165; quickstart.md US2,
 * "Linux stand-in, Mac (SC-003, L11)"; map-checks part 6), on the Mac only:
 * no job of `linux checks` runs it (`jobs.ts`, MAC_ONLY). It runs only in
 * the stand-in ZEKNO_LINUX_SERVER names and says in one line when it skips;
 * without the switch it starts nothing.
 *
 * From the client container `zekno-check-<id>-client` (`plan.ts`; its
 * commands in `stand-in/client.ts`), on the run's network, its `eth0` held
 * to 10 Mbit/s and 50 ms with netem: a driver compiled on this machine for
 * the client's processor (`support/upload-driver.ts`) runs zekno of this
 * commit there with `memoryKeyStore()` and a zekno folder in the client's
 * /tmp, adds the stand-in over its sshd and deploys a 10 MB and a 100 MB
 * folder of random bytes written at run time. From the run's start to the
 * build's start, through packing, the summary, sealing and sending: under 30
 * and under 150 seconds. The record line gives both times; quickstart.md's
 * "Results" keeps them with the date.
 *
 * The client gets its own SSH key, made inside it: only its public key goes
 * to the server, so no private key crosses into or out of a container. Every
 * host call goes through `host-docker.ts`. Afterwards the client is removed
 * and its key taken off the server, and the apps and their images are
 * removed with everything the runner made (`support/linux-proof-stand-in.ts`);
 * `server.ts down` removes the client too, should this check stop half-way.
 *
 * It lives beside the CLI's checks, not in `apps/runner/test/linux-checks/`
 * as T165 names it: the driver and the clean-up are the CLI's, and the
 * runner's typecheck does not read the CLI's sources.
 *
 * To run it on the Mac:
 *
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts up --engine floor --store containerd
 *   cd apps/cli && ZEKNO_LINUX_SERVER=zekno-check-<id>-server bun --no-env-file test test/linux-checks/upload-times.test.ts
 *   bun --no-env-file apps/runner/test/support/linux-server/server.ts down --id <id>
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { standInDocker } from "../../../runner/test/support/linux-server/gate"
import type {
  HostDocker,
  RunOptions,
} from "../../../runner/test/support/linux-server/host/host-docker"
import { firstLine } from "../../../runner/test/support/linux-server/host/host-lists"
import { record } from "../../../runner/test/support/linux-server/jobs/record"
import { loadPins } from "../../../runner/test/support/linux-server/pins"
import {
  authorizeCommand,
  CLIENT_SSH,
  clientKeyCommand,
  clientSshConfig,
  compileDriver,
  DRIVER,
  driverCommand,
  driverTarget,
  knownHostsCommand,
  shapeLinkCommand,
  unameCommand,
  unauthorizeCommand,
  writeFileCommand,
} from "../../../runner/test/support/linux-server/stand-in/client"
import { planStandIn } from "../../../runner/test/support/linux-server/stand-in/plan"
import {
  readState,
  runFolder,
} from "../../../runner/test/support/linux-server/stand-in/run-folder"
import { hostKeyCommand } from "../../../runner/test/support/linux-server/stand-in/sshd"
import { BASE } from "../../../runner/test/support/real-build"
import { proofGate, sshWrapperText } from "../support/linux-proof"
import {
  type StandInWorld,
  standInWorld,
} from "../support/linux-proof-stand-in"

const CHECK = "L11"
const MINUTE = 60_000
/** The two folders, in bytes, and how long each may take to its build's start (SC-003). */
const SIZES = [
  { name: "10 MB", bytes: 10_000_000, seconds: 30 },
  { name: "100 MB", bytes: 100_000_000, seconds: 150 },
] as const

const open = proofGate(CHECK)
if (!open.ready) console.log(open.skip)

type DriverSeen = {
  app: string
  bytes: number
  code: number
  stages: Record<string, number>
  said?: string[]
}

describe.skipIf(!open.ready)(
  "L11, SC-003: a deploy from a client held to 10 Mbit/s and 50 ms, to its build's start",
  () => {
    const apps = SIZES.map(
      (size) => `proof-l11-${size.name.replace(" ", "").toLowerCase()}`
    )
    let world: StandInWorld | undefined
    let host: HostDocker | undefined
    let names: ReturnType<typeof planStandIn>["names"] | undefined
    let clientMade = false
    let clientKey = ""
    let link = ""
    /** This machine's folder for the compiled driver, made only once the check runs. */
    let compiled = ""

    /** A host call that must end well, or a throw of one line. */
    async function must(args: readonly string[], options?: RunOptions) {
      const answer = await host!.run(args, options)
      if (answer.code !== 0)
        throw new Error(
          `${args.slice(0, 5).join(" ")} failed (exit ${answer.code}): ${firstLine(answer)}`
        )
      return answer
    }

    beforeAll(async () => {
      if (!open.ready) return
      const state = readState(tmpdir(), open.id)
      if ("reason" in state) throw new Error(`run.json ${state.reason}`)
      const plan = planStandIn(
        loadPins(),
        { engine: state.engine, store: state.store, memory: state.memory },
        {
          id: open.id,
          port: state.port,
          keyFolder: runFolder(tmpdir(), open.id),
        }
      )
      names = plan.names
      host = standInDocker()(open.id)
      world = standInWorld(open.inStandIn, "upload-times")
      await world.setUp()
      clientMade = true
      await must(plan.client)
      await must(plan.clientInstall, { timeoutMs: 10 * MINUTE })
      const made = await must(clientKeyCommand(names.client))
      clientKey = made.stdout.trim().split("\n").at(-1) ?? ""
      await must(authorizeCommand(names.server, clientKey))
      const hostKey = await must(hostKeyCommand(names.server))
      await must(knownHostsCommand(names.client, names.server, hostKey.stdout))
      await must(writeFileCommand(names.client, CLIENT_SSH.config, 0o600), {
        stdin: { text: clientSshConfig(names.server) },
      })
      await must(writeFileCommand(names.client, CLIENT_SSH.wrapper, 0o755), {
        stdin: {
          text: sshWrapperText({
            ssh: CLIENT_SSH.system,
            config: CLIENT_SSH.config,
          }),
        },
      })
      const uname = await must(unameCommand(names.client))
      compiled = mkdtempSync(join(tmpdir(), "zekno-l11-driver-"))
      const driver = join(compiled, "zekno-l11-driver")
      await compileDriver(driverTarget(uname.stdout), driver)
      await must(writeFileCommand(names.client, DRIVER, 0o755), {
        stdin: { file: driver },
      })
      link = firstLine(await must(shapeLinkCommand(names.client)))
    }, 20 * MINUTE)

    afterAll(async () => {
      if (host !== undefined && names !== undefined) {
        if (clientKey !== "")
          await host.run(unauthorizeCommand(names.server, clientKey))
        if (clientMade)
          await host.run(["docker", "rm", "--force", names.client])
      }
      if (compiled !== "") rmSync(compiled, { recursive: true, force: true })
      const left = world === undefined ? [] : await world.cleanUp(apps)
      expect(left).toEqual([])
    }, 10 * MINUTE)

    test(
      "10 MB under 30 seconds and 100 MB under 150 seconds from the run's start to the build's start",
      async () => {
        const answer = await host!.run(
          driverCommand(names!.client, [
            BASE,
            ...SIZES.map((size, at) => `${apps[at]}=${size.bytes}`),
          ]),
          { timeoutMs: 20 * MINUTE }
        )
        const last = answer.stdout.trim().split("\n").at(-1) ?? ""
        const seen = (JSON.parse(last) as { deploys?: DriverSeen[] }).deploys
        if (seen === undefined)
          throw new Error(`the driver said ${last || firstLine(answer)}`)
        const times = SIZES.map((size, at) => {
          const deploy = seen[at]!
          expect({
            app: deploy.app,
            code: deploy.code,
            said: deploy.said,
          }).toEqual({ app: apps[at]!, code: 0, said: undefined })
          const building = deploy.stages.building
          expect(building).toBeDefined()
          return { ...size, took: building! / 1000, stages: deploy.stages }
        })
        record(
          CHECK,
          `${times
            .map(
              (time) =>
                `${time.name}: ${time.took.toFixed(1)} s to the build's start (stages ${JSON.stringify(time.stages)})`
            )
            .join("; ")}; the client's link: ${link}`
        )
        for (const time of times)
          expect({ size: time.name, under: time.took < time.seconds }).toEqual({
            size: time.name,
            under: true,
          })
      },
      25 * MINUTE
    )
  }
)
