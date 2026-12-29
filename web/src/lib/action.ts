import 'server-only';

import { Prisma } from '@prisma/client';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getUser } from './auth';
import { UserError } from './errors';
import { can, type Actor, type Need } from './permissions';

/** What to say when a value that must be unique is taken: [field, message] by index name. */
const TAKEN: Record<string, [string, string]> = {
  Asset_serial_key: ['serial', 'Serial นี้มีในทะเบียนแล้ว'],
  Asset_tag_key: ['tag', 'รหัสเครื่องนี้มีในทะเบียนแล้ว'],
  User_email_key: ['email', 'อีเมลนี้มีผู้ใช้แล้ว'],
  Part_code_key: ['code', 'รหัสอะไหล่นี้มีแล้ว'],
  Claim_number_key: ['number', 'เลขที่เคลมนี้มีแล้ว'],
  RepairJob_openFor_key: ['assetId', 'เครื่องนี้มีงานซ่อมที่ยังไม่จบอยู่แล้ว'],
};

export interface Result {
  error?: string;
  fields?: Record<string, string>;
  message?: string;
}
export type FormAction = (form: FormData) => Promise<Result>;

/** Turns any failure into something the form can show. */
export function failure(error: unknown): Result {
  if (error instanceof UserError) return { error: error.message, fields: error.fields };
  if (error instanceof z.ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[String(issue.path[0] ?? '')] ??= issue.message;
    return { error: 'กรุณาตรวจข้อมูลที่กรอก', fields };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      const [field, message] = TAKEN[String(error.meta?.target)] ?? ['', 'ข้อมูลนี้มีอยู่แล้วในระบบ'];
      return { error: message, fields: { [field]: message } };
    }
    if (error.code === 'P2003') return { error: 'ทำไม่ได้ เพราะมีข้อมูลอื่นใช้รายการนี้อยู่' };
    if (error.code === 'P2025') return { error: 'ไม่พบรายการนี้ อาจถูกลบไปแล้ว' };
  }
  console.error(error);
  return { error: 'ระบบทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง' };
}

/**
 * A server action that checks the user's rights and the form before it runs.
 * Return a message to show, or a path (starts with "/") to open.
 */
export function action<S extends z.ZodType>(
  need: Need,
  schema: S,
  run: (input: z.output<S>, user: Actor) => Promise<string | void>,
): FormAction {
  return async (form) => {
    let done: string | void;
    try {
      const user = await getUser();
      if (!user) throw new UserError('หมดเวลาการใช้งาน กรุณาเข้าสู่ระบบใหม่');
      if (!can(user, need)) throw new UserError('คุณไม่มีสิทธิ์ทำรายการนี้');
      done = await run(schema.parse(Object.fromEntries(form)), user);
    } catch (error) {
      return failure(error);
    }
    // redirect() works by throwing, so it must stay outside the try block.
    if (done?.startsWith('/')) redirect(done);
    refresh();
    return { message: done || 'บันทึกแล้ว' };
  };
}
