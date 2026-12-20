import { invoke } from "@tauri-apps/api/core";

/**
 * API keys live in the OS keychain via the Rust `keyring` crate —
 * never in SQLite, never in a plain config file (§5, §8).
 */

export function storedKeyHint(providerId: string): boolean | null {
  try {
    const value = localStorage.getItem(`soma.aiKeyPresent.${providerId}`);
    return value === null ? null : value === "1";
  } catch {
    return null;
  }
}

function rememberKey(providerId: string, present: boolean) {
  try {
    localStorage.setItem(`soma.aiKeyPresent.${providerId}`, present ? "1" : "0");
  } catch {
    return;
  }
}

export async function setApiKey(providerId: string, key: string): Promise<void> {
  await invoke("keychain_set", { provider: providerId, key });
  rememberKey(providerId, true);
}

export async function getApiKey(providerId: string): Promise<string | null> {
  const key = await invoke<string | null>("keychain_get", { provider: providerId });
  rememberKey(providerId, !!key);
  return key;
}

export async function deleteApiKey(providerId: string): Promise<void> {
  await invoke("keychain_delete", { provider: providerId });
  rememberKey(providerId, false);
}

/** Whether the OS keychain can actually store secrets right now (live probe). */
export type KeychainStatus = {
  available: boolean;
  /** Backend name for the UI: "macOS Keychain" / "Windows Credential Manager" / "Secret Service". */
  backend: string;
  error: string | null;
};

/**
 * Live, never-cached check that the OS keychain is reachable. On Linux this is
 * the freedesktop Secret Service, which needs a running keyring daemon
 * (gnome-keyring / KWallet); when absent, storing API keys / the backup
 * passphrase fails. Re-call this to re-probe after the user installs one.
 */
export function getKeychainStatus(): Promise<KeychainStatus> {
  return invoke<KeychainStatus>("keychain_status");
}
