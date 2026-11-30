/**
 * How check L5 reads the build client a killed runner left behind
 * (specs/016-build-from-source, T160; item 27 (a), as L5 settled it on
 * 2026-11-28; contracts/runner.md RB7, "The client's time limit", and
 * RB15). Pure; `test/linux-checks/stopping.test.ts` deploys through the
 * runner in the stand-in and kills it.
 *
 * On a server with `/usr/bin/timeout` the client is
 * `/usr/bin/timeout -k 2 <seconds left> docker buildx build ...`, the list
 * after `docker` the one `src/builder/args.ts` builds, so the limit holds
 * without the runner.
 *
 *   silentFiles(base, token, 300)          // a step that prints nothing for 300 s
 *   timeoutClientOf(cmdline)               // { seconds, list } or undefined
 *   expectedList({ app, key, ..., work })  // args.ts's list for that build
 */
import { builtImageName } from "@workspace/core"

import {
  dockerfileArgs,
  KILL_AFTER_SECONDS,
  TIMEOUT_PROGRAM,
} from "../../../../src/builder/args"
import { file, type PackFile } from "../../code-packs"
import { withKeepRunning } from "./reuse-runner"

const TOKEN = /^[a-z0-9]{8,32}$/

/**
 * A pack whose one step prints nothing for `seconds`: `:` takes the token
 * and says nothing, so no earlier build's cache serves the step.
 */
export function silentFiles(
  base: string,
  token: string,
  seconds: number
): PackFile[] {
  if (!TOKEN.test(token))
    throw new Error(`${JSON.stringify(token)} is not a check's token`)
  if (!Number.isSafeInteger(seconds) || seconds < 1)
    throw new Error("a step sleeps whole seconds")
  return [
    file(
      "Dockerfile",
      withKeepRunning(`FROM ${base}\nRUN : ${token} && sleep ${seconds}\n`)
    ),
  ]
}

export type TimeoutClient = {
  /** The seconds `timeout` was given: what was left of the signed limit. */
  readonly seconds: number
  /** The program after `timeout`'s arguments, as the runner names Docker. */
  readonly docker: string
  /** Its arguments: `buildx build ...`. */
  readonly list: readonly string[]
}

/**
 * The client as RB7 starts it on a server that has `/usr/bin/timeout`:
 * `/usr/bin/timeout -k 2 <seconds> <docker> buildx build ...`, from its
 * arguments; undefined for any other command.
 */
export function timeoutClientOf(
  cmdline: readonly string[]
): TimeoutClient | undefined {
  const [program, kill, after, seconds, docker, ...list] = cmdline
  if (
    program !== TIMEOUT_PROGRAM ||
    kill !== "-k" ||
    after !== String(KILL_AFTER_SECONDS) ||
    seconds === undefined ||
    !/^[1-9][0-9]*$/.test(seconds) ||
    docker === undefined ||
    !/(?:^|\/)docker$/.test(docker) ||
    list[0] !== "buildx" ||
    list[1] !== "build"
  )
    return undefined
  return { seconds: Number(seconds), docker, list }
}

/** The work folder a list names: the folder of its `--metadata-file`. */
export function workOf(list: readonly string[]): string | undefined {
  const at = list.indexOf("--metadata-file")
  const path = at === -1 ? undefined : list[at + 1]
  if (path === undefined || !path.endsWith("/meta.json")) return undefined
  return path.slice(0, -"/meta.json".length)
}

/** The list args.ts builds for the check's Dockerfile build: no variable, no target, not fresh. */
export function expectedList(input: {
  readonly app: string
  readonly key: string
  readonly network: "default" | "none"
  /** The current context's name: `default` in the stand-in. */
  readonly context: string
  /** Whether the stand-in's buildx lists `--policy`. */
  readonly policyReset: boolean
  readonly work: string
}): string[] {
  // The tag names the key core gave the build; this throws for any other.
  builtImageName(input.app, input.key)
  return dockerfileArgs({
    app: input.app,
    build: {
      key: input.key,
      builder: { name: "dockerfile", dockerfile: "Dockerfile", target: null },
      args: [],
      network: input.network,
      fresh: null,
    },
    sequence: 1,
    context: input.context,
    policyReset: input.policyReset,
    work: input.work,
  })
}
