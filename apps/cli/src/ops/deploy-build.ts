/**
 * Before the session, a deploy that builds (specs/016-build-from-source,
 * contracts/cli.md CL7 steps 1 to 4, and the rule of CL5's questions; FR-001,
 * FR-004, FR-009, FR-012, FR-015a, FR-015b, FR-021a). Each step is a stop
 * with nothing signed, exit status 1 (CL11):
 *
 * 1. The source chosen and read once (`readDeploySource`): a settings file
 *    checked whole by its reader, the reach of each `source.root` with it; a
 *    Compose file written by hand under CL6's rule (`project/compose-read.ts`).
 * 2. `--fresh` on a deploy that builds nothing: C21 (`ops/deploy.ts`).
 * 3. An app whose name ends with a hyphen: C21c (plan item 15 (a)). Then each
 *    built service in the file's order, read as `ops/deploy-build-read.ts`
 *    says (C21b, pass 1, C20, C21a, CL3), and the services grouped into
 *    builds (C17, C16).
 * 4. Pass 1's limits for each pack (C1 to C4) and the pieces of them all
 *    (C1a, decided 2026-11-28, D9), the uncommitted-changes fact (CL4) and
 *    pass 2 (`pack/chunks.ts`), whose pieces are sealed into this run's own
 *    folder for the server's key from the signed team list (CL7 step 11
 *    reads them from there); step 2: each Railpack build's plan made on this
 *    machine and sealed as its own piece there (`ops/deploy-railpack.ts`,
 *    I23 and I26 after pass 1, before anything is packed, fetched or run);
 *    then each build's base key, core's `baseKey`.
 *
 * A deploy with no built service takes none of these steps. The summary's
 * facts are made with them (`ops/deploy-build-facts.ts`), said before the
 * session by `commands/deploy.ts` (T141), and what its notes B8 and B20 said is kept once
 * the deploy is signed and sent (`keepNotes`, D4), with each Railpack build's plan (T238). Its questions are asked
 * at a terminal (`asking/build-yes.ts`); with none, `checkAgreed` keeps the
 * rule (C19, and H9 for a build secret, step 1b). The session's part is
 * `ops/deploy-build-session.ts`.
 *
 * The folder sent is the person's, maybe a cloned repository's: it is read
 * with bounds, a link is never followed out of it, and nothing found there is
 * run.
 */
import { realpathSync } from "node:fs"

import { baseKey, type Build, type ServerPublicKey } from "@workspace/core"

import type { OpDeps, Team } from "../cli/context"
import { healthOf, routesOf } from "../domains/routes"
import { checkChanges, type ChangesCheck } from "../git/changes"
import { createPacks, type Pack, type SealedPiece } from "../pack/chunks"
import type { Facts } from "../pack/facts"
import { checkLimits, checkPieces, limitsOf } from "../pack/limits"
import type { NamedSecret, Walk } from "../pack/walk"
import { type AgreedEntry, isAgreed, keepNotes } from "../profile/agreed"
import type { Server } from "../profile/profile"
import { openRunFolder, type RunFolder } from "../profile/run-folder"
import { composeText } from "../settings/compose"
import { readSettingsFile } from "../settings/file"
import { readSource } from "../settings/source"
import type {
  DeploySource,
  DeployText,
  Settings,
  SettingsRead,
} from "../settings/types"
import {
  BuildStop,
  type SecretKind,
  type TakenImage,
} from "../shared/build-lines"
import type { PlanSay } from "../railpack/prepare"
import type { BuildArg } from "./build-reads"
import { buildFacts } from "./deploy-build-facts"
import { type Group, packKeyOf, readBuilds } from "./deploy-build-read"
import {
  keepRailpackPlans,
  type PlannedRailpack,
  planRailpack,
  railpackOf,
  railpackSystem,
} from "./deploy-railpack"
import { notSigned } from "./deploy-send"

/**
 * What a deploy read (CL7 step 1). `built`: a settings file with a built
 * service, kept whole, since its Compose text is made in the session from
 * the build keys (CL7 step 10). Until then `text` holds each built service's
 * image empty: it is never signed, and serves only what reads the services
 * before the session (the values the first deploy asks for).
 */
export type SourceRead = DeployText & { built?: SettingsRead }

/** One build of the deploy, everything of its entry but the key and `fresh`, which the session gives (CL7 steps 9 and 10). */
export type PreparedBuild = {
  /** The services it serves, in the file's order: the first names it in a line. */
  readonly services: readonly string[]
  /** Its builder as the entry signs it (CO1): a Dockerfile, or (step 2) Railpack with its plan. */
  readonly builder: Build["builder"]
  /** Step 2: a Railpack build's plan, sealed as its own piece in this run's folder (CL7 step 11). */
  readonly plan?: SealedPiece
  /** Empty for a Railpack build. */
  readonly dockerfile: string
  /** `build.stage`, null for the last stage. */
  readonly target: string | null
  /** The plain variables given, sorted by name (core.md CO1, `args`). */
  readonly args: readonly BuildArg[]
  /** The build secrets it reads, sorted (core.md CO1, `secrets`; step 1b). */
  readonly secrets: readonly string[]
  readonly network: "default" | "none"
  /** In seconds; `LIMITS.buildDefaultSeconds` when the settings name none (FR-010). */
  readonly timeout: number
  /** Pass 2's pack: its fingerprint, size and the pieces sealed in this run's folder. */
  readonly pack: Pack
  /**
   * Core's `baseKey`: the key with `fresh` null (CO4). A build with secrets
   * takes their listed fingerprints, which only the session's listing gives
   * (CL7 step 10): its base is made there, and this one, made without them,
   * only orders the summary's folders (D5).
   */
  readonly base: string
  /** What zekno's own secret-looking rule left out of its folder sent, `.git` aside, for E7 when its build fails (CL7, "The answer"). */
  readonly leftOutSecrets: readonly {
    readonly path: string
    readonly kind: SecretKind
  }[]
}

/**
 * A build secret given to the build of a service, which H4 asks of once for
 * each secret, service, app and server (step 1b; FR-037f): `images`, the base
 * images of that build named without a digest, which its block names (H4a);
 * `taken`, the images its stages copy from or mount without a digest, which
 * its block names after them (H4a (a); S2-1, decided on 2026-11-30).
 */
export type SecretAsk = {
  readonly service: string
  readonly secret: string
  readonly images: readonly string[]
  readonly taken: readonly TakenImage[]
}

/** What a deploy that builds prepared before its session. */
export type BuildPlan = {
  /** The settings read, from which the session makes the Compose text signed. */
  readonly settings: Settings
  /** The settings file as zekno shows it. */
  readonly file: string
  /** In the order of each build's first service in the file. */
  readonly builds: readonly PreparedBuild[]
  /** The summary's facts (CL5); B30 is added once the session's step 9 answered. */
  readonly facts: Facts
  /** B24: the folders sent no one agreed to on this machine yet (FR-015b). */
  readonly folders: readonly AgreedEntry<"folders">[]
  /** B26, or C19 with no terminal: the secret-looking entries `source.include` names that no one agreed to (FR-015a). */
  readonly unagreed: readonly { folder: string; entry: NamedSecret }[]
  /** H4, or H9 with no terminal: the build secrets no one agreed to give that build on this machine, in the file's order. */
  readonly secrets: readonly SecretAsk[]
  /** The same, read again from `agreed.json` now: what is left once the questions were asked. */
  secretsLeft(): readonly SecretAsk[]
  /** This run's own folder, which holds the sealed pieces; removed when the deploy ends. */
  readonly run: RunFolder
  /**
   * Keeps in `agreed.json` what B8 and B20 said (`facts.said`; decided
   * 2026-11-28, D4), called once the deploy is signed and sent, so a deploy
   * that stopped before says them again. Never stops the deploy.
   */
  keepNotes(): void
}

/**
 * What the notes said, kept for each folder sent, this server and this app
 * (D4). A file that cannot be written, or a path past the file's rule, is
 * left as it was: the notes are then said again at the next deploy.
 */
function keepSaid(
  home: string,
  server: Server,
  app: string,
  facts: Facts
): void {
  try {
    keepNotes(
      home,
      facts.said.map(({ folder, hash }) => ({
        folder,
        server: server.serverId,
        app,
        hash,
      }))
    )
  } catch {
    // The deploy was sent: nothing here may stop it.
  }
}

/**
 * The text before the session of settings with a built service: each built
 * service's image empty, as `SourceRead` says. Never signed.
 */
const unsignedText = (settings: Settings): string =>
  composeText(
    settings,
    new Map(
      settings.services.flatMap(([name, service]) =>
        service.build === undefined ? [] : [[name, ""] as const]
      )
    )
  )

/**
 * Reads the chosen file once (CL7 step 1): a Compose file as
 * `settings/source.ts` reads it; a settings file read and checked whole, with
 * the reach of each root, and kept whole when it builds. A settings file that
 * builds nothing gives what `readSource` gives, from the same single read.
 */
export function readDeploySource(
  source: DeploySource & { kind: "compose" | "settings" },
  cwd: string
): SourceRead {
  if (source.kind === "compose") return readSource(source, cwd)
  const read = readSettingsFile(source.source, cwd)
  const builds = read.settings.services.some(([, each]) => each.build)
  return {
    text: builds ? unsignedText(read.settings) : composeText(read.settings),
    path: read.path,
    settings: {
      services: read.settings.services.map(([name]) => name),
      sha256: read.sha256,
      routes: routesOf(read.settings),
      health: healthOf(read.settings),
    },
    ...(builds ? { built: read } : {}),
  }
}

/** The server's key from the signed team list, which pieces are sealed for (FR-026). */
function serverKeyOf(
  team: Pick<Team, "trust">,
  server: Server
): ServerPublicKey {
  const key = team.trust.servers.find(
    (each) => each.serverId === server.serverId
  )?.publicKey
  if (key === undefined) throw notSigned("unknown_server")
  return key
}

/** Pieces of the deploy's packs, sealed in this run's folder, with the uncommitted-changes fact, as CL7 step 4 makes them. */
async function packGroups(
  team: Pick<Team, "trust">,
  server: Server,
  run: RunFolder,
  groups: readonly Group[]
): Promise<{ packs: Pack[]; uncommitted: boolean }> {
  const packs = createPacks({
    serverKey: serverKeyOf(team, server),
    folder: run.path,
  })
  const checks = new Map<string, ChangesCheck>()
  const made: Pack[] = []
  for (const { first } of groups) {
    const { walk } = first
    let check = checks.get(walk.root)
    if (check === undefined) {
      check = checkChanges(walk.root)
      checks.set(walk.root, check)
    }
    made.push(await packs.pack(walk, check.hook))
  }
  const uncommitted = [...checks.values()]
    .map((check) => check.finish())
    .some((fact) => fact !== null)
  return { packs: made, uncommitted }
}

/**
 * CL7 steps 3 and 4 for a settings file with a built service: every stop
 * before the session, then the packs sealed in this run's own folder, each
 * build's base key and the summary's facts. The run's folder is removed when
 * anything stops it here; else when the deploy ends (`sendDeploy`).
 */
export async function prepareBuild(
  deps: Pick<OpDeps, "home" | "cwd" | "fetch" | "railpack">,
  input: {
    team: Pick<Team, "trust" | "store">
    server: Server
    app: string
    read: SettingsRead
    fresh: boolean
    /** Step 2: how Railpack's steps are said (I5 to I7, I34; railpack/prepare.ts). */
    railpack?: PlanSay
  }
): Promise<BuildPlan> {
  const { team, server, app, read } = input
  if (app.endsWith("-")) throw new BuildStop({ id: "C21c", app })
  const { groups, walks } = readBuilds({
    home: deps.home,
    cwd: deps.cwd,
    ...input,
  })
  // Step 2: `--fresh` with a Railpack build is I26, and a system the pin has no file for I23, before anything is packed.
  const railpack = groups.find(({ first }) => first.builder === "railpack")
  if (railpack !== undefined && input.fresh)
    throw new BuildStop({ id: "I26", service: railpack.first.service })
  const { pin } = railpackOf(deps)
  const system = railpack === undefined ? undefined : railpackSystem(pin)
  // CL7 step 4: pass 1's limits for each pack, then the pieces of them all (C1a, D9), before anything is read or sealed.
  const packed = [
    ...new Map(
      groups.map(({ first }) => [packKeyOf(first.walk), first.walk])
    ).values(),
  ].map((walk) => ({ walk, limits: limitsOf(walk) }))
  for (const { walk, limits } of packed) checkLimits(walk, limits)
  checkPieces(packed.map(({ limits }) => limits))

  const run = openRunFolder(deps.home)
  try {
    const { packs, uncommitted } = await packGroups(team, server, run, groups)
    const settings = realpathSync(read.path)
    const roots = [...new Set(walks.map((walk) => walk.root))]
    const seal = { serverKey: serverKeyOf(team, server), folder: run.path }
    // Step 2: each Railpack build's plan, from the files packed, sealed in this run's folder (CL10).
    const planned: (PlannedRailpack | undefined)[] = []
    for (const { first } of groups)
      planned.push(
        first.builder !== "railpack" || system === undefined
          ? undefined
          : await planRailpack(deps, {
              group: {
                service: first.service,
                settings: first.settings,
                entries: first.walk.entries,
                args: first.reads.args,
              },
              system,
              seal,
              ...(input.railpack === undefined ? {} : { say: input.railpack }),
            })
      )
    const builds = groups.map((group, at) =>
      preparedOf(group, packs[at]!, planned[at])
    )
    const bases = builds.map(({ base }) => base)
    const unagreedSecrets = () =>
      secretAsks(read.settings, groups).filter(
        ({ service, secret }) =>
          !isAgreed(deps.home, "secrets", {
            server: server.serverId,
            app,
            service,
            name: secret,
          })
      )
    const facts = buildFacts({
      ...input,
      home: deps.home,
      groups,
      bases,
      uncommitted,
      railpack: pin.version,
      planned,
    })
    const plans = groups.map((group, at) => ({
      services: group.members.map(({ service }) => service),
      made: planned[at],
    }))
    return {
      settings: read.settings,
      file: read.shown,
      builds,
      facts,
      folders: roots
        .map((folder) => ({ folder, settings }))
        .filter((entry) => !isAgreed(deps.home, "folders", entry)),
      unagreed: unagreedOf(walks),
      secrets: unagreedSecrets(),
      secretsLeft: unagreedSecrets,
      run,
      keepNotes: () => {
        keepSaid(deps.home, server, app, facts)
        keepRailpackPlans(deps.home, server, app, plans)
      },
    }
  } catch (error) {
    run.remove()
    throw error
  }
}

/** One build as the session signs it, but its key and `fresh`: its pack, its plan for Railpack, and its base key, core's `baseKey` (CO4). */
function preparedOf(
  group: Group,
  pack: Pack,
  planned: PlannedRailpack | undefined
): PreparedBuild {
  const { first } = group
  const builder: Build["builder"] = planned?.builder ?? {
    name: "dockerfile" as const,
    dockerfile: first.dockerfile,
    target: first.target,
  }
  // A build with secrets takes their listed fingerprints in the session (FR-037e); this base, made without, orders the summary.
  const recipe = {
    builder,
    args: first.reads.args,
    secrets: [],
    network: first.network,
  }
  return {
    services: group.members.map(({ service }) => service),
    builder,
    ...(planned === undefined ? {} : { plan: planned.piece }),
    dockerfile: first.dockerfile,
    target: first.target,
    args: first.reads.args,
    secrets: first.reads.secrets,
    network: first.network,
    timeout: group.timeout,
    pack,
    base: baseKey({ pack: { hash: pack.hash }, ...recipe, fresh: null }, []),
    leftOutSecrets: first.walk.leftOut.flatMap((entry) =>
      entry.rule === "secret_looking" && entry.kind !== "git"
        ? [{ path: entry.path, kind: entry.kind }]
        : []
    ),
  }
}

/** The secret-looking entries no one agreed to, each once by its folder and path, in the walks' order. */
function unagreedOf(walks: readonly Walk[]): BuildPlan["unagreed"] {
  const found: { folder: string; entry: NamedSecret }[] = []
  for (const walk of walks)
    for (const entry of walk.unagreed)
      if (
        !found.some(
          (each) => each.folder === walk.root && each.entry.path === entry.path
        )
      )
        found.push({ folder: walk.root, entry })
  return found
}

/**
 * Each build secret of each built service, once by service and name, the
 * services in the file's order, with the base images of its build named
 * without a digest (H4, H4a), and the images its stages copy from or mount
 * without a digest (H4a (a), S2-1).
 */
function secretAsks(settings: Settings, groups: readonly Group[]): SecretAsk[] {
  const order = settings.services.map(([name]) => name)
  return groups
    .flatMap(({ first, members }) =>
      members.flatMap(({ service }) =>
        first.reads.secrets.map((secret) => ({
          service,
          secret,
          images: first.unpinned,
          taken: first.taken,
        }))
      )
    )
    .sort((a, b) => order.indexOf(a.service) - order.indexOf(b.service))
}

/** The path `agreed.json` keeps for an entry B26 asks of: a file by its own path, `.git` or a path under it by its entry of `source.include`. */
export const agreedPath = (entry: NamedSecret): string =>
  entry.kind === "git" ? entry.named : entry.path

/**
 * CL5's rule with no terminal, before anything is signed (FR-015a, FR-037f):
 * a secret-looking entry `source.include` names is sent only once this
 * machine agreed to it, else C19, naming it; a build secret is given to a
 * build only once this machine agreed to give it to that service's build of
 * the app on this server, else H9, naming it (step 1b). At a terminal the
 * questions asked them first (`asking/build-yes.ts`), so nothing is left.
 */
export function checkAgreed(build: BuildPlan): void {
  const left = build.unagreed[0]
  if (left !== undefined)
    throw new BuildStop({
      id: "C19",
      file: build.file,
      path: agreedPath(left.entry),
    })
  const secret = build.secretsLeft()[0]
  if (secret !== undefined)
    throw new BuildStop({
      id: "H9",
      service: secret.service,
      secret: secret.secret,
    })
}
