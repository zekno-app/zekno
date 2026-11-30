// Step 2's web app (T217), built by Railpack with no Dockerfile: Node's own
// http module on 8080, no dependency, so its lockfile lists none. As the
// Dockerfile proofs' app does, it writes the time to /data/ticks every
// second, so a proof sees that it keeps running.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, run by Node in the built image */
const { appendFile, mkdirSync } = require("node:fs")
const { createServer } = require("node:http")

try {
  mkdirSync("/data", { recursive: true })
  setInterval(() => {
    appendFile("/data/ticks", `${Math.floor(Date.now() / 1000)}\n`, () => {})
  }, 1000)
} catch {
  // An image that may not write /data still answers.
}

createServer((request, response) => {
  response.writeHead(200, { "content-type": "text/plain" })
  response.end("node-railpack\n")
}).listen(8080)
