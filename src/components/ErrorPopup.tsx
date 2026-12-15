"use client";

/**
 * Small message box centred on the screen, for errors that happen while a modal is open.
 * A banner inside a scrolling modal can sit below the visible area, so the user never sees it.
 */
export default function ErrorPopup({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div
      role="alertdialog"
      aria-modal="false"
      aria-labelledby="error-popup-message"
      className="fixed inset-x-0 bottom-0 z-[1200] w-full rounded-t-[18px] border border-rose-200 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(90vw,360px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[14px] sm:pb-5"
    >
      <div className="flex items-start gap-3">
        <svg className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
        </svg>
        <p id="error-popup-message" className="flex-1 text-sm leading-relaxed text-gray-800">{message}</p>
      </div>
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={onDismiss}
          autoFocus
          className="h-11 max-sm:w-full rounded-[8px] bg-[#0E4D3A] px-4 sm:h-9 text-sm font-semibold text-white transition-colors hover:bg-[#0B3E2F]"
        >
          OK
        </button>
      </div>
    </div>
  );
}
