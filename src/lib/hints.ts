// Doodle hints point out the interactive parts of the site. Once someone has tried a thing, its hint is done for good.

/** Off for now: no hint shows anywhere. Set to true to bring them back. */
export const HINTS_ENABLED: boolean = false;

export type HintId = 'koi' | 'wink' | 'satellite';

export const HINT_DONE = 'doodle-hint:done';
const doneKey = (id: HintId) => `hint:${id}:done`;

/** Call where the interaction happens: the hint fades now and never comes back */
export function markTried(id: HintId) {
  try {
    if (localStorage.getItem(doneKey(id))) return;
    localStorage.setItem(doneKey(id), '1');
  } catch {
    // Storage is off: the hint still fades for this page
  }
  window.dispatchEvent(new CustomEvent<HintId>(HINT_DONE, { detail: id }));
}

export const HINT_HIDE = 'doodle-hint:hide';

/** Put a hint away for now, without counting the thing as tried (it is in the way of something) */
export function hideHint(id: HintId) {
  window.dispatchEvent(new CustomEvent<HintId>(HINT_HIDE, { detail: id }));
}

export function isTried(id: HintId) {
  try {
    return Boolean(localStorage.getItem(doneKey(id)));
  } catch {
    return false;
  }
}

const MAX_VISITS = 3; // a hint nobody acts on stops after this many visits

/** Whether to show the hint on this visit: once per visit, on at most a few visits, never once tried */
export function claimShowing(id: HintId) {
  if (isTried(id)) return false;
  try {
    const seenKey = `hint:${id}:seen`;
    if (sessionStorage.getItem(seenKey)) return false;
    const visitsKey = `hint:${id}:visits`;
    const visits = Number(localStorage.getItem(visitsKey) ?? 0);
    if (visits >= MAX_VISITS) return false;
    sessionStorage.setItem(seenKey, '1');
    localStorage.setItem(visitsKey, String(visits + 1));
    return true;
  } catch {
    return true;
  }
}
