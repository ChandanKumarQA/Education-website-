export interface DistributionBucket {
  minMarks: number;
  maxMarks: number;
  candidatePercent: number;
}

export interface RankPredictionInput {
  marks: number;
  maxMarks: number;
  markStep: number;
  category: string;
  totalCandidates: number;
  distribution: DistributionBucket[];
  categoryCutoffs: Record<string, { min: number; max: number }>;
  peerMarks: number[];
}

export interface RankPredictionOutput {
  estimatedRankLow: number;
  estimatedRankHigh: number;
  estimatedPercentile: number;
  expectedCutoffLow: number | null;
  expectedCutoffHigh: number | null;
  confidence: 'high' | 'medium' | 'low';
  sampleSize: number;
  lowConfidenceWarning: string | null;
}

/**
 * Pure statistical rank & cutoff estimator (RANK-001..RANK-006).
 * Blends configured score distribution with verified peer submissions (outliers trimmed).
 */
export function predictRank(input: RankPredictionInput): RankPredictionOutput {
  const { marks, maxMarks, totalCandidates, category, distribution, categoryCutoffs } = input;
  const validPeers = input.peerMarks.filter((m) => Number.isFinite(m) && m >= 0 && m <= maxMarks);

  // Configured distribution estimate: share of candidates scoring above `marks`
  let distAboveRatio = 0.5;
  if (distribution.length > 0) {
    let above = 0;
    let totalWeight = 0;
    for (const b of distribution) {
      totalWeight += b.candidatePercent;
      if (marks <= b.minMarks) {
        above += b.candidatePercent;
      } else if (marks < b.maxMarks && b.maxMarks > b.minMarks) {
        const frac = (b.maxMarks - marks) / (b.maxMarks - b.minMarks);
        above += b.candidatePercent * frac;
      }
    }
    distAboveRatio = totalWeight > 0 ? Math.max(0, Math.min(1, above / totalWeight)) : 0.5;
  } else {
    // Simple normalized fallback when admin has not uploaded a distribution yet
    const norm = maxMarks > 0 ? marks / maxMarks : 0.5;
    distAboveRatio = Math.max(0.005, Math.min(0.995, 1 - Math.pow(norm, 1.35)));
  }

  // Blend with actual submissions when available (stronger weight as submissions grow)
  let blendedAbove = distAboveRatio;
  if (validPeers.length >= 20) {
    const peerAbove = validPeers.filter((m) => m > marks).length / validPeers.length;
    const peerWeight = Math.min(0.65, validPeers.length / 2000);
    blendedAbove = distAboveRatio * (1 - peerWeight) + peerAbove * peerWeight;
  }

  const centerRank = Math.max(1, Math.round(blendedAbove * totalCandidates));
  const spread = validPeers.length < 500 ? 0.18 : 0.08;
  const low = Math.max(1, Math.round(centerRank * (1 - spread)));
  const high = Math.min(totalCandidates, Math.max(low + 1, Math.round(centerRank * (1 + spread))));
  const percentile = Math.round((1 - blendedAbove) * 10000) / 100;

  const cutoff = categoryCutoffs[category] || categoryCutoffs['UR'] || null;
  const confidence: 'high' | 'medium' | 'low' =
    validPeers.length >= 2000 ? 'high' : validPeers.length >= 500 ? 'medium' : 'low';

  return {
    estimatedRankLow: low,
    estimatedRankHigh: high,
    estimatedPercentile: Math.max(0, Math.min(100, percentile)),
    expectedCutoffLow: cutoff ? cutoff.min : null,
    expectedCutoffHigh: cutoff ? cutoff.max : null,
    confidence,
    sampleSize: validPeers.length,
    lowConfidenceWarning:
      validPeers.length < 500
        ? `Low confidence: only ${validPeers.length} peer submissions recorded so far (minimum 500 recommended). Range widened accordingly.`
        : null,
  };
}
