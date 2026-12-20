/* Shared expanded fullscreen player controls for Windows, macOS, Linux, Android and Fire TV. */
(() => {
  const side = document.querySelector('#side');
  const video = document.querySelector('#v');
  const button = document.querySelector('#tv-fullscreen');
  if (!side || !video || !button) return;

  const isTv = document.documentElement.classList.contains('tv') ||
    /AFT[A-Z0-9]+|Android TV|GoogleTV|Fire TV|SmartTV|PulseTV/i.test(navigator.userAgent);
  if (isTv) button.hidden = false;

  let hideTimer = null;

  function isExpanded() {
    return side.classList.contains('pulse-expanded');
  }

  function clearHideTimer() {
    if (hideTimer != null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  function showControls() {
    if (!isExpanded()) return;
    side.classList.add('controls-visible');
    clearHideTimer();
    hideTimer = setTimeout(() => {
      if (isExpanded()) side.classList.remove('controls-visible');
    }, 4000);
  }

  function enterExpanded() {
    if (isExpanded()) return;
    button.hidden = false;
    side.classList.add('pulse-expanded', 'controls-visible');
    button.textContent = 'Exit full screen';
    button.setAttribute('aria-pressed', 'true');
    button.focus({ preventScroll: true });
    showControls();
  }

  function exitExpanded() {
    if (!isExpanded()) return false;
    clearHideTimer();
    side.classList.remove('pulse-expanded', 'controls-visible');
    button.textContent = 'Full screen';
    button.setAttribute('aria-pressed', 'false');
    if (!isTv) button.hidden = true;
    button.focus({ preventScroll: true });
    return true;
  }

  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    if (isExpanded()) exitExpanded();
    else enterExpanded();
  });

  side.addEventListener('mousemove', showControls);
  side.addEventListener('pointerdown', showControls);
  side.addEventListener('click', e => {
    if (isExpanded() && e.target === video) showControls();
  });

  document.addEventListener('keydown', e => {
    if (!isExpanded()) return;
    if (e.key === 'Escape') {
      exitExpanded();
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    showControls();
  });

  // Exit expanded mode automatically when navigating away from the Browse screen.
  const appScreen = document.querySelector('#app');
  if (appScreen) {
    new MutationObserver(() => {
      if (appScreen.classList.contains('hide') && isExpanded()) exitExpanded();
    }).observe(appScreen, { attributes: true, attributeFilter: ['class'] });
  }

  window.PulseEnterExpanded = enterExpanded;
  window.PulseExitExpanded = exitExpanded;
})();
