/**
 * The driver of check L11 (specs/016-build-from-source, T165; quickstart.md
 * US2, "Linux stand-in, Mac (SC-003, L11)"). `stand-in/client.ts` of the
 * runner's Linux checks compiles it on the Mac for the client container's
 * processor and puts it in the client, whose link to the server is held to
 * 10 Mbit/s and 50 ms; `test/linux-checks/upload-times.test.ts` runs it there:
 *
 *   zekno-l11-driver <base image> <app>=<bytes> [<app>=<bytes> ...]
 *
 * It runs zekno of this commit in process (`run` of `src/cli/cli.ts`, the
 * plain interface, `memoryKeyStore()`), with a throwaway zekno folder in the
 * client's /tmp. It adds the stand-in as the proofs do, through the `ssh`
 * first on the client's PATH, then for each app writes a folder whose
 * `data.bin` holds that many random bytes, written now, and deploys it. It
 * prints one JSON line: for each deploy, the milliseconds from the run's
 * start to each stage zekno's deploy view was told, in order (checked once
 * packing and the summary are done, signed once sealed, sent, then
 * building), its exit status, and the last lines zekno said when it failed.
 * It imports nothing of `bun:test`, which a compiled program cannot load.
 */
import { randomFillSync } from "node:crypto"
import {
  closeSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  writeFileSync,
  writeSync,
} from "node:fs"
import { join } from "node:path"

import { run } from "../../src/cli/cli"
import type { Deps } from "../../src/cli/context"
import { memoryKeyStore } from "../../src/profile/keystore"
import { connect } from "../../src/server/transport"
import { plainUi } from "../../src/ui/plain/plain"

/** As the proofs name them (`support/linux-proof.ts`, which this program cannot import). */
export const DRIVER_RUNNER_PATH = "/usr/local/bin/zekno-runner"
export const DRIVER_SERVER = "stand-in"
export const DRIVER_DESTINATION = "root@zekno-stand-in"

const IMAGE = /^[a-z0-9][a-z0-9._/-]*@sha256:[0-9a-f]{64}$/
const APP = /^proof-[a-z0-9-]{0,56}[a-z0-9]$/
const MIB = 1024 * 1024
/** The most one deploy of the check writes: well under the 512 MiB bound. */
const MOST = 256 * MIB

export type DriverDeploy = { readonly app: string; readonly bytes: number }

/** `<base image> <app>=<bytes> ...`: the base by digest, each app a proof's name, each size whole bytes. */
export function readDriverArgs(argv: readonly string[]): {
  base: string
  deploys: DriverDeploy[]
} {
  const [base, ...rest] = argv
  if (base === undefined || !IMAGE.test(base))
    throw new Error("the first argument is the base image, by its digest")
  if (rest.length === 0) throw new Error("name at least one <app>=<bytes>")
  const deploys = rest.map((arg) => {
    const found = /^([^=]+)=(\d{1,10})$/.exec(arg)
    const bytes = Number(found?.[2])
    if (!found || !APP.test(found[1]!) || bytes < 1 || bytes > MOST)
      throw new Error(`${JSON.stringify(arg)} is not <app>=<bytes>`)
    return { app: found[1]!, bytes }
  })
  if (new Set(deploys.map((each) => each.app)).size !== deploys.length)
    throw new Error("an app is named twice")
  return { base, deploys }
}

/** The app's folder: a Dockerfile from the base that copies `data.bin` and keeps running, and its settings file. */
export function driverFiles(base: string): Record<string, string> {
  return {
    Dockerfile: `FROM ${base}\nCOPY data.bin /data.bin\nCMD ["sleep", "86400"]\n`,
    "zekno.app.json": `${JSON.stringify(
      {
        zekno: 1,
        services: {
          web: { build: { builder: "dockerfile", dockerfile: "Dockerfile" } },
        },
      },
      null,
      2
    )}\n`,
  }
}

/** `bytes` random bytes written to `path`, a MiB at a time. */
function writeRandom(path: string, bytes: number): void {
  const fd = openSync(path, "w", 0o644)
  try {
    const chunk = Buffer.alloc(MIB)
    for (let left = bytes; left > 0; left -= MIB) {
      const size = Math.min(MIB, left)
      randomFillSync(chunk, 0, size)
      writeSync(fd, chunk, 0, size)
    }
  } finally {
    closeSync(fd)
  }
}

type Seen = {
  app: string
  bytes: number
  code: number
  stages: Record<string, number>
  said?: string[]
}

async function main(argv: readonly string[]): Promise<number> {
  const { base, deploys } = readDriverArgs(argv)
  const root = mkdtempSync("/tmp/zekno-l11-")
  const home = join(root, "home")
  const apps = join(root, "apps")
  for (const folder of [home, apps]) mkdirSync(folder, { mode: 0o700 })
  const said: string[] = []
  const ui = plainUi(
    (line) => said.push(line),
    (line) => said.push(line),
    (text) => void said.push(text.trimEnd())
  )
  let stages: Record<string, number> = {}
  let start = 0
  const plain = ui.deploy
  ui.deploy = (begin) => {
    const view = plain(begin)
    return {
      ...view,
      stage(stage, info) {
        stages[stage] ??= Math.round(performance.now() - start)
        view.stage(stage, info)
      },
    }
  }
  const deps: Deps = {
    home,
    cwd: apps,
    keyStore: memoryKeyStore(),
    connect,
    ui,
    localRunner: ["false"],
  }
  const zekno = (cwd: string, ...args: string[]) => run(args, { ...deps, cwd })
  for (const args of [
    ["init", "--name", "Ada"],
    ["server", "add", DRIVER_SERVER, "--ssh", DRIVER_DESTINATION],
  ]) {
    const code = await zekno(
      apps,
      ...args,
      ...(args[0] === "server" ? ["--runner-path", DRIVER_RUNNER_PATH] : [])
    )
    if (code !== 0) {
      console.log(JSON.stringify({ failed: args[0], said: said.slice(-5) }))
      return 1
    }
  }
  const seen: Seen[] = []
  for (const { app, bytes } of deploys) {
    const folder = join(apps, app)
    mkdirSync(folder, { mode: 0o700 })
    for (const [name, text] of Object.entries(driverFiles(base)))
      writeFileSync(join(folder, name), text)
    writeRandom(join(folder, "data.bin"), bytes)
    said.length = 0
    stages = {}
    start = performance.now()
    const code = await zekno(
      folder,
      "deploy",
      ...["--app", app, "--server", DRIVER_SERVER]
    )
    seen.push({
      app,
      bytes,
      code,
      stages,
      ...(code === 0 ? {} : { said: said.slice(-5) }),
    })
  }
  console.log(JSON.stringify({ deploys: seen }))
  return seen.every((each) => each.code === 0) ? 0 : 1
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2))
