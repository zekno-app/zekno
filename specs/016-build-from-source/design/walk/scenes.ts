/** Every scene of the walkthrough, board by board, in the order walkthrough.md gives them: step 1's, then step 1b's. */
import { APP } from "./app"
import { DEPLOY } from "./deploy"
import { FAILED } from "./failed"
import { FIRST_DEPLOY } from "./first-deploy"
import type { Scene } from "./kit"
import { LATER } from "./later"
import { NEW_LINES } from "./newlines"
import { RUNNER } from "./runner"
import { SECRETS } from "./secrets"
import { SECRETS_BOARDS } from "./secrets-boards"
import { SETTINGS } from "./settings"
import { STATUS } from "./status"
import { STOPS } from "./stops"
import { SUMMARY } from "./summary"

export const SCENES: Scene[] = [
  ...FIRST_DEPLOY,
  ...SUMMARY,
  ...STOPS,
  ...RUNNER,
  ...DEPLOY,
  ...FAILED,
  ...SETTINGS,
  ...STATUS,
  ...APP,
  ...NEW_LINES,
  ...SECRETS,
  ...SECRETS_BOARDS,
  ...LATER,
]

/** The scenes of step 1b (T211, T212). */
export const STEP_1B = new Set(
  [...SECRETS, ...SECRETS_BOARDS, ...LATER].map((scene) => scene.name)
)
