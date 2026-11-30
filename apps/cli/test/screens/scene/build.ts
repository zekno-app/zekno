/**
 * shop built from source (specs/016-build-from-source, design/lines.md,
 * "Example values"): the folder `shop` with its Dockerfile at its top
 * (`FROM node:22-slim`, `ARG API_URL`, `EXPOSE 3000`, `RUN npm ci` on line
 * 9), 1,204 files and 18 MB sent (src 9 MB, public 6 MB, prisma 1 MB),
 * node_modules and .next left out by its .dockerignore, and .git,
 * zekno.app.json, zekno.json, .env and .env.local left out by zekno's own
 * rules. web and worker are built from that one Dockerfile; web on port
 * 3000. The server's Docker is the
 * runner's stand-in, which builds, scripted as prod-1's: Docker Engine
 * 29.8.2 on x86-64, with 4 GB of memory.
 */
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { tempDir } from "../../../../runner/test/support/helpers"
import { showsStart } from "../../support/terminal"
import type { Row } from "../format"
import { atTerminal } from "./command"
import { SHOP_VALUES } from "./files"
import { EXAMPLE, withServer, type World } from "./server"

/** shop's Dockerfile: `RUN npm ci` on line 9. */
export const SHOP_DOCKERFILE = `FROM node:22-slim
WORKDIR /app
ARG API_URL
EXPOSE 3000
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY src ./src
COPY public ./public
RUN npm ci
CMD ["npm", "start"]
`

/** The plain variables both services are given: the build reads API_URL, which the Dockerfile declares. */
const PLAIN = {
  API_URL: "https://api.shop.example.com",
  NODE_ENV: "production",
}

/** shop's settings: web on port 3000 and the worker, one build with Dockerfile. */
export const SHOP_BUILT = `${JSON.stringify(
  {
    zekno: 1,
    services: {
      web: {
        build: { builder: "dockerfile", dockerfile: "Dockerfile" },
        networking: { port: 3000 },
        variables: { secrets: ["DATABASE_URL", "SESSION_KEY"], plain: PLAIN },
      },
      worker: {
        build: { builder: "dockerfile", dockerfile: "Dockerfile" },
        deploy: { start: "bun run worker" },
        variables: { secrets: ["DATABASE_URL"], plain: PLAIN },
      },
    },
  },
  null,
  2
)}\n`

/**
 * What each folder holds: how many files, each of how many bytes. A size is
 * counted as the pack holds it, a header of 512 bytes and the file in
 * blocks of 512, so src is 9 MB with the file that holds the version.
 */
const SENT = [
  { folder: "src", files: 899, bytes: 9216 },
  { folder: "public", files: 246, bytes: 24_064 },
  { folder: "prisma", files: 51, bytes: 18_944 },
]

/** shop's .dockerignore, at a deploy from its settings file. */
export const SHOP_IGNORE = "node_modules\n.next\n"

/**
 * The files at the folder's top: with .dockerignore, 1,204 files and 18 MB
 * sent. zekno.app.json and the zekno.json `link` writes are zekno's own,
 * left out, so next.config.js and tsconfig.json keep the count.
 */
const TOP = {
  Dockerfile: SHOP_DOCKERFILE,
  ".gitignore": ".next\n",
  "next.config.js": "module.exports = {}\n",
  "tsconfig.json": '{ "compilerOptions": { "strict": true } }\n',
  "package.json": '{ "name": "shop", "private": true }\n',
  "package-lock.json": `${"0".repeat(2_179_999)}\n`,
  ".env": "NODE_ENV=development\n",
  ".env.local": "API_URL=http://localhost:4000\n",
  // A repository zekno cannot follow, so no line on changes not committed (git/find.ts).
  ".git/commondir": "elsewhere\n",
  "node_modules/next/package.json": '{ "name": "next" }\n',
  ".next/BUILD_ID": "development\n",
}

function write(folder: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), text)
  }
}

/**
 * Writes shop's code into its folder, `version` in one file of src, so each
 * version builds again; with its .dockerignore unless `ignore` is false.
 */
export function shopCode(world: World, version = 1, ignore = true): void {
  write(world.project, ignore ? { ...TOP, ".dockerignore": SHOP_IGNORE } : TOP)
  for (const { folder, files, bytes } of SENT) {
    mkdirSync(join(world.project, folder), { recursive: true })
    for (let at = 0; at < files; at++)
      writeFileSync(
        join(world.project, folder, `part-${String(at).padStart(4, "0")}.txt`),
        "x".repeat(bytes)
      )
  }
  writeFileSync(join(world.project, "src", "version.txt"), `${version}\n`)
}

/**
 * Tells the runner's stand-in for Docker to say what prod-1's Docker says:
 * Docker Engine 29.8.2 on x86-64, 4 GB of memory, and its root in a
 * temporary folder, whose free disk a build's floor is measured on.
 */
export function asProdOne(world: World): void {
  world.m.docker.script({
    docker: {
      engine: "29.8.2",
      arch: "amd64",
      memTotal: 4_000_000_000,
      dockerRootDir: tempDir("docker-root"),
    },
  })
}

/**
 * A world with prod-1 added whose Docker builds, shop's code and settings
 * in its folder, its two secrets set and the folder linked: as before a
 * first deploy of shop built from source. The folder is `folder` when given,
 * as `exampleWorld` takes it.
 */
export async function builtShop(folder?: string): Promise<World> {
  const world = await withServer(null, folder)
  asProdOne(world)
  shopCode(world)
  writeFileSync(join(world.project, "zekno.app.json"), SHOP_BUILT)
  const on = ["--app", EXAMPLE.app, "--server", EXAMPLE.server]
  for (const [name, value] of Object.entries(SHOP_VALUES)) {
    world.m.typing(value)
    await world.zekno("secret", "set", name, ...on)
  }
  await world.zekno("link", ...on)
  return world
}

/** B24's question, which the first deploy that builds from the folder asks at a terminal. */
export const B24_START = `? Send this folder to ${EXAMPLE.server} and build it there?`

/**
 * shop's first deploy at a terminal, answered yes at B24, so later deploys
 * from the folder ask nothing. Gives the rows it drew.
 */
export async function firstDeploy(world: World): Promise<Row[]> {
  return atTerminal(world, ["deploy"], async (t) => {
    await showsStart(t, B24_START, 60_000)
    t.keys("y")
  })
}
