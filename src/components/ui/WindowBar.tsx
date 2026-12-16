import { ChevronLeft, ChevronRight, Lock, Plus, Share, X } from 'lucide-react';

/**
 * A Safari-style title bar on glass, shared by the project cards and the project popup.
 * With `onClose` the red button and an × on the right close the window; without it everything is decoration.
 */
export default function WindowBar({
  address,
  onClose,
  closeRef,
}: {
  address: string;
  onClose?: () => void;
  closeRef?: React.Ref<HTMLButtonElement>;
}) {
  const light = 'h-2 w-2 shrink-0 rounded-full shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.25)] sm:h-2.5 sm:w-2.5';

  return (
    <span aria-hidden={onClose ? undefined : true} className="flex h-7 shrink-0 items-center gap-2 px-2 sm:h-9">
      <span className="flex shrink-0 items-center gap-1.5">
        {onClose ? (
          // Pointer shortcut; keyboard and screen readers use the × on the right
          <button type="button" tabIndex={-1} aria-hidden onClick={onClose} className={`${light} bg-[#ff5f57]`} />
        ) : (
          <span className={`${light} bg-[#ff5f57]`} />
        )}
        <span className={`${light} bg-[#febc2e]`} />
        <span className={`${light} bg-[#28c840]`} />
      </span>
      {/* The arrows and actions are dropped where the window is narrow */}
      <span className="ml-1 hidden shrink-0 items-center text-white/70 sm:flex">
        <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2} />
        <ChevronRight className="h-3.5 w-3.5 opacity-50" strokeWidth={2} />
      </span>
      <span className="flex h-5 min-w-0 flex-1 items-center justify-center gap-1 rounded-[5px] border border-white/20 bg-white/10 px-2 text-[10.5px] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] sm:h-[22px]">
        <Lock className="h-2.5 w-2.5 shrink-0 text-white/60" strokeWidth={2.5} />
        <span className="truncate">{address}</span>
      </span>
      {onClose ? (
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close project details"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500"
        >
          <X className="h-4 w-4" />
        </button>
      ) : (
        <span className="hidden shrink-0 items-center gap-2 text-white/70 sm:flex">
          <Share className="h-3 w-3" strokeWidth={2} />
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
        </span>
      )}
    </span>
  );
}
