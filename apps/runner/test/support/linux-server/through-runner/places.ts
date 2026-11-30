/**
 * Where a Linux check that goes through the runner keeps its things in the
 * stand-in, and the names the runner makes for its apps
 * (specs/016-build-from-source, T158 to T160). Pure. It follows the gated
 * real-Docker set (`test/support/real-build.ts`, which passed in the
 * stand-in on 2026-11-28): the runner `server.ts up` compiled from this
 * commit and placed at `/usr/local/bin/zekno-runner`, run with an
 * environment of its own (`env -i`), its folder and Docker configuration
 * under the check's own folder, the proxy under its test switch should any
 * deploy start it. A check here signs no route, so no proxy starts.
 *
 *   const places = placesOf("/tmp/zekno-check-syntax-line")
 *   runnerCommand(places, "session")     // env -i ... /usr/local/bin/zekno-runner session
 *   leftoverWhy(inventory, ["check-x"])  // what is there already that the check would make
 *   removalCalls(["check-x"], tags)      // compose down, then each image by its tag
 */
import { checkFolder } from "../build-runs/rb7-args"
import {
  PROXY_PORTS,
  RUNNER,
  STAND_IN_PATH,
  UNPACKED,
  type Inventory,
} from "../../real-build"

/** A check's own folder in the stand-in: `/tmp/zekno-check-<name>`, nothing under it. */
const ROOT = /^\/tmp\/zekno-check-[a-z0-9-]+$/
/** An app a check deploys: core's app name, never ending with a hyphen, always `check-...`. */
const APP = /^check-[a-z0-9-]{0,56}[a-z0-9]$/

export type Places = {
  readonly root: string
  /** The runner's folder, `ZEKNO_RUNNER_HOME`. */
  readonly home: string
  /** The Docker configuration of the runner and of the check's own reads. */
  readonly docker: string
  /** The folder of the check's own reads: buildx's folder is its `buildx/`, never the runner's. */
  readonly reads: string
  readonly readsBuildx: string
  /** Where a session started in the background keeps its input, output and pid. */
  readonly sessions: string
}

/** The places of the check whose folder is `root`; another folder throws. */
export function placesOf(root: string): Places {
  if (!ROOT.test(root))
    throw new Error(
      `${JSON.stringify(root)} is not a check's folder, /tmp/zekno-check-<name>`
    )
  return {
    root,
    home: `${root}/home`,
    docker: `${root}/docker`,
    reads: `${root}/reads`,
    readsBuildx: `${root}/reads/buildx`,
    sessions: `${root}/sessions`,
  }
}

/** The apps of a check, each held to `APP`; none, or one twice, throws. */
export function appsOf(apps: readonly string[]): readonly string[] {
  if (apps.length === 0) throw new Error("a check deploys at least one app")
  for (const app of apps)
    if (!APP.test(app))
      throw new Error(`${JSON.stringify(app)} is not an app a check names`)
  if (new Set(apps).size !== apps.length)
    throw new Error("an app is named twice")
  return apps
}

export type RunnerCommand = "setup" | "sync" | "session"

/** A command of the runner, with an environment of its own and nothing of the stand-in's shell. */
export function runnerCommand(
  places: Places,
  command: RunnerCommand
): string[] {
  return [
    ...["env", "-i", `PATH=${STAND_IN_PATH}`, "HOME=/root"],
    `DOCKER_CONFIG=${places.docker}`,
    `ZEKNO_RUNNER_HOME=${places.home}`,
    `ZEKNO_PROXY_TEST=${PROXY_PORTS.http}:${PROXY_PORTS.https}`,
    RUNNER,
    command,
  ]
}

/** The tag of `app`'s image built under `key`. */
export const tagOf = (app: string, key: string): string =>
  `zekno.invalid/${app}:${key}`

/** The last number the runner's state holds for `app`: 0 when none was ever used. */
export function lastNumberOf(
  state: Record<string, unknown>,
  app: string
): number {
  const numbers = (state.lastSequence ?? {}) as Record<string, number>
  return Object.hasOwn(numbers, app) ? numbers[app]! : 0
}

/** How `app`'s last deploy that built ended, as the state keeps it (CO13), or null. */
export function lastBuildOf(
  state: Record<string, unknown>,
  app: string
): Record<string, unknown> | null {
  const builds = (state.builds ?? {}) as Record<string, Record<string, unknown>>
  return (builds[app]?.last ?? null) as Record<string, unknown> | null
}

/** Why the check cannot run because something it would make is there already, or undefined. */
export function leftoverWhy(
  inventory: Inventory,
  apps: readonly string[]
): string | undefined {
  const projects = appsOf(apps).map((app) => `zekno-${app}`)
  // Compose names a project's containers `<project>-...` and its networks `<project>_...`.
  const ofProject = (name: string) =>
    projects.some(
      (project) =>
        name === project ||
        name.startsWith(`${project}-`) ||
        name.startsWith(`${project}_`)
    )
  const named = [...inventory.containers, ...inventory.networks].filter(
    ofProject
  )
  const images = inventory.images.filter((line) =>
    apps.some((app) => line.startsWith(`zekno.invalid/${app}:`))
  )
  const there = [...named, ...images]
  return there.length === 0
    ? undefined
    : `the stand-in has ${there.sort().join(", ")} already, which the check would make and remove`
}

/** What differs between the stand-in's lists before the check and after its removal: `images: + name` or `- name`, sorted. */
export function inventoryChanges(
  before: Inventory,
  after: Inventory
): string[] {
  const changes: string[] = []
  for (const list of Object.keys(before) as (keyof Inventory)[]) {
    const was = new Set(before[list])
    const now = new Set(after[list])
    for (const name of now)
      if (!was.has(name)) changes.push(`${list}: + ${name}`)
    for (const name of was)
      if (!now.has(name)) changes.push(`${list}: - ${name}`)
  }
  return changes.sort()
}

/** Makes the check's folder empty; prints whether the work folders' parent was there. */
export function prepareScript(places: Places): string {
  checkFolder(places.root)
  return [
    "set -eu",
    `rm -rf ${places.root}`,
    `mkdir -p ${places.home} ${places.docker} ${places.readsBuildx} ${places.sessions}`,
    `chmod 700 ${places.root} ${places.home}`,
    `if [ -e ${UNPACKED} ]; then echo there; else echo none; fi`,
  ].join("\n")
}

/** Removes the check's folder, and the work folders' parent when the check made it. */
export function removeScript(
  places: Places,
  unpackedWasThere: boolean
): string {
  checkFolder(places.root)
  return [
    "set -eu",
    `rm -rf ${places.root}`,
    ...(unpackedWasThere ? [] : [`rm -rf ${UNPACKED}`]),
  ].join("\n")
}

/** The Docker calls that remove, by name, what the runner made for the apps: each Compose project, then each image by its tag. */
export function removalCalls(
  apps: readonly string[],
  tags: readonly string[]
): string[][] {
  appsOf(apps)
  for (const tag of tags)
    if (!apps.some((app) => tag.startsWith(`zekno.invalid/${app}:`)))
      throw new Error(`${tag} is not an image the runner made for the check`)
  return [
    ...apps.map((app) => [
      ...["docker", "compose", "-p", `zekno-${app}`, "down"],
      ...["--remove-orphans", "--timeout", "1"],
    ]),
    ...tags.map((tag) => ["docker", "image", "rm", tag]),
  ]
}
