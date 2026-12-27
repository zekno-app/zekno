/**
 * The step 1b scenes of the boards drawn for step 1 (T211): BuildSummary's
 * reads row, BuildSettings' secrets row, its piped line and G18's list,
 * BuildStatus' G45 and G46, and BuildAppScreens' H4 in the app and the
 * Build section's secrets row. BuildRunner's step 1b panels are R12b and
 * F4b, BuildNewLinesLater's rows (T212), and F3, which is never said while
 * step 1b ships in protocol 6.
 */
import { join } from "node:path"

import { AppView } from "../../../../apps/cli/src/app/app"
import { top } from "../../../../apps/cli/src/app/state/reading"
import type { State } from "../../../../apps/cli/src/app/state/types"
import { rowsOf, textOf } from "../../../../apps/cli/test/screens/format"
import {
  homeRead,
  inApp,
  window,
} from "../../../../apps/cli/test/screens/scene/app"
import { SHOP_ONE_SERVICE } from "../../../../apps/cli/test/screens/scene/files"
import { deployFromHome, drawnOf, running, SIZE } from "./app"
import {
  plain,
  shopAtSix,
  terminal,
  type Drawn,
  type Scene,
  type World,
} from "./kit"
import {
  afterFour,
  removeToken,
  secretsAtSix,
  setToken,
  withSecret,
} from "./secrets-kit"
import { BUILD, folderWith } from "./settings"

const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1"
const SETTINGS_HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder, linked to shop on prod-1"
const APP_HOW =
  "the app's store, effects and `AppView` at 100 by 30 (scene/app.ts), in shop's folder (scene/build.ts), linked to shop on prod-1"
const SECRETS_AT_SIX =
  "shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; shop runs deploy 6"
const ROLLED =
  "shop's build reads NPM_TOKEN since its first deploy (y at B24 and H4), set on prod-1 to a marker; deploys 4 and 6 made with no terminal, each from changed code, so shop runs deploy 6"

/** BuildSettings' file, web's build naming NPM_TOKEN; the worker without it. */
const WITH_SECRETS = `${JSON.stringify(
  {
    zekno: 1,
    services: {
      web: {
        source: { root: "." },
        build: { ...BUILD, secrets: ["NPM_TOKEN"] },
        networking: { port: 3000 },
      },
      worker: {
        source: { root: "." },
        build: BUILD,
        deploy: { start: "bun run worker" },
      },
    },
  },
  null,
  2
)}\n`

/** Ink and React as the CLI has them, by their real paths, so AppView and its renderer share one React. */
const CLI = join(import.meta.dir, "../../../../apps/cli")
type Ink = { renderToString: (node: unknown, o: { columns: number }) => string }
type React = { createElement: (type: unknown, props: object) => unknown }

/**
 * The window for `state` as `window` draws it, the cursor of the field being
 * typed, which Ink draws in reverse, drawn plain: the stored screens' format
 * has no reverse look (apps/cli/test/screens/format.ts).
 */
export async function typingWindow(state: State): Promise<Drawn> {
  const ink = (await import(Bun.resolveSync("ink", CLI))) as Ink
  const react = (await import(Bun.resolveSync("react", CLI))) as React
  const text = ink.renderToString(
    react.createElement(AppView, {
      state,
      columns: SIZE.columns,
      rows: SIZE.rows,
    }),
    { columns: SIZE.columns }
  )
  const rows = rowsOf(text.replace(/\x1b\[(?:7|27)m/g, ""))
  while (rows.length < SIZE.rows) rows.push([])
  return { rows, command: "zekno", status: 0 }
}

/** As `afterFour` with `change` made to NPM_TOKEN, then `zekno rollback --to 4` at a terminal. */
async function rollback(change: (world: World) => Promise<void>) {
  return terminal(await afterFour(change), ["rollback", "--to", "4"], 1)
}

export const SECRETS_BOARDS: Scene[] = [
  {
    name: "summary-secret-later",
    board: "BuildSummary",
    panel: 19,
    part: "BuildSummary, step 1b",
    how: `${HOW}; ${SECRETS_AT_SIX}; the code changed since; the screen as deploy 7 ended, H4 not asked again.`,
    draw: async () => terminal(await secretsAtSix(), ["deploy"]),
  },
  {
    name: "settings-secrets",
    board: "BuildSettings",
    panel: 17,
    part: "BuildSettings, step 1b",
    how: `${SETTINGS_HOW}; web and worker built with Dockerfile, the \`runner\` stage, 3600 seconds, web's build naming NPM_TOKEN; \`zekno settings\`.`,
    draw: async () => terminal(await folderWith(WITH_SECRETS), ["settings"]),
  },
  {
    name: "settings-secrets-piped",
    board: "BuildSettings",
    panel: 19,
    part: "BuildSettings, step 1b",
    how: "`run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; as `settings-secrets`.",
    draw: async () => plain(await folderWith(WITH_SECRETS), ["settings"], 0),
  },
  {
    name: "settings-secrets-unknown",
    board: "BuildSettings",
    panel: 20,
    part: "BuildSettings, step 1b",
    how: `${SETTINGS_HOW}; web runs an image; \`zekno settings set web.context .\`.`,
    draw: async () =>
      terminal(
        await folderWith(SHOP_ONE_SERVICE),
        ["settings", "set", "web.context", "."],
        2
      ),
  },
  {
    name: "rollback-g45",
    board: "BuildStatus",
    panel: 14,
    also: [{ board: "BuildSecrets", panel: 15, block: 1 }],
    part: "BuildStatus, step 1b",
    how: `${HOW}; ${ROLLED}; NPM_TOKEN then set again to another marker; \`zekno rollback --to 4\`.`,
    draw: async () => rollback(setToken),
  },
  {
    name: "rollback-g46",
    board: "BuildStatus",
    panel: 15,
    also: [{ board: "BuildSecrets", panel: 15, block: 2 }],
    part: "BuildStatus, step 1b",
    how: `${HOW}; ${ROLLED}; then \`zekno secret rm NPM_TOKEN\`; \`zekno rollback --to 4\`.`,
    draw: async () => rollback(removeToken),
  },
  {
    name: "app-h4",
    board: "BuildAppScreens",
    panel: 15,
    part: "BuildAppScreens, step 1b",
    how: `${APP_HOW}; shop runs deploy 6; NPM_TOKEN then named in web's build secrets, set on prod-1 to a marker, and read by the Dockerfile; \`d\` on Home, the window while H4 is open in the panel of "Remember this folder?".`,
    draw: async () => {
      const world = running(await withSecret())
      return drawnOf(
        await inApp(world, SIZE, async (app) => {
          await deployFromHome(app)
          await app.until(
            () => app.state.question !== undefined,
            "the question"
          )
          return app.state
        })
      )
    },
  },
  {
    name: "app-secrets-row",
    board: "BuildAppScreens",
    panel: 16,
    part: "BuildAppScreens, step 1b",
    how: `${APP_HOW}; shop runs deploy 6; shop's screen, \`e\` for its settings, down to web's \`secrets\` row, Enter, NPM_TOKEN typed. The field's cursor, drawn in reverse, is drawn plain: the stored screens know no reverse look.`,
    draw: async () => {
      const world = running(await shopAtSix())
      return typingWindow(
        await inApp(world, SIZE, async (app) => {
          await homeRead(app, "prod-1", "shop")
          app.press({ kind: "right" }, { kind: "enter" })
          await app.until(
            () => app.state.appView?.app === "shop",
            "shop's history"
          )
          app.type("e")
          await app.until(
            () =>
              top(app.state).name === "settings" &&
              app.state.settingsView?.outcome.kind === "read",
            "shop's settings"
          )
          const onSecrets = () =>
            window(app.state, SIZE.columns, SIZE.rows).some((row) =>
              /❯ secrets /.test(textOf(row))
            )
          for (let step = 0; step < 20 && !onSecrets(); step++)
            app.press({ kind: "down" })
          if (!onSecrets()) throw new Error("no secrets row on the screen")
          app.press({ kind: "enter" })
          app.type("NPM_TOKEN")
          return app.state
        })
      )
    },
  },
]
