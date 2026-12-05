import React from 'react';
import { AutomationConsole } from '../../../shared/automation/AutomationConsole';
import { AutomationCatalog } from './AutomationCatalog';

type ConsoleProps = React.ComponentProps<typeof AutomationConsole>;

export interface MobileAutomationTabProps {
  token: string;
  canManage: boolean;
  theme: ConsoleProps['theme'];
  isDark: boolean;
  revision: number;
}

export const MobileAutomationTab: React.FC<MobileAutomationTabProps> = ({
  token,
  canManage,
  theme,
  isDark,
  revision,
}) => (
  <AutomationConsole
    token={token}
    canManage={canManage}
    device="mobile"
    theme={theme}
    isDark={isDark}
    revision={revision}
    Catalog={AutomationCatalog}
  />
);

export default MobileAutomationTab;
