import { can, type AdminArea, type Staff } from '@trendly/shared';
import { createContext, useContext } from 'react';

export const StaffContext = createContext<Staff | null>(null);

/** The signed-in staff member, and what their role allows. Hiding buttons is a courtesy; the API decides. */
export function useStaff() {
  const me = useContext(StaffContext);
  if (!me) throw new Error('useStaff is only for signed-in screens');
  return { me, can: (level: 'view' | 'edit', area: AdminArea) => can(me.role, level, area) };
}
