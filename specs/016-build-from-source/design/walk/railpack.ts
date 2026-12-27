/**
 * The scenes of step 2, a folder with no Dockerfile built with Railpack
 * (tasks T254 and T255): the boards `BuildRailpack` and
 * `BuildRailpackStops`, and the step 2 rows of `BuildNewLinesLater`, drawn
 * by the real program with the CLI's stand-ins for Railpack's release and
 * mise's (apps/cli/test/railpack/stand-ins.ts: a fetch that serves both from
 * a table, as GitHub redirects), and for the `railpack` program (a script
 * that writes the plan Railpack 0.44.0 made for `node-railpack` and the info
 * file a check kept, once the checked mise is placed), with a temporary
 * folder in place of `/tmp/railpack`. Nothing reaches the network, and no
 * real Railpack, mise or Docker runs. The versions are the stand-in pin's,
 * Railpack 1.2.3 and mise 2026.11.12, not the boards' 0.43.1.
 *
 * Only what zekno says on this machine is drawn: the questions, the
 * fetches, `zekno settings plan`, and the stops before signing. Scenes
 * whose deploy goes on to a build on the server are not drawn here: the
 * runner's stand-in for Docker builds no Railpack plan.
 */
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  releaseFetch,
  standInRelease,
} from "../../../../apps/cli/test/railpack/stand-ins"
import { asProdOne } from "../../../../apps/cli/test/screens/scene/build"
import {
  EXAMPLE,
  withServer,
} from "../../../../apps/cli/test/screens/scene/server"
import type { Fetch } from "../../../../apps/cli/src/version/newest"
import {
  asking,
  plain,
  type Scene,
  SHOP_FOLDER,
  showsStart,
  terminal,
  type World,
} from "./kit"

const ROOT = join(import.meta.dir, "../../../..")
/** The plan Railpack 0.44.0 made for `node-railpack` on the Mac, and the info file a check kept beside it. */
const COMMITTED = join(
  ROOT,
  "apps/runner/test/support/linux-server/fixtures/node-railpack/plan.macos.json"
)
const INFO = join(
  ROOT,
  "specs/016-build-from-source/results/railpack-info.macos.json"
)

/** The first question's start, I1 of 2026-12-01. */
export const I1_START = "? Fetch Railpack and mise"

/** shop's code with no Dockerfile: a Node app with its lockfile. */
const CODE: Record<string, string> = {
  "package.json":
    '{ "name": "shop", "private": true, "scripts": { "start": "node server.js" } }\n',
  "package-lock.json": '{ "name": "shop", "lockfileVersion": 3 }\n',
  "server.js": "require('http').createServer().listen(3000)\n",
}

/** shop's settings with `web` built with Railpack, or with a Dockerfile. */
const settings = (builder: "railpack" | "dockerfile") =>
  `${JSON.stringify(
    {
      zekno: 1,
      services: {
        web: {
          build:
            builder === "railpack"
              ? { builder }
              : { builder, dockerfile: "Dockerfile" },
          networking: { port: 3000 },
          variables: { plain: { API_URL: "https://api.shop.example.com" } },
        },
      },
    },
    null,
    2
  )}\n`

type RailpackWorld = {
  /** `web`'s settings: none (a first deploy), Railpack, or a Dockerfile. */
  settings?: "railpack" | "dockerfile"
  /** What the stand-in `railpack` writes as its plan; the committed plan when left out. */
  plan?: unknown
  /** A stand-in `railpack` that makes no plan: its reason on standard error. */
  noPlan?: string
  /** The release's fetch changed: a file's bytes, or the whole answer. */
  fetch?: (served: Fetch) => Fetch
}

/**
 * prod-1 added, shop's code with no Dockerfile in `~/code/shop`, and the
 * stand-ins of Railpack's and mise's releases in this machine's deps; with
 * `web`'s settings and the folder linked when asked.
 */
export async function railpackWorld(
  options: RailpackWorld = {}
): Promise<World> {
  const world = await withServer(null, SHOP_FOLDER)
  asProdOne(world)
  for (const [name, text] of Object.entries(CODE))
    writeFileSync(join(world.project, name), text)
  const at = mkdtempSync(join(tmpdir(), "zekno-walk-railpack-"))
  const folder = join(at, "railpack")
  const plan = join(at, "plan.json")
  const info = join(at, "info.json")
  if (options.plan === undefined) copyFileSync(COMMITTED, plan)
  else writeFileSync(plan, JSON.stringify(options.plan))
  copyFileSync(INFO, info)
  const program = [
    "#!/bin/sh",
    'out=""; infoOut=""; prev=""',
    'for a in "$@"; do [ "$prev" = "--plan-out" ] && out="$a"; [ "$prev" = "--info-out" ] && infoOut="$a"; prev="$a"; done',
    `[ -x '${join(folder, "mise")}/mise-2026.11.12' ] || exit 9`,
    ...(options.noPlan === undefined
      ? [`cp '${plan}' "$out"`, `cp '${info}' "$infoOut"`]
      : [`echo '${options.noPlan}' >&2`, "exit 1"]),
    "",
  ].join("\n")
  const release = await standInRelease(program)
  const served = releaseFetch(release.files).fetch
  world.m.deps.fetch = options.fetch ? options.fetch(served) : served
  world.m.deps.railpack = { pin: release.pin, folder }
  if (options.settings !== undefined) {
    writeFileSync(
      join(world.project, "zekno.app.json"),
      settings(options.settings)
    )
    await world.zekno("link", "--app", EXAMPLE.app, "--server", EXAMPLE.server)
  }
  return world
}

/** A fetch whose Railpack archive comes back changed: one byte more. */
const changedArchive =
  (served: Fetch): Fetch =>
  async (url, init) => {
    const answer = await served(url, init)
    if (!url.includes("release-assets") || answer.status !== 200) return answer
    const bytes = new Uint8Array(await answer.arrayBuffer())
    return new Response(new Uint8Array([...bytes, 0]))
  }

/** A fetch that never reaches GitHub. */
const unreachable = (): Fetch => async () => {
  throw new TypeError("fetch failed")
}

/** The committed plan, with `change` made to it. */
function planWith(change: (plan: Record<string, unknown>) => void): unknown {
  const plan = JSON.parse(readFileSync(COMMITTED, "utf8")) as Record<
    string,
    unknown
  >
  change(plan)
  return plan
}

const deployOf = (plan: Record<string, unknown>) =>
  plan.deploy as Record<string, unknown>

/** BuildRailpack: the first questions, `zekno settings plan`, and with no terminal. */
const BOARD: Scene[] = [
  {
    name: "railpack-first-question",
    board: "BuildRailpack",
    panel: 1,
    how: "`zekno deploy` at a terminal in `~/code/shop` with no Dockerfile, no settings file and no Compose file, prod-1 added, neither Railpack nor mise on this machine; drawn while the first question shows, then left with Esc.",
    draw: async () =>
      asking(await railpackWorld(), ["deploy"], I1_START, "\u001b", 1),
  },
  {
    name: "railpack-first-no",
    board: "BuildRailpack",
    panel: 3,
    how: "The same, answered no at the first question.",
    draw: async () =>
      terminal(await railpackWorld(), ["deploy"], 1, async (t) => {
        await showsStart(t, I1_START, 60_000)
        t.keys("n")
      }),
  },
  {
    name: "railpack-no-terminal",
    board: "BuildRailpack",
    panel: 19,
    how: "`zekno deploy --app shop --server prod-1` with no terminal in the same folder (`zekno link` needs a Compose file, so the app and the server are named): nothing is fetched or run (A16).",
    draw: async () =>
      plain(
        await railpackWorld(),
        ["deploy", "--app", EXAMPLE.app, "--server", EXAMPLE.server],
        1
      ),
  },
  {
    name: "railpack-settings-plan",
    board: "BuildRailpack",
    panel: 12,
    also: [{ board: "BuildSettings", panel: 24 }],
    how: "`zekno settings plan` at a terminal, `web` built with Railpack by its settings, neither program on this machine yet: both are fetched, Railpack runs, and the plan is printed.",
    draw: async () =>
      terminal(await railpackWorld({ settings: "railpack" }), [
        "settings",
        "plan",
      ]),
  },
  {
    name: "railpack-settings-plan-piped",
    board: "BuildRailpack",
    panel: 13,
    how: "`zekno settings plan` with no terminal, the same settings.",
    draw: async () =>
      plain(
        await railpackWorld({ settings: "railpack" }),
        ["settings", "plan"],
        0
      ),
  },
  {
    name: "railpack-plan-dockerfile",
    board: "BuildRailpack",
    panel: 14,
    also: [{ board: "BuildSettings", panel: 25 }],
    how: "`zekno settings plan` at a terminal, `web` built with a Dockerfile by its settings (G24).",
    draw: async () =>
      terminal(
        await railpackWorld({ settings: "dockerfile" }),
        ["settings", "plan"],
        1
      ),
  },
]

/** BuildRailpackStops: the stops of step 2 before signing. */
const STOPS: Scene[] = [
  {
    name: "railpack-stop-checksum",
    board: "BuildRailpackStops",
    panel: 1,
    how: "`zekno deploy` at a terminal, `web` built with Railpack by its settings; the Railpack file fetched has one byte more than the pin's (I20).",
    draw: async () =>
      terminal(
        await railpackWorld({ settings: "railpack", fetch: changedArchive }),
        ["deploy"],
        1
      ),
  },
  {
    name: "railpack-stop-fetch",
    board: "BuildRailpackStops",
    panel: 2,
    how: "The same, with a fetch that reaches nothing (I21).",
    draw: async () =>
      terminal(
        await railpackWorld({ settings: "railpack", fetch: unreachable }),
        ["deploy"],
        1
      ),
  },
  {
    name: "railpack-stop-no-plan-first",
    board: "BuildRailpackStops",
    panel: 3,
    also: [{ board: "BuildNewLinesLater", panel: 15 }],
    how: "`zekno deploy` at a terminal in the folder with no settings file, yes to the first question; the stand-in `railpack` makes no plan and says why (I24, its form at a first deploy).",
    draw: async () =>
      terminal(
        await railpackWorld({ noPlan: "no start command was found." }),
        ["deploy"],
        1,
        async (t) => {
          await showsStart(t, I1_START, 60_000)
          t.keys("y")
        }
      ),
  },
  {
    name: "railpack-stop-image",
    board: "BuildRailpackStops",
    panel: 6,
    how: "`zekno deploy` at a terminal, `web` built with Railpack; the plan's deploy base names `ghcr.io/acme/base:1`, an image the pin lacks (I25).",
    draw: async () =>
      terminal(
        await railpackWorld({
          settings: "railpack",
          plan: planWith((plan) => {
            deployOf(plan).base = { image: "ghcr.io/acme/base:1" }
          }),
        }),
        ["deploy"],
        1
      ),
  },
  {
    name: "railpack-stop-fresh",
    board: "BuildRailpackStops",
    panel: 7,
    how: "`zekno deploy --fresh` at a terminal, `web` built with Railpack (I26).",
    draw: async () =>
      terminal(
        await railpackWorld({ settings: "railpack" }),
        ["deploy", "--fresh"],
        1
      ),
  },
  {
    name: "railpack-stop-unreadable",
    board: "BuildRailpackStops",
    panel: 8,
    also: [{ board: "BuildNewLinesLater", panel: 16 }],
    how: "`zekno deploy` at a terminal, `web` built with Railpack; the plan has a key core's strict schema does not know (I25, its form for a plan zekno cannot read whole).",
    draw: async () =>
      terminal(
        await railpackWorld({
          settings: "railpack",
          plan: planWith((plan) => {
            plan.zeknoWalkUnknown = true
          }),
        }),
        ["deploy"],
        1
      ),
  },
  {
    name: "railpack-stop-plain",
    board: "BuildRailpackStops",
    panel: 9,
    how: "`zekno deploy` with no terminal, `web` built with Railpack, the Railpack file fetched changed (I20 on standard error).",
    draw: async () =>
      plain(
        await railpackWorld({ settings: "railpack", fetch: changedArchive }),
        ["deploy"],
        1
      ),
  },
]

/** BuildNewLinesLater's step 2 rows (T255). */
const LATER: Scene[] = [
  {
    name: "railpack-later-i25",
    board: "BuildNewLinesLater",
    panel: 16,
    part: "BuildRailpackStops",
    how: "`zekno deploy` with no terminal, `web` built with Railpack, a plan with a key core does not know (I25 for a plan zekno cannot read whole, on standard error).",
    draw: async () =>
      plain(
        await railpackWorld({
          settings: "railpack",
          plan: planWith((plan) => {
            plan.zeknoWalkUnknown = true
          }),
        }),
        ["deploy"],
        1
      ),
  },
]

export const RAILPACK: Scene[] = [...BOARD, ...STOPS, ...LATER]
