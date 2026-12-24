import { keccak_256 } from "@noble/hashes/sha3.js";

/** AgriChain's batch record. The order of the fields is part of the fingerprint. */
export type Batch = { batchId: string; cropName: string; location: string; harvestDate: string; quantity: number; farmerId: string };

/** The fingerprint its contract stores: keccak256 of the record as JSON, as Ethereum does it. */
export function fingerprint({ batchId, cropName, location, harvestDate, quantity, farmerId }: Batch) {
  const bytes = keccak_256(new TextEncoder().encode(JSON.stringify({ batchId, cropName, location, harvestDate, quantity, farmerId })));
  return "0x" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const changedCharacters = (a: string, b: string) => [...a].filter((c, i) => c !== b[i]).length;
