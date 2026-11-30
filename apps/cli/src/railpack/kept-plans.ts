/**
 * The last Railpack plan of each service, kept on this machine
 * (specs/016-build-from-source, contracts/cli.md CL10, "The plan"; tasks
 * T238; design/lines.md I12 of 2026-12-01 and K29): `plans/<server
 * id>/<app>.json` in the profile folder, one entry for each service, its
 * plan in zekno's one form, the plan's fingerprint, and the Node version
 * Railpack picked for it when its info file said one. I12 reads the version
 * back at the next deploy, against the history's fingerprint.
 *
 * Kept once a deploy is signed and sent (`ops/deploy-build.ts`, beside what
 * the notes said), each service's entry in place of its last; a file that
 * cannot be read, or is past its rule, is read as none, so I13 is said in
 * I12's place. The folders are the profile's own, mode 700, the file mode
 * 600, written through a temporary name, as `agreed.json` is.
 */
import { mkdirSync } from "node:fs"
import { join } from "node:path"

import { LIMITS, SERVICE_NAME } from "@workspace/core"
import { z } from "zod"

import { NAME } from "../profile/profile"
import { privateFolder } from "../profile/run-folder"
import { readOwnFile, writeOwnFile } from "../project/accepted"

/** The folder of the profile folder that holds the kept plans, a folder for each server. */
export const PLANS_FOLDER = "plans"

const SERVER_ID = /^srv_[0-9a-f]{32}$/
/** A version as info.ts keeps one. */
const WORD = /^[0-9A-Za-z][0-9A-Za-z.+_-]{0,63}$/
/** At most 8 builds, each with its plan, and room for the rest. */
const FILE_BYTES = LIMITS.buildsPerDeploy * (LIMITS.planBytes + 4096)

const KeptSchema = z.strictObject({
  services: z.record(
    z.string().regex(SERVICE_NAME),
    z.strictObject({
      hash: z.string().regex(/^[0-9a-f]{64}$/),
      node: z.string().regex(WORD).optional(),
      plan: z.string().max(LIMITS.planBytes),
    })
  ),
})

/** One service's kept plan: its fingerprint, the Node version Railpack picked, and the plan itself. */
export type KeptPlan = {
  readonly hash: string
  readonly node?: string
  readonly plan: string
}

/** The kept file of `app` on the server `serverId`, or undefined unless both names hold to their rules, so neither is a path. */
function keptPath(
  home: string,
  serverId: string,
  app: string
): { folder: string; name: string } | undefined {
  if (!SERVER_ID.test(serverId) || !NAME.test(app)) return undefined
  return { folder: join(home, PLANS_FOLDER, serverId), name: `${app}.json` }
}

/** The plan kept for each service of `app` on `serverId`; none when the file is missing, unreadable or past its rule. */
export function readKeptPlans(
  home: string,
  serverId: string,
  app: string
): Map<string, KeptPlan> {
  const path = keptPath(home, serverId, app)
  if (path === undefined) return new Map()
  const text = readOwnFile(join(path.folder, path.name), FILE_BYTES)
  if (text === undefined) return new Map()
  try {
    const parsed = KeptSchema.safeParse(JSON.parse(text))
    return parsed.success
      ? new Map(Object.entries(parsed.data.services))
      : new Map()
  } catch {
    return new Map()
  }
}

/** One build's plan to keep, for each of its services. */
export type PlanToKeep = {
  readonly services: readonly string[]
  readonly hash: string
  readonly bytes: Uint8Array
  readonly node?: string
}

/**
 * Keeps each build's plan for each of its services, in place of the one
 * kept before; other services' entries stay. Throws today's sentence when
 * it cannot be written; the caller never lets that stop a deploy.
 */
export function keepPlans(
  home: string,
  serverId: string,
  app: string,
  plans: readonly PlanToKeep[]
): void {
  const path = keptPath(home, serverId, app)
  if (path === undefined || plans.length === 0) return
  const services = Object.fromEntries(readKeptPlans(home, serverId, app))
  for (const { services: names, hash, bytes, node } of plans)
    for (const service of names)
      services[service] = {
        hash,
        ...(node === undefined ? {} : { node }),
        plan: new TextDecoder().decode(bytes),
      }
  const checked = KeptSchema.parse({ services })
  mkdirSync(home, { recursive: true, mode: 0o700 })
  privateFolder(join(home, PLANS_FOLDER))
  privateFolder(path.folder)
  writeOwnFile(path.folder, path.name, `${JSON.stringify(checked)}\n`)
}
