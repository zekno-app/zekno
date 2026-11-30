/**
 * The summary's facts before signing, from one pure function
 * (specs/016-build-from-source, contracts/cli.md CL5, "Facts" and "Builds
 * again because"; data-model.md, "The summary"; FR-017, FR-072 to FR-072c).
 * Each fact is a line of design/lines.md by its id with its values; no
 * sentence is written here (FR-092).
 *
 * - One group for each folder sent, in the order of its builds' keys
 *   (decided 2026-11-28, D5): its rows B1, or B2 when the folder sent is
 *   above the settings file, B3, B4, B5 one rule a line, and B6 for the
 *   agreed files sent; its warning B12; its notes B7 for each `.env` or
 *   `.env.*` left out, and B8 for other secret-looking files left out.
 * - Then the rows said once for the deploy, every time: B9, one row a
 *   build, two services with one recipe sharing it; B10, or H2 when a build
 *   reads a named secret (step 1b).
 * - The warnings, every time: B13, B14 (H3 for a build that reads a named
 *   secret), each build's bases then, in their (a) forms, the images it
 *   copies from or mounts by tag (S2-1), B16, B17, B19 (B18 was step 1's),
 *   and B30 once step 9 has answered (CL7).
 * - The notes: B11, B22, B23 and H7 every time they apply; B20; B21, whose
 *   words never change, while `agreed.json` keeps no hash for a folder sent
 *   to this app and server (CL5); D13 for `--fresh`.
 * - The panel's two rows: B28, and D12 for `--fresh`, whose builds row
 *   stands for B28's. B28 counts the files and bytes of every folder sent.
 *
 * B8 and B20 are said at the first deploy from a folder to the app and the
 * server on this machine, and again when what they say changed (choice B-a
 * (b), decided 2026-11-28, D4): for each folder sent, a SHA-256 over the
 * values of its B8 and of the B20 of the builds made from it, as they would
 * be said, is compared with the one `agreed.json` keeps for that folder,
 * server and app (`profile/agreed.ts`). When the two differ, or none is
 * kept, every B8 and B20 of that folder is said.
 *
 * Its inputs are what pass 1 and pass 2 found, the Dockerfile's reading and
 * the settings as the builds hold them (`ops/build-reads.ts`, T121), the
 * uncommitted-changes fact (`git/changes.ts`, T122), this machine's history
 * and the hashes `agreed.json` keeps. Nothing is read from disk or a server.
 */
import { createHash } from "node:crypto"

import type { ListedSecret } from "@workspace/core"

import type {
  BuildGroup,
  BuildLine,
  LeftOutRule,
  LineOf,
  TakenImage,
} from "../shared/build-lines"
import type { HistoryBuild } from "../shared/history"
import type { PackLimits } from "./limits"
import { sizeWarning } from "./limits"
import type { Walk } from "./walk"

/**
 * A name the Dockerfile declares with `ARG` that the build is not given, and
 * why: the builder's own (B16), zekno's (B17), a secret of the app (B19).
 * `listed`, for B19: `build.secrets` in the file's order, which its advice
 * keeps (approved on 2026-12-01); the build's own, sorted, when left out.
 */
export type NotGiven = {
  readonly name: string
  /** `railpack`: a name core keeps from a Railpack build (I16, step 2). */
  readonly why: "builder" | "reserved" | "secret" | "railpack"
  readonly listed?: readonly string[]
}

/** One folder sent: one pack (FR-012). */
export type FactsFolder = {
  /** Its real path: what `agreed.json` keeps the hash of its notes under, with the server and the app (D4). */
  readonly root: string
  /** When it is above the settings file's folder: as shown from there, and whether it is the top of its git repository (B2); null for B1. */
  readonly above: { readonly root: string; readonly top: boolean } | null
  /** Pass 1. */
  readonly walk: Pick<Walk, "leftOut" | "secretsSent" | "ignoreFile">
  /** Pass 1's limits; pass 2's pack has exactly this size. */
  readonly limits: PackLimits
}

/** One build of the deploy: the services it serves, sharing it since they have one recipe (FR-012). */
export type FactsBuild = {
  /** In the settings' order; the first names the build in a line. */
  readonly services: readonly string[]
  /** The folder sent it is built from, by its place in `folders`. */
  readonly folder: number
  /** Its key as known before signing, core's `baseKey`: the folders sent are grouped in the order of their builds' keys (D5). */
  readonly key: string
  /** `build.dockerfile`, as the deploy signs it; empty for a Railpack build. */
  readonly dockerfile: string
  /** Step 2: the version of Railpack that plans it (B9's Railpack row, B20's form, I15). */
  readonly railpack?: string
  /** `build.network`. */
  readonly network: "internet" | "none"
  /** The plain variables the build is given, by name and value (FR-036a). */
  readonly args: readonly { readonly name: string; readonly value: string }[]
  readonly notGiven: readonly NotGiven[]
  /** For each service, the names of its plain variables and secrets that reach only the running app (B20; FR-072). */
  readonly onlyApp: readonly {
    readonly service: string
    readonly names: readonly string[]
  }[]
  /** The base images named without a digest (B14; FR-042a). */
  readonly unpinned: readonly string[]
  /** The images a stage built copies from or mounts without a digest, and how (S2-1: B14 (a), H3 (a)); none when left out. */
  readonly taken?: readonly TakenImage[]
  /** Its first service's `source.include`, as the file holds it, cleaned, which B8's advice keeps (2026-12-01); none when left out. */
  readonly include?: readonly string[]
  /** The build secrets it reads, in the order signed (step 1b; H2, H3, H7); none when left out. */
  readonly secrets?: readonly string[]
}

export type FactsInput = {
  readonly server: string
  readonly app: string
  /** The settings file, as zekno shows it (B6). */
  readonly file: string
  /** The folders sent, one for each pack. */
  readonly folders: readonly FactsFolder[]
  /** The deploy's builds, in the settings' order. */
  readonly builds: readonly FactsBuild[]
  /** The built services zekno gives `PORT` to match their port (B11; FR-072a). */
  readonly port: readonly { readonly service: string; readonly port: number }[]
  /** B13: the uncommitted-changes reader found a difference; false when it found none or gave up (CL4). */
  readonly uncommitted: boolean
  /** `--fresh` (D12, D13). */
  readonly fresh: boolean
  /** The builds of the app's latest accepted deploy from this machine (`shared/history-builds.ts` `latestAcceptedBuilds`); undefined with none, and B23 is left out. */
  readonly history: readonly HistoryBuild[] | undefined
  /** The hash of B8 and B20 `agreed.json` keeps for each folder sent to this app and server, by the folder's real path (D4). */
  readonly kept: ReadonlyMap<string, string>
  /** B30's builds, once step 9 has answered (CL7): the fresh generation signed from this machine's history. */
  readonly older?: readonly Omit<LineOf<"B30">, "id" | "server">[]
  /** What the deploy of `history` listed of each secret, by name and fingerprint (H7, step 1b). */
  readonly listed?: readonly ListedSecret[]
  /** The fingerprint of each secret's newest value this machine holds, by name (H7). */
  readonly hashes?: ReadonlyMap<string, string>
}

/** What one folder sent says, in its group (D5). */
export type FolderFacts = {
  /** B1 or B2, B3, B4, B5, B6. */
  readonly rows: readonly BuildLine[]
  /** B12, marked `!`. */
  readonly warnings: readonly BuildLine[]
  /** B7 and B8. */
  readonly notes: readonly BuildLine[]
}

export type Facts = {
  /** One group for each folder sent, in the order of its builds' keys (D5). */
  readonly folders: readonly FolderFacts[]
  /** The rows said once for the deploy, after the groups' rows. */
  readonly rows: readonly BuildLine[]
  /** Marked `!`, after the groups' warnings. */
  readonly warnings: readonly BuildLine[]
  /** After the groups' notes. */
  readonly notes: readonly BuildLine[]
  /** The deploy panel's rows (B28; D12 for `--fresh`). */
  readonly panel: readonly BuildLine[]
  /** What `agreed.json` is to keep once the deploy is signed and sent: for each folder sent, by its real path, the hash of its B8 and B20 (D4). */
  readonly said: readonly { readonly folder: string; readonly hash: string }[]
}

/** B5's rules, in the order its lines are drawn. */
const RULES: readonly LeftOutRule[] = [
  "ignore_file",
  "zekno",
  "secret_looking",
  "link",
  "not_a_file",
]

/** A `.env` or `.env.*` file: B7 says how to give its values to the app. */
const isEnvFile = (path: string): boolean => {
  const name = path.split("/").at(-1)!
  return name === ".env" || name.startsWith(".env.")
}

const groupOf = (build: FactsBuild): BuildGroup =>
  build.railpack === undefined
    ? { services: [...build.services], dockerfile: build.dockerfile }
    : { services: [...build.services], railpack: build.railpack }

/** The service that names a build in a line. */
const leadOf = (build: FactsBuild): string => build.services[0]!

/** The places of the folders sent, in the order of their builds' least key, then of their place. */
function folderOrder(input: FactsInput): number[] {
  const least = input.folders.map(
    (_, at) =>
      input.builds
        .filter((build) => build.folder === at)
        .map(({ key }) => key)
        .sort()[0] ?? ""
  )
  return input.folders
    .map((_, at) => at)
    .sort((a, b) =>
      least[a]! < least[b]! ? -1 : least[a]! > least[b]! ? 1 : a - b
    )
}

/** One folder's group, with its B8 apart: said only when its folder's notes changed. */
function folderFacts(
  input: FactsInput,
  folder: FactsFolder,
  at: number
): FolderFacts & { secrets: LineOf<"B8">[] } {
  const { walk, limits } = folder
  const rows: BuildLine[] = [
    folder.above === null
      ? { id: "B1", server: input.server }
      : {
          id: "B2",
          server: input.server,
          root: folder.above.root,
          top: folder.above.top,
        },
    { id: "B3", files: limits.files, bytes: limits.bytes },
  ]
  if (limits.largest.length > 0)
    rows.push({ id: "B4", largest: [...limits.largest] })
  const leftOutGroups = RULES.flatMap((rule) => {
    const paths = walk.leftOut
      .filter((entry) => entry.rule === rule)
      .map((entry) => entry.path)
    return paths.length === 0 ? [] : [{ rule, paths }]
  })
  if (leftOutGroups.length > 0)
    rows.push({ id: "B5", groups: leftOutGroups, ignoreFile: walk.ignoreFile })
  if (walk.secretsSent.length > 0)
    rows.push({
      id: "B6",
      file: input.file,
      paths: walk.secretsSent.map(({ path }) => path),
    })

  const large = sizeWarning(limits)
  // The secret-looking files left out that no entry of `source.include` names: B26 asks of the named ones.
  const unnamed = walk.leftOut.flatMap((entry) =>
    entry.rule === "secret_looking" &&
    entry.named === null &&
    entry.kind !== "git"
      ? [{ path: entry.path, kind: entry.kind }]
      : []
  )
  const first = input.builds.find((build) => build.folder === at)
  const service = first?.services[0]
  const include = [...(first?.include ?? [])]
  return {
    rows,
    warnings: large === undefined ? [] : [large],
    notes: unnamed
      .filter(({ path }) => isEnvFile(path))
      .map(({ path }) => ({ id: "B7", path })),
    secrets:
      service === undefined
        ? []
        : unnamed
            .filter(({ path }) => !isEnvFile(path))
            .map(({ path, kind }) => ({
              id: "B8",
              path,
              service,
              kind,
              include,
            })),
  }
}

/** The SHA-256 of B8 and B20 as they would be said, in hex (D4). */
const notesHash = (
  secrets: readonly BuildLine[],
  onlyApp: readonly BuildLine[]
) =>
  createHash("sha256")
    .update(JSON.stringify([secrets, onlyApp]))
    .digest("hex")

/**
 * What `agreed.json` is to keep (D4): one hash for each real path sent, in
 * the groups' order, over the B8 of its folders, each line once, and the B20
 * of the builds made from them.
 */
function saidOf(
  input: FactsInput,
  order: readonly number[],
  made: readonly { readonly secrets: readonly LineOf<"B8">[] }[],
  onlyApp: readonly { readonly root: string; readonly line: LineOf<"B20"> }[]
): Facts["said"] {
  const roots = [...new Set(order.map((at) => input.folders[at]!.root))]
  return roots.map((root) => {
    const secrets = new Map<string, LineOf<"B8">>()
    for (const at of order)
      if (input.folders[at]!.root === root)
        for (const line of made[at]!.secrets)
          secrets.set(JSON.stringify(line), line)
    const lines = onlyApp
      .filter((each) => each.root === root)
      .map(({ line }) => line)
    return { folder: root, hash: notesHash([...secrets.values()], lines) }
  })
}

/** The facts of a deploy that builds (CL5). */
export function factsOf(input: FactsInput): Facts {
  const { builds } = input
  const groups = builds.map(groupOf)
  const order = folderOrder(input)
  const made = input.folders.map((folder, at) => folderFacts(input, folder, at))
  const onlyApp = builds.flatMap((build) =>
    build.onlyApp
      .filter(({ names }) => names.length > 0)
      .map(({ service, names }) => ({
        root: input.folders[build.folder]!.root,
        line: {
          id: "B20",
          service,
          names: [...names],
          ...(build.railpack === undefined ? {} : { railpack: true }),
        } as LineOf<"B20">,
      }))
  )

  const said = saidOf(input, order, made, onlyApp)
  const changed = new Set(
    said
      .filter(({ folder, hash }) => input.kept.get(folder) !== hash)
      .map(({ folder }) => folder)
  )

  const folders = order.map((at) => {
    const { rows, warnings, notes, secrets } = made[at]!
    const say = changed.has(input.folders[at]!.root)
    return { rows, warnings, notes: [...notes, ...(say ? secrets : [])] }
  })

  const rows: BuildLine[] = [{ id: "B9", builds: groups }]
  const reads = builds
    .filter((build) => build.args.length > 0 || secretsOf(build).length > 0)
    .map((build) => ({
      service: leadOf(build),
      names: build.args.map(({ name }) => name),
      secrets: [...secretsOf(build)],
    }))
  // Step 1b: H2 in place of B10 once a build reads a named secret, each row with the build's secrets.
  if (reads.some(({ secrets }) => secrets.length > 0))
    rows.push({ id: "H2", reads })
  else if (reads.length > 0)
    rows.push({
      id: "B10",
      reads: reads.map(({ service, names }) => ({ service, names })),
    })

  const warnings: BuildLine[] = []
  if (input.uncommitted) warnings.push({ id: "B13" })
  // Each build's bases, then the images it copies from or mounts by tag (S2-1, decided on 2026-11-30).
  for (const build of builds)
    for (const image of [...build.unpinned, ...(build.taken ?? [])]) {
      const named = typeof image === "string" ? { image } : image
      const service = leadOf(build)
      warnings.push(
        secretsOf(build).length > 0
          ? { id: "H3", service, ...named, secrets: [...secretsOf(build)] }
          : { id: "B14", service, ...named }
      )
    }
  for (const build of builds)
    for (const { name, why, listed } of build.notGiven)
      warnings.push(
        why === "railpack"
          ? { id: "I16", service: leadOf(build), name }
          : why === "builder"
            ? { id: "B16", service: leadOf(build), name }
            : why === "reserved"
              ? { id: "B17", service: leadOf(build), name }
              : {
                  id: "B19",
                  service: leadOf(build),
                  name,
                  app: input.app,
                  secrets: [...(listed ?? secretsOf(build))],
                }
      )
  for (const older of input.older ?? [])
    warnings.push({ id: "B30", server: input.server, ...older })

  const notes: BuildLine[] = []
  for (const { service: name, port } of input.port)
    notes.push({ id: "B11", service: name, port })
  for (const { root, line } of onlyApp) if (changed.has(root)) notes.push(line)
  // B21 for a Dockerfile build, I15 for a Railpack build (step 2): each said while no entry holds the folder yet.
  if (said.some(({ folder }) => !input.kept.has(folder))) {
    if (builds.some((build) => build.railpack === undefined))
      notes.push({ id: "B21" })
    if (builds.some((build) => build.railpack !== undefined))
      notes.push({ id: "I15" })
  }
  for (const build of builds)
    if (build.network === "none")
      notes.push({ id: "B22", service: leadOf(build) })
  for (const build of builds)
    for (const name of changedReads(build, input.history))
      notes.push({ id: "B23", service: leadOf(build), name })
  for (const build of builds)
    for (const secret of setAgain(build, input))
      notes.push({ id: "H7", service: leadOf(build), secret })
  if (input.fresh)
    for (const build of builds)
      notes.push({ id: "D13", service: leadOf(build) })

  const panel: BuildLine[] = []
  if (input.fresh) panel.push({ id: "D12", builds: groups })
  panel.push({
    id: "B28",
    builds: groups,
    files: input.folders.reduce((total, { limits }) => total + limits.files, 0),
    bytes: input.folders.reduce((total, { limits }) => total + limits.bytes, 0),
  })

  return { folders, rows, warnings, notes, panel, said }
}

/** The build secrets a build reads; none when its facts leave them out. */
const secretsOf = (build: FactsBuild): readonly string[] => build.secrets ?? []

/** The build of the same services at the app's latest accepted deploy from this machine, or undefined. */
const buildBefore = (
  build: FactsBuild,
  history: readonly HistoryBuild[] | undefined
): HistoryBuild | undefined =>
  history?.find((each) =>
    build.services.some((service) => each.services.includes(service))
  )

/**
 * The build secrets a build reads whose fingerprint differs from the one
 * the app's latest accepted deploy from this machine listed, when the build
 * of the same service read it then (H7; FR-072c, US12 sc4): set again since.
 * As B23, a name that build did not read, or whose fingerprint this machine
 * does not hold, gives no reason.
 */
function setAgain(build: FactsBuild, input: FactsInput): string[] {
  const before = buildBefore(build, input.history)
  if (before === undefined) return []
  return secretsOf(build).filter((name) => {
    const was = input.listed?.find((secret) => secret.name === name)?.hash
    const now = input.hashes?.get(name)
    return (
      before.build.secrets.includes(name) &&
      was !== undefined &&
      now !== undefined &&
      was !== now
    )
  })
}

/**
 * The plain variables a build is given whose value differs from what the
 * build of the same service was given at the app's latest accepted deploy
 * from this machine (B23; FR-072c). Without that history, or with no build
 * there for these services, there is no reason. A name that build was not
 * given gives none either: the variable may be new, or the Dockerfile may
 * declare it anew, and zekno does not guess which.
 */
function changedReads(
  build: FactsBuild,
  history: readonly HistoryBuild[] | undefined
): string[] {
  const before = buildBefore(build, history)
  if (before === undefined) return []
  return build.args.flatMap(({ name, value }) => {
    const was = before.build.args.find((arg) => arg.name === name)
    return was !== undefined && was.value !== value ? [name] : []
  })
}
