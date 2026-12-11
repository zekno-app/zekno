/**
 * What settings.test.tsx and settings-set.test.tsx share: the value no
 * output may hold, design.md's settings as the commands print them, and the
 * two ways a command is run, at the stand-in terminal and piped.
 */
import { machine } from "../support/helpers"
import { terminal } from "../support/terminal"

export type Machine = ReturnType<typeof machine>

/** A value a secret holds: it may appear in no output of any settings command (SC-004). */
export const SECRET_VALUE = "zk_secret_value_3d9c"

/** contracts/commands.md, "Piped", for design.md's file. */
export const PIPED = [
  "web\tsource.image\tghcr.io/acme/demo-web:1.4.2",
  "web\tdeploy.start\tbun run start",
  "web\tdeploy.restart\ton-failure",
  "web\tdeploy.memory\t1g",
  "web\tdeploy.cpus\t1",
  "web\tnetworking.port\t3000",
  "web\tvariables.secrets\tDATABASE_URL,SESSION_KEY",
  "web\tvariables.plain.NODE_ENV\tproduction",
  "web\tvolumes.uploads\t/data/uploads",
  "worker\tsource.image\tghcr.io/acme/demo-worker:1.4.2",
  "worker\tdeploy.start\tbun run worker",
  "worker\tdeploy.restart\talways",
  "worker\tvariables.secrets\tDATABASE_URL",
]

/** contracts/commands.md, "--json", for design.md's file. */
export const JSON_LINE =
  '{"zekno":1,"services":{"web":{"source":{"image":"ghcr.io/acme/demo-web:1.4.2"},"deploy":{"start":"bun run start","restart":"on-failure","memory":"1g","cpus":1},"networking":{"port":3000},"variables":{"secrets":["DATABASE_URL","SESSION_KEY"],"plain":{"NODE_ENV":"production"}},"volumes":{"uploads":"/data/uploads"}},"worker":{"source":{"image":"ghcr.io/acme/demo-worker:1.4.2"},"deploy":{"start":"bun run worker","restart":"always"},"variables":{"secrets":["DATABASE_URL"]}}}}'

/** The board's left column, the services' rows: the label column at 16, the values at 26. */
export const ROWS = [
  "",
  "  web",
  "  Source        image     ghcr.io/acme/demo-web:1.4.2",
  "  Deploy        start     bun run start",
  "                restart   on failure",
  "                memory    1g  ! changed, not deployed (was 512m)",
  "                cpus      1",
  "  Networking    port      3000, not published",
  "  Variables     secrets   DATABASE_URL, SESSION_KEY",
  "                plain     NODE_ENV=production",
  "  Volumes       uploads   /data/uploads",
  "",
  "  worker",
  "  Source        image     ghcr.io/acme/demo-worker:1.4.2",
  "  Deploy        start     bun run worker",
  "                restart   always",
  "  Variables     secrets   DATABASE_URL",
]

/** Runs `zekno <args>` at a stand-in terminal and gives the status and the screen, its last empty lines left out. */
export async function atTerminal(m: Machine, ...args: string[]) {
  const t = terminal(100, 40)
  const before = m.deps.ui
  m.deps.ui = t.ui
  try {
    const code = await m.zekno(...args)
    await t.ui.close()
    const screen = t.screen()
    while (screen.at(-1) === "") screen.pop()
    return { code, screen, raw: t.raw() }
  } finally {
    m.deps.ui = before
  }
}

/** The plain run of `zekno <args>`: its status and what it wrote on each stream. */
export async function piped(m: Machine, ...args: string[]) {
  m.out.length = 0
  m.err.length = 0
  const code = await m.zekno(...args)
  return { code, out: [...m.out], err: [...m.err] }
}
