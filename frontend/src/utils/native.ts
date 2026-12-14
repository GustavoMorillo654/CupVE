import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';

/**
 * Returns true when running inside a native Capacitor mobile container.
 */
export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Triggers light tactile feedback on native devices (no-op on web).
 */
export async function triggerHaptic(style: 'light' | 'medium' = 'light'): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Haptics.impact({
      style: style === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light,
    });
  } catch {
    // Ignore on platforms or devices without haptic support.
  }
}

/**
 * Synchronizes native status bar icon style and background color with the active theme.
 */
export async function syncNativeStatusBar(dark: boolean): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: dark ? '#030712' : '#f8fafc' });
    }
  } catch {
    // Ignore if StatusBar plugin is unavailable.
  }
}
