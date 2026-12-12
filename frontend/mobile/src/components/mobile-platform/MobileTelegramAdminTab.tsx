import React from 'react';
import { AdminTelegramConsole } from '../../../../shared/telegram/AdminTelegramConsole';
import { MobileCustomSelect, MobileSheetStack } from '../MobileCustomSelect';
import { useModalBackHandler } from '../../utils/navigation';

export interface MobileTelegramAdminTabProps {
  token: string;
  canManage: boolean;
  isDark: boolean;
  revision?: number;
  onToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
  onUnauthorized?: () => void;
}

export const MobileTelegramAdminTab: React.FC<MobileTelegramAdminTabProps> = ({
  token,
  canManage,
  isDark,
  revision,
  onToast,
  onUnauthorized,
}) => {
  return (
    <div style={{ paddingBottom: '4.5rem' }}>
      <AdminTelegramConsole
        device="mobile"
        token={token}
        canManage={canManage}
        isDark={isDark}
        revision={revision}
        onToast={onToast}
        onUnauthorized={onUnauthorized}
        useBackHandler={useModalBackHandler}
        MobileSheetStackComponent={MobileSheetStack}
        renderMobileSelect={({ value, onChange, options, title, placeholder, ariaLabel }) => (
          <MobileCustomSelect
            value={value}
            onChange={onChange}
            options={options}
            title={title}
            placeholder={placeholder}
            ariaLabel={ariaLabel}
            isDark={isDark}
          />
        )}
      />
    </div>
  );
};

export default MobileTelegramAdminTab;
