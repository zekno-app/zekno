/**
 * The example values of specs/016-build-from-source/design/lines.md, as the
 * app's deploy screen and its question receive them (tasks T148 to T150):
 * the summary's facts of `shop`'s two services built from one folder, with
 * lines.md's sizes, rules and variables, turned into the summary as
 * effects/deploy-build.ts turns a plan's facts into it; and the events of a
 * deploy of shop on prod-1, as effects/deploy-events.ts sends them. Lines are
 * given by their ids and values; their words are the words files'.
 */
import type { AppEvent } from "../../src/app/state/events"
import { initialState, update } from "../../src/app/state/state"
import type { DeployBlock, State, TeamView } from "../../src/app/state/types"
import type { Facts, FolderFacts } from "../../src/pack/facts"
import type { BuildLine } from "../../src/shared/build-lines"
import { buildSummaryOf, panelRowsOf } from "../../src/shared/build-summary"

export const TEAM: TeamView = {
  member: "ada",
  version: 2,
  servers: [
    {
      name: "prod-1",
      destination: "deploy@203.0.113.7",
      reachable: true,
      apps: [{ name: "shop", deploy: 6, state: "unknown" }],
    },
  ],
}

const MB = 1_000_000

/** lines.md's folder: 1,204 files, 18 MB, its largest folders and what was left out. */
export const FOLDER: FolderFacts = {
  rows: [
    { id: "B1", server: "prod-1" },
    { id: "B3", files: 1204, bytes: 18 * MB },
    {
      id: "B4",
      largest: [
        { folder: "src", bytes: 9 * MB },
        { folder: "public", bytes: 6 * MB },
        { folder: "prisma", bytes: 1 * MB },
      ],
    },
    {
      id: "B5",
      groups: [
        { rule: "ignore_file", paths: ["node_modules", ".next"] },
        { rule: "zekno", paths: [".git"] },
        { rule: "secret_looking", paths: [".env", ".env.local"] },
      ],
      ignoreFile: ".dockerignore",
    },
  ],
  warnings: [],
  notes: [
    { id: "B7", path: ".env" },
    { id: "B7", path: ".env.local" },
  ],
}

const BUILDS = [{ services: ["web", "worker"], dockerfile: "Dockerfile" }]

/** The first deploy from the folder on this machine: every note, and B14's warning. */
export const FACTS: Facts = {
  folders: [FOLDER],
  rows: [
    { id: "B9", builds: BUILDS },
    { id: "B10", reads: [{ service: "web", names: ["API_URL"] }] },
  ],
  warnings: [{ id: "B14", service: "web", image: "node:22-slim" }],
  notes: [
    { id: "B11", service: "web", port: 3000 },
    {
      id: "B20",
      service: "web",
      names: ["NODE_ENV", "PORT", "DATABASE_URL", "SESSION_KEY"],
    },
    { id: "B21" },
  ],
  panel: [{ id: "B28", builds: BUILDS, files: 1204, bytes: 18 * MB }],
  said: [],
}

/** The summary of `facts` as the app keeps it, and the panel's two rows. */
export function summaryOf(facts: Facts = FACTS): {
  summary: DeployBlock
  buildRows: { label: string; value: string }[]
} {
  const { blocks, warnings, notes } = buildSummaryOf(facts)
  return { summary: { blocks, warnings, notes }, buildRows: panelRowsOf(facts) }
}

export const play = (state: State, events: AppEvent[]): State =>
  events.reduce((current, event) => update(current, event).state, state)

/** Home, on a window of `size`. */
export const onHome = (size: { columns: number; rows: number }) =>
  initialState({ kind: "team", team: TEAM }, size)

/** A deploy of shop on prod-1 that builds, started `ago` milliseconds back, with `facts`' summary. */
export const started = (ago = 41_600, facts: Facts = FACTS): AppEvent => ({
  type: "deploy-started",
  server: "prod-1",
  app: "shop",
  at: Date.now() - ago,
  from: "~/code/shop/zekno.app.json",
  replaces: 6,
  secretNames: ["DATABASE_URL", "SESSION_KEY"],
  ...summaryOf(facts),
})

/** A stage of deploy 7, signed in version 2, listing shop's two secrets. */
export const stage = (
  reached: Extract<AppEvent, { type: "deploy-stage" }>["stage"]
): AppEvent => ({
  type: "deploy-stage",
  stage: reached,
  sequence: 7,
  secrets: 2,
  secretNames: ["DATABASE_URL", "SESSION_KEY"],
  format: 2,
})

/** Lines said while it runs, as the effects hand them on. */
export const said = (...lines: BuildLine[]): AppEvent => ({
  type: "deploy-build",
  lines,
  services: ["web", "worker"],
  at: Date.now(),
})

/** Every stage up to `last`, in order. */
export const stagesTo = (
  last: Extract<AppEvent, { type: "deploy-stage" }>["stage"]
): AppEvent[] => {
  const order = [
    "checked",
    "signed",
    "sent",
    "building",
    "built",
    "starting",
    "started",
  ] as const
  const at = order.indexOf(last as (typeof order)[number])
  return order.slice(0, at + 1).map((each) => stage(each))
}
