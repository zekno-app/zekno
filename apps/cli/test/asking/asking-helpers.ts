/**
 * What the asking tests share: the runner's own version, and two servers and
 * a team that holds them.
 */
import { type Team } from "../../src/cli/context"
import { type Server } from "../../src/profile/profile"
import runnerPackage from "../../../runner/package.json"

/** The version the repository's runner reports, which a stand-in release made from it carries. */
export const OWN = runnerPackage.version

export const PROD: Server = {
  name: "prod",
  serverId: `srv_${"1".repeat(32)}`,
  target: {
    kind: "ssh",
    destination: "deploy@203.0.113.7",
    runnerPath: "~/.local/bin/zekno-runner",
  },
}
export const STAGING: Server = {
  name: "staging",
  serverId: `srv_${"2".repeat(32)}`,
  target: { kind: "local", home: "/tmp/staging" },
}

/** A verified team as far as the list of servers goes: whichServer reads nothing else of it. */
export const teamWith = (servers: Server[]) =>
  ({ profile: { servers } }) as unknown as Team
