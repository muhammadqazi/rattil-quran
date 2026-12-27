import { router } from 'expo-router';
import { createContext, useContext, useMemo, type PropsWithChildren, type ReactNode } from 'react';

type DrawerApi = {
  /** Opens the full-screen menu. */
  open: () => void;
  close: () => void;
  isOpen: boolean;
};

const DrawerContext = createContext<DrawerApi | null>(null);

/** The app menu, for any screen's menu button. */
export const useDrawer = () => useContext(DrawerContext);

/**
 * The redesign replaced the sliding side drawer with a full-screen menu route (`/menu`). This
 * keeps the old API, so every screen's menu button now opens that page.
 */
export function SideDrawer({ children }: PropsWithChildren<{ menu?: ReactNode; edgeEnabled?: boolean }>) {
  const api = useMemo<DrawerApi>(() => ({ open: () => router.push('/menu'), close: () => {}, isOpen: false }), []);
  return <DrawerContext.Provider value={api}>{children}</DrawerContext.Provider>;
}
