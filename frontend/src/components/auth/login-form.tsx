'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { login } from '@/lib/auth';
import { loginSchema, type LoginInput } from '@/lib/validators';

export function LoginForm({ callbackUrl = '/' }: { callbackUrl?: string }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginInput) {
    setFormError(null);
    try {
      await login(values.email, values.password, callbackUrl);
      toast.success('เข้าสู่ระบบสำเร็จ');
      router.replace(callbackUrl);
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'เข้าสู่ระบบไม่สำเร็จ';
      setFormError(message);
      toast.error(message);
    }
  }

  return (
    <Card className="w-full max-w-sm border-0 bg-transparent shadow-none md:max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">เข้าสู่ระบบ</CardTitle>
        <CardDescription>
          Tec Manage — ระบบบริหารจัดการครุภัณฑ์และงานซ่อมบำรุง
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          id="login-form"
          data-testid="login-form"
          className="space-y-4"
          noValidate
          onSubmit={handleSubmit(onSubmit)}
        >
          <div className="space-y-2">
            <Label htmlFor="email">อีเมล</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              data-testid="login-email"
              aria-invalid={errors.email ? 'true' : undefined}
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-sm text-destructive" role="alert">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">รหัสผ่าน</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              data-testid="login-password"
              aria-invalid={errors.password ? 'true' : undefined}
              {...register('password')}
            />
            {errors.password ? (
              <p className="text-sm text-destructive" role="alert">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          {formError ? (
            <p
              role="alert"
              data-testid="login-error"
              className="text-sm text-destructive"
            >
              {formError}
            </p>
          ) : null}

          <Button
            type="submit"
            className="w-full"
            disabled={isSubmitting}
            data-testid="login-submit"
          >
            {isSubmitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
