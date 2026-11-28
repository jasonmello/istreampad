import { create } from 'zustand';
import { EMPTY_OBS, type DesktopInfo, type LiveState, type Profile, type ServerMsg } from '@istreampad/shared';

export type ConnStatus = 'connecting' | 'online' | 'offline';

interface DeckStore {
  status: ConnStatus;
  desktop: boolean;
  needPair: boolean;
  pairError: string | null;
  profile: Profile | null;
  live: LiveState;
  pages: string[];
  desktopInfo: DesktopInfo | null;
  flash: Record<string, 'ok' | 'err'>;
  toast: string | null;
  setStatus(s: ConnStatus): void;
  receive(m: ServerMsg): void;
  goBack(): void;
  showToast(msg: string): void;
}

const TOKEN_KEY = 'istreampad.token';

export const storage = {
  token: (): string | null => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  setToken: (t: string | null) => {
    try {
      if (t) localStorage.setItem(TOKEN_KEY, t);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      // private mode: the device will have to pair again next time
    }
  },
};

let toastTimer: ReturnType<typeof setTimeout> | undefined;
const flashTimers = new Map<string, ReturnType<typeof setTimeout>>();

export const useDeck = create<DeckStore>((set, get) => ({
  status: 'connecting',
  desktop: false,
  needPair: false,
  pairError: null,
  profile: null,
  live: { obs: EMPTY_OBS, toggles: {} },
  pages: [],
  desktopInfo: null,
  flash: {},
  toast: null,

  setStatus: (status) => set({ status }),

  showToast(msg) {
    clearTimeout(toastTimer);
    set({ toast: msg });
    toastTimer = setTimeout(() => set({ toast: null }), 4000);
  },

  goBack: () => set((s) => ({ pages: s.pages.length > 1 ? s.pages.slice(0, -1) : s.pages })),

  receive(m) {
    switch (m.t) {
      case 'needPair':
        storage.setToken(null);
        set({ needPair: true, profile: null });
        return;
      case 'paired':
        storage.setToken(m.token);
        set({ needPair: false, pairError: null });
        return;
      case 'pairFailed':
        set({ pairError: m.reason });
        return;
      case 'profile': {
        const { pages } = get();
        const ids = new Set(m.profile.pages.map((p) => p.id));
        const keep = pages.length && pages.every((p) => ids.has(p));
        set({ profile: m.profile, needPair: false, pages: keep ? pages : [m.profile.homePageId] });
        return;
      }
      case 'state':
        set({ live: m.state });
        return;
      case 'nav': {
        const { pages, profile } = get();
        if (!profile) return;
        if (m.to === 'back') set({ pages: pages.length > 1 ? pages.slice(0, -1) : pages });
        else if (m.to === 'home') set({ pages: [profile.homePageId] });
        else if (profile.pages.some((p) => p.id === m.to)) set({ pages: [...pages, m.to] });
        return;
      }
      case 'result': {
        const kind = m.ok ? 'ok' : 'err';
        clearTimeout(flashTimers.get(m.keyId));
        set((s) => ({ flash: { ...s.flash, [m.keyId]: kind } }));
        flashTimers.set(
          m.keyId,
          setTimeout(() => set((s) => {
            const { [m.keyId]: _, ...rest } = s.flash;
            return { flash: rest };
          }), m.ok ? 350 : 1600),
        );
        if (!m.ok && m.error) get().showToast(m.error);
        return;
      }
      case 'desktopInfo':
        set({ desktopInfo: m.info, desktop: true });
        return;
      case 'error':
        get().showToast(m.message);
        return;
      case 'saved':
        if (!m.ok) get().showToast(m.error ?? 'Not saved.');
        return;
    }
  },
}));
