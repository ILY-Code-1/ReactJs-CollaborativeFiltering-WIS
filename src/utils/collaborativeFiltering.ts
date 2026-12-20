import type { PriorityLabel } from '../types/auth';
import type { CollaborativeFilteringConfig } from '../types/data';

export interface CfCell {
  value: number;
  isPredicted: boolean;
}

export interface CfAreaResult {
  areaId: number;
  actualAverage: number | null;
  predictedScore: number;
  ratedCount: number;
  predictedCount: number;
  priority: PriorityLabel;
  topNeighbors: { areaId: number; similarity: number }[];
}

export interface CfResult {
  areaIds: number[];
  /** Matrix [areaIndex][raterIndex] filled with actual + predicted ratings. */
  filled: CfCell[][];
  /** Similarity matrix [areaIndex][areaIndex]. */
  similarity: number[][];
  results: CfAreaResult[];
  sparsity: number;
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function classifyPriority(
  score: number,
  thresholds: CollaborativeFilteringConfig['thresholds'],
): PriorityLabel {
  if (score < thresholds.high) return 'Tinggi';
  if (score < thresholds.medium) return 'Sedang';
  return 'Rendah';
}

/**
 * Item-Based Collaborative Filtering (item = area, user = penilai).
 * 1. Hitung rata-rata tiap penilai (untuk adjusted cosine).
 * 2. Similarity antar area dengan Adjusted Cosine.
 * 3. Prediksi rating kosong memakai k tetangga terdekat yang sudah dinilai penilai tsb.
 * 4. Skor akhir area = rata-rata rating aktual + prediksi -> label prioritas.
 */
export function runCollaborativeFiltering(
  config: CollaborativeFilteringConfig,
  overrides?: Partial<Pick<CollaborativeFilteringConfig, 'neighbors' | 'thresholds'>>,
): CfResult {
  const k = overrides?.neighbors ?? config.neighbors;
  const thresholds = overrides?.thresholds ?? config.thresholds;
  const areaIds = config.matrix.map((row) => row.area_id);
  const R = config.matrix.map((row) => row.ratings);
  const nAreas = R.length;
  const nRaters = config.raters.length;

  // 1. Rater means
  const raterMeans = Array.from({ length: nRaters }, (_, u) => {
    const values = R.map((row) => row[u]).filter((v) => v > 0);
    return values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0;
  });

  // 2. Adjusted cosine similarity
  const similarity: number[][] = Array.from({ length: nAreas }, () => Array(nAreas).fill(0));
  for (let i = 0; i < nAreas; i += 1) {
    similarity[i][i] = 1;
    for (let j = i + 1; j < nAreas; j += 1) {
      let num = 0;
      let denI = 0;
      let denJ = 0;
      for (let u = 0; u < nRaters; u += 1) {
        if (R[i][u] > 0 && R[j][u] > 0) {
          const di = R[i][u] - raterMeans[u];
          const dj = R[j][u] - raterMeans[u];
          num += di * dj;
          denI += di * di;
          denJ += dj * dj;
        }
      }
      const sim = denI > 0 && denJ > 0 ? num / (Math.sqrt(denI) * Math.sqrt(denJ)) : 0;
      similarity[i][j] = round(sim, 3);
      similarity[j][i] = round(sim, 3);
    }
  }

  // 3. Predict missing values
  const areaMeans = R.map((row) => {
    const values = row.filter((v) => v > 0);
    return values.length ? values.reduce((s, v) => s + v, 0) / values.length : 3;
  });

  const filled: CfCell[][] = R.map((row, i) =>
    row.map((value, u) => {
      if (value > 0) return { value, isPredicted: false };
      const neighbors = R.map((other, j) => ({ j, sim: similarity[i][j], rating: other[u] }))
        .filter((n) => n.j !== i && n.rating > 0 && n.sim > 0)
        .sort((a, b) => b.sim - a.sim)
        .slice(0, k);
      const simSum = neighbors.reduce((s, n) => s + n.sim, 0);
      const predicted =
        simSum > 0
          ? neighbors.reduce((s, n) => s + n.sim * n.rating, 0) / simSum
          : areaMeans[i];
      return { value: round(Math.min(5, Math.max(1, predicted)), 2), isPredicted: true };
    }),
  );

  // 4. Aggregate per area
  const results: CfAreaResult[] = areaIds.map((areaId, i) => {
    const actual = R[i].filter((v) => v > 0);
    const score = filled[i].reduce((s, c) => s + c.value, 0) / nRaters;
    const topNeighbors = similarity[i]
      .map((sim, j) => ({ areaId: areaIds[j], similarity: sim }))
      .filter((n) => n.areaId !== areaId)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, k);
    return {
      areaId,
      actualAverage: actual.length ? round(actual.reduce((s, v) => s + v, 0) / actual.length) : null,
      predictedScore: round(score),
      ratedCount: actual.length,
      predictedCount: nRaters - actual.length,
      priority: classifyPriority(score, thresholds),
      topNeighbors,
    };
  });

  const totalCells = nAreas * nRaters;
  const missing = R.flat().filter((v) => v === 0).length;

  return {
    areaIds,
    filled,
    similarity,
    results,
    sparsity: totalCells ? round((missing / totalCells) * 100, 1) : 0,
  };
}
