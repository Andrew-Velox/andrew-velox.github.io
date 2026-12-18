/**
 * Drop the #section from the address without moving the page. After a section link the address keeps its #skills or
 * #activities, so going back to the top and refreshing would jump to that section again.
 */
export function clearHash() {
  if (!window.location.hash) return;
  // Keeps the router's own state, so Next carries on as if nothing changed
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
}
