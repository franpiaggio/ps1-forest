export function isMobile() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  // Tablets / hybrid: coarse pointer + touch event support.
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  return coarse && 'ontouchstart' in window;
}
