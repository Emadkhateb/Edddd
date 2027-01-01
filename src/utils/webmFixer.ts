/**
 * Pure TypeScript EBML/WebM remuxer that repairs MediaRecorder WebM blobs so
 * Android Gallery, Google Photos, Chrome, VLC, and messaging apps display the
 * exact duration and support instant forward/backward scrubbing without reset.
 *
 * Writes:
 *  - Known exact 8-byte Segment data size (replaces Chromium's unknown marker)
 *  - Fixed-size SeekHead pointing to Info, Tracks, and Cues (exact byte offsets)
 *  - Info with exact Duration (float64 BE scaled to TimecodeScale)
 *  - Fast-start Cues seeking index placed BEFORE Clusters (equivalent to -cues_to_front 1)
 */

interface VintResult {
  value: number;
  length: number;
  unknown: boolean;
}

interface ParsedCluster {
  timestamp: number;
  keyframeOffsetInCluster: number | null;
  hasVideoKeyframe: boolean;
  /** Raw bytes of the cluster WITH a known exact EBML size header. */
  raw: Uint8Array;
}

function readEbmlVint(bytes: Uint8Array, pos: number, maskFlag: boolean): VintResult | null {
  if (pos >= bytes.length) return null;
  const first = bytes[pos];
  if (first === 0) return null;
  let mask = 0x80;
  let length = 1;
  while (length <= 8 && (first & mask) === 0) {
    mask >>= 1;
    length++;
  }
  if (length > 8 || pos + length > bytes.length) return null;
  let value = maskFlag ? first & (mask - 1) : first;
  for (let i = 1; i < length; i++) {
    value = value * 256 + bytes[pos + i];
  }
  const unknown =
    maskFlag &&
    ((length === 1 && value === 0x7f) ||
      (length === 2 && value === 0x3fff) ||
      (length === 3 && value === 0x1fffff) ||
      (length === 4 && value === 0x0fffffff) ||
      (length === 8 &&
        bytes[pos] === 0x01 &&
        bytes[pos + 1] === 0xff &&
        bytes[pos + 2] === 0xff &&
        bytes[pos + 3] === 0xff &&
        bytes[pos + 4] === 0xff &&
        bytes[pos + 5] === 0xff &&
        bytes[pos + 6] === 0xff &&
        bytes[pos + 7] === 0xff));
  return { value, length, unknown };
}

function encodeEbmlSize(size: number, fixedLength?: number): Uint8Array {
  const minLen =
    size < 0x7f
      ? 1
      : size < 0x3fff
        ? 2
        : size < 0x1fffff
          ? 3
          : size < 0x0fffffff
            ? 4
            : 8;
  const len = fixedLength ? Math.max(fixedLength, minLen) : minLen;
  const out = new Uint8Array(len);
  let val = Math.floor(size);
  for (let i = len - 1; i >= 0; i--) {
    out[i] = val & 0xff;
    val = Math.floor(val / 256);
  }
  out[0] |= 1 << (8 - len);
  return out;
}

function encodeUIntBE(value: number, fixedLength?: number): Uint8Array {
  const safe = Math.max(0, Math.floor(value));
  let len = fixedLength ?? 1;
  if (!fixedLength) {
    if (safe > 0xffffffff) len = 8;
    else if (safe > 0xffffff) len = 4;
    else if (safe > 0xffff) len = 3;
    else if (safe > 0xff) len = 2;
    else len = 1;
  }
  const out = new Uint8Array(len);
  let v = safe;
  for (let i = len - 1; i >= 0; i--) {
    out[i] = v & 0xff;
    v = Math.floor(v / 256);
  }
  return out;
}

function readUIntBE(bytes: Uint8Array, start: number, len: number): number {
  let val = 0;
  for (let i = 0; i < len; i++) {
    val = val * 256 + bytes[start + i];
  }
  return val;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (let i = 0; i < parts.length; i++) total += parts[i].length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < parts.length; i++) {
    out.set(parts[i], offset);
    offset += parts[i].length;
  }
  return out;
}

function makeElement(idBytes: number[], payload: Uint8Array, fixedSizeLen?: number): Uint8Array {
  const id = new Uint8Array(idBytes);
  const sz = encodeEbmlSize(payload.length, fixedSizeLen);
  return concatBytes([id, sz, payload]);
}

function makeUIntElement(idBytes: number[], value: number, fixedValLen?: number): Uint8Array {
  return makeElement(idBytes, encodeUIntBE(value, fixedValLen));
}

function rebuildInfoElement(
  infoPayload: Uint8Array,
  durationMs: number
): { element: Uint8Array; timecodeScale: number } {
  let timecodeScale = 1_000_000;
  const keptChildren: Uint8Array[] = [];

  let p = 0;
  while (p < infoPayload.length) {
    const idVint = readEbmlVint(infoPayload, p, false);
    if (!idVint) break;
    const szVint = readEbmlVint(infoPayload, p + idVint.length, true);
    if (!szVint || szVint.unknown) break;
    const valStart = p + idVint.length + szVint.length;
    const valEnd = valStart + szVint.value;
    if (valEnd > infoPayload.length) break;

    if (idVint.value === 0x2ad7b1 && szVint.value > 0 && szVint.value <= 8) {
      const scale = readUIntBE(infoPayload, valStart, szVint.value);
      if (scale > 0) timecodeScale = scale;
      keptChildren.push(infoPayload.subarray(p, valEnd));
    } else if (idVint.value === 0x4489) {
      // Strip old Duration so we can write a fresh exact float64 Duration below
    } else {
      keptChildren.push(infoPayload.subarray(p, valEnd));
    }
    p = valEnd;
  }

  const durationInTicks = Math.max(0, durationMs) * (1_000_000 / timecodeScale);
  const durBytes = new Uint8Array(8);
  new DataView(durBytes.buffer).setFloat64(0, durationInTicks, false);
  const durEl = makeElement([0x44, 0x89], durBytes, 1);
  keptChildren.push(durEl);

  const newPayload = concatBytes(keptChildren);
  return {
    element: makeElement([0x15, 0x49, 0xa9, 0x66], newPayload),
    timecodeScale,
  };
}

function findVideoTrackNumber(tracksPayload: Uint8Array): number {
  let p = 0;
  while (p < tracksPayload.length) {
    const idVint = readEbmlVint(tracksPayload, p, false);
    if (!idVint) break;
    const szVint = readEbmlVint(tracksPayload, p + idVint.length, true);
    if (!szVint || szVint.unknown) break;
    const entryStart = p + idVint.length + szVint.length;
    const entryEnd = entryStart + szVint.value;
    if (entryEnd > tracksPayload.length) break;

    if (idVint.value === 0xae) {
      // TrackEntry
      let trackNum = -1;
      let trackType = -1;
      let q = entryStart;
      while (q < entryEnd) {
        const cid = readEbmlVint(tracksPayload, q, false);
        if (!cid) break;
        const csz = readEbmlVint(tracksPayload, q + cid.length, true);
        if (!csz || csz.unknown) break;
        const cvStart = q + cid.length + csz.length;
        const cvEnd = cvStart + csz.value;
        if (cvEnd > entryEnd) break;
        if (cid.value === 0xd7 && csz.value > 0 && csz.value <= 8) {
          trackNum = readUIntBE(tracksPayload, cvStart, csz.value);
        } else if (cid.value === 0x83 && csz.value > 0 && csz.value <= 8) {
          trackType = readUIntBE(tracksPayload, cvStart, csz.value);
        }
        q = cvEnd;
      }
      if (trackType === 1 && trackNum > 0) return trackNum;
    }
    p = entryEnd;
  }
  return 1;
}

function isTopLevelClusterBoundary(bytes: Uint8Array, pos: number): boolean {
  if (pos + 4 > bytes.length) return false;
  const b0 = bytes[pos];
  const b1 = bytes[pos + 1];
  const b2 = bytes[pos + 2];
  const b3 = bytes[pos + 3];
  // Cluster (1F43B675), Cues (1C53BB6B), Tags (1254C367), Chapters (1043A770), Attachments (1941A469)
  return (
    (b0 === 0x1f && b1 === 0x43 && b2 === 0xb6 && b3 === 0x75) ||
    (b0 === 0x1c && b1 === 0x53 && b2 === 0xbb && b3 === 0x6b) ||
    (b0 === 0x12 && b1 === 0x54 && b2 === 0xc3 && b3 === 0x67) ||
    (b0 === 0x10 && b1 === 0x43 && b2 === 0xa7 && b3 === 0x70) ||
    (b0 === 0x19 && b1 === 0x41 && b2 === 0xa4 && b3 === 0x69)
  );
}

function findUnknownClusterEnd(bytes: Uint8Array, payloadStart: number, segDataEnd: number): number {
  let p = payloadStart;
  while (p < segDataEnd) {
    const idVint = readEbmlVint(bytes, p, false);
    if (!idVint) break;
    // If we hit a top-level sibling element ID, the unknown-size cluster ended right here
    if (
      idVint.value === 0x1f43b675 ||
      idVint.value === 0x1c53bb6b ||
      idVint.value === 0x1254c367 ||
      idVint.value === 0x1043a770 ||
      idVint.value === 0x1941a469 ||
      idVint.value === 0x1549a966 ||
      idVint.value === 0x1654ae6b
    ) {
      return p;
    }
    const szVint = readEbmlVint(bytes, p + idVint.length, true);
    if (!szVint || szVint.unknown) break;
    const next = p + idVint.length + szVint.length + szVint.value;
    if (next > segDataEnd) return segDataEnd;
    p = next;
  }
  // Fallback linear scan if nested parsing stumbled on trailing bytes
  for (let i = Math.max(payloadStart, p); i < segDataEnd - 4; i++) {
    if (isTopLevelClusterBoundary(bytes, i)) return i;
  }
  return segDataEnd;
}

function inspectCluster(
  clusterPayload: Uint8Array,
  videoTrackNum: number
): { timestamp: number; hasVideoKeyframe: boolean; keyframeRelTs: number; maxBlockTs: number } {
  let clusterTs = 0;
  let hasVideoKeyframe = false;
  let keyframeRelTs = 0;
  let maxBlockTs = 0;

  let p = 0;
  while (p < clusterPayload.length) {
    const idVint = readEbmlVint(clusterPayload, p, false);
    if (!idVint) break;
    const szVint = readEbmlVint(clusterPayload, p + idVint.length, true);
    if (!szVint || szVint.unknown) break;
    const vStart = p + idVint.length + szVint.length;
    const vEnd = vStart + szVint.value;
    if (vEnd > clusterPayload.length) break;

    if (idVint.value === 0xe7 && szVint.value > 0 && szVint.value <= 8) {
      clusterTs = readUIntBE(clusterPayload, vStart, szVint.value);
      if (clusterTs > maxBlockTs) maxBlockTs = clusterTs;
    } else if (idVint.value === 0xa3 && szVint.value >= 4) {
      // SimpleBlock
      const trk = readEbmlVint(clusterPayload, vStart, true);
      if (trk && vStart + trk.length + 3 <= vEnd) {
        const view = new DataView(
          clusterPayload.buffer,
          clusterPayload.byteOffset,
          clusterPayload.byteLength
        );
        const relTs = view.getInt16(vStart + trk.length, false);
        const flags = clusterPayload[vStart + trk.length + 2];
        const absTs = clusterTs + relTs;
        if (absTs > maxBlockTs) maxBlockTs = absTs;
        if (trk.value === videoTrackNum && (flags & 0x80) !== 0 && !hasVideoKeyframe) {
          hasVideoKeyframe = true;
          keyframeRelTs = relTs;
        }
      }
    } else if (idVint.value === 0xa0) {
      // BlockGroup -> look for Block (0xA1) & absence of ReferenceBlock (0xFB)
      let hasRef = false;
      let grpTrack = -1;
      let grpRelTs = 0;
      let q = vStart;
      while (q < vEnd) {
        const cid = readEbmlVint(clusterPayload, q, false);
        if (!cid) break;
        const csz = readEbmlVint(clusterPayload, q + cid.length, true);
        if (!csz || csz.unknown) break;
        const cvStart = q + cid.length + csz.length;
        const cvEnd = cvStart + csz.value;
        if (cvEnd > vEnd) break;
        if (cid.value === 0xfb) {
          hasRef = true;
        } else if (cid.value === 0xa1 && csz.value >= 4) {
          const trk = readEbmlVint(clusterPayload, cvStart, true);
          if (trk && cvStart + trk.length + 2 <= cvEnd) {
            const view = new DataView(
              clusterPayload.buffer,
              clusterPayload.byteOffset,
              clusterPayload.byteLength
            );
            grpTrack = trk.value;
            grpRelTs = view.getInt16(cvStart + trk.length, false);
            const absTs = clusterTs + grpRelTs;
            if (absTs > maxBlockTs) maxBlockTs = absTs;
          }
        }
        q = cvEnd;
      }
      if (!hasRef && grpTrack === videoTrackNum && !hasVideoKeyframe) {
        hasVideoKeyframe = true;
        keyframeRelTs = grpRelTs;
      }
    }

    p = vEnd;
  }

  return { timestamp: clusterTs, hasVideoKeyframe, keyframeRelTs, maxBlockTs };
}

function buildSeekHeadElement(
  entries: Array<{ idBytes: number[]; position: number }>,
  posByteLen: number
): Uint8Array {
  const seeks = entries.map((entry) => {
    const seekId = makeElement([0x53, 0xab], new Uint8Array(entry.idBytes), 1);
    const seekPos = makeUIntElement([0x53, 0xac], entry.position, posByteLen);
    return makeElement([0x4d, 0xbb], concatBytes([seekId, seekPos]), 1);
  });
  return makeElement([0x11, 0x4d, 0x9b, 0x74], concatBytes(seeks), 1);
}

function buildCuesElement(
  cuePoints: Array<{ timeTicks: number; clusterPos: number }>,
  videoTrackNum: number,
  posByteLen: number
): Uint8Array {
  const points = cuePoints.map((cp) => {
    // Fixed 4-byte CueTime and fixed posByteLen CueClusterPosition so Cues size is 100% deterministic
    const cueTime = makeUIntElement([0xb3], cp.timeTicks, 4);
    const cueTrack = makeUIntElement([0xf7], videoTrackNum, 1);
    const cueClusterPos = makeUIntElement([0xf1], cp.clusterPos, posByteLen);
    const trackPositions = makeElement([0xb7], concatBytes([cueTrack, cueClusterPos]), 1);
    return makeElement([0xbb], concatBytes([cueTime, trackPositions]), 1);
  });
  return makeElement([0x1c, 0x53, 0xbb, 0x6b], concatBytes(points), 4);
}

/**
 * Remuxes a recorded WebM blob to inject:
 *  - Exact Segment byte size
 *  - SeekHead pointing to Info, Tracks, and Cues
 *  - Exact Info -> Duration
 *  - Fast-start Cues seeking index at the front of Segment
 */
export async function remuxWebmWithSeekIndex(
  blob: Blob,
  expectedDurationMs: number
): Promise<Blob> {
  if (blob.size < 64) return blob;
  try {
    const raw = new Uint8Array(await blob.arrayBuffer());
    // Must start with EBML header ID 0x1A45DFA3
    if (
      raw.length < 32 ||
      raw[0] !== 0x1a ||
      raw[1] !== 0x45 ||
      raw[2] !== 0xdf ||
      raw[3] !== 0xa3
    ) {
      return blob;
    }

    const headerSizeVint = readEbmlVint(raw, 4, true);
    if (!headerSizeVint) return blob;
    const segStart = 4 + headerSizeVint.length + headerSizeVint.value;
    if (segStart + 12 >= raw.length) return blob;

    // Segment ID 0x18538067
    if (
      raw[segStart] !== 0x18 ||
      raw[segStart + 1] !== 0x53 ||
      raw[segStart + 2] !== 0x80 ||
      raw[segStart + 3] !== 0x67
    ) {
      return blob;
    }

    const segSizeVint = readEbmlVint(raw, segStart + 4, true);
    if (!segSizeVint) return blob;
    const ebmlHeader = raw.subarray(0, segStart);
    const segDataStart = segStart + 4 + segSizeVint.length;
    const segDataEnd = segSizeVint.unknown
      ? raw.length
      : Math.min(raw.length, segDataStart + segSizeVint.value);

    // Parse all top-level Segment children
    let infoPayload: Uint8Array | null = null;
    let tracksElement: Uint8Array | null = null;
    let tracksPayload: Uint8Array | null = null;
    const extraElements: Uint8Array[] = [];
    const clusterPayloads: Uint8Array[] = [];

    let cursor = segDataStart;
    while (cursor < segDataEnd) {
      const idVint = readEbmlVint(raw, cursor, false);
      if (!idVint) break;
      const szVint = readEbmlVint(raw, cursor + idVint.length, true);
      if (!szVint) break;
      const payloadStart = cursor + idVint.length + szVint.length;
      const payloadEnd = szVint.unknown
        ? idVint.value === 0x1f43b675
          ? findUnknownClusterEnd(raw, payloadStart, segDataEnd)
          : segDataEnd
        : Math.min(segDataEnd, payloadStart + szVint.value);

      if (payloadEnd < payloadStart) break;

      if (idVint.value === 0x1549a966) {
        // Info
        infoPayload = raw.subarray(payloadStart, payloadEnd);
      } else if (idVint.value === 0x1654ae6b) {
        // Tracks
        tracksPayload = raw.subarray(payloadStart, payloadEnd);
        tracksElement = makeElement([0x16, 0x54, 0xae, 0x6b], tracksPayload);
      } else if (idVint.value === 0x1f43b675) {
        // Cluster
        clusterPayloads.push(raw.subarray(payloadStart, payloadEnd));
      } else if (idVint.value === 0x114d9b74 || idVint.value === 0x1c53bb6b || idVint.value === 0xec) {
        // Drop old SeekHead, old Cues, and Void padding — we rebuild exact ones
      } else {
        // Preserve Tags, Chapters, Attachments, etc.
        extraElements.push(raw.subarray(cursor, payloadEnd));
      }

      if (payloadEnd <= cursor) break;
      cursor = payloadEnd;
    }

    if (!infoPayload || !tracksElement || !tracksPayload || clusterPayloads.length === 0) {
      return blob;
    }

    const videoTrackNum = findVideoTrackNumber(tracksPayload);

    // Inspect every cluster for timestamps, video keyframes, and exact max timestamp
    const clusters: ParsedCluster[] = [];
    let maxBlockTsTicks = 0;

    for (let i = 0; i < clusterPayloads.length; i++) {
      const payload = clusterPayloads[i];
      const info = inspectCluster(payload, videoTrackNum);
      if (info.maxBlockTs > maxBlockTsTicks) maxBlockTsTicks = info.maxBlockTs;
      const clusterEl = makeElement([0x1f, 0x43, 0xb6, 0x75], payload);
      clusters.push({
        timestamp: Math.max(0, info.timestamp + (info.hasVideoKeyframe ? info.keyframeRelTs : 0)),
        keyframeOffsetInCluster: info.hasVideoKeyframe ? 0 : null,
        hasVideoKeyframe: info.hasVideoKeyframe,
        raw: clusterEl,
      });
    }

    // Build Info with exact Duration (prefer real max block timestamp + 1 frame if higher than expected)
    const provisionalScaleCheck = rebuildInfoElement(infoPayload, Math.max(1, expectedDurationMs));
    const maxBlockMs = (maxBlockTsTicks * provisionalScaleCheck.timecodeScale) / 1_000_000;
    const finalDurationMs = Math.max(
      100,
      Math.round(
        Number.isFinite(expectedDurationMs) && expectedDurationMs > 0
          ? Math.max(expectedDurationMs, maxBlockMs > 0 ? maxBlockMs + 34 : 0)
          : maxBlockMs + 34
      )
    );
    const { element: infoElement } = rebuildInfoElement(infoPayload, finalDurationMs);

    // Pick CuePoints: prefer clusters containing video keyframes; if none marked, index every cluster
    const hasAnyKey = clusters.some((c) => c.hasVideoKeyframe);
    const cueSourceIndices: number[] = [];
    let lastCueTs = -1;
    for (let i = 0; i < clusters.length; i++) {
      const c = clusters[i];
      if (!hasAnyKey || c.hasVideoKeyframe || i === 0) {
        if (i === 0 || c.timestamp > lastCueTs) {
          cueSourceIndices.push(i);
          lastCueTs = c.timestamp;
        }
      }
    }

    // Fixed uint width for byte positions (4 bytes supports up to 4GB)
    const posByteLen = raw.length > 0xe0000000 ? 8 : 4;

    // Placeholder SeekHead & Cues have EXACTLY the same byte length as final ones
    const placeholderSeekHead = buildSeekHeadElement(
      [
        { idBytes: [0x15, 0x49, 0xa9, 0x66], position: 0 },
        { idBytes: [0x16, 0x54, 0xae, 0x6b], position: 0 },
        { idBytes: [0x1c, 0x53, 0xbb, 0x6b], position: 0 },
      ],
      posByteLen
    );
    const placeholderCues = buildCuesElement(
      cueSourceIndices.map(() => ({ timeTicks: 0, clusterPos: 0 })),
      videoTrackNum,
      posByteLen
    );

    // Exact byte offsets relative to segDataStart
    const infoPos = placeholderSeekHead.length;
    const tracksPos = infoPos + infoElement.length;
    const cuesPos = tracksPos + tracksElement.length;
    const clustersStartPos = cuesPos + placeholderCues.length;

    const clusterOffsets: number[] = [];
    let runningClusterPos = clustersStartPos;
    for (let i = 0; i < clusters.length; i++) {
      clusterOffsets.push(runningClusterPos);
      runningClusterPos += clusters[i].raw.length;
    }

    const finalSeekHead = buildSeekHeadElement(
      [
        { idBytes: [0x15, 0x49, 0xa9, 0x66], position: infoPos },
        { idBytes: [0x16, 0x54, 0xae, 0x6b], position: tracksPos },
        { idBytes: [0x1c, 0x53, 0xbb, 0x6b], position: cuesPos },
      ],
      posByteLen
    );

    const finalCues = buildCuesElement(
      cueSourceIndices.map((idx) => ({
        timeTicks: clusters[idx].timestamp,
        clusterPos: clusterOffsets[idx],
      })),
      videoTrackNum,
      posByteLen
    );

    // Sanity check byte lengths match placeholders identically
    if (
      finalSeekHead.length !== placeholderSeekHead.length ||
      finalCues.length !== placeholderCues.length
    ) {
      return blob;
    }

    const segBodyParts: Uint8Array[] = [
      finalSeekHead,
      infoElement,
      tracksElement,
      finalCues,
      ...clusters.map((c) => c.raw),
      ...extraElements,
    ];

    let segDataSize = 0;
    for (let i = 0; i < segBodyParts.length; i++) segDataSize += segBodyParts[i].length;

    const segHeader = concatBytes([
      new Uint8Array([0x18, 0x53, 0x80, 0x67]),
      encodeEbmlSize(segDataSize, 8),
    ]);

    const finalParts: BlobPart[] = [
      ebmlHeader as BlobPart,
      segHeader as BlobPart,
      ...segBodyParts.map((p) => p as BlobPart),
    ];

    const outType = (blob.type || 'video/webm').split(';')[0] || 'video/webm';
    return new Blob(finalParts, { type: outType });
  } catch {
    return blob;
  }
}
