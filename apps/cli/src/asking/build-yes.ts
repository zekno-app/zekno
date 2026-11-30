/**
 * The questions before signing a deploy that builds, at a terminal
 * (specs/016-build-from-source, contracts/cli.md CL5, "The questions" and
 * "Kept answers"; FR-015a, FR-015b). Asked after the summary's block and
 * before the SSH session opens, so no session waits on a person:
 *
 * - B24, the first deploy that builds from a folder on this machine, when a
 *   settings file exists (a cloned repository's, say): once for each folder
 *   sent. In a folder with none, the first question's yes counted
 *   (`asking/first-build.ts`; FR-002).
 * - B26, each secret-looking file `source.include` names, once per file, and
 *   `.git` or a path under it once per entry, in its own form (plan item 23).
 * - H4 (step 1b; FR-037f; T202), each build secret, once for each secret,
 *   service, app and server: its line holds the base images of that build
 *   named without a digest, which its block names (H4a), then the images its
 *   stages copy from or mount by tag (H4a (a); S2-1), before H5.
 *
 * A yes adds its entry to `agreed.json`, and only a yes typed here does: no
 * option writes it, `--yes` among them. No, Esc or Ctrl-C leave with
 * `Nothing was done.`, which a run that made something says as
 * `NOTHING_MORE` (B25, B27; `asking/first-deploy.ts`). With no terminal the
 * rule is the operation's (`ops/deploy-build.ts` `checkAgreed`, C19).
 *
 * The block itself is drawn before them (`commands/deploy.ts`
 * `buildSummary`, tasks T141), from the plan's facts. A question is its
 * line's words (pack/words.ts), the question bold first, then what it
 * means, then `(y/N)`; B26 has its own form for `.git` (tasks T152). H4 is
 * asked with its block under it (`secretBlock`; T203): H4a for each base
 * image named without a digest, then H5 dim, which stay once it is
 * answered, as board `BuildSecrets` draws them.
 */
import { Left, NOTHING_DONE } from "../cli/errors"
import { agreedPath, type SecretAsk } from "../ops/deploy-build"
import type { DeployPlan } from "../ops/deploy"
import { agree } from "../profile/agreed"
import { lineText, type BuildLine, type LineOf } from "../shared/build-lines"
import { secretBlock } from "../shared/build-words"
import type { Ui, UnderLine } from "../ui/types"

/** One yes-or-no question by its line, `under` it its block; anything but a yes leaves (B25, B27, H6). */
async function yes(
  ui: Ui,
  line: BuildLine,
  under?: readonly UnderLine[]
): Promise<void> {
  const options = under === undefined ? { leave: true } : { leave: true, under }
  if (!(await ui.confirm(lineText(line), NOTHING_DONE, options)))
    throw new Left()
}

/** H4's line for a build secret no one agreed to give that build (FR-037f), with the images its block names (H4a, H4a (a)). */
export const secretQuestion = (ask: SecretAsk): LineOf<"H4"> => ({
  id: "H4",
  service: ask.service,
  secret: ask.secret,
  images: [...ask.images],
  taken: [...ask.taken],
})

/**
 * Asks B24, B26 and H4 for a deploy that builds, keeping each yes in
 * `agreed.json` under the profile folder `home`. True when a file was agreed
 * to: what is sent changed, so the caller prepares the deploy again and the
 * file is packed. A yes to H4 changes nothing sent. A deploy that builds
 * nothing asks nothing.
 */
export async function askBuildYes(
  ui: Ui,
  home: string,
  plan: Pick<DeployPlan, "server" | "app" | "build">
): Promise<boolean> {
  const { build } = plan
  if (build === undefined) return false
  const server = plan.server.name
  for (const folder of build.folders) {
    await yes(ui, { id: "B24", server })
    agree(home, "folders", folder)
  }
  for (const { folder, entry } of build.unagreed) {
    const path = agreedPath(entry)
    await yes(ui, {
      id: "B26",
      server,
      file: build.file,
      path,
      kind: entry.kind,
    })
    agree(home, "files", { folder, path })
  }
  for (const ask of build.secrets) {
    const line = secretQuestion(ask)
    await yes(ui, line, secretBlock(line).under)
    agree(home, "secrets", {
      server: plan.server.serverId,
      app: plan.app,
      service: ask.service,
      name: ask.secret,
    })
  }
  return build.unagreed.length > 0
}
