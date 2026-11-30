/**
 * The blocks the first question draws (specs/016-build-from-source,
 * contracts/cli.md CL6; lines.md A2 and A5), moved here from
 * `asking/first-build.ts` by subject: what the folder would send, as B1 to
 * B5 say it with `your server` for the server's name, and the proposed
 * `.dockerignore` in a dim box with A5a under it. Both are drawn as `zekno
 * add` draws its summary (`Ui.buildSummary`, choice A-a (a)).
 */
import { factsOf } from "../pack/facts"
import { limitsOf } from "../pack/limits"
import type { Proposal } from "../pack/propose"
import type { Walk } from "../pack/walk"
import { A5, A5a, YOUR_SERVER } from "../pack/words"
import { sanitize } from "../server/sanitize"
import { lineText } from "../shared/build-lines"
import { folderBlock } from "../shared/build-summary"
import type { BuildSummaryBlock } from "../ui/types"

/** A2's block: B1 to B5's title and rows for the folder, `your server` in place of the server's name (pass 1, with the proposal). */
export function sendsBlock(walk: Walk): BuildSummaryBlock {
  const facts = factsOf({
    server: YOUR_SERVER,
    app: "",
    file: "",
    folders: [{ root: walk.root, above: null, walk, limits: limitsOf(walk) }],
    builds: [],
    port: [],
    uncommitted: false,
    fresh: false,
    history: undefined,
    kept: new Map(),
  })
  return folderBlock(facts.folders[0]!)
}

/** A5's block: the proposed `.dockerignore`'s title, its lines in a box with A6 first, and A5a for each line dropped, all read from files, so cleaned. */
export function ignoreBlock(proposal: Proposal): BuildSummaryBlock {
  const note = (path: string) => A5a({ id: "A5a", path: sanitize(path) })
  return {
    title: A5.text,
    detail: A5.detail,
    rows: [],
    box: [lineText(proposal.first), ...proposal.lines.map(sanitize)],
    notes: proposal.dropped.map(({ path }) => note(path)),
  }
}
