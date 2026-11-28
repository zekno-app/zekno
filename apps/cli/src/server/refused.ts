/**
 * A runner's refusal as a session reads it, with every field the report
 * carried (specs/016-build-from-source, contracts/core.md CO10;
 * contracts/cli.md CL7 step 12): beyond `disk` and `docker`, which
 * `RunnerRefused` keeps, `missing` with `pack_missing` (the pieces the runner
 * lacks, and the builds whose image is gone or changed) and `building` with
 * `busy` (the app whose deploy builds, its seconds, limit and phase). A deploy
 * that builds reads them to send what is missing, or to wait for that build
 * (ops/deploy-upload.ts). It is a `RunnerRefused`, so every caller that
 * reads a refusal reads it as before.
 */
import type { RunnerReport } from "@workspace/core"

import { RunnerRefused } from "../cli/errors"

/** What `pack_missing` names: the pieces not staged, and the builds whose kept image is gone or changed. */
export type Missing = NonNullable<RunnerReport["missing"]>

/** What `busy` carries while another deploy builds: its app, seconds, limit and phase. */
export type Building = NonNullable<RunnerReport["building"]>

/** A refusal, with the fields of the report that said it. */
export class Refused extends RunnerRefused {
  readonly missing: Missing | undefined
  readonly building: Building | undefined

  constructor(report: RunnerReport & { reason: string }) {
    super(report.reason, undefined, report.disk, report.docker)
    this.missing = report.missing
    this.building = report.building
  }
}
