/**
 * The stops whose forms were said with a row's id or a sentence not quite
 * true, approved by the maintainer on 2026-11-30 (specs/016-build-from-source,
 * design/lines.md, "Written on 2026-11-29" part B; "Written on 2026-11-28":
 * G43), each a `BuildStop` with lines.md's example values, for the tests
 * that draw them at a terminal, with no terminal and in the app.
 */
import { BuildStop, type LineOf } from "../../src/shared/build-lines"

/** Each form, with lines.md's example values. */
export const FORM_STOPS: BuildStop[] = (
  [
    { id: "G47", server: "prod-1", to: "rollback" },
    { id: "G47", server: "prod-1", to: "deploy" },
    {
      id: "F4b",
      server: "prod-1",
      part: "buildx",
      version: "0.40.0",
      service: "web",
      secrets: ["NPM_TOKEN"],
    },
    {
      id: "F4b",
      server: "prod-1",
      part: "engine",
      version: "29.12.0",
      service: "web",
      secrets: ["NPM_TOKEN", "SENTRY_AUTH_TOKEN"],
    },
    {
      id: "H20",
      service: "web",
      secrets: ["NPM_TOKEN", "SENTRY_AUTH_TOKEN"],
      line: 1,
      server: "prod-1",
    },
    {
      id: "H20",
      service: "web",
      secrets: ["NPM_TOKEN"],
      line: 1,
      server: "prod-1",
      form: "//",
    },
    {
      id: "H20",
      service: "web",
      secrets: ["NPM_TOKEN"],
      line: 1,
      server: "prod-1",
      form: "json",
    },
    { id: "B15", service: "web", line: 1, server: "prod-1", form: "//" },
    { id: "B15", service: "web", line: 1, server: "prod-1", form: "json" },
    { id: "C1", bytes: 734_000_000, largest: [] },
    { id: "C2", entries: 61_240, largest: [] },
    {
      id: "C11",
      service: "web",
      instruction: "FROM node:${VERSION%.*}",
      line: 1,
      variable: null,
    },
    { id: "C18", service: "web", stage: "release", stages: [] },
    { id: "F1", server: "prod-1", version: undefined },
    {
      id: "G43",
      server: "prod-1",
      deploy: 2,
      found: "before_signing",
      failed: true,
    },
  ] as LineOf<BuildStop["line"]["id"]>[]
).map((line) => new BuildStop(line))
