import * as React from "react";
import { INTERFACE_PREFS_EVENT, loadInterfacePrefs, type InterfacePrefs } from "@/lib/ui-prefs";

/** The current interface prefs, re-read whenever any screen changes them. */
export function useInterfacePrefs(): InterfacePrefs {
  const [prefs, setPrefs] = React.useState(loadInterfacePrefs);
  React.useEffect(() => {
    const on = () => setPrefs(loadInterfacePrefs());
    window.addEventListener(INTERFACE_PREFS_EVENT, on);
    return () => window.removeEventListener(INTERFACE_PREFS_EVENT, on);
  }, []);
  return prefs;
}
