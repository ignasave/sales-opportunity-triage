import { Group, SegmentedControl, Text } from '@mantine/core';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Role } from '../contracts/types/fact';
import { en } from './locales/en';

const RoleContext = createContext<{ role: Role; setRole: (role: Role) => void }>({
  role: 'manager',
  setRole: () => {},
});

/** The role is only a label on what gets saved. It grants and blocks nothing (D23). */
export const useRole = () => useContext(RoleContext).role;

export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role>('manager');
  return <RoleContext value={{ role, setRole }}>{children}</RoleContext>;
}

export function RoleSwitch() {
  const { t } = useTranslation();
  const { role, setRole } = useContext(RoleContext);
  return (
    <Group gap="xs">
      <Text id="role-switch-label">{t('roleSwitch.label')}</Text>
      <SegmentedControl
        aria-labelledby="role-switch-label"
        value={role}
        onChange={(value) => setRole(value as Role)}
        data={Object.keys(en.role).map((code) => ({ value: code, label: t(`role.${code}`) }))}
      />
      <Text size="sm">{t('roleSwitch.simulated')}</Text>
    </Group>
  );
}
