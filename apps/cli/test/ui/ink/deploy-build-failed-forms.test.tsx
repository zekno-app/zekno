/**
 * A failed build's forms approved by the maintainer on 2026-11-30
 * (specs/016-build-from-source, design/lines.md, "Written on 2026-11-29"
 * part B: E7, E8, E11, E20; and "Written on 2026-12-01": E7 with B8's
 * whole list, and E11 kept as it wraps), at a terminal 100 columns wide
 * from the stage row on, as the boards draw part E's leads; with no
 * terminal the lead and its line of what to do as one line on standard
 * error (E18, `failedPlain`); in the app the result line (J6,
 * `failedBuild`). The words
 * are pinned in test/shared/build-forms.test.ts; a deploy's `--json` object
 * holds the reason only, never a lead, so it is unchanged.
 */
import { describe, expect, test } from "bun:test"

import { failedBuild } from "../../../src/app/effects/deploy-build"
import { failedPlain } from "../../../src/shared/build-failed-words"
import { lineText } from "../../../src/shared/build-lines"
import type { FailedLead } from "../../../src/shared/deploy-build"
import { FAILED, failedWith, failureOf } from "./deploy-build-frames"

const NONE = { ...FAILED, running: null }

/** Each form, the lines a terminal draws from its lead on, and its one line with no terminal. */
const FORMS: [FailedLead, string[], string][] = [
  [
    { id: "E8", ...NONE },
    [
      "✖ The build of web ran out of memory on prod-1 and was stopped. shop has no deploy running yet.",
      "  Number 7 is used, so the next deploy will be 8.",
      "A build shares prod-1's memory, processor and disk with the apps running there, and one that runs",
      "out of memory can make prod-1 stop other programs. Give prod-1 more memory or swap space, then run",
      "zekno deploy again.",
    ],
    "The build of web ran out of memory on prod-1 and was stopped. shop has no deploy running yet. A build shares prod-1's memory, processor and disk with the apps running there, and one that runs out of memory can make prod-1 stop other programs. Give prod-1 more memory or swap space, then run `zekno deploy` again.",
  ],
  [
    {
      id: "E7",
      ...FAILED,
      path: "certs/server.key",
      kind: "private_key",
      include: [],
    },
    [
      "✖ The build of web failed on prod-1. shop still runs deploy 6.",
      "  Number 7 is used, so the next deploy will be 8.",
      "Its Dockerfile copies certs/server.key, which zekno left out: it looks like a private key. To send",
      "it, run zekno settings set web.include certs/server.key, then run zekno deploy again.",
    ],
    "The build of web failed on prod-1. shop still runs deploy 6. Its Dockerfile copies certs/server.key, which zekno left out: it looks like a private key. To send it, run `zekno settings set web.include certs/server.key`, then run `zekno deploy` again.",
  ],
  [
    // With source.include already holding a path: B8's whole list, the paths there first (approved on 2026-12-01).
    {
      id: "E7",
      ...FAILED,
      path: "certs/server.key",
      kind: "private_key",
      include: ["certs/client.key"],
    },
    [
      "✖ The build of web failed on prod-1. shop still runs deploy 6.",
      "  Number 7 is used, so the next deploy will be 8.",
      "Its Dockerfile copies certs/server.key, which zekno left out: it looks like a private key. To send",
      "it, run zekno settings set web.include certs/client.key,certs/server.key, then run zekno deploy",
      "again.",
    ],
    "The build of web failed on prod-1. shop still runs deploy 6. Its Dockerfile copies certs/server.key, which zekno left out: it looks like a private key. To send it, run `zekno settings set web.include certs/client.key,certs/server.key`, then run `zekno deploy` again.",
  ],
  [
    { id: "E11", ...FAILED, image: "other", host: "amd64" },
    [
      "✖ The image built for web is not for x86-64, the processor of prod-1. shop still runs deploy 6.",
      "  Number 7 is used, so the next deploy will be 8.",
      "Remove --platform from the FROM lines of the Dockerfile, then run zekno deploy again.",
    ],
    "The image built for web is not for x86-64, the processor of prod-1. shop still runs deploy 6. Remove --platform from the FROM lines of the Dockerfile, then run `zekno deploy` again.",
  ],
  [
    { id: "E11", ...FAILED, image: "arm64", host: "other" },
    [
      // The row's lead passes 100 columns with its mark (103), so its last word wraps, as E20's does.
      "✖ The image built for web is for ARM64, which is not the processor of prod-1. shop still runs deploy",
      "   6.",
      "  Number 7 is used, so the next deploy will be 8.",
      "Remove --platform from the FROM lines of the Dockerfile, then run zekno deploy again.",
    ],
    "The image built for web is for ARM64, which is not the processor of prod-1. shop still runs deploy 6. Remove --platform from the FROM lines of the Dockerfile, then run `zekno deploy` again.",
  ],
  [
    { id: "E11", ...FAILED, image: "other", host: "other" },
    [
      "✖ The image built for web is not for the processor of prod-1. shop still runs deploy 6.",
      "  Number 7 is used, so the next deploy will be 8.",
      "Remove --platform from the FROM lines of the Dockerfile, then run zekno deploy again.",
    ],
    "The image built for web is not for the processor of prod-1. shop still runs deploy 6. Remove --platform from the FROM lines of the Dockerfile, then run `zekno deploy` again.",
  ],
  [
    { id: "E20", ...NONE },
    [
      "✖ The build of web named an image built for another app, so it failed. shop has no deploy running",
      "  yet.",
      "  Number 7 is used, so the next deploy will be 8.",
      "One of its base images names an image under zekno.invalid, such as in an ONBUILD line. Start from",
      "other base images, then run zekno deploy again.",
    ],
    "The build of web named an image built for another app, so it failed. shop has no deploy running yet. One of its base images names an image under zekno.invalid, such as in an ONBUILD line. Start from other base images, then run `zekno deploy` again.",
  ],
]

describe("E7, E8, E11 and E20 in their forms of 2026-11-29 and 2026-12-01", () => {
  test.each(FORMS.map(([lead, lines]) => [lead.id, lead, lines] as const))(
    "%s at a terminal: the lead, the number, its line of what to do",
    (_id, lead, lines) => {
      expect(failedWith(failureOf(lead)).slice(1)).toEqual(lines)
    }
  )

  test.each(FORMS.map(([lead, , plain]) => [lead.id, lead, plain] as const))(
    "%s with no terminal: one line, its backticks kept",
    (_id, lead, plain) => {
      expect(failedPlain(lead)).toBe(plain)
    }
  )

  test.each(FORMS.map(([lead]) => [lead.id, lead] as const))(
    "%s in the app: the result line is the lead (J6)",
    (_id, lead) => {
      const failure = failureOf(lead)
      expect(
        failedBuild({ outcome: "build_failed", build: { builds: [], failure } })
      ).toEqual({ text: lineText(lead), failure })
      expect(lineText(lead)).toBe(
        failedPlain(lead).slice(0, lineText(lead).length)
      )
    }
  )
})
