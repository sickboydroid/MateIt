const MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

export function parseMove(move) {
  return MOVE.test(move) ? move : null;
}

export function parseSearchInfo(line) {
  const depth = line.match(/^info depth (\d+)\b/);
  const score = line.match(/\bscore (cp|mate) (-?\d+)\b/);
  if (!depth || !score || /\b(?:lowerbound|upperbound)\b/.test(line)) return null;

  const wdl = line.match(/\bwdl (\d+) (\d+) (\d+)\b/);
  const variation = line.match(/\bpv\s+(\S+)(?:\s+(\S+))?/);
  return {
    depth: Number(depth[1]),
    elapsed: Number(line.match(/\btime (\d+)\b/)?.[1] ?? 0),
    bestMove: parseMove(variation?.[1]),
    reply: parseMove(variation?.[2]),
    score: { type: score[1], value: Number(score[2]) },
    wdl: wdl ? wdl.slice(1).map(Number) : null,
  };
}

export function searchCommand({ type, value, movetime }) {
  if (type === "time") return `go movetime ${value}`;
  return `go depth ${value}${movetime ? ` movetime ${movetime}` : ""}`;
}
