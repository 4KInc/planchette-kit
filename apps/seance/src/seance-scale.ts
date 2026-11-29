/**
 * seance-scale.ts: the rendered cell size for a viewport (Requirement 9). Séance's page is the Board's two-column
 * page with no prediction strip, so it uses the skeleton's shared fit (`renderedCellSize`, moved there from the
 * Board) with `stripRows` 0, and also checks its own side column. Pure: no DOM.
 *
 * Séance's side column (docs/shared-chrome.md): the chrome row, the 48 px controls, the Suggest row, the actions,
 * the 112 px Status panel and the 208 px footer, so 3 rows of `s`, 5 gaps and `SIDE_FIXED_PX` of fixed rows.
 * The left column (bar and 6 rows) binds at 1366x768 and above, so the cell sizes there are the same as before.
 */
import { PAGE_FIT, renderedCellSize, type Viewport } from '@planchette/skeleton/ui';
export type { Viewport };
/** Séance's side column rows that do not scale with `s`: controls 48, Status panel 112, footer 208. */
export const SIDE_FIXED_PX = 48 + 112 + 208;
/** Rows of `s` in the side column: the chrome row, the Suggest row and the actions. */
const SIDE_CELL_ROWS = 3;
/** The cell size to draw: the largest whole size at which the page fits, never below the Profile's target size. */
export function seanceCellSize(profileSize: number, gap: number, viewport: Viewport): number {
  const shared = renderedCellSize(profileSize, gap, 0, viewport, PAGE_FIT.barOneLineHeight);
  const side = Math.floor((viewport.height - PAGE_FIT.pagePaddingPx - SIDE_FIXED_PX - 5 * gap) / SIDE_CELL_ROWS);
  return Number.isFinite(side) ? Math.max(profileSize, Math.min(shared, side)) : shared;
}
/** The page's size at cell size `s`: the grid is 8s + 5g wide beside a 478 px side column. */
export function seanceExtent(s: number, gap: number): { readonly width: number; readonly height: number } {
  const left = PAGE_FIT.barOneLineHeight + gap + PAGE_FIT.gridRows * s + (PAGE_FIT.gridRows - 1) * gap;
  const right = SIDE_CELL_ROWS * s + 5 * gap + SIDE_FIXED_PX;
  return {
    width: PAGE_FIT.widthUnits * s + 6 * gap + PAGE_FIT.widthOverheadPx,
    height: PAGE_FIT.pagePaddingPx + Math.max(left, right),
  };
}
