// Haptics bridge: uses native Android VibrationEffect when running inside
// the Tiny Ascent APK WebView, falling back gracefully to Web Vibration API.

export function triggerHaptic(pattern = 'click') {
  try {
    if (window.TinyAscentNative && typeof window.TinyAscentNative.vibrate === 'function') {
      window.TinyAscentNative.vibrate(pattern);
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (pattern === 'snap' || pattern === 'click') navigator.vibrate(14);
      else if (pattern === 'gold') navigator.vibrate([18, 35, 22]);
      else if (pattern === 'slip') navigator.vibrate(24);
      else if (pattern === 'heavy') navigator.vibrate(55);
      else if (pattern === 'impact') navigator.vibrate([60, 40, 90]);
      else if (pattern === 'victory') navigator.vibrate([35, 45, 35, 45, 110]);
    }
  } catch {
    // Ignore unsupported vibration hardware / permission errors
  }
}

export function isAndroidApp() {
  return Boolean(window.TinyAscentNative);
}
