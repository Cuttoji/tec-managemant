import { Tabs } from '@/ui/parts';

export const SettingsTabs = ({ current }: { current: 'users' | 'line' | 'history' }) => (
  <Tabs
    current={current}
    items={[
      { key: 'users', label: 'ผู้ใช้', href: '/settings/users' },
      { key: 'line', label: 'แจ้งเตือน LINE', href: '/settings/line' },
      { key: 'history', label: 'ประวัติการแก้ไข', href: '/settings/history' },
    ]}
  />
);
