/**
 * Shared top bar for every dashboard page (Leads, Contacts, Dashboard, Tasks, Settings, Employees).
 *
 * Phones: row 1 is the page title, level with the menu button (which sits at top-[13px], 44px tall);
 * row 2 is the page actions and user section, right-aligned, full width.
 * Wider screens: one 72px row, title on the left and actions on the right.
 *
 * Use PAGE_TOP_BAR on the <header>, PAGE_TOP_BAR_TITLE around the title block,
 * and PAGE_TOP_BAR_ACTIONS around the right-hand controls.
 */
export const PAGE_TOP_BAR =
  "sticky top-0 z-20 flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-2 border-b border-navy-200/80 bg-white/95 backdrop-blur pb-3 pl-16 pr-3 pt-[13px] sm:h-[72px] sm:flex-nowrap sm:gap-4 sm:py-0 sm:pr-7 lg:pl-7";

export const PAGE_TOP_BAR_TITLE = "flex h-11 min-w-0 items-center";

export const PAGE_TOP_BAR_ACTIONS = "flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto sm:gap-2.5";
