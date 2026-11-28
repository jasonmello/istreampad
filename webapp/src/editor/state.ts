// Editor selection and the "edit, show at once, save shortly after" loop.
import { create } from 'zustand';
import type { Profile } from '@istreampad/shared';
import { send } from '../net';
import { useDeck } from '../store';

interface EditorState {
  pageId: string | null;
  keyId: string | null;
  orientation: 'portrait' | 'landscape';
  select(keyId: string | null): void;
  openPage(pageId: string): void;
  setOrientation(o: 'portrait' | 'landscape'): void;
}

export const useEditor = create<EditorState>((set) => ({
  pageId: null,
  keyId: null,
  orientation: 'portrait',
  select: (keyId) => set({ keyId }),
  openPage: (pageId) => set({ pageId, keyId: null }),
  setOrientation: (orientation) => set({ orientation }),
}));

let timer: ReturnType<typeof setTimeout> | undefined;

/** Applies an edit to the local profile now and sends it to the agent 250 ms after the last change. */
export function edit(fn: (p: Profile) => Profile): void {
  const current = useDeck.getState().profile;
  if (!current) return;
  const next = fn(current);
  if (next === current) return;
  useDeck.setState({ profile: next });
  clearTimeout(timer);
  timer = setTimeout(() => {
    const p = useDeck.getState().profile;
    if (p && !send({ t: 'saveProfile', profile: p })) useDeck.getState().showToast('Not saved: the agent is not reachable.');
  }, 250);
}
