// Boost X, 22 December 2026 edition, posted from @nabilavip.
//
// The entry is four quote posts on X, each answering a different
// @makefunai pool post, every quoted pool post liked from the same
// account. This program is the hand-in envelope only: it reads
// POSTS.json, checks each address is a plain @nabilavip status URL,
// that no id repeats, and that the list is in posting order, then
// copies the file byte for byte to the output directory.
//
// Deterministic: no network, no clock, no randomness, standard
// library only. Two runs print the same lines and leave identical
// output bytes, so the graded list is exactly this repository's.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ACCOUNT = "nabilavip";
const EDITION = "20261222";
// Final hand-in: all four posts are live, so the envelope now requires
// exactly four addresses. The interim one-post list that seeded the
// repository would fail here, which is the point — a partial POSTS.json
// must never reach the grader by accident.
const MIN_POSTS = 4;
const MAX_POSTS = 4;

// https, x.com, handle, "status", digits — nothing else. A query
// string, fragment or look-alike host is rejected: the handed-in
// address should be the one X itself shows for the post.
const STATUS_URL =
  /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/([0-9]+)$/;

type CheckedPost = { url: string; id: bigint };

function fail(reason: string): never {
  throw new Error(`boost-x ${EDITION}: ${reason}`);
}

function parsePosts(raw: string): CheckedPost[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    fail("POSTS.json is not valid JSON");
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    fail("POSTS.json must hold one JSON object");
  }
  const list = (data as { posts?: unknown }).posts;
  if (!Array.isArray(list)) {
    fail('POSTS.json needs a "posts" array');
  }
  if (list.length < MIN_POSTS || list.length > MAX_POSTS) {
    fail(`expected ${MIN_POSTS}-${MAX_POSTS} posts, found ${list.length}`);
  }

  const seen = new Set<string>();
  const seenUrls = new Set<string>();
  const checked: CheckedPost[] = [];
  for (const entry of list) {
    if (typeof entry !== "string") {
      fail("every post entry must be a string URL");
    }
    if (seenUrls.has(entry)) {
      fail(`post URL appears twice: ${entry}`);
    }
    seenUrls.add(entry);
    const match = STATUS_URL.exec(entry);
    if (match === null) {
      fail(`not a plain X status URL: ${entry}`);
    }
    const [, handle, digits] = match;
    if (handle.toLowerCase() !== ACCOUNT) {
      fail(`post belongs to @${handle}, this entry is @${ACCOUNT}`);
    }
    if (seen.has(digits)) {
      fail(`status id ${digits} appears twice`);
    }
    // X ids grow with time, so a correct hand-in list is already in
    // the order the posts went up. A swapped pair means the file was
    // edited by hand afterwards and must be rechecked live.
    const id = BigInt(digits);
    const previous = checked[checked.length - 1];
    if (previous !== undefined && id <= previous.id) {
      fail(`status id ${digits} is not after ${previous.id}: out of order`);
    }
    seen.add(digits);
    checked.push({ url: entry, id });
  }
  return checked;
}

function main(): void {
  const botDir = process.env.MAKEFUN_BOT_DIR ?? "/bot";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
  const posts = parsePosts(raw);

  // Copy original bytes, not a re-serialised version, so output can
  // be diffed against the repository file.
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, "POSTS.json"), raw, "utf8");

  const span =
    posts.length > 1
      ? `, first ${posts[0].id}, last ${posts[posts.length - 1].id}`
      : `, id ${posts[0].id}`;
  console.log(
    `boost-x ${EDITION}: ${posts.length} posts by @${ACCOUNT}, ` +
      `distinct and in posting order${span}`,
  );
  for (const post of posts) {
    console.log(`  ${post.id} ${post.url}`);
  }
}

main();
