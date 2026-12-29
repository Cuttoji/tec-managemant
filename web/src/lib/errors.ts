/** A problem the user can read and fix. Any other error is logged and shown as a general message. */
export class UserError extends Error {
  constructor(message: string, public fields?: Record<string, string>) {
    super(message);
  }
}
