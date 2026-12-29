import 'server-only';

import bcrypt from 'bcryptjs';
import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { db } from './db';
import { clearLimit, overLimit } from './limit';
import { can, type Actor, type Need } from './permissions';

class TooManyTries extends CredentialsSignin {
  code = 'limit';
}

// Compared when the email is unknown, so the answer takes as long as for a real account.
const NO_USER_HASH = bcrypt.hashSync('no such user', 10);

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  session: { strategy: 'jwt', maxAge: 8 * 3600 },
  // Cookies ignore the port, so the default name would sign staff out of the old app on localhost.
  cookies: { sessionToken: { name: 'tec-manage-session' } },
  pages: { signIn: '/login', error: '/login' },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize({ email, password }) {
        if (typeof email !== 'string' || typeof password !== 'string') return null;
        const key = `login:${email.trim().toLowerCase()}`;
        if (overLimit(key, 10, 15)) throw new TooManyTries();
        const user = await db.user.findUnique({ where: { email: email.trim() } });
        const match = await bcrypt.compare(password, user?.passwordHash ?? NO_USER_HASH);
        if (!user?.isActive || !match) return null;
        clearLimit(key);
        return { id: `${user.id}.${user.sessionVersion}` };
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      session.user.id = token.sub ?? '';
      return session;
    },
  },
});

/** The signed-in user, read from the database on every request so changes apply at once. */
export const getUser = cache(async (): Promise<Actor | null> => {
  const [id, version] = ((await auth())?.user?.id ?? '').split('.').map(Number);
  if (!id) return null;
  const user = await db.user.findUnique({
    where: { id, isActive: true, sessionVersion: version },
    select: {
      id: true, name: true, email: true, role: true,
      canEditAssets: true, canManageLocations: true, canManageStock: true,
    },
  });
  return user;
});

/** For pages: sends visitors to the login page and staff without the right to the home page. */
export async function requireUser(need: Need = 'staff'): Promise<Actor> {
  const user = await getUser();
  if (!user) redirect('/login');
  if (!can(user, need)) redirect('/');
  return user;
}
