'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { ROLE_OPTIONS } from '@/components/users/user-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  userCreateSchema,
  userUpdateSchema,
  type UserCreateInput,
  type UserCreateValues,
  type UserUpdateInput,
  type UserUpdateValues,
} from '@/lib/validators';
import { cn } from '@/lib/utils';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

function CreateUserForm({
  defaultValues,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  defaultValues?: Partial<UserCreateValues>;
  submitLabel: string;
  onSubmit: (values: UserCreateInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UserCreateValues, unknown, UserCreateInput>({
    resolver: zodResolver(userCreateSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: 'TECHNICIAN',
      primarySkill: '',
      ...defaultValues,
    },
  });

  return (
    <form
      data-testid="user-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="user-name">ชื่อ *</Label>
          <Input id="user-name" aria-invalid={errors.name ? 'true' : undefined} {...register('name')} />
          <FieldError message={errors.name?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="user-email">อีเมล *</Label>
          <Input
            id="user-email"
            type="email"
            aria-invalid={errors.email ? 'true' : undefined}
            {...register('email')}
          />
          <FieldError message={errors.email?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="user-password">รหัสผ่าน *</Label>
          <Input
            id="user-password"
            type="password"
            aria-invalid={errors.password ? 'true' : undefined}
            {...register('password')}
          />
          <FieldError message={errors.password?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="user-role">บทบาท *</Label>
          <select
            id="user-role"
            className={cn(selectClassName)}
            aria-invalid={errors.role ? 'true' : undefined}
            {...register('role')}
          >
            {ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldError message={errors.role?.message} />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="user-primary-skill">ทักษะหลัก</Label>
          <Input id="user-primary-skill" {...register('primarySkill')} />
          <FieldError message={errors.primarySkill?.message} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="user-form-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function EditUserForm({
  defaultValues,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  defaultValues?: Partial<UserUpdateValues> & { email?: string };
  submitLabel: string;
  onSubmit: (values: UserUpdateInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UserUpdateValues, unknown, UserUpdateInput>({
    resolver: zodResolver(userUpdateSchema),
    defaultValues: {
      name: '',
      primarySkill: '',
      ...defaultValues,
    },
  });

  return (
    <form
      data-testid="user-form"
      className="space-y-4"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="user-email">อีเมล</Label>
        <Input id="user-email" value={defaultValues?.email ?? ''} readOnly disabled />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="user-name">ชื่อ *</Label>
        <Input id="user-name" aria-invalid={errors.name ? 'true' : undefined} {...register('name')} />
        <FieldError message={errors.name?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="user-primary-skill">ทักษะหลัก</Label>
        <Input id="user-primary-skill" {...register('primarySkill')} />
        <FieldError message={errors.primarySkill?.message} />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            ยกเลิก
          </Button>
        ) : null}
        <Button type="submit" data-testid="user-form-submit" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังบันทึก...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

type UserFormProps =
  | {
      mode: 'create';
      defaultValues?: Partial<UserCreateValues>;
      submitLabel?: string;
      onSubmit: (values: UserCreateInput) => Promise<void>;
      onCancel?: () => void;
    }
  | {
      mode: 'edit';
      defaultValues?: Partial<UserUpdateValues> & { email?: string };
      submitLabel?: string;
      onSubmit: (values: UserUpdateInput) => Promise<void>;
      onCancel?: () => void;
    };

/** ฟอร์มผู้ใช้ — โหมด create (name/email/password/role/primarySkill) หรือ edit (name/primarySkill) */
export function UserForm(props: UserFormProps) {
  if (props.mode === 'create') {
    return (
      <CreateUserForm
        defaultValues={props.defaultValues}
        submitLabel={props.submitLabel ?? 'เพิ่มผู้ใช้'}
        onSubmit={props.onSubmit}
        onCancel={props.onCancel}
      />
    );
  }
  return (
    <EditUserForm
      defaultValues={props.defaultValues}
      submitLabel={props.submitLabel ?? 'บันทึก'}
      onSubmit={props.onSubmit}
      onCancel={props.onCancel}
    />
  );
}
