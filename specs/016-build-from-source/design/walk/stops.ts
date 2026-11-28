/**
 * The scenes of the boards `BuildStops` and `BuildSettingsFaults`: the
 * stops before signing, and the faults of a settings file that builds, at
 * a terminal and with no terminal. C7's long path, C19's `.git` form and
 * C21a to C21c are BuildNewLines'.
 */
import {
  chmodSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
  mkdtempSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { SHOP_DOCKERFILE } from "../../../../apps/cli/test/screens/scene/build"
import {
  SHOP_APP_FILE,
  SHOP_VALUES,
} from "../../../../apps/cli/test/screens/scene/files"
import { withServer } from "../../../../apps/cli/test/screens/scene/server"
import {
  editSettings,
  plain,
  PRIVATE_KEY,
  shopAtSix,
  terminal,
  type Drawn,
  type Scene,
  type World,
  SHOP_FOLDER,
} from "./kit"

const HOW =
  "`run` of the CLI at the stand-in terminal, 100 columns, in shop's folder (scene/build.ts), linked to shop on prod-1; shop runs deploy 6"
const PLAIN =
  "`run` of the CLI with no terminal, in shop's folder, linked to shop on prod-1; shop runs deploy 6"

/** The Dockerfile with `lines` after its `ARG API_URL` line. */
const dockerfile = (world: World, lines: string, base = SHOP_DOCKERFILE) =>
  writeFileSync(
    join(world.project, "Dockerfile"),
    base.replace("ARG API_URL\n", `ARG API_URL\n${lines}`)
  )

/** Plain variables for web, by name. */
const plainVars = (world: World, vars: Record<string, string>) =>
  editSettings(world, (settings) => {
    Object.assign(settings.services.web!.variables!.plain as object, vars)
  })

/** A stop at a terminal (`plainToo` false) or with no terminal, after `arrange`. */
function stop(
  name: string,
  board: string,
  panel: number,
  how: string,
  arrange: (world: World) => void | Promise<void>,
  at: "terminal" | "plain" = "terminal",
  args = ["deploy"]
): Scene {
  return {
    name,
    board,
    panel,
    how: `${at === "terminal" ? HOW : PLAIN}; ${how}.`,
    draw: async (): Promise<Drawn> => {
      const world = await shopAtSix()
      await arrange(world)
      return at === "terminal"
        ? terminal(world, args, 1)
        : plain(world, args, 1)
    },
  }
}

const S = "BuildStops"
const F = "BuildSettingsFaults"

/** C1's folder: no .dockerignore, node_modules 612 MB and .next 98 MB, each one sparse file. */
function tooLarge(world: World): void {
  rmSync(join(world.project, ".dockerignore"))
  for (const [folder, bytes] of [
    ["node_modules", 612_000_000],
    [".next", 98_000_000],
  ] as const) {
    const file = join(world.project, folder, "big")
    writeFileSync(file, "")
    truncateSync(file, bytes)
  }
}

/** Nine services, each built with a Dockerfile of its own. */
function nineBuilds(world: World): void {
  editSettings(world, (settings) => {
    settings.services = {}
    for (let n = 1; n <= 9; n++) {
      writeFileSync(
        join(world.project, `s${n}.Dockerfile`),
        "FROM node:22-slim\n"
      )
      settings.services[`s${n}`] = {
        build: { builder: "dockerfile", dockerfile: `s${n}.Dockerfile` },
      }
    }
  })
}

/** certs/server.key, a private key, named in web's source.include. */
function namedKey(world: World): void {
  mkdirSync(join(world.project, "certs"), { recursive: true })
  writeFileSync(join(world.project, "certs", "server.key"), PRIVATE_KEY)
  editSettings(world, (settings) => {
    settings.services.web!.source = { include: ["certs/server.key"] }
  })
}

export const STOPS: Scene[] = [
  stop(
    "stop-too-large",
    S,
    1,
    "no .dockerignore, node_modules 612 MB and .next 98 MB (sparse files)",
    tooLarge
  ),
  stop("stop-too-large-plain", S, 2, "as `stop-too-large`", tooLarge, "plain"),
  stop(
    "stop-unreadable",
    S,
    1,
    "public/video.mp4 that zekno cannot read (mode 000)",
    (world) => {
      writeFileSync(join(world.project, "public", "video.mp4"), "x")
      chmodSync(join(world.project, "public", "video.mp4"), 0o000)
    }
  ),
  stop(
    "stop-control-character",
    S,
    1,
    "a file `src/caf\\u0001.txt`, its name holding a control character",
    (world) => writeFileSync(join(world.project, "src", "caf\u0001.txt"), "x")
  ),
  {
    name: "stop-compose-builds",
    board: S,
    panel: 3,
    how: "`run` of the CLI at the stand-in terminal, in shop's folder with a compose.yaml written by hand whose web asks Docker to build, linked to shop on prod-1.",
    draw: async () => {
      const world = await withServer(
        "services:\n  web:\n    build: .\n",
        SHOP_FOLDER
      )
      await world.zekno("link", "--app", "shop", "--server", "prod-1")
      return terminal(world, ["deploy"], 1)
    },
  },
  {
    name: "stop-compose-reserved",
    board: S,
    panel: 3,
    how: "`run` of the CLI at the stand-in terminal, in shop's folder with a compose.yaml written by hand whose web runs `zekno.invalid/shop:1`, linked to shop on prod-1.",
    draw: async () => {
      const world = await withServer(
        "services:\n  web:\n    image: zekno.invalid/shop:1\n",
        SHOP_FOLDER
      )
      await world.zekno("link", "--app", "shop", "--server", "prod-1")
      return terminal(world, ["deploy"], 1)
    },
  },
  stop(
    "stop-reserved-base",
    S,
    3,
    "the Dockerfile starts `FROM zekno.invalid/blog`",
    (world) =>
      writeFileSync(
        join(world.project, "Dockerfile"),
        SHOP_DOCKERFILE.replace("FROM node:22-slim", "FROM zekno.invalid/blog")
      )
  ),
  stop(
    "stop-reserved-base-plain",
    S,
    4,
    "the Dockerfile starts `FROM zekno.invalid/blog`",
    (world) =>
      writeFileSync(
        join(world.project, "Dockerfile"),
        SHOP_DOCKERFILE.replace("FROM node:22-slim", "FROM zekno.invalid/blog")
      ),
    "plain"
  ),
  stop(
    "stop-unresolved-image",
    S,
    3,
    "the Dockerfile starts `ARG BASE` then `FROM ${BASE}`",
    (world) =>
      writeFileSync(
        join(world.project, "Dockerfile"),
        SHOP_DOCKERFILE.replace("FROM node:22-slim", "ARG BASE\nFROM ${BASE}")
      )
  ),
  stop(
    "stop-add-no-checksum",
    S,
    3,
    "the Dockerfile's line 12 `ADD https://example.com/tool.tar.gz /tmp/`",
    (world) =>
      writeFileSync(
        join(world.project, "Dockerfile"),
        `${SHOP_DOCKERFILE}# tools\nADD https://example.com/tool.tar.gz /tmp/\n`
      )
  ),
  stop(
    "stop-add-private",
    S,
    3,
    "the Dockerfile's line 12 `ADD http://10.0.0.5/setup.sh /tmp/`",
    (world) =>
      writeFileSync(
        join(world.project, "Dockerfile"),
        `${SHOP_DOCKERFILE}# tools\nADD http://10.0.0.5/setup.sh /tmp/\n`
      )
  ),
  stop(
    "stop-too-many-variables",
    S,
    5,
    "the Dockerfile declares ARG V1 to V32 too, and web sets each",
    (world) => {
      const names = Array.from({ length: 32 }, (_, n) => `V${n + 1}`)
      dockerfile(world, names.map((name) => `ARG ${name}\n`).join(""))
      plainVars(world, Object.fromEntries(names.map((name) => [name, "1"])))
    }
  ),
  stop(
    "stop-too-many-variables-plain",
    S,
    6,
    "as `stop-too-many-variables`",
    (world) => {
      const names = Array.from({ length: 32 }, (_, n) => `V${n + 1}`)
      dockerfile(world, names.map((name) => `ARG ${name}\n`).join(""))
      plainVars(world, Object.fromEntries(names.map((name) => [name, "1"])))
    },
    "plain"
  ),
  stop("stop-value-too-long", S, 5, "API_URL set to 5,120 bytes", (world) =>
    editSettings(world, (settings) => {
      for (const service of Object.values(settings.services))
        (service.variables!.plain as Record<string, string>).API_URL =
          `https://${"a".repeat(5112)}`
    })
  ),
  stop(
    "stop-variables-too-large",
    S,
    5,
    "the Dockerfile declares ARG V1 to V20 too, and web sets each to 3,584 bytes",
    (world) => {
      const names = Array.from({ length: 20 }, (_, n) => `V${n + 1}`)
      dockerfile(world, names.map((name) => `ARG ${name}\n`).join(""))
      plainVars(
        world,
        Object.fromEntries(names.map((name) => [name, "v".repeat(3584)]))
      )
    }
  ),
  stop(
    "stop-nine-builds",
    S,
    5,
    "nine services, s1 to s9, each built with a Dockerfile of its own",
    nineBuilds
  ),
  stop(
    "stop-no-stage",
    S,
    7,
    "web's build.stage `release`, and the Dockerfile's stages deps, build and runner",
    (world) => {
      writeFileSync(
        join(world.project, "Dockerfile"),
        "FROM node:22-slim AS deps\nFROM deps AS build\nFROM node:22-slim AS runner\n"
      )
      editSettings(world, (settings) => {
        settings.services.web!.build!.stage = "release"
      })
    }
  ),
  stop(
    "stop-no-dockerfile",
    S,
    7,
    "web's build.dockerfile `Dockerfile.prod`, which is not there",
    (world) =>
      editSettings(world, (settings) => {
        settings.services.web!.build!.dockerfile = "Dockerfile.prod"
      })
  ),
  {
    name: "stop-fresh-nothing-built",
    board: S,
    panel: 7,
    how: "`run` of the CLI at the stand-in terminal, in shop's folder whose zekno.app.json runs images only (scene/files.ts), its two secrets set, linked to shop on prod-1; `zekno deploy --fresh`.",
    draw: async () => {
      const world = await withServer(null, SHOP_FOLDER)
      writeFileSync(join(world.project, "zekno.app.json"), SHOP_APP_FILE)
      for (const [name, value] of Object.entries(SHOP_VALUES)) {
        world.m.typing(value)
        await world.zekno(
          "secret",
          "set",
          name,
          "--app",
          "shop",
          "--server",
          "prod-1"
        )
      }
      await world.zekno("link", "--app", "shop", "--server", "prod-1")
      return terminal(world, ["deploy", "--fresh"], 1)
    },
  },
  stop(
    "stop-named-key-plain",
    S,
    8,
    "certs/server.key, a private key, named in web's source.include, and no yes on this machine",
    namedKey,
    "plain"
  ),
  stop(
    "fault-root-above",
    F,
    1,
    "web's source.root `../..`, and no git repository zekno can follow",
    (world) =>
      editSettings(world, (settings) => {
        settings.services.web!.source = { root: "../.." }
      })
  ),
  stop(
    "fault-root-link",
    F,
    1,
    "web's source.root `shared`, a link to a folder outside",
    (world) => {
      symlinkSync(
        mkdtempSync(join(tmpdir(), "outside-")),
        join(world.project, "shared")
      )
      editSettings(world, (settings) => {
        settings.services.web!.source = { root: "shared" }
      })
    }
  ),
  stop(
    "fault-dockerfile-outside",
    F,
    1,
    "web's build.dockerfile `../Dockerfile`",
    (world) =>
      editSettings(world, (settings) => {
        settings.services.web!.build!.dockerfile = "../Dockerfile"
      })
  ),
  stop(
    "fault-image-and-build",
    F,
    1,
    "web has source.image as well as its build",
    (world) =>
      editSettings(world, (settings) => {
        settings.services.web!.source = {
          image: "ghcr.io/example/shop-web:1.4.2",
        }
      })
  ),
  stop(
    "fault-neither",
    F,
    4,
    "web has neither source.image nor a build",
    (world) =>
      editSettings(world, (settings) => {
        delete settings.services.web!.build
      })
  ),
  stop(
    "fault-neither-plain",
    F,
    4,
    "web has neither source.image nor a build",
    (world) =>
      editSettings(world, (settings) => {
        delete settings.services.web!.build
      }),
    "plain"
  ),
  stop("fault-timeout", F, 1, "web's build.timeout 9000", (world) =>
    editSettings(world, (settings) => {
      settings.services.web!.build!.timeout = 9000
    })
  ),
  stop("fault-network", F, 1, "web's build.network `wifi`", (world) =>
    editSettings(world, (settings) => {
      settings.services.web!.build!.network = "wifi"
    })
  ),
  stop(
    "fault-reserved-image",
    F,
    1,
    "worker runs the image `zekno.invalid/shop:1` in place of its build",
    (world) =>
      editSettings(world, (settings) => {
        delete settings.services.worker!.build
        settings.services.worker!.source = { image: "zekno.invalid/shop:1" }
      })
  ),
  stop("fault-railpack", F, 6, "web's build.builder `railpack`", (world) =>
    editSettings(world, (settings) => {
      settings.services.web!.build!.builder = "railpack"
    })
  ),
  stop(
    "fault-railpack-plain",
    F,
    6,
    "web's build.builder `railpack`",
    (world) =>
      editSettings(world, (settings) => {
        settings.services.web!.build!.builder = "railpack"
      }),
    "plain"
  ),
]
