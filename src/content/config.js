export const ARROW_COLORS = Object.freeze({
  own: "#ff982f",
  opponent: "#55c7ff",
});

export const MAX_DEPTH = 20;
export const MAX_SEARCH_TIME = 60000;

export const DEFAULT_SETTINGS = Object.freeze({
  limitType: "depth",
  depthVal: 20,
  timeVal: 2000,
  allowEarlyMove: false,
  finalArrowOnly: false,
  showArrows: true,
  showOpponentMoves: false,
  showMoveText: false,
  showWinEstimate: true,
  animateSearch: true,
});
