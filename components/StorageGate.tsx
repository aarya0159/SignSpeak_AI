"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

const PREFIX = "signspeak_";

/**
 * In the Android app the WebView's localStorage doesn't reliably survive the app
 * being killed, which logged users out and wiped progress. On native we mirror every
 * `signspeak_*` key into the phone's native storage (SharedPreferences) and restore
 * it before the app renders. On the web this is a no-op.
 */
export default function StorageGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      setReady(true);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const { keys } = await Preferences.keys();
        for (const key of keys) {
          if (!key.startsWith(PREFIX)) continue;
          const { value } = await Preferences.get({ key });
          if (value !== null) localStorage.setItem(key, value);
        }
      } catch {
        // fall through with whatever localStorage has
      }

      // Write-through from now on
      const proto = Storage.prototype;
      const originalSet = proto.setItem;
      const originalRemove = proto.removeItem;
      const originalClear = proto.clear;
      proto.setItem = function (key: string, value: string) {
        originalSet.call(this, key, value);
        if (this === window.localStorage && key.startsWith(PREFIX)) void Preferences.set({ key, value: String(value) });
      };
      proto.removeItem = function (key: string) {
        originalRemove.call(this, key);
        if (this === window.localStorage && key.startsWith(PREFIX)) void Preferences.remove({ key });
      };
      proto.clear = function () {
        originalClear.call(this);
        if (this === window.localStorage) void Preferences.clear();
      };

      if (!cancelled) setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) return <div className="min-h-screen bg-cream" />;
  return <>{children}</>;
}
