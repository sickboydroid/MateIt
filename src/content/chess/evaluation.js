/** Stockfish reports from the side to move. Keep the selected side's perspective fixed. */
export function summarizeEvaluation(result, turn, side) {
  if (!result?.score) return null;
  const { type, value } = result.score;
  const sameSide = turn === side;
  const signed = sameSide ? value : -value;

  if (type === "mate") {
    const winning = value === 0 ? !sameSide : signed > 0;
    const moves = Math.abs(value);
    return { score: `${winning ? "+" : "−"}M${moves}`, chance: winning ? 100 : 0, modeled: true, mate: { moves, winning } };
  }

  const score = `${signed > 0 ? "+" : ""}${(signed / 100).toFixed(2)}`;
  if (result.depth === 0 && result.bestMove === null) return { score, chance: 0, modeled: true };
  if (result.wdl) {
    return { score, chance: result.wdl[sameSide ? 0 : 2] / 10, modeled: true };
  }

  // Older Stockfish builds only return centipawns. Convert those to a heuristic, not calibrated odds.
  const chance = 100 / (1 + Math.exp(-0.004 * signed));
  return { score, chance: Math.max(1, Math.min(99, chance)), modeled: false };
}
