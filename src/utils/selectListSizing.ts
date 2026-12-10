export const SELECT_OPTION_ROW_HEIGHT = 52;
export const SELECT_OPTION_ROW_GAP = 2;
export const SELECT_MAX_VISIBLE_ROWS = 5;

export function getSelectListHeight(optionCount: number, availableHeight: number): number {
  const safeAvailableHeight =
    Number.isFinite(availableHeight) && availableHeight > 0 ? availableHeight : 0;
  const rowCount = Math.max(0, Math.min(Math.floor(optionCount), SELECT_MAX_VISIBLE_ROWS));
  const desiredHeight =
    rowCount === 0
      ? SELECT_OPTION_ROW_HEIGHT
      : rowCount * SELECT_OPTION_ROW_HEIGHT + (rowCount - 1) * SELECT_OPTION_ROW_GAP;

  return Math.min(desiredHeight, safeAvailableHeight);
}
