"use client";

import { useState } from "react";
import { changedCharacters, fingerprint, type Batch } from "@/lib/demos/tamper";

const ORIGINAL: Batch = { batchId: "BATCH-0142", cropName: "Tomato", location: "Nashik", harvestDate: "2025-10-04", quantity: 500, farmerId: "FARMER-17" };
const STORED = fingerprint(ORIGINAL);

export default function Tamper() {
  const [batch, setBatch] = useState(ORIGINAL);
  const change = (part: Partial<Batch>) => setBatch((now) => ({ ...now, ...part }));
  const now = fingerprint(batch);
  const same = now === STORED;

  return (
    <section className="demo light" id="demo">
      <div className="demo-words">
        <h2>Change one thing. Get caught.</h2>
        <p>AgriChain works out a fingerprint of a batch’s record. The plan is to keep it on a blockchain, where nobody can change it unnoticed. Edit the record below and compare. The calculation is the one AgriChain does; the batch is an example.</p>
        <p className="demo-verdict" data-warn={!same || undefined} role="status">
          {same
            ? <><strong>The fingerprints match.</strong> Nobody has touched this record.</>
            : <><strong>They do not match.</strong> {changedCharacters(STORED, now)} of 64 characters are different.</>}
        </p>
      </div>
      <div className="demo-panel">
        <div className="demo-fields">
          <label>Crop<input value={batch.cropName} maxLength={40} onChange={(e) => change({ cropName: e.target.value })} /></label>
          <label>Quantity, in kg<input type="number" min={0} max={100000} value={batch.quantity} onChange={(e) => change({ quantity: Number(e.target.value) })} /></label>
          <label>Farm<input value={batch.location} maxLength={60} onChange={(e) => change({ location: e.target.value })} /></label>
          <label>Harvested<input type="date" value={batch.harvestDate} onChange={(e) => change({ harvestDate: e.target.value })} /></label>
        </div>
        <dl className="demo-prints">
          <dt>Fingerprint of the original</dt>
          <dd>{STORED}</dd>
          <dt>Fingerprint of this record</dt>
          <dd>{[...now].map((c, i) => (c === STORED[i] ? c : <mark key={i}>{c}</mark>))}</dd>
        </dl>
        <button type="button" className="btn" disabled={same} onClick={() => setBatch(ORIGINAL)}>Put it back</button>
      </div>
    </section>
  );
}
