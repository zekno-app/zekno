/**
 * What can interrupt a deploy that builds while it is carried
 * (specs/016-build-from-source, contracts/cli.md CL7 step 12, "The answer"
 * and CL11; FR-045; the edge case "Ctrl-C or a dropped connection during
 * the upload" as changed on 2026-11-27; tasks T133), for deploy-upload.ts:
 *
 * - A connection that drops while a `pack` is sent, or the `builds` before
 *   it: `pack` uses no number, so the session is opened again, at most twice
 *   in the run (`reopen`), its version and the server's identity checked as
 *   at the start (`reopenSession`, CL7 steps 6 and 7). Then `deploy` is sent
 *   again with the same envelope, and only what `pack_missing` names is sent
 *   (D3). Still failing: D14, exit status 1.
 * - A drop during `deploy` itself (`dropped`): D16 during the build, since
 *   the runner goes on with it, exit status 1; else as today, since the
 *   number may have been used.
 * - Ctrl-C at a terminal (`Interrupts`, `takenBy`): during the upload or the
 *   wait, a session being opened again among them, D14 and exit status 1;
 *   during the build, D15, said by the caller, who ends the run as today's
 *   Ctrl-C does (exit status 130) while the build goes on; at any other
 *   time, as today. The build is the build stage: from the first of the
 *   deploy's builds that runs until each ended or one failed (deploy-upload.ts).
 *
 * The deploy runs on a `Link`: the session it began on, or the one opened
 * again, so every request after a drop, `deployAnswer`'s among them, goes to
 * the session that is open.
 */
import { RunnerStatusSchema } from "@workspace/core"

import { reach, type OpDeps } from "../cli/context"
import { CliError } from "../cli/errors"
import {
  ENDED,
  openSession,
  type Session,
  SshUnreachable,
  UNEXPECTED,
} from "../server/session"
import { BuildStop, type LineOf } from "../shared/build-lines"
import type { DeployPlan } from "./deploy"
import { chooseFormat } from "./deploy-format"
import { forgetSent } from "./deploy-history"
import type { Carry } from "./deploy-upload"
import { checkIdentity } from "./status"

/** How many times one run opens the session again after a dropped connection (CL7 step 12). */
export const REOPENINGS = 2

/**
 * What a Ctrl-C became: `stopped`, the deploy ends with D14, its promise
 * rejecting; `going_on`, the build goes on, and the caller says D15 and ends
 * the run as today's Ctrl-C does; `as_today`, nothing of the deploy takes
 * it, and the caller ends the run as today.
 */
export type Interrupted =
  | { readonly kind: "stopped" }
  | { readonly kind: "going_on"; readonly line: LineOf<"D15"> }
  | { readonly kind: "as_today" }

/** Ctrl-C at a terminal: `taken` is called at each one, until the function `listen` gives back is called. */
export type Interrupts = {
  listen(taken: () => Interrupted): () => void
}

/** The time, and a pause of the wait for another app's build. */
export type Clock = { now(): number; sleep(ms: number): Promise<void> }

/** The real time and pauses. */
export const CLOCK: Clock = {
  now: () => Date.now(),
  sleep: (ms) => Bun.sleep(ms),
}

/** The session a deploy runs on now, which `replace` changes once it was opened again; `close` closes those opened again. */
export type Link = {
  readonly session: Session
  replace(next: Session): void
  close(): Promise<void>
}

/** A link that begins on `first`. */
export function linkOf(first: Session): Link {
  let current = first
  const opened: Session[] = []
  const session: Session = {
    get mode() {
      return current.mode
    },
    get runner() {
      return current.runner
    },
    request(command, schema, options) {
      return current.request(command, schema, options)
    },
    close: (graceMs) => current.close(graceMs),
  }
  return {
    session,
    replace(next) {
      opened.push(next)
      current = next
    },
    async close() {
      await Promise.all(opened.map((each) => each.close()))
    },
  }
}

/**
 * Opens the session of a deploy that builds again (CL7 step 12), checked as
 * steps 6 and 7 check it: a runner above this zekno's protocol is C7, below
 * protocol 6 F1 (`chooseFormat`), and a server whose `status` names another
 * server or team is said as at the start. `carried`: the runner version this
 * zekno carries. `signal` stops it at once, while SSH connects or the runner
 * has not answered (`openSession`), and the session it opened later on.
 */
export async function reopenSession(
  deps: Pick<OpDeps, "connect" | "localRunner">,
  plan: Pick<DeployPlan, "team" | "server">,
  carried: string,
  signal?: AbortSignal
): Promise<Session> {
  const { team, server } = plan
  const session = await openSession(reach(deps, server.target), { signal })
  try {
    chooseFormat({
      server: server.name,
      mode: session.mode,
      runner: session.runner,
      carried,
      builds: true,
    })
    checkIdentity(
      team,
      server,
      await session.request("status", RunnerStatusSchema)
    )
    return session
  } catch (error) {
    await session.close()
    throw error
  }
}

/** A connection that ended before the runner answered. */
export const isDrop = (error: unknown): boolean =>
  error instanceof CliError && error.message === ENDED

/** A session that could not be opened again: no connection, or nothing that answers as a runner. */
const isLost = (error: unknown): boolean =>
  isDrop(error) ||
  error instanceof SshUnreachable ||
  (error instanceof CliError && error.message === UNEXPECTED)

/** A stop before the runner used a number: the deploy's `sent` entry leaves the history, and the line ends the run. */
export function stop(
  s: Carry,
  line: ConstructorParameters<typeof BuildStop>[0]
): BuildStop {
  forgetSent(s.c.going, s.c.envelope)
  return new BuildStop(line)
}

/** What ended the upload or the wait, as it is said: no number was used, so the `sent` entry leaves the history first. */
export function forgetting(s: Carry, error: unknown): unknown {
  forgetSent(s.c.going, s.c.envelope)
  return error
}

/**
 * After a connection dropped during the upload: the session opened again,
 * at most `REOPENINGS` times in the run, an attempt that finds no connection
 * counting as one. None left: D14. A check that fails (C7, F1, another
 * server) is said as it is. Ctrl-C stops the opening at once (`s.abort`).
 */
export async function reopen(s: Carry): Promise<void> {
  const again = s.c.going.reopen
  for (;;) {
    if (again === undefined || s.reopenings === REOPENINGS)
      throw stop(s, { id: "D14" })
    s.reopenings++
    let next: Session
    try {
      next = await again(s.abort.signal)
    } catch (error) {
      if (s.stopped) throw stop(s, { id: "D14" })
      if (isLost(error)) continue
      throw forgetting(s, error)
    }
    if (s.stopped) {
      await next.close()
      throw stop(s, { id: "D14" })
    }
    s.link.replace(next)
    return
  }
}

/** What a `deploy` that did not answer ends with: D16 when the connection dropped during the build; else as it came. */
export function dropped(s: Carry, error: unknown): unknown {
  if (s.phase === "building" && isDrop(error))
    return new BuildStop({
      id: "D16",
      server: s.c.going.plan.server.name,
      service: s.service,
      deploy: s.c.info.sequence,
    })
  return error
}

/**
 * What a Ctrl-C at a terminal becomes, by where the deploy is: during the
 * upload or the wait, the session is closed at once, the request in flight,
 * the pause and a session being opened again end, and the deploy ends with
 * D14; during the build, D15 for the caller to say; else as today.
 */
export function takenBy(s: Carry): Interrupted {
  if (s.phase === "uploading" || s.phase === "waiting") {
    s.stopped = true
    s.wake()
    s.abort.abort()
    void s.link.session.close(0)
    return { kind: "stopped" }
  }
  if (s.phase === "building")
    return {
      kind: "going_on",
      line: {
        id: "D15",
        server: s.c.going.plan.server.name,
        service: s.service,
        deploy: s.c.info.sequence,
      },
    }
  return { kind: "as_today" }
}
