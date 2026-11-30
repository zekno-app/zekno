/**
 * What goes into the reducer and what comes out of it: the events it takes
 * (keys, the window's size, and what effects/ reports back), the effects it
 * asks for, and a step, the next state with those effects.
 */
import type {
  DeployHealth,
  DeployOutcome,
  DeployStage,
  HttpsShown,
} from "../../shared/deploy"
import type { BuildLine, LineOf } from "../../shared/build-lines"
import type { BuildFailure } from "../../shared/deploy-build"
import type { AppRow, RunState, SecretRow } from "../../shared/views"
import type { SettingPath } from "../../settings/types"
import type { AppKey } from "../keys"
import type { Notice } from "../../shared/notice"
import type {
  AddStepName,
  AppDeployRow,
  AppDomainRow,
  DeployBlock,
  Linked,
  LogLine,
  RunnerRow,
  SettingsView,
  State,
  TeamView,
} from "./types"

// ---------------------------------------------------------------------------
// Effects: what the reducer asks for. effects/ runs them.

export type Effect =
  | { kind: "exit" }
  | { kind: "create-key"; name: string }
  | { kind: "add-server"; destination: string; name: string }
  | { kind: "open-app"; server: string; app: string }
  /** `app` undefined: the app of the linked folder. */
  /**
   * `shown`: from the settings screen, the SHA-256 of the settings file it
   * showed; a file read with other bytes is then not deployed.
   */
  | { kind: "deploy"; server: string; app?: string; shown?: string }
  /**
   * Go ahead with the deploy that was waiting on a question, with its answer:
   * write zekno.json or not, the missing values were set or skipped, or deploy
   * a linked folder to the app selected instead of its own.
   */
  | {
      kind: "deploy-continue"
      server: string
      app: string
      answer:
        | "write-link"
        | "skip-link"
        | "values-set"
        | "skip-values"
        | "deploy-elsewhere"
        // specs/016-build-from-source (J12): a yes to B24, B26 or H4, kept in agreed.json before the deploy goes on.
        | "build-yes"
    }
  /** `to` undefined: the deploy before the latest. */
  | { kind: "rollback"; server: string; app: string; to?: number }
  | { kind: "logs"; server: string; app: string }
  | { kind: "stop-logs" }
  /**
   * Read again what is running and whether the servers answer, in the
   * background: on every server for Home, on one for the app screen.
   */
  | { kind: "refresh"; server?: string }
  | { kind: "remove-secret"; server: string; app: string; name: string }
  | { kind: "update-runner"; server: string }
  /**
   * Connect to a server on purpose, where SSH needs an answer (`asks`): SSH
   * may ask, on the terminal handed over, and the session is kept for the
   * reads that follow, as the one opened when the app starts.
   */
  | { kind: "connect"; server: string }
  /** `y` to "use it here?": record this folder's zekno.json, signed by the team, as used here, once it is still what was shown. */
  | { kind: "use-link"; server: string; app: string }
  /**
   * Read this folder's settings for an app's settings screen, and mark what
   * changed since this machine's last deploy of it. `deployed`: read that
   * last deploy from the history again too; otherwise the one read before
   * is used. Nothing is asked of the keychain or of a server.
   */
  | { kind: "read-settings"; server: string; app: string; deployed: boolean }
  /**
   * Write one change to the settings file, only while it is still the very
   * bytes whose SHA-256 is `sha256`. `value` is the text as typed; undefined
   * removes the setting. Nothing is deployed.
   */
  | {
      kind: "write-setting"
      server: string
      app: string
      path: SettingPath
      value: string | undefined
      sha256: string
    }

// ---------------------------------------------------------------------------
// Events

export type AppEvent =
  /**
   * `at`: when the key was read (`Date.now()`), so a key read in the moment
   * after a question of the settings screen opened, before it can have been
   * drawn, is not taken as its answer.
   */
  | { type: "key"; key: AppKey; at?: number }
  | { type: "resize"; columns: number; rows: number }
  | { type: "team"; team: TeamView }
  /** First run: the key was created; next is adding a server. */
  | { type: "team-created"; team: TeamView }
  /** A server was added. `code`, its server code, is said on Home only when its panel was not seen. */
  | { type: "server-added"; team: TeamView; notice: Notice; code?: string }
  | {
      type: "app-view"
      server: string
      app: string
      deploys: AppDeployRow[]
      secrets: SecretRow[]
    }
  /** The Domains box of an app's screen, as just read (E7): no rows for an app without a domain. */
  | { type: "app-domains"; server: string; app: string; rows: AppDomainRow[] }
  | { type: "notice"; notice: Notice }
  /**
   * An effect failed with a reason a person can act on. What was waiting for
   * it can be tried again. `from` names the effect when it was adding a
   * server, whose progress then marks where it stopped.
   */
  | { type: "failed"; notice: Notice; from?: "add-server" }
  /** A line a runner or SSH wrote on standard error, already cleaned. */
  | { type: "runner-line"; line: string }
  /**
   * A server answered, or could not be reached and why; and, when it
   * answered, its runner's version. `asks`: it could not be reached because
   * SSH would have had to ask something (`ServerRow.asks`).
   */
  | {
      type: "server-reached"
      server: string
      reachable: boolean
      problem?: string
      asks?: boolean
      runner?: RunnerRow
    }
  /** Adding a server began: its details were found valid. */
  | { type: "add-started"; destination: string; name: string; local: boolean }
  /** A step of adding a server ended. */
  | { type: "add-step"; step: AddStepName; detail?: string; found?: boolean }
  /** The server code, once setup finished. */
  | { type: "add-code"; code: string }
  /** A line the installer, SSH or the runner printed while a server was being added, already cleaned. */
  | { type: "add-line"; line: string }
  /** One server's apps, read again from this machine's history. */
  | { type: "server-apps"; server: string; apps: AppRow[] }
  /**
   * A deploy that builds (specs/016-build-from-source, J1, J4) also gives
   * the panel's `builds` and `sends` rows (B28, D12) and the summary drawn
   * above the panel.
   */
  | {
      type: "deploy-started"
      server: string
      app: string
      at: number
      from?: string
      replaces?: number
      secretNames?: string[]
      buildRows?: readonly { label: string; value: string }[]
      summary?: DeployBlock
    }
  /**
   * `format` and `secretNames`: the message format and the names of the
   * secrets the deploy lists, a secret only the server holds included
   * (specs/014-deploy-v2, research R19 and R20). effects/deploys.ts gives
   * them with every stage; a stage without them keeps what the deploy had.
   */
  | {
      type: "deploy-stage"
      stage: DeployStage
      sequence: number
      secrets: number
      format?: 1 | 2
      secretNames?: string[]
      /** The domains and the health check it signs, when it signs any (specs/015-domains-https, B2, C1). */
      domains?: string[]
      health?: DeployHealth
      /** It signs builds (specs/016-build-from-source, D1): its stage row has the build stage from the first. */
      builds?: true
    }
  /** The runner began to wait for `service` to be healthy (C2), at `at`. Only a deploy with a health check. */
  | { type: "deploy-health"; service: string; at: number }
  /** A new domain during the wait for HTTPS after the start (B4 to B6). Only a start with domains new to the app. */
  | { type: "deploy-https"; shown: HttpsShown }
  /** B1, before anything is signed: a domain new to the app points to the server, at `address`. */
  | { type: "deploy-pointed"; domain: string; address: string }
  /** Docker's lines during the deploy, cleaned, in the order it printed them. */
  | { type: "deploy-progress"; lines: readonly string[] }
  /**
   * A deploy that builds (specs/016-build-from-source, CL7 steps 9, 12 and
   * 13; J2 to J4): the lines said while it runs, in order: the code sent
   * (D2, D3), the wait for another app's build (D19), the builder's latest
   * line (D4, D5, D17), a build reused (D6), and B30, a warning of the
   * summary. The builder's text, already cleaned, comes with Docker's lines
   * too (`deploy-progress`). Only a deploy that builds.
   * `services`: those of its one build, which D4 is said for. `at`: when the
   * lines were handed on.
   */
  | {
      type: "deploy-build"
      lines: readonly BuildLine[]
      services?: readonly string[]
      at?: number
    }
  /**
   * `failure`: a build that failed (J6, J7), only with `build_failed`.
   * `unsent`: stopped by D14 or D20 before its code was all sent
   * (specs/016-build-from-source, J2).
   */
  | {
      type: "deploy-ended"
      outcome: DeployOutcome | "error"
      notice: Notice
      at?: number
      failure?: BuildFailure
      unsent?: true
    }
  /** Before a deploy: names the Compose file `file` expects that have no secret. */
  | {
      type: "missing-values"
      server: string
      app: string
      names: string[]
      file?: string
    }
  /** Before the first deploy of a folder that is not linked. */
  | {
      type: "ask-remember-folder"
      server: string
      app: string
      compose: string
    }
  /** A deploy that builds needs a first-time yes (specs/016-build-from-source, CL5; J12): B24, B26 or H4, in the panel of "Remember this folder?". */
  | {
      type: "ask-build-yes"
      server: string
      app: string
      line: LineOf<"B24" | "B26" | "H4">
      summary?: DeployBlock
    }
  /** `d` in a linked folder with another app selected than the folder's own (`linked`). */
  | {
      type: "ask-deploy-elsewhere"
      server: string
      app: string
      linked: { server: string; app: string }
    }
  /** zekno.json was written: this folder is now linked to that app on that server. */
  | { type: "linked"; linked: Linked }
  /** This folder's zekno.json, signed by the team, was recorded as used here: Home moves to its server and app. */
  | { type: "link-used"; linked: Linked }
  /** The hidden prompt stored a value, or refused one; it is closed either way. */
  | { type: "secret-saved"; notice: Notice }
  | { type: "secret-refused"; notice: Notice }
  /**
   * What is running on one server's apps, and the last deploy of each that
   * it accepted, as its runner said. An app it does not name is unknown.
   */
  | {
      type: "app-states"
      server: string
      states: Record<string, RunState>
      accepted?: Record<string, number>
    }
  /** Every `REFRESH_MS` while the app is open: Home and the app screen read again what is running. */
  | { type: "tick" }
  /** Lines of the logs being followed, cleaned. `fresh`: the first of a new connection, which replace what was there. */
  | { type: "log-lines"; lines: LogLine[]; fresh?: boolean }
  /** The logs stopped coming: the connection dropped, or Docker's log command ended. */
  | { type: "logs-dropped"; problem?: string }
  /** What the settings screen of an app shows, as just read from this folder. */
  | {
      type: "settings-read"
      server: string
      app: string
      outcome: SettingsView["outcome"]
    }
  /** A change from the settings screen was written to the file. Nothing was deployed. */
  | { type: "setting-written"; server: string; app: string }
  /** A change from the settings screen was not written, and why. The file is as it was. */
  | { type: "setting-refused"; server: string; app: string; notice: Notice }

/** One kind of event, for the part of the reducer that handles it. */
export type EventOf<Type extends AppEvent["type"]> = Extract<
  AppEvent,
  { type: Type }
>

/** The next state, and the effects to run. */
export type Step = { state: State; effects: Effect[] }
