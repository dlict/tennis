import { useEffect, useRef } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

/**
 * Keeps the mobile / tablet screen awake using the Screen Wake Lock API
 * whenever the app is visible. Automatically re-acquires after returning
 * from background or upon first user gesture if initially blocked.
 */
export function useWakeLock(enabled = true): void {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const requestingRef = useRef(false);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof navigator === 'undefined') {
      return;
    }

    const nav = navigator as Navigator & {
      wakeLock?: {
        request: (type: 'screen') => Promise<WakeLockSentinelLike>;
      };
    };

    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      return;
    }

    let disposed = false;

    const handleRelease = () => {
      sentinelRef.current = null;
    };

    const acquireWakeLock = async () => {
      if (disposed || requestingRef.current) return;
      if (document.visibilityState !== 'visible') return;
      if (sentinelRef.current && !sentinelRef.current.released) return;

      requestingRef.current = true;
      try {
        const sentinel = await nav.wakeLock!.request('screen');
        if (disposed) {
          sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        sentinel.addEventListener?.('release', handleRelease);
      } catch {
        // Browsers may reject until user interaction or under low-battery mode;
        // pointerdown / visibilitychange listeners will retry seamlessly.
      } finally {
        requestingRef.current = false;
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        acquireWakeLock();
      }
    };

    const handleUserGesture = () => {
      if (!sentinelRef.current || sentinelRef.current.released) {
        acquireWakeLock();
      }
    };

    acquireWakeLock();
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('pointerdown', handleUserGesture, { passive: true });
    window.addEventListener('touchstart', handleUserGesture, { passive: true });

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('touchstart', handleUserGesture);

      if (sentinelRef.current) {
        sentinelRef.current.removeEventListener?.('release', handleRelease);
        sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
    };
  }, [enabled]);
}
