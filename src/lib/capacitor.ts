import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Network } from '@capacitor/network';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isCapacitorNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getCapacitorPlatform(): 'android' | 'ios' | 'web' {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'android' || p === 'ios') return p;
    return 'web';
  } catch {
    return 'web';
  }
}

export async function initCapacitorNative(): Promise<void> {
  if (!isCapacitorNative()) return;

  try {
    if (getCapacitorPlatform() === 'android') {
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setBackgroundColor({ color: '#0B3D2E' });
    }
    await StatusBar.setStyle({ style: Style.Light });
  } catch {
    // StatusBar may not be configurable on certain emulators/devices
  }
}

export async function hideNativeSplash(): Promise<void> {
  if (!isCapacitorNative()) return;
  try {
    await SplashScreen.hide({ fadeOutDuration: 200 });
  } catch {
    // Ignore if already hidden
  }
}

export function subscribeNativeNetwork(
  onOfflineChange: (isOffline: boolean) => void
): () => void {
  if (!isCapacitorNative()) return () => {};

  let active = true;
  let listenerHandle: PluginListenerHandle | null = null;

  Network.getStatus()
    .then((status) => {
      if (active) onOfflineChange(!status.connected);
    })
    .catch(() => {});

  Network.addListener('networkStatusChange', (status) => {
    if (active) onOfflineChange(!status.connected);
  })
    .then((handle) => {
      if (!active) {
        handle.remove().catch(() => {});
      } else {
        listenerHandle = handle;
      }
    })
    .catch(() => {});

  return () => {
    active = false;
    listenerHandle?.remove().catch(() => {});
  };
}

export function registerAndroidBackButton(
  handleInAppBack: () => boolean,
  onPromptExit: () => void
): () => void {
  if (!isCapacitorNative() || getCapacitorPlatform() !== 'android') {
    return () => {};
  }

  let active = true;
  let lastBackPress = 0;
  let listenerHandle: PluginListenerHandle | null = null;

  CapApp.addListener('backButton', () => {
    if (!active) return;

    const handled = handleInAppBack();
    if (handled) return;

    const now = Date.now();
    if (now - lastBackPress < 2000) {
      CapApp.exitApp().catch(() => {});
      return;
    }
    lastBackPress = now;
    onPromptExit();
  })
    .then((handle) => {
      if (!active) {
        handle.remove().catch(() => {});
      } else {
        listenerHandle = handle;
      }
    })
    .catch(() => {});

  return () => {
    active = false;
    listenerHandle?.remove().catch(() => {});
  };
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!url) return;
  if (isCapacitorNative() && /^https?:\/\//i.test(url)) {
    try {
      await Browser.open({ url, toolbarColor: '#0B3D2E' });
      return;
    } catch {
      // Fall through to browser link handling
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
