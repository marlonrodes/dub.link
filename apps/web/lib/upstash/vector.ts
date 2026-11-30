import { Index } from "@upstash/vector";

let vectorIndex: Index | undefined;

export function getVectorIndex() {
  return (vectorIndex ??= new Index({
    url: process.env.UPSTASH_VECTOR_REST_URL ?? "",
    token: process.env.UPSTASH_VECTOR_REST_TOKEN ?? "",
  }));
}
