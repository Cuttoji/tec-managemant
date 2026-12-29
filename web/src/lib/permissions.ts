/** What an action or page needs. Everyone signed in is `staff`. */
export type Need = 'staff' | 'admin' | 'assets' | 'locations' | 'stock';

export interface Actor {
  id: number;
  name: string;
  email: string;
  role: string;
  canEditAssets: boolean;
  canManageLocations: boolean;
  canManageStock: boolean;
}

export const isAdmin = (user: Pick<Actor, 'role'>) => user.role === 'ADMIN';

export function can(user: Actor, need: Need): boolean {
  if (isAdmin(user)) return true;
  switch (need) {
    case 'staff': return true;
    case 'assets': return user.canEditAssets;
    case 'locations': return user.canManageLocations;
    case 'stock': return user.canManageStock;
    case 'admin': return false;
  }
}
