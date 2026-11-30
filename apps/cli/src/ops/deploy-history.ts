/**
 * This machine's history of a deploy as it is sent (specs/014-deploy-v2,
 * contracts/cli.md CL8; specs/016-build-from-source, CL7 step 12): the entry
 * `sent` before it leaves, its answer in place of that entry, and, for a
 * deploy that builds, the entry taken out again when the deploy ends before
 * the runner used a number (D14, D20, E15, G43, G44). Split from
 * deploy-send.ts, which keeps the signing and the answer. The history is
 * always read again first: another terminal of this machine may have written
 * it meanwhile.
 */
import type { Envelope } from "@workspace/core"

import type { History } from "../profile/profile"
import { sameEnvelope } from "../shared/history"
import type { DeployPlan } from "./deploy"

/** What the history of a deploy is read with: its plan, and the copy read once `status` answered. */
type Kept = {
  plan: Pick<DeployPlan, "team" | "server" | "app">
  history: History
}

/**
 * The history as it is on disk now, or the copy read once `status` answered
 * when it cannot be read again. Another terminal of this machine may have
 * written since: a deploy it recorded, or the entry of a refused deploy it
 * took out (deploy-answer.ts), which that copy does not know of.
 */
export function historyNow(going: Kept): History {
  const { team, server, app } = going.plan
  try {
    return team.store.history(server.serverId, app)
  } catch {
    return going.history
  }
}

/**
 * CL8: the history with this deploy's entry `sent`, saved before it leaves:
 * once signed, it may run, whatever comes back. The history is read again
 * right before, in either format, so a deploy another terminal recorded
 * while this one listed and signed is kept (security review S4). Gives the
 * entry's time.
 */
export function recordSent(going: Kept, envelope: Envelope): string {
  const { team, server, app } = going.plan
  const at = new Date().toISOString()
  team.store.saveHistory(server.serverId, app, [
    ...historyNow(going),
    { envelope, at, outcome: "sent" },
  ])
  return at
}

/**
 * The history with a deploy's answer in place of its `sent` entry, as the
 * history is on disk now (`historyNow`), in either format: the `sent` entry
 * read again, never the copy from before signing, so what another terminal
 * wrote meanwhile stays.
 */
export function answered(going: Kept, entry: History[number]): History {
  const now = historyNow(going)
  const index = now.findIndex((kept) =>
    sameEnvelope(kept.envelope, entry.envelope)
  )
  if (index === -1) return [...now, entry]
  return now.map((kept, at) => (at === index ? entry : kept))
}

/**
 * Takes a deploy's `sent` entry out of the history as it is on disk now,
 * keeping every entry another call wrote since: the deploy ended before the
 * runner used a number, so nothing of it ran (specs/016-build-from-source,
 * CL7 step 12; as `forget` does for a refusal, deploy-answer.ts). A history
 * that cannot be read or written again is left as it is: what ended the
 * deploy is still said.
 */
export function forgetSent(going: Kept, envelope: Envelope): void {
  const { team, server, app } = going.plan
  try {
    const history = team.store.history(server.serverId, app)
    const kept = history.filter(
      (entry) => !sameEnvelope(entry.envelope, envelope)
    )
    if (kept.length !== history.length)
      team.store.saveHistory(server.serverId, app, kept)
  } catch {
    // Left as it is.
  }
}
