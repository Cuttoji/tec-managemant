import { randomBytes } from 'node:crypto';

/** 128 random bits for a QR label, so the address of a machine cannot be guessed. */
export const newCode = () => randomBytes(16).toString('base64url');
