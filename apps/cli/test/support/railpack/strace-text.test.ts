/**
 * The pieces of a strace line check R16 reads (strace-text.ts;
 * specs/016-build-from-source, T218), on lines written here in the form
 * strace's manual gives: strings and their escapes, arguments split at
 * their own commas, `-yy` decorations, socket addresses and DNS questions.
 */
import { describe, expect, test } from "bun:test"

import {
  addressesIn,
  closingParen,
  decorated,
  dnsQuestion,
  quotedBytes,
  splitArgs,
  stringArg,
  stringList,
  textOf,
  transportOf,
  unescaped,
} from "./strace-text"

/** A DNS query for `name` of type `code`, as a resolver sends it. */
function query(name: string, code: number): Uint8Array {
  const labels = name
    .split(".")
    .flatMap((label) => [label.length, ...new TextEncoder().encode(label)])
  return new Uint8Array([
    0x12,
    0x34,
    0x01,
    0x00,
    0x00,
    0x01,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    ...labels,
    0,
    0,
    code,
    0,
    1,
  ])
}

/** Bytes as `-x` prints a string holding a byte outside printable ASCII. */
const hex = (bytes: Uint8Array) =>
  [...bytes].map((byte) => `\\x${byte.toString(16).padStart(2, "0")}`).join("")

describe("strings", () => {
  test("C's escapes, octal and \\x are read as the bytes they stand for", () => {
    expect([...unescaped('a\\n\\t\\\\\\"\\0\\177\\x41\\x7')]).toEqual([
      97, 10, 9, 92, 34, 0, 127, 65, 7,
    ])
    expect(textOf(unescaped("/tmp/x y"))).toBe("/tmp/x y")
  })

  test("a quoted argument, and whether -s cut it; anything else is not one", () => {
    expect(stringArg('"/tmp/a\\x3eb"')).toEqual({
      text: "/tmp/a>b",
      cut: false,
    })
    expect(stringArg('"abc"...')).toEqual({ text: "abc", cut: true })
    expect(stringArg("NULL")).toBeUndefined()
    expect(stringArg(undefined)).toBeUndefined()
    expect(quotedBytes('write(3, "a\\x00", 2) "b"').map(textOf)).toEqual([
      "a\0",
      "b",
    ])
  })
})

describe("arguments", () => {
  test("split at their own commas, past strings, brackets and decorations", () => {
    expect(
      splitArgs(
        '3</tmp/a,b>, "x, \\"y\\"", [{iov_base="c,d", iov_len=3}], 0x1 /* 2 vars */'
      )
    ).toEqual([
      "3</tmp/a,b>",
      '"x, \\"y\\""',
      '[{iov_base="c,d", iov_len=3}]',
      "0x1 /* 2 vars */",
    ])
    expect(splitArgs("")).toEqual([])
  })

  test("the closing parenthesis of the call, past ) in strings and decorations", () => {
    const line = 'openat(AT_FDCWD</h(o>, "a)b", O_RDONLY) = 3</h(o/a)b>'
    expect(closingParen(line, "openat(".length)).toBe(line.indexOf(") ="))
    expect(closingParen('read(3, "abc"', "read(".length)).toBe(-1)
    // A socket's two ends are joined by ->, whose > is inside the decoration.
    const sent = 'write(5<UDP:[10.0.0.2:4000->10.0.0.1:53]>, "a)", 2) = 2'
    expect(closingParen(sent, "write(".length)).toBe(sent.indexOf(") ="))
    expect(splitArgs(sent.slice("write(".length, sent.indexOf(") =")))).toEqual(
      ["5<UDP:[10.0.0.2:4000->10.0.0.1:53]>", '"a)"', "2"]
    )
  })

  test("an array of strings, with strace's ... kept", () => {
    expect(stringList('["/bin/sh", "-c", "x"]')).toEqual(["/bin/sh", "-c", "x"])
    expect(stringList('["a", ...]')).toEqual(["a", "..."])
    expect(stringList("0x7ffd")).toBeUndefined()
  })

  test("a descriptor's decoration and the socket it says", () => {
    expect(decorated("3</tmp/x\\x3e>")).toEqual({
      base: "3",
      inside: "/tmp/x>",
    })
    expect(decorated("AT_FDCWD")).toEqual({ base: "AT_FDCWD" })
    expect(decorated('"x"')).toBeUndefined()
    expect(transportOf("5<UDP:[10.0.0.2:4000->10.0.0.1:53]>")).toBe("UDP")
    expect(transportOf("6<TCPv6:[1234]>")).toBe("TCPv6")
    expect(transportOf("7")).toBe("socket")
  })
})

describe("socket addresses", () => {
  test("IPv4, IPv6, a local socket, and any other family by its name", () => {
    expect(
      addressesIn(
        '7, {sa_family=AF_INET, sin_port=htons(443), sin_addr=inet_addr("140.82.121.4")}, 16'
      )
    ).toEqual([{ family: "AF_INET", address: "140.82.121.4:443", port: 443 }])
    expect(
      addressesIn(
        '7, {sa_family=AF_INET6, sin6_port=htons(53), sin6_flowinfo=htonl(0), inet_pton(AF_INET6, "2001:db8::1", &sin6_addr), sin6_scope_id=0}, 28'
      )
    ).toEqual([{ family: "AF_INET6", address: "[2001:db8::1]:53", port: 53 }])
    expect(
      addressesIn(
        '3, {sa_family=AF_UNIX, sun_path="/var/run/nscd/socket"}, 110'
      )
    ).toEqual([{ family: "AF_UNIX", address: "unix:/var/run/nscd/socket" }])
    expect(addressesIn("3, {sa_family=AF_NETLINK, nl_pid=0}, 12")).toEqual([
      { family: "AF_NETLINK", address: "AF_NETLINK" },
    ])
  })
})

describe("DNS questions", () => {
  test("the name and type of a query; an answer, a short packet or a bad label is none", () => {
    expect(dnsQuestion(query("GitHub.com", 1))).toEqual({
      name: "github.com",
      type: "A",
    })
    expect(dnsQuestion(query("mise.jdx.dev", 28))).toEqual({
      name: "mise.jdx.dev",
      type: "AAAA",
    })
    expect(dnsQuestion(query("x.y", 99))).toEqual({
      name: "x.y",
      type: "type 99",
    })
    const answer = query("github.com", 1)
    answer[2] = 0x81
    expect(dnsQuestion(answer)).toBeUndefined()
    expect(dnsQuestion(query("github.com", 1).subarray(0, 20))).toBeUndefined()
    expect(dnsQuestion(query("a b.c", 1))).toBeUndefined()
  })

  test("read back from the escapes -x prints", () => {
    const bytes = query("release-assets.githubusercontent.com", 65)
    expect(dnsQuestion(unescaped(hex(bytes)))).toEqual({
      name: "release-assets.githubusercontent.com",
      type: "HTTPS",
    })
  })
})
