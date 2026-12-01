import { useEffect } from 'react';
import { hqApi } from './api';
import { useHQ } from './store';

export const VAULT_SLUG = 'memory-vault';

/**
 * Keeps the Memory Vault's contents fresh while someone is looking at it (room selected
 * or entered): refetches on new HQ events (the Memory Keeper may have saved something),
 * on search changes, unlock/lock and explicit refreshes.
 */
export function useMemories() {
  const watching = useHQ((s) => s.selectedRoom === VAULT_SLUG || s.enteredRoom === VAULT_SLUG);
  const eventCount = useHQ((s) => s.events.length);
  const query = useHQ((s) => s.memory.query);
  const version = useHQ((s) => s.memory.version);
  const unlocked = useHQ((s) => s.admin.unlocked);

  useEffect(() => {
    if (!watching) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const status = await hqApi.memoryStatus();
        const items = status.can_read ? await hqApi.memories(query) : [];
        if (!cancelled) useHQ.getState().setMemory({ status, items });
      } catch {
        /* offline: keep what we have */
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [watching, eventCount, query, version, unlocked]);
}
