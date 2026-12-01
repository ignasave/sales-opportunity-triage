import { createContext, useContext, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Role } from '../contracts/types/fact';
import { SelectInput } from '@/components/SelectInput';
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
    <label className="flex items-center gap-2 text-muted-foreground">
      {t('roleSwitch.label')}
      <SelectInput
        className="text-foreground"
        value={role}
        onChange={(event) => setRole(event.currentTarget.value as Role)}
        options={Object.keys(en.role).map((code) => ({
          value: code,
          label: t('roleSwitch.option', { role: t(`role.${code}`) }),
        }))}
      />
    </label>
  );
}
