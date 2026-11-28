/** Every scene of the walkthrough, board by board, in the order walkthrough.md gives them. */
import { APP } from "./app"
import { DEPLOY } from "./deploy"
import { FAILED } from "./failed"
import { FIRST_DEPLOY } from "./first-deploy"
import type { Scene } from "./kit"
import { NEW_LINES } from "./newlines"
import { RUNNER } from "./runner"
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
]
