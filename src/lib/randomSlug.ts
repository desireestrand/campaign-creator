import crypto from "crypto";

const ADJECTIVES = [
  "happy", "sunny", "brave", "calm", "clever", "cosy", "eager", "fancy",
  "gentle", "golden", "jolly", "kind", "lively", "lucky", "merry", "mighty",
  "nimble", "proud", "quick", "quiet", "rapid", "shiny", "silly", "smart",
  "snowy", "swift", "tidy", "witty", "zesty", "bold", "bright", "cheery",
  "fresh", "frosty", "keen", "misty", "noble", "plucky", "rosy", "sleek",
];

const NOUNS = [
  "dog", "cat", "otter", "fox", "owl", "panda", "tiger", "whale", "koala",
  "moose", "lynx", "badger", "beaver", "falcon", "heron", "puffin", "seal",
  "squirrel", "hedgehog", "rabbit", "robin", "swan", "turtle", "wolf", "yak",
  "lemur", "orca", "bison", "crane", "gecko", "llama", "magpie", "marten",
  "newt", "pony", "raven", "salmon", "sparrow", "walrus", "zebra",
];

const pick = <T>(list: T[]) => list[crypto.randomInt(list.length)];

export async function randomReadableSlug(
  isTaken: (slug: string) => Promise<boolean>,
): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    const base = `${pick(ADJECTIVES)}-${pick(NOUNS)}`;
    const slug = attempt < 5 ? base : `${base}-${crypto.randomInt(10, 1000)}`;
    if (!(await isTaken(slug))) return slug;
  }
}
