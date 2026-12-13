import React from 'react';
import { CatalogFieldError } from '../../../shared/catalog/CatalogFieldValidationUI';
import { catalogInvalidInputStyle } from '../../../shared/catalog/catalogFieldValidationStyles';
import { formatCatalogCardSpecLine } from '../../../shared/catalog/catalogCardHelpers';
import { isProductFeatured, resolvePrimaryImageFocus, resolveProductPromoDisplay } from '../../../shared/catalog/productFocusAndPromo';
import { applyThumbnailErrorFallback, toProductCardThumbnailUrl } from '../../../shared/media/productThumbnailUrl';
import { resolveEnabledPaymentFamilies } from '../../../shared/finance/checkoutPaymentUtils';
import { PendingPaymentBanner } from '../../../shared/finance/PendingPaymentBanner';
import { getItemModerationMeta } from '../../../shared/moderation/itemModerationBadge';
import { FEATURE_MERCHANT_SPONSORED_ADS_ENABLED } from '../../../shared/monetization/featureFlags';
import { DesktopCustomSelect } from '../components/DesktopCustomSelect';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { getChatFirstName, type ItemCategoryType, PRODUCT_TYPE_META } from '../constants/catalogDomainConstants';
import { API_BASE } from '../utils/apiClient';
import { appendViewParam, resolveAuthenticatedRedirect } from '../utils/authSync';
import { smartBack } from '../utils/navigation';
import { normalizeNotification, parseModerationCase } from '../utils/notificationHelpers';
import { isPlatformAdmin, isSuperAdmin } from '../utils/rbac';
import {
  MerchantComplianceWidget,
  MerchantSuspendTimelineCard,
} from '../../../shared/compliance/MerchantComplianceComponents';
import { AlertCircle, Archive, ArrowLeft, ArrowRight, Bot, Check, CheckCircle2, ChevronRight, Clock, Edit3, Eye, FileText, Layers, Loader, Loader2, Lock, Mail, MessageSquare, Package, Paperclip, Plus, RefreshCw, RotateCcw, Scale, Search, Send, ShieldAlert, ShieldCheck, Sparkles, Star, Store, User, X, XCircle } from 'lucide-react';

const PlatformRolePortal = React.lazy(() => import('../components/PlatformRolePortal').then(m => ({ default: m.PlatformRolePortal })))
const MerchantAdminShell = React.lazy(() => import('../components/MerchantAdminShell').then(m => ({ default: m.MerchantAdminShell })))
const QuotaDashboardWidget = React.lazy(() => import('../components/SubscriptionModal').then(m => ({ default: m.QuotaDashboardWidget })))
const AnalyticsPage = React.lazy(() => import('../components/AnalyticsPage').then(m => ({ default: m.AnalyticsPage })))
const MerchantAdsView = React.lazy(() => import('../../../shared/monetization/MerchantAdsView').then(m => ({ default: m.MerchantAdsView })))
const DesktopMerchantSettingsView = React.lazy(() => import('../views/DesktopMerchantSettingsView').then(m => ({ default: m.DesktopMerchantSettingsView })))
const DesktopCategoryTaxonomyManager = React.lazy(() => import('../views/DesktopCategoryTaxonomyManager').then(m => ({ default: m.DesktopCategoryTaxonomyManager })))
const DesktopAccountSecurityView = React.lazy(() => import('../views/DesktopAccountSecurityView').then(m => ({ default: m.DesktopAccountSecurityView })))
const PlatformPoliciesView = React.lazy(() => import('../components/PlatformPoliciesView').then(m => ({ default: m.PlatformPoliciesView })))
const DesktopMerchantNotificationsView = React.lazy(() => import('../views/DesktopMerchantNotificationsView').then(m => ({ default: m.DesktopMerchantNotificationsView })))
const DesktopMerchantHelpView = React.lazy(() => import('../views/DesktopMerchantHelpView').then(m => ({ default: m.DesktopMerchantHelpView })))
const SubscriptionPage = React.lazy(() => import('../components/SubscriptionModal').then(m => ({ default: m.SubscriptionPage })))
const AdminRBACManagement = React.lazy(() => import('../components/AdminRBACManagement').then(m => ({ default: m.AdminRBACManagement })))
const DesktopShareCatalogView = React.lazy(() => import('../components/DesktopShareCatalogView').then(m => ({ default: m.DesktopShareCatalogView })))

interface FlexibleSetter {
  (updater: (prev: any) => any): void;
  (value: any): void;
}

export interface DesktopMerchantAdminViewProps {
  activityCategory: any;
  activityHasMore: any;
  activityLimit: any;
  activityLoading: any;
  activityLogs: any[];
  activityPage: any;
  activitySearch: any;
  activitySearchInput: any;
  activitySearchTimerRef: any;
  activitySelectedLog: any;
  activityTotal: any;
  adminActiveFilter: any;
  adminCategoryCounts: any;
  adminClassFilter: any;
  adminPage: any;
  adminPerPage: any;
  adminProductTypeFilter: any;
  adminSearch: any;
  adminSortBy: any;
  adminTab: any;
  adminUser: any;
  analyticsData: any;
  analyticsLoading: any;
  analyticsPeriod: any;
  authFetch: any;
  availableAdminCategories: string[];
  availableProductTypes: any[];
  backupPasswordError: any;
  backupPasswordForm: any;
  backupPasswordLoading: any;
  backupPasswordSuccess: any;
  catalogMetrics: any;
  copiedActivityDiff: any;
  csatComment: any;
  csatHoverRating: any;
  csatRating: any;
  desktopSuspendedView: any;
  desktopTicketChatContainerRef: any;
  dismissAboutOnboarding: any;
  displayedAdminItems: any[];
  displayedTotalItems: any;
  displayedTotalPages: any;
  extendingActivity: any;
  extractTicketFromNotif: any;
  faunas: any[];
  fetchActivityLogs: any;
  fetchAnalytics: any;
  fetchDetails: any;
  fetchMyQuota: any;
  fetchNotificationsFromBackend: any;
  fetchSupportTickets: any;
  fetchTicketDetails: any;
  filteredNotifications: any[];
  filteredTickets: any[];
  firstPasswordError: any;
  firstPasswordFieldErrors: any;
  firstPasswordForm: any;
  firstPasswordLoading: any;
  formatRupiah: any;
  getAuthHeaders: any;
  getCategoryOptionsForType: (type?: any) => string[];
  getStoreSlug: () => string | null;
  goToCatalog: any;
  handleAddMasterOption: (field: any, val: string, setter?: any) => any;
  handleCatalogDeleted: (deletedSlug: string, remainingStores: any[], sessionRotated?: boolean) => void;
  handleClearSelectedNotification: any;
  handleDeleteMasterOption: (field: any, val: string) => any;
  handleDownloadDocument: any;
  handleExportCatalog: any;
  handleExtendStoreActivity: any;
  handleFirstPasswordSubmit: any;
  handleGoogleSSO: any;
  handleLoginSubmit: any;
  handleCoverUpload: any;
  handleLogoUpload: any;
  handleLogout: any;
  handleMarkAllAsRead: any;
  handleMarkAsRead: any;
  handleNavigateToTicketFromNotif: any;
  handleNotifFilterChange: any;
  handleOpenAppealTicket: any;
  handleOpenFixItem: any;
  handleProfileUpdate: any;
  handleResetProfileBackupPassword: any;
  handleSafeExternalRedirect: any;
  handleSaveBackupPassword: any;
  handleSelectAdminTab: any;
  handleSendProfileBackupOTP: any;
  handleSettingsSave: any;
  handleStableLogout: any;
  handleStartOrOpenAppeal: any;
  handleSubmitCSAT: any;
  handleSwitchStore: any;
  handleThemeSelect: any;
  handleTrackNotifClick: any;
  handleUploadSupportAttachment: any;
  initialProofOrder: any;
  initialProofUrl: any;
  initialSubscriptionOrders: any;
  isExportingActivity: any;
  isHybridStore: any;
  isPasswordChanged: any;
  isRealHumanAdminMessage: any;
  isReservedStoreSlug: any;
  isServerFiltering: any;
  isStartingAppeal: any;
  isStoreOwner: any;
  isSubmittingCSAT: any;
  isSubmittingReply: any;
  isSubmittingTicket: any;
  isSuspendedAccount: any;
  isUploadingAttachment: any;
  isUserNavRef: any;
  loadData: any;
  loadMoreNotifications: any;
  loading: any;
  loadingTickets: any;
  loginError: any;
  loginFieldErrors: any;
  loginForm: any;
  loginLoading: any;
  coverUploading: any;
  logoUploading: any;
  markTicketIdRead: (id: string | number) => void;
  masterCategoryContextTab: any;
  merchantTicketTextareaRef: any;
  messagesEndRef: any;
  newClassInput: any;
  newTicketForm: any;
  notifCategoryFilter: any;
  notifFilter: any;
  notifHasMore: any;
  notifInitialLoading: any;
  notifLoadingMore: any;
  notifPage: any;
  notifSearchQuery: any;
  notifSecurityCount: any;
  notifSupportCount: any;
  notifBillingCount: any;
  notifSentinelRef: any;
  notifSystemCount: any;
  notifications: any[];
  openArchiveConfirmModal: any;
  openAttachmentLightbox: any;
  openCreateModal: any;
  openDocumentPreview: any;
  openEditModal: (item: any) => any;
  openForgotPasswordModal: any;
  openStoreChooserModal: any;
  pendingStoreCover: any;
  pendingStoreLogo: any;
  platformSettings: any;
  popoverNotifications: any;
  productTypeCounts: any;
  profileError: any;
  profileFieldErrors: any;
  profileForm: any;
  profileLoading: any;
  profileOtpCode: any;
  profileOtpCooldown: any;
  profileOtpError: any;
  profileOtpLoading: any;
  profileOtpSent: any;
  profileOtpSuccess: any;
  profilePasswordMode: any;
  profileSubTab: any;
  profileSuccess: any;
  readCount: any;
  readTicketIds: Set<string>;
  resolveActiveStoreSlug: any;
  selectedNotificationDetail: any;
  selectedTicket: { messages: any[]; [key: string]: any } | null;
  setActivityCategory: FlexibleSetter;
  setActivityLimit: FlexibleSetter;
  setActivityPage: FlexibleSetter;
  setActivitySearch: FlexibleSetter;
  setActivitySearchInput: FlexibleSetter;
  setActivitySelectedLog: FlexibleSetter;
  setAdminActiveFilter: FlexibleSetter;
  setAdminClassFilter: FlexibleSetter;
  setAdminPage: FlexibleSetter;
  setAdminPerPage: FlexibleSetter;
  setAdminProductTypeFilter: FlexibleSetter;
  setAdminSearch: FlexibleSetter;
  setAdminSortBy: FlexibleSetter;
  setAdminTab: FlexibleSetter;
  setAnalyticsPeriod: FlexibleSetter;
  setBackupPasswordError: FlexibleSetter;
  setBackupPasswordForm: FlexibleSetter;
  setBackupPasswordSuccess: FlexibleSetter;
  setCopiedActivityDiff: FlexibleSetter;
  setCsatComment: FlexibleSetter;
  setCsatHoverRating: FlexibleSetter;
  setCsatRating: FlexibleSetter;
  setDesktopSuspendedView: FlexibleSetter;
  setFirstPasswordFieldErrors: FlexibleSetter;
  setFirstPasswordForm: FlexibleSetter;
  setIsExportingActivity: FlexibleSetter;
  setIsSubmittingReply: FlexibleSetter;
  setIsSubmittingTicket: FlexibleSetter;
  setLoginFieldErrors: FlexibleSetter;
  setLoginForm: FlexibleSetter;
  setMasterCategoryContextTab: FlexibleSetter;
  setNewClassInput: FlexibleSetter;
  setNewTicketForm: FlexibleSetter;
  setNotifSearchQuery: FlexibleSetter;
  setPendingNotifDelete: FlexibleSetter;
  setPendingStoreCover: FlexibleSetter;
  setPendingStoreLogo: FlexibleSetter;
  setProfileFieldErrors: FlexibleSetter;
  setProfileForm: FlexibleSetter;
  setProfileOtpCode: FlexibleSetter;
  setProfileOtpError: FlexibleSetter;
  setProfileOtpSuccess: FlexibleSetter;
  setProfilePasswordMode: FlexibleSetter;
  setProfileSubTab: FlexibleSetter;
  setRenameMasterModalData: FlexibleSetter;
  setSelectedNotificationDetail: FlexibleSetter;
  setSelectedTicket: FlexibleSetter;
  setServerAdminItems: FlexibleSetter;
  setSettingsFieldErrors: FlexibleSetter;
  setSettingsForm: FlexibleSetter;
  setSettingsSlug: FlexibleSetter;
  setSettingsSubTab: (sub: 'general' | 'contact' | 'about' | 'theme' | 'domain') => void;
  setShowBackupConfirmPasswordText: FlexibleSetter;
  setShowBackupCurrentPasswordText: FlexibleSetter;
  setShowBackupPasswordSection: FlexibleSetter;
  setShowBackupPasswordText: FlexibleSetter;
  setShowCreateStoreModal: FlexibleSetter;
  setShowCreateTicketModal: FlexibleSetter;
  setShowOfficialContactModal: FlexibleSetter;
  setShowSlugConfirmModal: FlexibleSetter;
  setShowStoreDropdown: FlexibleSetter;
  setShowSubscriptionModal: FlexibleSetter;
  setTicketFieldErrors: FlexibleSetter;
  setTicketFilter: FlexibleSetter;
  setTicketJumpPage: FlexibleSetter;
  setTicketLimit: FlexibleSetter;
  setTicketNewAttachments: FlexibleSetter;
  setTicketPage: FlexibleSetter;
  setTicketReplyAttachments: FlexibleSetter;
  setTicketReplyText: FlexibleSetter;
  setTicketSearch: FlexibleSetter;
  setTickets: FlexibleSetter;
  setToken: FlexibleSetter;
  setUserStores: FlexibleSetter;
  settings: any;
  settingsFieldErrors: any;
  settingsForm: any;
  settingsLoading: any;
  settingsSlug: any;
  settingsSubTab: any;
  settingsSuccess: any;
  showAboutOnboarding: any;
  showBackupConfirmPasswordText: any;
  showBackupCurrentPasswordText: any;
  showBackupPasswordSection: any;
  showBackupPasswordText: any;
  showCreateTicketModal: any;
  showOfficialContactModal: any;
  showSlugConfirmModal: any;
  showStoreDropdown: any;
  showToast: (message: string, type?: 'success' | 'error' | 'info', actionLabel?: string, onAction?: () => void) => void;
  slugCheckMessage: any;
  slugCheckStatus: any;
  storeQuota: any;
  storeSlug: any;
  subscriptionPlans: any[];
  supportAttachmentSrc: any;
  supportCreateIdemRef: any;
  supportReplyIdemRef: any;
  suspendedAppealInfo: any;
  themeMode: any;
  onToggleTheme?: () => void;
  ticketFieldErrors: any;
  ticketFilter: any;
  ticketJumpPage: any;
  ticketLimit: any;
  ticketMetrics: any;
  ticketNewAttachments: any[];
  ticketPage: any;
  ticketReplyAttachments: any[];
  ticketReplyText: any;
  ticketSearch: any;
  ticketTotalItems: any;
  ticketTotalPages: any;
  tickets: any[];
  token: any;
  totalCatalogItemsCount: any;
  totalNotificationsCount: any;
  unreadCount: any;
  unreadTicketsCount: any;
  userStores: any[];
}

export const DesktopMerchantAdminView: React.FC<DesktopMerchantAdminViewProps> = ({
  activityCategory,
  activityHasMore,
  activityLimit,
  activityLoading,
  activityLogs,
  activityPage,
  activitySearch,
  activitySearchInput,
  activitySearchTimerRef,
  activitySelectedLog,
  activityTotal,
  adminActiveFilter,
  adminCategoryCounts,
  adminClassFilter,
  adminPage,
  adminPerPage,
  adminProductTypeFilter,
  adminSearch,
  adminSortBy,
  adminTab,
  adminUser,
  analyticsData,
  analyticsLoading,
  analyticsPeriod,
  authFetch,
  availableAdminCategories,
  availableProductTypes,
  backupPasswordError,
  backupPasswordForm,
  backupPasswordLoading,
  backupPasswordSuccess,
  catalogMetrics,
  copiedActivityDiff,
  csatComment,
  csatHoverRating,
  csatRating,
  desktopSuspendedView,
  desktopTicketChatContainerRef,
  dismissAboutOnboarding,
  displayedAdminItems,
  displayedTotalItems,
  displayedTotalPages,
  extendingActivity,
  extractTicketFromNotif,
  faunas,
  fetchActivityLogs,
  fetchAnalytics,
  fetchDetails,
  fetchMyQuota,
  fetchNotificationsFromBackend,
  fetchSupportTickets,
  fetchTicketDetails,
  filteredNotifications,
  filteredTickets,
  firstPasswordError,
  firstPasswordFieldErrors,
  firstPasswordForm,
  firstPasswordLoading,
  formatRupiah,
  getAuthHeaders,
  getCategoryOptionsForType,
  getStoreSlug,
  goToCatalog,
  handleAddMasterOption,
  handleCatalogDeleted,
  handleClearSelectedNotification,
  handleDeleteMasterOption,
  handleDownloadDocument,
  handleExportCatalog,
  handleExtendStoreActivity,
  handleFirstPasswordSubmit,
  handleGoogleSSO,
  handleLoginSubmit,
  handleCoverUpload,
  handleLogoUpload,
  handleLogout,
  handleMarkAllAsRead,
  handleMarkAsRead,
  handleNavigateToTicketFromNotif,
  handleNotifFilterChange,
  handleOpenAppealTicket,
  handleOpenFixItem,
  handleProfileUpdate,
  handleResetProfileBackupPassword,
  handleSafeExternalRedirect,
  handleSaveBackupPassword,
  handleSelectAdminTab,
  handleSendProfileBackupOTP,
  handleSettingsSave,
  handleStableLogout,
  handleStartOrOpenAppeal,
  handleSubmitCSAT,
  handleSwitchStore,
  handleThemeSelect,
  handleTrackNotifClick,
  handleUploadSupportAttachment,
  initialProofOrder,
  initialProofUrl,
  initialSubscriptionOrders,
  isExportingActivity,
  isHybridStore,
  isPasswordChanged,
  isRealHumanAdminMessage,
  isReservedStoreSlug,
  isServerFiltering,
  isStartingAppeal,
  isStoreOwner,
  isSubmittingCSAT,
  isSubmittingReply,
  isSubmittingTicket,
  isSuspendedAccount,
  isUploadingAttachment,
  isUserNavRef,
  loadData,
  loadMoreNotifications,
  loading,
  loadingTickets,
  loginError,
  loginFieldErrors,
  loginForm,
  loginLoading,
  coverUploading,
  logoUploading,
  markTicketIdRead,
  masterCategoryContextTab,
  merchantTicketTextareaRef,
  messagesEndRef,
  newClassInput,
  newTicketForm,
  notifCategoryFilter,
  notifFilter,
  notifHasMore,
  notifInitialLoading,
  notifLoadingMore,
  notifPage,
  notifSearchQuery,
  notifSecurityCount,
  notifSupportCount,
  notifBillingCount,
  notifSentinelRef,
  notifSystemCount,
  notifications,
  openArchiveConfirmModal,
  openAttachmentLightbox,
  openCreateModal,
  openDocumentPreview,
  openEditModal,
  openForgotPasswordModal,
  openStoreChooserModal,
  pendingStoreCover,
  pendingStoreLogo,
  platformSettings,
  popoverNotifications,
  productTypeCounts,
  profileError,
  profileFieldErrors,
  profileForm,
  profileLoading,
  profileOtpCode,
  profileOtpCooldown,
  profileOtpError,
  profileOtpLoading,
  profileOtpSent,
  profileOtpSuccess,
  profilePasswordMode,
  profileSubTab,
  profileSuccess,
  readCount,
  readTicketIds,
  resolveActiveStoreSlug,
  selectedNotificationDetail,
  selectedTicket,
  setActivityCategory,
  setActivityLimit,
  setActivityPage,
  setActivitySearch,
  setActivitySearchInput,
  setActivitySelectedLog,
  setAdminActiveFilter,
  setAdminClassFilter,
  setAdminPage,
  setAdminPerPage,
  setAdminProductTypeFilter,
  setAdminSearch,
  setAdminSortBy,
  setAdminTab,
  setAnalyticsPeriod,
  setBackupPasswordError,
  setBackupPasswordForm,
  setBackupPasswordSuccess,
  setCopiedActivityDiff,
  setCsatComment,
  setCsatHoverRating,
  setCsatRating,
  setDesktopSuspendedView,
  setFirstPasswordFieldErrors,
  setFirstPasswordForm,
  setIsExportingActivity,
  setIsSubmittingReply,
  setIsSubmittingTicket,
  setLoginFieldErrors,
  setLoginForm,
  setMasterCategoryContextTab,
  setNewClassInput,
  setNewTicketForm,
  setNotifSearchQuery,
  setPendingNotifDelete,
  setPendingStoreCover,
  setPendingStoreLogo,
  setProfileFieldErrors,
  setProfileForm,
  setProfileOtpCode,
  setProfileOtpError,
  setProfileOtpSuccess,
  setProfilePasswordMode,
  setProfileSubTab,
  setRenameMasterModalData,
  setSelectedNotificationDetail,
  setSelectedTicket,
  setServerAdminItems,
  setSettingsFieldErrors,
  setSettingsForm,
  setSettingsSlug,
  setSettingsSubTab,
  setShowBackupConfirmPasswordText,
  setShowBackupCurrentPasswordText,
  setShowBackupPasswordSection,
  setShowBackupPasswordText,
  setShowCreateStoreModal,
  setShowCreateTicketModal,
  setShowOfficialContactModal,
  setShowSlugConfirmModal,
  setShowStoreDropdown,
  setShowSubscriptionModal,
  setTicketFieldErrors,
  setTicketFilter,
  setTicketJumpPage,
  setTicketLimit,
  setTicketNewAttachments,
  setTicketPage,
  setTicketReplyAttachments,
  setTicketReplyText,
  setTicketSearch,
  setTickets,
  setToken,
  setUserStores,
  settings,
  settingsFieldErrors,
  settingsForm,
  settingsLoading,
  settingsSlug,
  settingsSubTab,
  settingsSuccess,
  showAboutOnboarding,
  showBackupConfirmPasswordText,
  showBackupCurrentPasswordText,
  showBackupPasswordSection,
  showBackupPasswordText,
  showCreateTicketModal,
  showOfficialContactModal,
  showSlugConfirmModal,
  showStoreDropdown,
  showToast,
  slugCheckMessage,
  slugCheckStatus,
  storeQuota,
  storeSlug,
  subscriptionPlans,
  supportAttachmentSrc,
  supportCreateIdemRef,
  supportReplyIdemRef,
  suspendedAppealInfo,
  themeMode,
  onToggleTheme,
  ticketFieldErrors,
  ticketFilter,
  ticketJumpPage,
  ticketLimit,
  ticketMetrics,
  ticketNewAttachments,
  ticketPage,
  ticketReplyAttachments,
  ticketReplyText,
  ticketSearch,
  ticketTotalItems,
  ticketTotalPages,
  tickets,
  token,
  totalCatalogItemsCount,
  totalNotificationsCount,
  unreadCount,
  unreadTicketsCount,
  userStores
}) => {
  return (
    (
          /* ========================================================
             ADMIN SYSTEM WITH STRICT MULTI-TENANT GUARD
             ======================================================== */
          token && isPlatformAdmin(adminUser) ? (
            /* DEDICATED PLATFORM CENTRAL MANAGEMENT CONSOLE */
            <React.Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Memuat konsol platform...</div>}>
              <PlatformRolePortal
                token={token || ''}
                currentUser={adminUser}
                onLogout={handleStableLogout}
              />
            </React.Suspense>
          ) : token && !isPlatformAdmin(adminUser) && (typeof window !== 'undefined' && (window.location.pathname.toLowerCase() === '/admin' || window.location.pathname.toLowerCase().startsWith('/admin/'))) ? (
            /* MERCHANT USER ON GENERIC /admin ROUTE -> AUTO-REDIRECT TO STORE DASHBOARD */
            (() => {
              const dest = resolveAuthenticatedRedirect(adminUser, storeSlug);
              const pathOnly = dest.split('?')[0];
              if (pathOnly !== '/admin') {
                window.location.replace(dest);
              } else {
                const fallbackSlug = (adminUser as any)?.store_slug || (adminUser as any)?.stores?.[0]?.slug || localStorage.getItem('catavor_active_slug');
                window.location.replace(appendViewParam(fallbackSlug ? `/${fallbackSlug}/admin` : '/catalogs'));
              }
              return (
                <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                  Mengarahkan ke dashboard katalog...
                </div>
              );
            })()
          ) : token && !isStoreOwner ? (
            /* 403 FORBIDDEN ACCESS CARD FOR OTHER STORE OWNER */
            <div className="glass-panel animate-fade-in" style={{ maxWidth: '520px', margin: '4rem auto', padding: '2.5rem', textAlign: 'center' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', backgroundColor: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem', color: 'var(--status-danger-text, #b91c1c)' }}>
                <ShieldAlert size={32} />
              </div>
              
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--status-danger-text, #b91c1c)', textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: '0.25rem' }}>
                403 • Akses Admin Ditolak
              </span>
              
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.75rem' }}>
                Izin Pengelola Tidak Ditemukan
              </h2>
              
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: 1.6, marginBottom: '1.75rem' }}>
                Anda terautentikasi sebagai pengelola katalog <strong style={{ color: 'var(--primary-strong, var(--primary))' }}>"{adminUser?.store_slug || 'lain'}"</strong>, tetapi mencoba mengakses panel admin katalog <strong style={{ color: 'var(--status-danger-text, #b91c1c)' }}>"{storeSlug}"</strong>. Anda tidak memiliki wewenang untuk mengelola atau melihat data sensitif katalog ini.
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {adminUser?.store_slug && (
                  <button 
                    type="button" 
                    className="btn-primary" 
                    onClick={() => window.location.href = `/${adminUser.store_slug}/admin`}
                    style={{ padding: '0.75rem', fontSize: '0.88rem', fontWeight: 700, width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem' }}
                  >
                    <span>Ke Dashboard Katalog Saya ({adminUser.store_slug})</span>
                    <ArrowRight size={16} />
                  </button>
                )}
                
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={handleLogout}
                  style={{ padding: '0.75rem', fontSize: '0.85rem', fontWeight: 600, width: '100%' }}
                >
                  Keluar Sesi / Ganti Akun
                </button>
                
                <button 
                  type="button" 
                  onClick={() => {
                    const target = storeSlug && !isReservedStoreSlug(storeSlug) ? `/${storeSlug}` : '/';
                    window.location.href = target;
                  }}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.8rem', cursor: 'pointer', marginTop: '0.25rem', textDecoration: 'underline' }}
                >
                  Kembali ke Katalog Publik {storeSlug && !isReservedStoreSlug(storeSlug) ? storeSlug : ''}
                </button>
              </div>
            </div>
          ) : !token ? (
            /* ADMIN LOGIN SCREEN (DYNAMIC HIGH-CONTRAST DESIGN - PURE FORM WITHOUT HEADER) */
            <main className="catavor-store-login-shell" style={{
              minHeight: '100vh',
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'transparent',
              color: 'var(--text-primary)',
              padding: '2.5rem 1.5rem',
              boxSizing: 'border-box'
            }}>
              <div style={{
                width: '100%',
                maxWidth: '440px',
                backgroundColor: 'var(--bg-card)',
                borderRadius: '1.25rem',
                border: '1px solid var(--border-light)',
                padding: '2.5rem 2.25rem',
                boxShadow: 'var(--shadow-premium)',
                boxSizing: 'border-box'
              }} className="animate-fade-in catavor-store-login-card">
                <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
                  <div style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '1rem',
                    backgroundColor: 'var(--primary-glow)',
                    border: '1.5px solid var(--border-light)',
                    color: 'var(--primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 0.85rem auto',
                    overflow: 'hidden'
                  }}>
                    {settings?.store_logo_url ? (
                      <img src={settings.store_logo_url} alt={settings.store_title || storeSlug || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <Store size={28} />
                    )}
                  </div>
                  <h1 className="catavor-login-title" style={{
                    fontSize: '1.35rem',
                    fontWeight: 800,
                    color: 'var(--text-primary)',
                    margin: '0 0 0.35rem 0',
                    letterSpacing: '-0.02em',
                    fontFamily: 'var(--font-heading, "Outfit", sans-serif)'
                  }}>
                    Login Administrator
                  </h1>
                  <p style={{
                    fontSize: '0.84rem',
                    color: 'var(--text-secondary)',
                    margin: 0,
                    lineHeight: 1.5
                  }}>
                    Kelola etalase katalog &amp; pesanan {settings?.store_title ? `"${settings.store_title}"` : storeSlug ? `"${storeSlug}"` : 'bisnis Anda'}
                  </p>
                  <div style={{ marginTop: '0.65rem' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.2rem 0.65rem',
                      borderRadius: '999px',
                      backgroundColor: 'var(--primary-glow)',
                      color: 'var(--primary-strong, var(--primary))',
                      border: '1px solid var(--border-light)',
                      fontSize: '0.72rem',
                      fontWeight: 700
                    }}>
                      <ShieldCheck size={13} />
                      <span>Panel Pengelola Toko</span>
                    </span>
                  </div>
                </div>

                {loginError && (
                  <div style={{
                    padding: '0.75rem 1rem',
                    borderRadius: '0.75rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    color: 'var(--status-danger-text, #b91c1c)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    marginBottom: '1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    lineHeight: 1.45
                  }}>
                    <AlertCircle size={17} style={{ flexShrink: 0 }} />
                    <span>{loginError}</span>
                  </div>
                )}

                {/* Google SSO Login Button */}
                <button 
                  type="button" 
                  onClick={handleGoogleSSO}
                  disabled={loginLoading}
                  style={{ 
                    width: '100%', 
                    minHeight: '46px',
                    padding: '0.75rem 1rem', 
                    borderRadius: '0.75rem', 
                    backgroundColor: 'var(--bg-deep)', 
                    border: '1.5px solid var(--border-light)', 
                    color: 'var(--text-primary)', 
                    fontSize: '0.88rem', 
                    fontWeight: 700, 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    gap: '0.65rem', 
                    marginBottom: '1rem',
                    cursor: loginLoading ? 'not-allowed' : 'pointer',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                  </svg>
                  <span>Masuk dengan Google</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', margin: '0.2rem 0', gap: '0.75rem' }}>
                  <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 800, letterSpacing: '0.06em' }}>ATAU MASUK MANUAL</span>
                  <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-light)' }} />
                </div>

                <form noValidate onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', marginTop: '1rem' }}>
                  <div data-field-key="login_email">
                    <label htmlFor="desktop-merchant-login-email" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
                      Email Administrator
                    </label>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem',
                      padding: '0.72rem 0.95rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1.5px solid var(--border-light)',
                      minHeight: '44px',
                      ...catalogInvalidInputStyle(loginFieldErrors.email)
                    }}>
                      <Mail size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                      <input 
                        id="desktop-merchant-login-email"
                        type="email" 
                        autoComplete="email"
                        placeholder="admin@catavor.com" 
                        value={loginForm.email} 
                        onChange={(e) => {
                          setLoginForm({ ...loginForm, email: e.target.value });
                          if (loginFieldErrors.email) setLoginFieldErrors(prev => ({ ...prev, email: undefined }));
                        }}
                        style={{
                          flex: 1,
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-primary)',
                          fontSize: '0.9rem',
                          outline: 'none',
                          width: '100%'
                        }}
                      />
                    </div>
                    <CatalogFieldError message={loginFieldErrors.email} />
                  </div>

                  <div data-field-key="login_password">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <label htmlFor="desktop-merchant-login-password" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                        Kata Sandi
                      </label>
                      <button
                        type="button"
                        onClick={() => openForgotPasswordModal(loginForm.email || '')}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary-strong, var(--primary))',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          padding: 0
                        }}
                      >
                        Lupa Kata Sandi?
                      </button>
                    </div>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.65rem',
                      padding: '0.72rem 0.95rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--bg-deep)',
                      border: '1.5px solid var(--border-light)',
                      minHeight: '44px',
                      ...catalogInvalidInputStyle(loginFieldErrors.password)
                    }}>
                      <Lock size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                      <input 
                        id="desktop-merchant-login-password"
                        type="password" 
                        autoComplete="current-password"
                        placeholder="••••••••" 
                        value={loginForm.password} 
                        onChange={(e) => {
                          setLoginForm({ ...loginForm, password: e.target.value });
                          if (loginFieldErrors.password) setLoginFieldErrors(prev => ({ ...prev, password: undefined }));
                        }}
                        style={{
                          flex: 1,
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-primary)',
                          fontSize: '0.9rem',
                          outline: 'none',
                          width: '100%'
                        }}
                      />
                    </div>
                    <CatalogFieldError message={loginFieldErrors.password} />
                  </div>

                  <button 
                    type="submit" 
                    disabled={loginLoading}
                    style={{
                      width: '100%',
                      minHeight: '46px',
                      padding: '0.8rem',
                      borderRadius: '0.75rem',
                      backgroundColor: 'var(--primary)',
                      color: 'var(--on-primary, #ffffff)',
                      border: 'none',
                      fontWeight: 800,
                      fontSize: '0.92rem',
                      cursor: loginLoading ? 'not-allowed' : 'pointer',
                      boxShadow: '0 4px 14px var(--primary-glow)',
                      transition: 'all 0.2s ease',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      marginTop: '0.25rem'
                    }}
                  >
                    {loginLoading ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = storeSlug && !isReservedStoreSlug(storeSlug) ? `/${storeSlug}` : '/';
                      window.location.href = target;
                    }}
                    style={{
                      width: '100%',
                      minHeight: '40px',
                      background: 'transparent',
                      color: 'var(--text-muted)',
                      border: 'none',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      marginTop: '0.25rem'
                    }}
                  >
                    <ArrowLeft size={15} />
                    <span>Kembali ke Katalog Publik {settings?.store_title || storeSlug ? `(${settings?.store_title || storeSlug})` : ''}</span>
                  </button>
                </form>
              </div>
            </main>
          ) : (!isPasswordChanged && adminUser?.email === 'admin@catavor.local' && adminUser?.is_password_changed === false) ? (
            /* FIRST TIME PASSWORD REQUIREMENT */
            <div className="glass-panel animate-fade-in" style={{ maxWidth: '460px', margin: '4rem auto', padding: '2.5rem' }}>
              <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                <Lock size={36} style={{ color: 'var(--secondary)', marginBottom: '0.5rem' }} />
                <h2 style={{ fontSize: '1.5rem' }}>Ganti Password Pertama Kali</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                  Untuk alasan keamanan sistem, Administrator wajib mengubah password bawaan sebelum dapat menggunakan dashboard admin.
                </p>
              </div>

              {firstPasswordError && (
                <div className="alert-message alert-error">
                  {firstPasswordError}
                </div>
              )}

              <form noValidate onSubmit={handleFirstPasswordSubmit}>
                <div className="form-group" data-field-key="first_pwd_name">
                  <label htmlFor="desktop-first-pwd-name" className="form-label">Nama Lengkap Admin</label>
                  <input 
                    id="desktop-first-pwd-name"
                    type="text" 
                    autoComplete="name"
                    className="form-input"
                    value={firstPasswordForm.name}
                    onChange={(e) => {
                      setFirstPasswordForm({ ...firstPasswordForm, name: e.target.value });
                      if (firstPasswordFieldErrors.name) setFirstPasswordFieldErrors(prev => ({ ...prev, name: undefined }));
                    }}
                    style={catalogInvalidInputStyle(firstPasswordFieldErrors.name)}
                  />
                  <CatalogFieldError message={firstPasswordFieldErrors.name} />
                </div>
                <div className="form-group" data-field-key="first_pwd_email">
                  <label htmlFor="desktop-first-pwd-email" className="form-label">Email Admin</label>
                  <input 
                    id="desktop-first-pwd-email"
                    type="email" 
                    autoComplete="email"
                    className="form-input"
                    value={firstPasswordForm.email}
                    onChange={(e) => {
                      setFirstPasswordForm({ ...firstPasswordForm, email: e.target.value });
                      if (firstPasswordFieldErrors.email) setFirstPasswordFieldErrors(prev => ({ ...prev, email: undefined }));
                    }}
                    style={catalogInvalidInputStyle(firstPasswordFieldErrors.email)}
                  />
                  <CatalogFieldError message={firstPasswordFieldErrors.email} />
                </div>
                <div className="form-group" data-field-key="first_pwd_password">
                  <label htmlFor="desktop-first-pwd-new" className="form-label">Password Baru *</label>
                  <input 
                    id="desktop-first-pwd-new"
                    type="password" 
                    autoComplete="new-password"
                    className="form-input"
                    placeholder="Minimal 10 karakter..."
                    value={firstPasswordForm.password}
                    onChange={(e) => {
                      setFirstPasswordForm({ ...firstPasswordForm, password: e.target.value });
                      if (firstPasswordFieldErrors.password) setFirstPasswordFieldErrors(prev => ({ ...prev, password: undefined }));
                    }}
                    style={catalogInvalidInputStyle(firstPasswordFieldErrors.password)}
                  />
                  <CatalogFieldError message={firstPasswordFieldErrors.password} />
                </div>
                <div className="form-group" style={{ marginBottom: '1.5rem' }} data-field-key="first_pwd_confirm_password">
                  <label htmlFor="desktop-first-pwd-confirm" className="form-label">Konfirmasi Password Baru *</label>
                  <input 
                    id="desktop-first-pwd-confirm"
                    type="password" 
                    autoComplete="new-password"
                    className="form-input"
                    placeholder="Ketik ulang password baru..."
                    value={firstPasswordForm.confirm_password}
                    onChange={(e) => {
                      setFirstPasswordForm({ ...firstPasswordForm, confirm_password: e.target.value });
                      if (firstPasswordFieldErrors.confirm_password) setFirstPasswordFieldErrors(prev => ({ ...prev, confirm_password: undefined }));
                    }}
                    style={catalogInvalidInputStyle(firstPasswordFieldErrors.confirm_password)}
                  />
                  <CatalogFieldError message={firstPasswordFieldErrors.confirm_password} />
                </div>
                <button 
                  type="submit" 
                  className="btn-primary btn-full" 
                  disabled={firstPasswordLoading}
                >
                  {firstPasswordLoading ? 'Memproses...' : 'Perbarui Password & Masuk'}
                </button>
              </form>
            </div>
          ) : (
            /* ADMIN DASHBOARD (LOGGED IN & PASSWORD CHANGED) - MODERN SAAS SHELL */
            <React.Suspense fallback={<div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Memuat dashboard toko...</div>}>
            <MerchantAdminShell
              isSuspended={isSuspendedAccount}
              adminTab={adminTab}
              setAdminTab={handleSelectAdminTab}
              settings={settings}
              storeSlug={storeSlug}
              adminUser={adminUser}
              adminThemeMode={themeMode === 'dark' ? 'dark' : 'light'}
              onToggleAdminTheme={onToggleTheme}
              unreadCount={unreadCount}
              unreadTicketsCount={unreadTicketsCount}
              totalItemsCount={totalCatalogItemsCount}
              storeQuota={storeQuota}
              userStores={userStores}
              showStoreDropdown={showStoreDropdown}
              setShowStoreDropdown={setShowStoreDropdown}
              openStoreChooserModal={openStoreChooserModal}
              setShowCreateStoreModal={setShowCreateStoreModal}
              handleSwitchStore={handleSwitchStore}
              handleLogout={handleLogout}
              goToCatalog={goToCatalog}
              onOpenNotifications={() => {}}
              onClearSelectedNotification={handleClearSelectedNotification}
              notifications={popoverNotifications}
              onMarkAsRead={handleMarkAsRead}
              onMarkAllAsRead={handleMarkAllAsRead}
              onSelectNotification={(n) => {
                handleMarkAsRead(n.id);
                handleTrackNotifClick(n.id);
                const norm = normalizeNotification(n);
                if (norm.isModerationNotif || n.id === 'system_suspended_notice') {
                  setSelectedNotificationDetail(n);
                  try {
                    sessionStorage.setItem('catavor_active_desktop_notification_id', String(n.id));
                    sessionStorage.setItem('catavor_active_desktop_notification_data', JSON.stringify(n));
                  } catch {}
                  setAdminTab('notifications');
                  const slug = storeSlug || getStoreSlug();
                  if (slug) window.history.pushState({}, '', `/${slug}/admin/notifications?id=${n.id}`);
                  return;
                }
                if (norm.isTicketNotif) {
                  handleNavigateToTicketFromNotif(n);
                  return;
                }
                if (norm.isDirectNav && norm.subTab) {
                  setAdminTab(norm.subTab as any);
                  if (norm.settingsTab) setSettingsSubTab(norm.settingsTab as any);
                  const slug = getStoreSlug();
                  if (slug) window.history.pushState({}, '', `/${slug}/admin/${norm.subTab}`);
                } else if (norm.isDetail) {
                  setSelectedNotificationDetail(n);
                  setAdminTab('notifications');
                  const slug = storeSlug || getStoreSlug();
                  if (slug) window.history.pushState({}, '', `/${slug}/admin/notifications?id=${n.id}`);
                } else if (norm.isExternal && norm.actionUrl) {
                  handleSafeExternalRedirect(norm.actionUrl);
                } else {
                  setSelectedNotificationDetail(n);
                  try {
                    sessionStorage.setItem('catavor_active_desktop_notification_id', String(n.id));
                    sessionStorage.setItem('catavor_active_desktop_notification_data', JSON.stringify(n));
                  } catch {}
                  setAdminTab('notifications');
                  const slug = storeSlug || getStoreSlug();
                  if (slug) window.history.pushState({}, '', `/${slug}/admin/notifications?id=${n.id}`);
                }
              }}
              onOpenCreateItem={() => openCreateModal('physical')}
              onExportCatalog={handleExportCatalog}
              isPlatformAdminUser={isPlatformAdmin(adminUser)}
              isSuperAdminUser={isSuperAdmin(adminUser)}
            >
              {/* Persistent Compliance Strike Banner (QA #8 - non-blocking top banner above active tab) */}
              {!isSuspendedAccount && (settings?.slug || storeSlug) && (
                <MerchantComplianceWidget
                  storeSlug={settings?.slug || storeSlug}
                  device="desktop"
                  isDark={themeMode === 'dark'}
                  mode="banner"
                  onToast={showToast}
                />
              )}

              {/* Dormancy Inactivity Warning Banner (Free Tier Desktop - Dynamic Luxury Theme) */}
              {!isSuspendedAccount && settings.plan === 'free' && (settings.dormancy_status === 'warning_1' || settings.dormancy_status === 'warning_2') && (
                <div 
                  className="glass-panel animate-fade-in"
                  style={{
                    padding: '1.25rem 1.75rem',
                    borderRadius: '1rem',
                    backgroundColor: '#0f172a',
                    backgroundImage: 'linear-gradient(135deg, rgba(15, 23, 42, 0.96) 0%, rgba(30, 41, 59, 0.94) 100%)',
                    border: settings.dormancy_status === 'warning_2' ? '1px solid rgba(252, 165, 165, 0.42)' : '1px solid rgba(148, 163, 184, 0.25)',
                    boxShadow: settings.dormancy_status === 'warning_2' ? '0 8px 30px rgba(239, 68, 68, 0.16)' : '0 8px 30px rgba(0, 0, 0, 0.28)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1.75rem',
                    marginBottom: '1.75rem',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  {/* Left Dynamic Color Accent Bar */}
                  <div 
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      bottom: 0,
                      width: '4px',
                      backgroundColor: settings.dormancy_status === 'warning_2' ? '#ef4444' : '#3b82f6',
                      boxShadow: settings.dormancy_status === 'warning_2' ? '0 0 12px #ef4444' : '0 0 12px var(--primary-glow)'
                    }}
                  />

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem', flex: 1, paddingLeft: '0.35rem' }}>
                    <div style={{ 
                      width: '44px', 
                      height: '44px', 
                      borderRadius: '12px', 
                      backgroundColor: settings.dormancy_status === 'warning_2' ? 'rgba(239, 68, 68, 0.18)' : 'rgba(59, 130, 246, 0.18)', 
                      border: settings.dormancy_status === 'warning_2' ? '1px solid rgba(252, 165, 165, 0.35)' : '1px solid rgba(147, 197, 253, 0.3)',
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      color: settings.dormancy_status === 'warning_2' ? '#fca5a5' : '#93c5fd',
                      flexShrink: 0 
                    }}>
                      <Clock size={22} />
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                        <span style={{ 
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          fontSize: '0.68rem', 
                          fontWeight: 800, 
                          padding: '0.2rem 0.65rem', 
                          borderRadius: '20px', 
                          backgroundColor: settings.dormancy_status === 'warning_2' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.1)', 
                          color: settings.dormancy_status === 'warning_2' ? '#fca5a5' : '#e2e8f0',
                          border: settings.dormancy_status === 'warning_2' ? '1px solid rgba(252, 165, 165, 0.38)' : '1px solid rgba(226, 232, 240, 0.24)',
                          letterSpacing: '0.04em',
                          textTransform: 'uppercase'
                        }}>
                          <span style={{ 
                            width: '6px', 
                            height: '6px', 
                            borderRadius: '50%', 
                            backgroundColor: settings.dormancy_status === 'warning_2' ? '#fca5a5' : '#60a5fa' 
                          }} />
                          {settings.dormancy_status === 'warning_2' ? 'Peringatan Masa Aktif Katalog' : 'Pemberitahuan Inaktivitas Akun'}
                        </span>
                      </div>
                      <h4 style={{ fontSize: '0.96rem', fontWeight: 800, color: '#ffffff', margin: '0 0 0.25rem 0' }}>
                        {settings.dormancy_status === 'warning_2' ? 'Katalog akan dinonaktifkan sementara dalam beberapa hari' : 'Katalog terdeteksi tidak aktif selama 30 hari'}
                      </h4>
                      <p style={{ fontSize: '0.82rem', color: '#cbd5e1', margin: 0, lineHeight: 1.45 }}>
                        Perpanjang masa aktif gratis Anda sekarang agar katalog tetap tampil di publik dan data item Anda tidak terhapus.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleExtendStoreActivity}
                    disabled={extendingActivity}
                    style={{
                      padding: '0.7rem 1.4rem',
                      borderRadius: '0.75rem',
                      fontSize: '0.84rem',
                      fontWeight: 800,
                      backgroundColor: settings.dormancy_status === 'warning_2' ? '#dc2626' : '#1d4ed8',
                      color: '#ffffff',
                      border: 'none',
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.55rem',
                      cursor: 'pointer',
                      boxShadow: settings.dormancy_status === 'warning_2' ? '0 4px 14px rgba(220, 38, 38, 0.35)' : '0 4px 14px var(--primary-glow)',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {extendingActivity ? <Loader size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                    <span>Perpanjang Masa Aktif Katalog</span>
                  </button>
                </div>
              )}

              {/* Note: Store Switcher, Admin Titles, Action Buttons, and Quota Pills are now cleanly integrated into MerchantAdminShell Sticky Sidebar & Header */}

              {/* ISOLATION MODE: STORE IS SUSPENDED */}
              {isSuspendedAccount ? (
                desktopSuspendedView === 'chat' ? (
                  /* DEDICATED DESKTOP SUSPENDED APPEAL CHAT ROOM (ROOM CHAT SAJA TANPA KOMPONEN LAINNYA) */
                  (() => {
                    const currentStoreSlug = (storeSlug || getStoreSlug() || '').toLowerCase();
                    const currentStoreObj = userStores?.find(s => s.slug?.toLowerCase() === currentStoreSlug);
                    const currentStoreId = currentStoreObj?.id;

                    const activeAppeal = tickets.find(t => {
                      const isCurrentStore = (!t.store_id && !currentStoreId) || 
                        (currentStoreId && t.store_id === currentStoreId) || 
                        (t.store?.slug || '').toLowerCase() === currentStoreSlug;
                      if (!isCurrentStore) return false;
                      const cat = (t.category || '').toLowerCase();
                      const isAppealTicket = cat === 'appeal' ||
                        cat === 'catalog_help' || 
                        cat === 'compliance' ||
                        (t.subject || '').toLowerCase().includes('banding') || 
                        (t.subject || '').toLowerCase().includes('pembekuan') || 
                        (t.subject || '').toLowerCase().includes('suspend');
                      if (!isAppealTicket) return false;
                      if (settings.dormancy_suspended_at) {
                        const suspendedTime = new Date(settings.dormancy_suspended_at).getTime();
                        const ticketTime = new Date(t.created_at).getTime();
                        if (ticketTime < suspendedTime - 2 * 60 * 1000) return false;
                      }
                      return true;
                    }) || suspendedAppealInfo.activeAppeal || selectedTicket;

                    const effectiveTicket = (selectedTicket && (selectedTicket.id === activeAppeal?.id || !activeAppeal)) ? selectedTicket : activeAppeal;
                    const ticketMessages = effectiveTicket?.messages || [];
                    const isTicketFinal = effectiveTicket?.status === 'resolved' || effectiveTicket?.status === 'closed';
                    const resolvedDecision = effectiveTicket?.appeal_decision || suspendedAppealInfo.appealDecision || '';
                    const isRejectedDecision = isTicketFinal && resolvedDecision === 'rejected';
                    const isApprovedDecision = isTicketFinal && resolvedDecision === 'approved';
                    const officialDecisionReason = effectiveTicket?.decision_official_reason || suspendedAppealInfo.decisionOfficialReason || '';
                    const appealPolicy = suspendedAppealInfo.appealPolicy;
                    const hasAdminReply = Boolean(
                      effectiveTicket && ticketMessages.some((m: any) => isRealHumanAdminMessage(m))
                    );
                    const appealUnreadCount = (effectiveTicket && typeof effectiveTicket.unread_count === 'number') 
                      ? (hasAdminReply ? effectiveTicket.unread_count : 0) 
                      : 0;

                    const handleBackToOverview = () => {
                      setDesktopSuspendedView('hub');
                      const slug = storeSlug || getStoreSlug();
                      if (slug) window.history.pushState({}, '', `/${slug}/admin`);
                    };

                    return (
                      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '0.25rem', paddingBottom: '2.5rem', minHeight: '680px', height: 'calc(100vh - 120px)' }}>
                        {/* Top Bar with Smart Back Button & Ticket Title */}
                        <div className="glass-panel" style={{
                          padding: '0.95rem 1.4rem',
                          borderRadius: '1.1rem',
                          border: '1px solid var(--border-light)',
                          background: 'var(--bg-card)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '1rem',
                          flexWrap: 'wrap'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                            <button
                              type="button"
                              onClick={handleBackToOverview}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.45rem',
                                padding: '0.45rem 0.9rem',
                                borderRadius: '0.65rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)',
                                color: 'var(--text-primary)',
                                fontSize: '0.82rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                transition: 'all 0.15s ease'
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--primary-glow)'; e.currentTarget.style.borderColor = 'var(--primary)'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-deep)'; e.currentTarget.style.borderColor = 'var(--border-light)'; }}
                            >
                              <ArrowLeft size={16} />
                              <span>Kembali ke Ringkasan Status</span>
                            </button>

                            <div style={{ height: '24px', width: '1px', backgroundColor: 'var(--border-light)' }} />

                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.15rem' }}>
                                <span style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  fontFamily: 'monospace',
                                  padding: '0.15rem 0.5rem',
                                  borderRadius: '0.35rem',
                                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                                  color: '#ef4444',
                                  border: '1px solid rgba(239, 68, 68, 0.25)'
                                }}>
                                  {effectiveTicket?.ticket_number || (effectiveTicket ? `TCK-#${effectiveTicket.id}` : 'BANDING KEPATUHAN')}
                                </span>
                                <span style={{
                                  fontSize: '0.7rem',
                                  fontWeight: 800,
                                  padding: '0.15rem 0.55rem',
                                  borderRadius: '999px',
                                  backgroundColor: isRejectedDecision
                                    ? 'rgba(225, 29, 72, 0.14)'
                                    : isApprovedDecision
                                      ? 'rgba(16, 185, 129, 0.15)'
                                      : isTicketFinal
                                        ? 'rgba(100, 116, 139, 0.14)'
                                        : 'rgba(239, 68, 68, 0.12)',
                                  color: isRejectedDecision
                                    ? '#be123c'
                                    : isApprovedDecision
                                      ? 'var(--status-success-text, #065f46)'
                                      : isTicketFinal
                                        ? 'var(--text-secondary)'
                                        : 'var(--status-danger-text, #b91c1c)',
                                  border: `1px solid ${
                                    isRejectedDecision
                                      ? 'rgba(225, 29, 72, 0.35)'
                                      : isApprovedDecision
                                        ? 'rgba(16, 185, 129, 0.3)'
                                        : isTicketFinal
                                          ? 'var(--border-light)'
                                          : 'rgba(239, 68, 68, 0.3)'
                                  }`,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem'
                                }}>
                                  {isRejectedDecision ? (
                                    <XCircle size={12} />
                                  ) : isApprovedDecision ? (
                                    <Check size={11} />
                                  ) : (
                                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'currentColor' }} />
                                  )}
                                  <span>
                                    {isRejectedDecision
                                      ? 'Banding Ditolak'
                                      : isApprovedDecision
                                        ? 'Banding Diterima / Selesai'
                                        : isTicketFinal
                                          ? 'Selesai Diputuskan'
                                          : 'Sesi Banding Terbuka'}
                                  </span>
                                </span>
                              </div>
                              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                                {effectiveTicket?.subject || `Banding Kepatuhan Operasional: ${settings.store_title || storeSlug || 'Katalog'}`}
                              </h3>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              padding: '0.35rem 0.8rem',
                              borderRadius: '20px',
                              backgroundColor: 'rgba(239, 68, 68, 0.08)',
                              border: '1px solid rgba(239, 68, 68, 0.2)',
                              color: '#ef4444',
                              fontSize: '0.74rem',
                              fontWeight: 700
                            }}>
                              <ShieldAlert size={14} />
                              <span>Ruang Khusus Mediasi Kepatuhan</span>
                            </div>
                          </div>
                        </div>

                        {/* VISUAL INDICATOR: PULSING BANNER JIKA ADA PESAN/TANGGAPAN MASUK DARI ADMIN PENGELOLA */}
                        {hasAdminReply && (
                          <div style={{
                            padding: '0.85rem 1.25rem',
                            borderRadius: '0.85rem',
                            backgroundColor: 'rgba(2, 132, 199, 0.08)',
                            border: '1.5px solid #0284c7',
                            boxShadow: '0 4px 18px rgba(2, 132, 199, 0.12)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '1rem',
                            animation: 'fadeIn 0.25s ease-in-out'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                              <div style={{
                                width: '36px',
                                height: '36px',
                                borderRadius: '50%',
                                backgroundColor: 'rgba(2, 132, 199, 0.15)',
                                border: '1px solid #0284c7',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#0284c7',
                                flexShrink: 0
                              }}>
                                <ShieldCheck size={20} />
                              </div>
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                  <strong style={{ fontSize: '0.88rem', color: '#0284c7', fontWeight: 800 }}>
                                    Tanggapan Baru dari Tim Kepatuhan Platform
                                  </strong>
                                  {appealUnreadCount > 0 && (
                                    <span style={{
                                      fontSize: '0.68rem',
                                      fontWeight: 800,
                                      backgroundColor: '#ef4444',
                                      color: '#ffffff',
                                      padding: '0.12rem 0.5rem',
                                      borderRadius: '999px',
                                      boxShadow: '0 0 10px rgba(239, 68, 68, 0.7)'
                                    }}>
                                      {appealUnreadCount} Pesan Baru
                                    </span>
                                  )}
                                </div>
                                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0', lineHeight: 1.4 }}>
                                  Tim kepatuhan telah menanggapi permohonan banding Anda di bawah ini. Mohon berikan informasi tanggapan atau lampirkan berkas yang diperlukan agar operasional katalog dapat dipulihkan.
                                </p>
                              </div>
                            </div>
                            <span style={{
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              padding: '0.25rem 0.65rem',
                              borderRadius: '0.45rem',
                              backgroundColor: 'rgba(2, 132, 199, 0.12)',
                              color: '#0284c7',
                              border: '1px solid rgba(2, 132, 199, 0.3)',
                              whiteSpace: 'nowrap',
                              flexShrink: 0
                            }}>
                              Aktif Ditinjau
                            </span>
                          </div>
                        )}

                        {/* Dedicated Chat Container Panel */}
                        <div className="glass-panel" style={{
                          flex: 1,
                          minHeight: 0,
                          borderRadius: '1.25rem',
                          border: '1px solid var(--border-light)',
                          background: 'var(--bg-card)',
                          display: 'flex',
                          flexDirection: 'column',
                          padding: '1.25rem',
                          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.06)',
                          overflow: 'hidden'
                        }}>
                          {/* Messages Scroll Feed */}
                          <div
                            ref={desktopTicketChatContainerRef}
                            style={{
                              flex: 1,
                              minHeight: 0,
                              overflowY: 'auto',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.85rem',
                              paddingRight: '0.5rem'
                            }}
                          >
                            {ticketMessages.length === 0 ? (
                              <div style={{ margin: 'auto', textAlign: 'center', padding: '3rem 1.5rem', color: 'var(--text-muted)' }}>
                                <MessageSquare size={38} style={{ opacity: 0.4, marginBottom: '0.75rem' }} />
                                <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>
                                  Ruang Obrolan Banding Terbuka
                                </h4>
                                <p style={{ fontSize: '0.82rem', margin: 0, maxWidth: '420px', lineHeight: 1.5 }}>
                                  Ketik penjelasan banding dan lampirkan dokumen pendukung di bawah ini untuk memulai dialog dengan Tim Kepatuhan Catavor.
                                </p>
                              </div>
                            ) : (
                              ticketMessages.map((msg: any) => {
                                const isUser = msg.sender === 'user';
                                const isSystemBot = msg.sender === 'system';

                                if (isSystemBot) {
                                  return (
                                    <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', margin: '0.35rem 0' }}>
                                      <div style={{
                                        maxWidth: '92%',
                                        width: '100%',
                                        padding: '0.95rem 1.25rem',
                                        borderRadius: '1rem',
                                        background: 'rgba(56, 189, 248, 0.08)',
                                        border: '1px solid rgba(56, 189, 248, 0.3)',
                                        color: 'var(--text-primary)',
                                        boxShadow: '0 4px 16px rgba(0,0,0,0.06)'
                                      }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.45rem' }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                            <Bot size={16} color="#38bdf8" />
                                            <strong style={{ fontSize: '0.82rem', color: '#38bdf8', fontWeight: 800 }}>
                                              Sistem Otomatis Catavor
                                            </strong>
                                          </div>
                                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{msg.timestamp}</span>
                                        </div>
                                        <p style={{ fontSize: '0.88rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                          {msg.message}
                                        </p>
                                      </div>
                                    </div>
                                  );
                                }

                                return (
                                  <div
                                    key={msg.id}
                                    style={{
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: isUser ? 'flex-end' : 'flex-start'
                                    }}
                                  >
                                    <div style={{
                                      maxWidth: '85%',
                                      minWidth: (msg.attachments && msg.attachments.length > 0) ? '280px' : undefined,
                                      padding: '1rem 1.25rem',
                                      borderRadius: '1rem',
                                      backgroundColor: isUser ? 'var(--bg-deep)' : 'var(--bg-card)',
                                      color: 'var(--text-primary)',
                                      border: isUser ? '1px solid var(--border-light)' : '1.5px solid rgba(14, 165, 233, 0.35)',
                                      borderLeft: isUser ? '4px solid var(--primary)' : '4px solid #0284c7',
                                      boxShadow: '0 2px 10px rgba(0,0,0,0.04)'
                                    }}>
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1.25rem', marginBottom: '0.5rem', paddingBottom: '0.4rem', borderBottom: '1px solid var(--border-light)' }}>
                                        <strong style={{ fontSize: '0.82rem', color: isUser ? 'var(--text-primary)' : '#0284c7', display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800 }}>
                                          {isUser ? <User size={15} color="var(--primary)" /> : <ShieldCheck size={16} color="#0284c7" />}
                                          {isUser
                                            ? (settings.store_title ? `${settings.store_title} (${getChatFirstName(msg.sender_name || adminUser?.name || 'Pengelola')})` : getChatFirstName(msg.sender_name || adminUser?.name || 'Pengelola'))
                                            : (msg.sender_name || 'Tim Kepatuhan Catavor')}
                                        </strong>
                                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{msg.timestamp}</span>
                                      </div>

                                      {msg.message ? (
                                        <p style={{ fontSize: '0.88rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                                          {msg.message}
                                        </p>
                                      ) : null}

                                      {/* Attachments */}
                                      {msg.attachments && msg.attachments.length > 0 && (
                                        <div style={{
                                          marginTop: msg.message ? '0.75rem' : '0.25rem',
                                          paddingTop: msg.message ? '0.65rem' : '0',
                                          borderTop: msg.message ? '1px dashed var(--border-light)' : 'none'
                                        }}>
                                          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                            <Paperclip size={13} color="var(--primary)" /> {msg.attachments.length} Lampiran Berkas:
                                          </div>
                                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.6rem' }}>
                                            {msg.attachments.map((att: any, idx: number) => {
                                              const isPDF = att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf') || att.file_url?.toLowerCase().endsWith('.pdf');
                                              if (isPDF) {
                                                return (
                                                  <div
                                                    key={idx}
                                                    onClick={() => openDocumentPreview(att)}
                                                    style={{
                                                      gridColumn: '1 / -1',
                                                      display: 'flex',
                                                      alignItems: 'center',
                                                      gap: '0.65rem',
                                                      padding: '0.75rem 0.85rem',
                                                      borderRadius: '0.85rem',
                                                      backgroundColor: 'var(--bg-card)',
                                                      border: '1px solid var(--border-light)',
                                                      cursor: 'pointer',
                                                      maxWidth: '380px',
                                                      transition: 'all 0.15s ease'
                                                    }}
                                                  >
                                                    <div style={{ width: '36px', height: '36px', borderRadius: '0.5rem', backgroundColor: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.28)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                      <FileText size={18} color="#ef4444" />
                                                    </div>
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                      <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                                                        {att.file_name || 'Dokumen.pdf'}
                                                      </div>
                                                      <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                                                        Klik untuk pratinjau dokumen PDF
                                                      </div>
                                                    </div>
                                                  </div>
                                                );
                                              }
                                              return (
                                                <div
                                                  key={idx}
                                                  onClick={() => openAttachmentLightbox(msg.attachments, idx)}
                                                  style={{
                                                    position: 'relative',
                                                    width: '100%',
                                                    height: '90px',
                                                    borderRadius: '0.65rem',
                                                    overflow: 'hidden',
                                                    border: '1px solid var(--border-light)',
                                                    cursor: 'pointer',
                                                    backgroundColor: 'var(--bg-deep)'
                                                  }}
                                                >
                                                  <img src={supportAttachmentSrc(att)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })
                            )}
                            <div ref={messagesEndRef} />
                          </div>

                          {/* Reply Input Box or Read-Only Decision Summary */}
                          {isTicketFinal ? (
                            <div
                              style={{
                                marginTop: '0.85rem',
                                padding: '0.95rem 1.15rem',
                                borderRadius: '0.85rem',
                                border: `1px solid ${isRejectedDecision ? 'rgba(225, 29, 72, 0.35)' : 'var(--border-light)'}`,
                                backgroundColor: isRejectedDecision ? 'rgba(225, 29, 72, 0.08)' : 'var(--bg-deep)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.55rem',
                                flexShrink: 0,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.84rem', fontWeight: 800, color: isRejectedDecision ? '#e11d48' : 'var(--text-primary)' }}>
                                  {isRejectedDecision
                                    ? 'Permohonan Banding Ditolak (Riwayat Read-Only)'
                                    : 'Sesi Banding Telah Selesai Diputuskan (Read-Only)'}
                                </span>
                                <button
                                  type="button"
                                  onClick={handleBackToOverview}
                                  style={{
                                    padding: '0.4rem 0.85rem',
                                    borderRadius: '0.55rem',
                                    border: '1px solid var(--border-light)',
                                    backgroundColor: 'var(--bg-card)',
                                    color: 'var(--text-primary)',
                                    fontSize: '0.76rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Kembali ke Ringkasan
                                </button>
                              </div>
                              {isRejectedDecision && officialDecisionReason && (
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-primary)', lineHeight: 1.55 }}>
                                  <strong>Alasan Resmi:</strong> {officialDecisionReason}
                                </div>
                              )}
                              {isRejectedDecision && appealPolicy && !appealPolicy.can_reappeal && appealPolicy.reappeal_blocked_reason && (
                                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#d97706' }}>
                                  {appealPolicy.reappeal_blocked_reason}
                                </div>
                              )}
                            </div>
                          ) : (
                          <div style={{ marginTop: '0.85rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-light)', flexShrink: 0 }}>
                            {/* Attachments preview strip */}
                            {ticketReplyAttachments.length > 0 && (
                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                flexWrap: 'wrap',
                                marginBottom: '0.65rem',
                                padding: '0.55rem 0.75rem',
                                borderRadius: '0.65rem',
                                backgroundColor: 'var(--bg-deep)',
                                border: '1px solid var(--border-light)'
                              }}>
                                {ticketReplyAttachments.map((att, idx) => {
                                  const isPDF = att.file_type === 'application/pdf' || att.file_name?.toLowerCase().endsWith('.pdf') || att.file_url?.toLowerCase().endsWith('.pdf');
                                  return (
                                    <div key={idx} style={{ position: 'relative', width: '52px', height: '52px', borderRadius: '0.5rem', overflow: 'hidden', border: '1.5px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: isPDF ? 'rgba(239,68,68,0.1)' : 'var(--bg-card-hover)' }}>
                                      {isPDF ? (
                                        <FileText size={22} color="#ef4444" />
                                      ) : (
                                        <img src={supportAttachmentSrc(att)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                      )}
                                      <button
                                        type="button"
                                        aria-label="Hapus lampiran"
                                        onClick={() => setTicketReplyAttachments((prev: any[]) => prev.filter((_: any, i: number) => i !== idx))}
                                        style={{ position: 'absolute', top: '2px', right: '2px', width: '16px', height: '16px', borderRadius: '50%', backgroundColor: '#b91c1c', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', cursor: 'pointer', padding: 0 }}
                                      >
                                        <X size={10} />
                                      </button>
                                    </div>
                                  );
                                })}
                                <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                  {ticketReplyAttachments.length} berkas terlampir
                                </span>
                              </div>
                            )}

                            <textarea
                              ref={merchantTicketTextareaRef}
                              rows={1}
                              aria-label="Penjelasan klarifikasi atau tanggapan banding"
                              className="form-input"
                              placeholder="Ketik penjelasan klarifikasi atau tanggapan untuk Tim Kepatuhan Catavor... (Enter untuk kirim, Shift+Enter baris baru)"
                              value={ticketReplyText}
                              onChange={(e) => setTicketReplyText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  if ((ticketReplyText.trim() || ticketReplyAttachments.length > 0) && !isSubmittingReply) {
                                    document.getElementById('btn-desktop-appeal-send-reply')?.click();
                                  }
                                }
                              }}
                              style={{
                                width: '100%',
                                backgroundColor: 'var(--bg-deep)',
                                color: 'var(--text-primary)',
                                border: '1.5px solid var(--border-light)',
                                borderRadius: '0.75rem',
                                padding: '0.75rem 1rem',
                                resize: 'none',
                                marginBottom: '0.75rem',
                                fontSize: '0.86rem',
                                fontWeight: 500,
                                minHeight: '44px',
                                maxHeight: '140px',
                                height: 'auto',
                                lineHeight: 1.45,
                                outline: 'none',
                                boxSizing: 'border-box'
                              }}
                            />

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                <input
                                  type="file"
                                  id="desktop-appeal-reply-file"
                                  multiple
                                  accept="image/png, image/jpeg, image/webp, application/pdf, .pdf"
                                  style={{ display: 'none' }}
                                  onChange={(e) => handleUploadSupportAttachment(e.target.files, true)}
                                />
                                <button
                                  type="button"
                                  disabled={isUploadingAttachment || ticketReplyAttachments.length >= 5}
                                  onClick={() => document.getElementById('desktop-appeal-reply-file')?.click()}
                                  style={{
                                    padding: '0.5rem 0.95rem',
                                    borderRadius: '0.6rem',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.45rem',
                                    backgroundColor: 'var(--btn-secondary-bg)',
                                    color: 'var(--btn-secondary-text)',
                                    border: '1px solid var(--btn-secondary-border)',
                                    cursor: isUploadingAttachment || ticketReplyAttachments.length >= 5 ? 'not-allowed' : 'pointer'
                                  }}
                                >
                                  {isUploadingAttachment ? <Loader size={14} className="animate-spin" /> : <Paperclip size={14} style={{ color: 'var(--primary)' }} />}
                                  <span>Lampirkan Berkas / Bukti</span>
                                </button>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                  Maks. 5 file (Foto/PDF, maks. 10MB/file)
                                </span>
                              </div>

                              <button
                                type="button"
                                id="btn-desktop-appeal-send-reply"
                                className="btn-primary"
                                disabled={(!ticketReplyText.trim() && ticketReplyAttachments.length === 0) || isSubmittingReply}
                                onClick={async () => {
                                  const targetTckId = effectiveTicket?.id;
                                  if (!targetTckId || (!ticketReplyText.trim() && ticketReplyAttachments.length === 0)) return;
                                  setIsSubmittingReply(true);
                                  try {
                                    const res = await fetch(`${API_BASE}/support/tickets/${targetTckId}/reply`, {
                                      method: 'POST',
                                      headers: getAuthHeaders(),
                                      body: JSON.stringify({
                                        message: ticketReplyText.trim(),
                                        attachments: ticketReplyAttachments
                                      })
                                    });
                                    const data = await res.json();
                                    if (res.ok && data.success) {
                                      const createdMsg = data.data;
                                      setTicketReplyText('');
                                      setTicketReplyAttachments([]);
                                      showToast('Tanggapan Anda telah terkirim ke Tim Kepatuhan!');
                                      if (createdMsg) {
                                        const formatted = {
                                          id: createdMsg.id,
                                          sender: createdMsg.sender_type || 'user',
                                          sender_name: getChatFirstName(adminUser?.name || 'Pengelola'),
                                          message: createdMsg.message,
                                          timestamp: new Date(createdMsg.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
                                          read_at: createdMsg.read_at,
                                          attachments: Array.isArray(createdMsg.attachments) ? createdMsg.attachments : []
                                        };
                                        setSelectedTicket(prev => {
                                          if (!prev) return null;
                                          const current = prev.messages || [];
                                          if (!current.some((m: any) => m.id === formatted.id)) {
                                            return { ...prev, messages: [...current, formatted] };
                                          }
                                          return prev;
                                        });
                                      }
                                      fetchTicketDetails(targetTckId);
                                    } else {
                                      showToast(data.message || 'Gagal mengirim tanggapan.', 'error');
                                    }
                                  } catch {
                                    showToast('Koneksi terputus. Gagal mengirim tanggapan.', 'error');
                                  } finally {
                                    setIsSubmittingReply(false);
                                  }
                                }}
                                style={{
                                  padding: '0.55rem 1.4rem',
                                  borderRadius: '0.65rem',
                                  fontSize: '0.85rem',
                                  fontWeight: 800,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.5rem'
                                }}
                              >
                                {isSubmittingReply ? <Loader size={14} className="animate-spin" /> : <Send size={14} />}
                                <span>Kirim Tanggapan</span>
                              </button>
                            </div>
                          </div>
                          )}
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  /* DEDICATED DESKTOP SUSPENDED RESOLUTION HUB (ISOLATION MODE) */
                  <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', paddingTop: '0.5rem', paddingBottom: '2.5rem' }}>
                    {/* Resolution Hub Card */}
                    <div 
                      className="glass-panel"
                      style={{
                        padding: '3.5rem 2.5rem',
                        borderRadius: '1.25rem',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-light)',
                        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.06)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        textAlign: 'center',
                        gap: '1.5rem',
                        maxWidth: '740px',
                        margin: '0 auto',
                        width: '100%'
                      }}
                    >
                      {/* Shield Icon Badge */}
                      <div style={{
                        width: '68px',
                        height: '68px',
                        borderRadius: '50%',
                        backgroundColor: 'rgba(225, 29, 72, 0.08)',
                        border: '1px solid rgba(225, 29, 72, 0.2)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#e11d48'
                      }}>
                        <ShieldAlert size={34} />
                      </div>

                      {/* Title & Status Badge */}
                      <div>
                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          padding: '0.35rem 0.95rem',
                          borderRadius: '20px',
                          backgroundColor: 'rgba(225, 29, 72, 0.08)',
                          color: 'var(--status-danger-text, #b91c1c)',
                          fontSize: '0.76rem',
                          fontWeight: 800,
                          letterSpacing: '0.04em',
                          textTransform: 'uppercase',
                          marginBottom: '0.75rem',
                          border: '1px solid rgba(225, 29, 72, 0.2)'
                        }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--status-danger-text, #b91c1c)' }} />
                          Status: Profil Katalog Ditangguhkan (Suspended)
                        </div>
                        <h2 style={{ fontSize: '1.65rem', fontWeight: 900, color: 'var(--text-primary)', margin: '0 0 0.65rem 0', letterSpacing: '-0.02em' }}>
                          Operasional Profil Katalog Ditangguhkan Sementara
                        </h2>
                        <p style={{ margin: '0 0 1rem 0', fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: '620px' }}>
                          {settings.suspension_reason === 'moderation_violation'
                            ? 'Akses publik dan operasional profil katalog ini dinonaktifkan sementara oleh Tim Kepatuhan platform sehubungan dengan peninjauan kebijakan komunitas.'
                            : 'Profil katalog ini dibekukan sementara karena peninjauan operasional atau masa aktif katalog. Seluruh operasional katalog dialihkan ke pusat klarifikasi kepatuhan.'}
                        </p>

                        {/* Clear Context: Catalog Profile vs User Gmail */}
                        <div style={{
                          maxWidth: '620px',
                          padding: '0.85rem 1.15rem',
                          borderRadius: '0.85rem',
                          backgroundColor: 'rgba(59, 130, 246, 0.06)',
                          border: '1px solid rgba(59, 130, 246, 0.22)',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.75rem',
                          textAlign: 'left',
                          marginBottom: '1rem'
                        }}>
                          <div style={{
                            width: '24px',
                            height: '24px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(59, 130, 246, 0.15)',
                            color: '#3b82f6',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            marginTop: '2px'
                          }}>
                            <CheckCircle2 size={14} />
                          </div>
                          <div style={{ flex: 1, minWidth: 0, fontSize: '0.82rem', lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                            <strong style={{ color: 'var(--text-primary)' }}>Konteks Penangguhan:</strong> Kasus ini berkaitan khusus dengan <span style={{ color: 'var(--primary-strong, #1d4ed8)', fontWeight: 700 }}>Profil Katalog: {settings.store_title || storeSlug || 'Katalog Ini'}</span> ({suspendedAppealInfo.caseId}), <em>bukan akun Google/Gmail pengguna</em>. Akun email Anda tetap aktif dan aman.
                          </div>
                        </div>
                      </div>

                      {/* Impact / Constraints Info Box */}
                      <div style={{
                        width: '100%',
                        maxWidth: '620px',
                        padding: '1.15rem 1.4rem',
                        borderRadius: '1rem',
                        backgroundColor: 'var(--bg-card-hover, rgba(125, 125, 125, 0.05))',
                        border: '1px solid var(--border-light)',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: '1rem',
                        textAlign: 'center'
                      }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem' }}>
                          <Lock size={18} style={{ color: '#ef4444' }} />
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: 1.35 }}>
                            Etalase publik disembunyikan
                          </span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem' }}>
                          <Lock size={18} style={{ color: '#ef4444' }} />
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: 1.35 }}>
                            Perubahan item ditangguhkan
                          </span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem' }}>
                          <Scale size={18} style={{ color: 'var(--primary)' }} />
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: 1.35 }}>
                            Pusat dialog &amp; banding dibuka
                          </span>
                        </div>
                      </div>

                      {/* Suspend Countdown + 3-Step Appeal Timeline + SLA Card (QA Saran Merchant) */}
                      {(settings?.slug || storeSlug) && (
                        <div style={{ width: '100%', maxWidth: '620px', textAlign: 'left' }}>
                          <MerchantSuspendTimelineCard
                            storeSlug={settings?.slug || storeSlug}
                            isDark={themeMode === 'dark'}
                            onOpenAppealChat={() => handleStartOrOpenAppeal(false)}
                          />
                        </div>
                      )}

                      {/* Resolution CTA Action Area */}
                      <div style={{ width: '100%', maxWidth: '560px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
                        {suspendedAppealInfo.activeAppeal ? (
                          suspendedAppealInfo.isAppealRejected ? (
                            <div style={{
                              width: '100%',
                              padding: '1rem 1.25rem',
                              borderRadius: '0.9rem',
                              backgroundColor: 'rgba(225, 29, 72, 0.08)',
                              border: '1px solid rgba(225, 29, 72, 0.35)',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '0.95rem',
                              textAlign: 'left'
                            }}>
                              <div style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '50%',
                                backgroundColor: 'rgba(225, 29, 72, 0.14)',
                                color: '#e11d48',
                                border: '1px solid rgba(225, 29, 72, 0.3)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}>
                                <XCircle size={18} />
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#be123c' }}>
                                  Permohonan Banding Ditolak (#{suspendedAppealInfo.activeAppeal.ticket_number})
                                </div>
                                {suspendedAppealInfo.decisionOfficialReason && (
                                  <div style={{ fontSize: '0.78rem', color: 'var(--text-primary)', lineHeight: 1.5, marginTop: '0.25rem' }}>
                                    <strong>Alasan Resmi:</strong> {suspendedAppealInfo.decisionOfficialReason}
                                  </div>
                                )}
                                {suspendedAppealInfo.appealPolicy && (
                                  <div style={{ fontSize: '0.75rem', color: suspendedAppealInfo.appealPolicy.can_reappeal ? 'var(--text-secondary)' : '#d97706', fontWeight: 600, marginTop: '0.35rem', lineHeight: 1.45 }}>
                                    {suspendedAppealInfo.appealPolicy.can_reappeal
                                      ? `Anda dapat mengajukan klarifikasi banding ulang (${suspendedAppealInfo.appealPolicy.attempt_count}/${suspendedAppealInfo.appealPolicy.max_attempts} percobaan terpakai).`
                                      : suspendedAppealInfo.appealPolicy.reappeal_blocked_reason}
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : suspendedAppealInfo.hasAdminReply ? (
                            <div style={{
                              width: '100%',
                              padding: '1rem 1.25rem',
                              borderRadius: '0.9rem',
                              backgroundColor: 'var(--bg-card-hover, rgba(125, 125, 125, 0.05))',
                              border: '1px solid var(--border-light)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.95rem',
                              textAlign: 'left'
                            }}>
                              <div style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '50%',
                                backgroundColor: 'var(--bg-card)',
                                color: 'var(--primary)',
                                border: '1px solid var(--border-light)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}>
                                <MessageSquare size={18} />
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                  Ada Tanggapan dari Tim Kepatuhan
                                </div>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: '0.15rem' }}>
                                  Tim kepatuhan platform telah merespons pengajuan banding Anda. Buka obrolan banding untuk membaca kelanjutan dialog.
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div style={{
                              width: '100%',
                              padding: '0.95rem 1.25rem',
                              borderRadius: '0.85rem',
                              backgroundColor: 'var(--bg-card-hover, rgba(125, 125, 125, 0.05))',
                              border: '1px solid var(--border-light)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.85rem',
                              textAlign: 'left'
                            }}>
                              <Clock size={20} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                  Permohonan Banding Sedang Ditinjau
                                </div>
                                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem', lineHeight: 1.45 }}>
                                  Obrolan banding untuk kasus ini telah aktif. Seluruh pembaruan dan tanggapan admin dapat Anda pantau melalui ruang obrolan banding.
                                </div>
                              </div>
                            </div>
                          )
                        ) : (
                          <div style={{
                            width: '100%',
                            padding: '0.95rem 1.25rem',
                            borderRadius: '0.85rem',
                            backgroundColor: 'var(--bg-card-hover, rgba(125, 125, 125, 0.05))',
                            border: '1px solid var(--border-light)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.85rem',
                            textAlign: 'left'
                          }}>
                            <Scale size={20} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                Pengajuan Banding Kepatuhan Profil Tersedia
                              </div>
                              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem', lineHeight: 1.45 }}>
                                Anda dapat memulai sesi obrolan banding khusus untuk kasus penangguhan profil katalog ini agar dapat ditinjau kembali oleh tim kepatuhan platform.
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Instant Dormancy Self-Reactivation CTA when suspended due to inactivity */}
                        {settings.suspension_reason === 'dormancy' && (
                          <button
                            type="button"
                            data-testid="btn-desktop-dormancy-reactivate"
                            className="btn-primary"
                            disabled={extendingActivity}
                            onClick={handleExtendStoreActivity}
                            style={{
                              width: '100%',
                              padding: '0.95rem 1.8rem',
                              borderRadius: '0.85rem',
                              fontSize: '0.92rem',
                              fontWeight: 800,
                              backgroundColor: '#047857',
                              color: '#ffffff',
                              border: 'none',
                              cursor: extendingActivity ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.65rem',
                              boxShadow: '0 4px 20px rgba(16, 185, 129, 0.28)',
                              transition: 'all 0.2s ease',
                              opacity: extendingActivity ? 0.7 : 1
                            }}
                          >
                            {extendingActivity ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
                            <span>{extendingActivity ? 'Mengaktifkan Kembali...' : 'Aktifkan Kembali Katalog Gratis (1-Klik)'}</span>
                          </button>
                        )}

                        {/* Action CTA Button: Label dinamis sesuai status banding & kebijakan batas banding */}
                        <button
                          type="button"
                          className={settings.suspension_reason === 'dormancy' ? '' : 'btn-primary'}
                          disabled={isStartingAppeal}
                          onClick={() => handleStartOrOpenAppeal(false)}
                          style={{
                            width: '100%',
                            padding: '0.95rem 1.8rem',
                            borderRadius: '0.85rem',
                            fontSize: '0.92rem',
                            fontWeight: 800,
                            backgroundColor: settings.suspension_reason === 'dormancy' ? 'var(--bg-deep)' : 'var(--primary)',
                            color: settings.suspension_reason === 'dormancy' ? 'var(--text-primary)' : 'var(--on-primary, #ffffff)',
                            border: settings.suspension_reason === 'dormancy' ? '1px solid var(--border-light)' : 'none',
                            cursor: isStartingAppeal ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.65rem',
                            boxShadow: settings.suspension_reason === 'dormancy' ? 'none' : '0 4px 20px var(--primary-glow)',
                            transition: 'all 0.2s ease',
                            opacity: isStartingAppeal ? 0.7 : 1
                          }}
                        >
                          {isStartingAppeal ? (
                            <>
                              <Loader2 size={18} className="animate-spin" />
                              <span>Menghubungkan ke Obrolan Banding...</span>
                            </>
                          ) : suspendedAppealInfo.isAppealRejected ? (
                            <>
                              <MessageSquare size={18} />
                              <span>Lihat Riwayat Obrolan Banding</span>
                              <ArrowRight size={16} />
                            </>
                          ) : suspendedAppealInfo.activeAppeal ? (
                            <>
                              <MessageSquare size={18} />
                              <span>Buka Obrolan Banding</span>
                              <ArrowRight size={16} />
                            </>
                          ) : (
                            <>
                              <Scale size={18} />
                              <span>Ajukan Banding Kepatuhan</span>
                              <ArrowRight size={16} />
                            </>
                          )}
                        </button>

                        {suspendedAppealInfo.isAppealRejected && (
                          <button
                            type="button"
                            disabled={isStartingAppeal || Boolean(suspendedAppealInfo.appealPolicy && !suspendedAppealInfo.appealPolicy.can_reappeal)}
                            onClick={() => handleStartOrOpenAppeal(true)}
                            style={{
                              width: '100%',
                              padding: '0.85rem 1.5rem',
                              borderRadius: '0.85rem',
                              fontSize: '0.85rem',
                              fontWeight: 800,
                              backgroundColor: 'var(--bg-deep)',
                              color: suspendedAppealInfo.appealPolicy && !suspendedAppealInfo.appealPolicy.can_reappeal ? 'var(--text-secondary)' : 'var(--text-primary)',
                              border: '1px solid var(--border-light)',
                              cursor: isStartingAppeal || (suspendedAppealInfo.appealPolicy && !suspendedAppealInfo.appealPolicy.can_reappeal) ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.55rem',
                              opacity: isStartingAppeal || (suspendedAppealInfo.appealPolicy && !suspendedAppealInfo.appealPolicy.can_reappeal) ? 0.65 : 1,
                            }}
                          >
                            <Scale size={16} />
                            <span>
                              {suspendedAppealInfo.appealPolicy && !suspendedAppealInfo.appealPolicy.can_reappeal
                                ? suspendedAppealInfo.appealPolicy.blocked_code === 'max_attempts_reached'
                                  ? `Batas Banding Tercapai (${suspendedAppealInfo.appealPolicy.attempt_count}/${suspendedAppealInfo.appealPolicy.max_attempts})`
                                  : 'Banding Ulang Belum Tersedia (Jeda 24 Jam)'
                                : 'Ajukan Klarifikasi Banding Ulang'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Dedicated Switch Profile Banner / Card for Desktop (Visual Menonjol & Edukatif) */}
                    <div
                      className="glass-panel animate-fade-in"
                      style={{
                        padding: '1.4rem 1.75rem',
                        borderRadius: '1.15rem',
                        background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.04) 0%, rgba(37, 99, 235, 0.08) 100%)',
                        border: '1.5px solid rgba(59, 130, 246, 0.25)',
                        boxShadow: '0 8px 24px rgba(59, 130, 246, 0.06)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1.5rem',
                        flexWrap: 'wrap'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem', flex: '1 1 340px' }}>
                        <div style={{
                          width: '48px',
                          height: '48px',
                          borderRadius: '0.85rem',
                          backgroundColor: 'rgba(59, 130, 246, 0.12)',
                          border: '1px solid rgba(59, 130, 246, 0.3)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#3b82f6',
                          flexShrink: 0
                        }}>
                          <Store size={24} />
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.25rem' }}>
                            <span style={{ fontSize: '0.94rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                              Kelola Profil Katalog Toko Lainnya
                            </span>
                            {userStores && userStores.length > 0 && (
                              <span style={{
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                padding: '0.15rem 0.6rem',
                                borderRadius: '999px',
                                backgroundColor: 'rgba(59, 130, 246, 0.15)',
                                color: 'var(--primary-strong, #1d4ed8)',
                                border: '1px solid rgba(59, 130, 246, 0.25)'
                              }}>
                                {userStores.length} Profil Tersedia
                              </span>
                            )}
                          </div>
                          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            Penangguhan ini hanya berdampak pada profil katalog <strong>{settings?.store_title || storeSlug || 'ini'}</strong>. Jika Anda memiliki profil katalog lain di akun ini, seluruh katalog Anda yang lain tetap aktif dan dapat beroperasi normal.
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={openStoreChooserModal}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.65rem',
                          padding: '0.75rem 1.4rem',
                          borderRadius: '0.75rem',
                          backgroundColor: '#1d4ed8',
                          color: '#ffffff',
                          border: 'none',
                          fontSize: '0.86rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          boxShadow: '0 4px 14px rgba(29, 78, 216, 0.35)',
                          transition: 'all 0.2s ease',
                          flexShrink: 0
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = '#1e40af';
                          e.currentTarget.style.transform = 'translateY(-1px)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = '#1d4ed8';
                          e.currentTarget.style.transform = 'translateY(0)';
                        }}
                      >
                        <Store size={17} />
                        <span>Ganti Profil Katalog</span>
                        <ChevronRight size={17} />
                      </button>
                    </div>
                  </div>
                )
              ) : (
                <>

              {/* Pending Pro Payment Verification Banner */}
              {!storeQuota?.pending_order && adminUser?.payment_status === 'pending_approval' && (
                <div style={{ padding: '1rem 1.25rem', borderRadius: '0.85rem', background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(217, 119, 6, 0.25) 100%)', border: '1px solid rgba(245, 158, 11, 0.4)', color: '#fef3c7', fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '1.5rem', boxShadow: '0 4px 15px rgba(245, 158, 11, 0.15)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <Clock size={24} style={{ color: '#f59e0b', flexShrink: 0 }} />
                    <div>
                      <strong style={{ color: '#ffffff', display: 'block', fontSize: '0.9rem', marginBottom: '0.15rem' }}>Pembayaran Plan Pro Dalam Verifikasi (Est. 1x24 Jam)</strong>
                      <span>Bukti transaksi pembayaran Paket Pro Anda telah diterima. Akun Anda dapat digunakan dengan fitur Plan Free sementara sampai diverifikasi oleh Tim Admin.</span>
                    </div>
                  </div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '0.3rem 0.75rem', borderRadius: '9999px', background: 'rgba(245, 158, 11, 0.25)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.5)', whiteSpace: 'nowrap' }}>
                    PENDING VERIFIKASI
                  </span>
                </div>
              )}

              {/* Pending Payment Status Banner (Desktop Dashboard) */}
              {storeQuota?.pending_order && adminTab !== 'subscription' && (
                <PendingPaymentBanner
                  device="desktop"
                  manualFallbackAvailable={resolveEnabledPaymentFamilies({ ...settings, ...platformSettings }).manualEnabled}
                  pendingOrder={storeQuota.pending_order}
                  currentPlanCode={storeQuota?.plan?.code || settings.plan || 'free'}
                  onOpenSubscription={() => {
                    setAdminTab('subscription');
                    const slug = storeSlug || getStoreSlug();
                    if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
                  }}
                />
              )}

              {/* Onboarding Banner: Lengkapi Pengaturan Halaman Tentang Kami (Hanya tampil pada tab utama agar tidak memotong ruang Split-Pane) */}
              {showAboutOnboarding && (adminTab === 'items' || adminTab === 'settings') && (
                <div className="glass-panel" style={{
                  padding: '1.15rem 1.4rem',
                  borderRadius: '1rem',
                  background: 'var(--card-bg-gradient)',
                  border: '1px solid var(--border-light)',
                  borderLeft: '4px solid var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '1.25rem',
                  marginBottom: '1.5rem',
                  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08), 0 0 16px var(--primary-glow)',
                  backdropFilter: 'blur(10px)',
                  position: 'relative'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: '1 1 320px', minWidth: '260px' }}>
                    <div style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '12px',
                      backgroundColor: 'var(--primary-glow)',
                      border: '1px solid var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--primary)',
                      flexShrink: 0,
                      boxShadow: '0 2px 10px var(--primary-glow)'
                    }}>
                      <Sparkles size={22} />
                    </div>
                    <div>
                      <strong style={{ color: 'var(--text-primary)', display: 'block', fontSize: '0.95rem', fontWeight: 800, marginBottom: '0.2rem' }}>
                        Selamat Datang di Catavor! Lengkapi Informasi Katalog Anda
                      </strong>
                      <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.8rem', lineHeight: 1.45 }}>
                        Agar katalog digital Anda terlihat lebih profesional dan terpercaya bagi pengunjung, mari lengkapi informasi Halaman Tentang Kami (Lokasi / Alamat, Jam Operasional, dan Profil Komitmen Layanan).
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0, marginLeft: 'auto' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setAdminTab('settings');
                        setSettingsSubTab('about');
                      }}
                      style={{
                        padding: '0.55rem 1.1rem',
                        borderRadius: '0.65rem',
                        fontSize: '0.8rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <Sparkles size={15} /> Lengkapi Sekarang
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => dismissAboutOnboarding()}
                      style={{
                        padding: '0.55rem 0.85rem',
                        borderRadius: '0.65rem',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      Nanti Saja
                    </button>
                  </div>
                </div>
              )}

              {/* Navigation tabs are now cleanly rendered in MerchantAdminShell's Sticky Sidebar */}

              {/* Admin Tabs Content */}
              {adminTab === 'items' && (
                /* TAB 1: CRUD LIST & ADMIN INVENTORY CONTROLS */
                loading ? (
                  <div style={{ padding: '3rem', textAlign: 'center' }}>
                    <Loader className="animate-spin" style={{ color: 'var(--primary)' }} />
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} className="animate-fade-in">
                    
                    {/* Live Quota Dashboard Widget */}
                    <React.Suspense fallback={<div style={{ minHeight: '72px' }} />}>
                    <QuotaDashboardWidget
                      quota={storeQuota}
                      onOpenUpgrade={() => {
                        setAdminTab('subscription');
                        const slug = getStoreSlug();
                        if (slug) window.history.pushState({}, '', `/${slug}/admin/subscription`);
                      }}
                    />
                    </React.Suspense>

                    {/* Top Control Bar: Search & Active/Archived Filter */}
                    {(totalCatalogItemsCount > 0 || displayedAdminItems.length > 0 || Boolean(adminSearch || adminProductTypeFilter !== 'all' || adminClassFilter !== 'all' || adminActiveFilter !== 'all')) && (
                      <div className="desktop-filter-card">
                        
                        {/* Search Bar + Secondary Dropdowns */}
                        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.15fr 1fr 135px', gap: '0.75rem', alignItems: 'center' }}>
                          
                          {/* Search Input */}
                          <div style={{ position: 'relative' }}>
                            {isServerFiltering ? (
                              <Loader size={16} className="animate-spin" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary)' }} aria-hidden="true" />
                            ) : (
                              <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                            )}
                            <input 
                              type="text" 
                              className="desktop-filter-search-input"
                              aria-label="Cari nama item, ilmiah, kategori, atau deskripsi"
                              placeholder="Cari nama item, ilmiah, kategori, atau deskripsi..."
                              value={adminSearch}
                              onChange={(e) => { setAdminSearch(e.target.value); setAdminPage(1); }}
                            />
                            {adminSearch && (
                              <button
                                type="button"
                                aria-label="Hapus pencarian"
                                onClick={() => { setAdminSearch(''); setAdminPage(1); }}
                                style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'var(--border-light)', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.75rem', borderRadius: '50%', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                              >
                                <X size={12} />
                              </button>
                            )}
                          </div>

                          {/* Category Dropdown */}
                          <DesktopCustomSelect
                            value={adminClassFilter}
                            onChange={(val) => { setAdminClassFilter(val); setAdminPage(1); }}
                            options={[
                              { 
                                value: 'all', 
                                label: 'Semua Kategori', 
                                count: adminProductTypeFilter === 'all' 
                                  ? totalCatalogItemsCount 
                                  : (productTypeCounts[adminProductTypeFilter] ?? 0) 
                              },
                              ...availableAdminCategories.map(c => ({
                                value: c,
                                label: c,
                                count: adminCategoryCounts[c] ?? 0
                              }))
                            ]}
                            placeholder="Semua Kategori"
                            ariaLabel="Filter Kategori Item"
                          />

                          {/* Sort Dropdown */}
                          <DesktopCustomSelect
                            value={adminSortBy}
                            onChange={(val) => { setAdminSortBy(val as any); setAdminPage(1); }}
                            options={[
                              { value: 'newest', label: 'Terbaru' },
                              { value: 'oldest', label: 'Terlama' },
                              { value: 'name_asc', label: 'Nama (A-Z)' },
                              { value: 'price_asc', label: 'Harga Terendah' },
                              { value: 'price_desc', label: 'Harga Tertinggi' },
                            ]}
                            placeholder="Urutan Item"
                            ariaLabel="Urutan Item"
                          />

                          {/* Rows Per Page Dropdown with "Baris:" Label */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', justifyContent: 'flex-end' }}>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', fontWeight: 500 }}>
                              Baris:
                            </span>
                            <DesktopCustomSelect
                              value={String(adminPerPage)}
                              onChange={(val) => { setAdminPerPage(Number(val)); setAdminPage(1); }}
                              options={[
                                { value: '10', label: '10' },
                                { value: '25', label: '25' },
                                { value: '50', label: '50' },
                                { value: '100', label: '100' },
                              ]}
                              placeholder="10"
                              showCheckmark={false}
                              style={{ width: '78px' }}
                              ariaLabel="Jumlah Baris per Halaman"
                            />
                          </div>
                        </div>

                        {/* Status & Type Filter Section */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', borderTop: '1px solid var(--border-light)', paddingTop: '0.75rem' }}>
                          
                          {/* Row 1: Status Filter & Reset Action */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Status:
                              </span>
                              <div style={{ display: 'inline-flex', gap: '0.25rem', padding: '0.18rem', backgroundColor: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                                <button
                                  type="button"
                                  onClick={() => { setAdminActiveFilter('all'); setAdminPage(1); }}
                                  style={{
                                    padding: '0.25rem 0.65rem',
                                    borderRadius: '6px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    border: 'none',
                                    backgroundColor: adminActiveFilter === 'all' ? 'var(--primary)' : 'transparent',
                                    color: adminActiveFilter === 'all' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  Semua ({totalCatalogItemsCount})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setAdminActiveFilter('active'); setAdminPage(1); }}
                                  style={{
                                    padding: '0.25rem 0.65rem',
                                    borderRadius: '6px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    border: 'none',
                                    backgroundColor: adminActiveFilter === 'active' ? '#047857' : 'transparent',
                                    color: adminActiveFilter === 'active' ? '#ffffff' : 'var(--text-secondary)',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.3rem'
                                  }}
                                >
                                  <Check size={12} />
                                  <span>Aktif ({catalogMetrics?.active_items ?? 0})</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setAdminActiveFilter('archived'); setAdminPage(1); }}
                                  style={{
                                    padding: '0.25rem 0.65rem',
                                    borderRadius: '6px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    border: 'none',
                                    backgroundColor: adminActiveFilter === 'archived' ? '#b91c1c' : 'transparent',
                                    color: adminActiveFilter === 'archived' ? '#ffffff' : 'var(--text-secondary)',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.3rem'
                                  }}
                                >
                                  <Lock size={12} />
                                  <span>Diarsipkan ({catalogMetrics?.archived_items ?? 0})</span>
                                </button>
                              </div>
                            </div>

                            {/* Reset filter button */}
                            {(adminSearch || adminProductTypeFilter !== 'all' || adminClassFilter !== 'all' || adminActiveFilter !== 'all' || adminSortBy !== 'newest') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdminSearch('');
                                  setAdminProductTypeFilter('all');
                                  setAdminClassFilter('all');
                                  setAdminActiveFilter('all');
                                  setAdminSortBy('newest');
                                  setAdminPage(1);
                                  setServerAdminItems(null);
                                }}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--primary)',
                                  fontWeight: 700,
                                  fontSize: '0.76rem',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0.2rem 0.4rem',
                                  borderRadius: '6px'
                                }}
                              >
                                <RotateCcw size={12} />
                                <span>Reset Filter</span>
                              </button>
                            )}
                          </div>

                          {/* Row 2: Product Type Chips Carousel / Pills (when isHybridStore) */}
                          {isHybridStore && (
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.45rem',
                              flexWrap: 'wrap',
                              paddingTop: '0.45rem',
                              borderTop: '1px dashed var(--border-light)'
                            }}>
                              <span style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                color: 'var(--text-muted)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                                marginRight: '0.15rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem'
                              }}>
                                <Layers size={13} />
                                Tipe:
                              </span>

                              {/* Tipe: Semua Button */}
                              <button
                                type="button"
                                onClick={() => { setAdminProductTypeFilter('all'); setAdminClassFilter('all'); setAdminPage(1); }}
                                style={{
                                  padding: '0.28rem 0.75rem',
                                  borderRadius: '20px',
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  border: adminProductTypeFilter === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-light)',
                                  cursor: 'pointer',
                                  backgroundColor: adminProductTypeFilter === 'all' ? 'var(--primary-glow)' : 'transparent',
                                  color: adminProductTypeFilter === 'all' ? 'var(--primary)' : 'var(--text-secondary)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                <span>Semua</span>
                                <span style={{
                                  padding: '0.06rem 0.42rem',
                                  borderRadius: '999px',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  backgroundColor: adminProductTypeFilter === 'all' ? 'var(--primary)' : 'rgba(148, 163, 184, 0.15)',
                                  color: adminProductTypeFilter === 'all' ? 'var(--on-primary, #ffffff)' : 'var(--text-secondary)',
                                  transition: 'all 0.15s ease'
                                }}>
                                  {totalCatalogItemsCount}
                                </span>
                              </button>

                              {/* Dynamic Type Buttons from PRODUCT_TYPE_META */}
                              {(['physical', 'food', 'service', 'digital', 'fauna', 'plant', 'property'] as ItemCategoryType[]).map((typeKey) => {
                                if (!availableProductTypes.includes(typeKey)) return null;
                                const count = productTypeCounts[typeKey] || 0;
                                if (count <= 0 && adminProductTypeFilter !== typeKey) return null;

                                const cfg = PRODUCT_TYPE_META[typeKey];
                                if (!cfg) return null;
                                const isSelected = adminProductTypeFilter === typeKey;
                                const Icon = cfg.icon;

                                return (
                                  <button
                                    key={typeKey}
                                    type="button"
                                    onClick={() => { setAdminProductTypeFilter(typeKey); setAdminClassFilter('all'); setAdminPage(1); }}
                                    style={{
                                      padding: '0.28rem 0.75rem',
                                      borderRadius: '20px',
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      border: isSelected ? `1px solid ${cfg.color}` : '1px solid var(--border-light)',
                                      cursor: 'pointer',
                                      backgroundColor: isSelected ? `${cfg.color}20` : 'transparent',
                                      color: isSelected ? cfg.textColor : 'var(--text-secondary)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.35rem',
                                      transition: 'all 0.15s ease'
                                    }}
                                  >
                                    <Icon size={13} style={{ color: isSelected ? cfg.textColor : undefined }} />
                                    <span>{cfg.label}</span>
                                    <span style={{
                                      padding: '0.06rem 0.42rem',
                                      borderRadius: '999px',
                                      fontSize: '0.68rem',
                                      fontWeight: 800,
                                      backgroundColor: isSelected ? cfg.color : cfg.badgeBg,
                                      color: isSelected ? '#ffffff' : cfg.badgeText,
                                      transition: 'all 0.15s ease'
                                    }}>
                                      {count}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Table Container */}
                    <div
                      className={`admin-table-container catavor-catalog-results-stage${isServerFiltering && displayedAdminItems.length > 0 ? ' is-refining' : ''}`}
                      style={{ background: 'var(--card-bg-gradient)' }}
                    >
                      {isServerFiltering && displayedAdminItems.length > 0 && (
                        <div className="catavor-catalog-loading-track" aria-hidden="true" />
                      )}
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th style={{ width: '70px' }}>Foto</th>
                            <th>Nama Item &amp; Spesifikasi</th>
                            <th>Kategori &amp; Tipe</th>
                            <th>Harga</th>
                            <th style={{ width: '130px' }}>Status</th>
                            <th style={{ width: '170px' }}>Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(totalCatalogItemsCount === 0 && displayedAdminItems.length === 0 && !isServerFiltering && catalogMetrics !== null && !adminSearch.trim() && adminProductTypeFilter === 'all' && adminClassFilter === 'all' && adminActiveFilter === 'all') ? (
                            <tr>
                              <td colSpan={6} style={{ padding: '3.25rem 1.5rem', textAlign: 'center' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', maxWidth: '420px', margin: '0 auto' }}>
                                  <div style={{
                                    width: '54px',
                                    height: '54px',
                                    borderRadius: '1rem',
                                    backgroundColor: 'var(--bg-card-hover)',
                                    border: '1px solid var(--border-light)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'var(--primary)'
                                  }}>
                                    <Package size={26} />
                                  </div>
                                  <div>
                                    <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                      Belum Ada Item Terdaftar
                                    </h4>
                                    <p style={{ margin: '0.3rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                                      Tambahkan item pertama Anda untuk mulai menampilkan katalog produk, jasa, atau koleksi di etalase publik.
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    className="btn-primary"
                                    onClick={() => openCreateModal('physical')}
                                    style={{
                                      marginTop: '0.25rem',
                                      padding: '0.62rem 1.2rem',
                                      borderRadius: '0.65rem',
                                      fontSize: '0.82rem',
                                      fontWeight: 800,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.4rem',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    <Plus size={15} />
                                    <span>Tambah Item Pertama</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ) : displayedAdminItems.length === 0 ? (
                            <tr>
                              <td colSpan={6} style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
                                {isServerFiltering ? (
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                                    <Loader size={18} className="animate-spin" style={{ color: 'var(--primary)' }} />
                                    <span>Memuat data item...</span>
                                  </div>
                                ) : (
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.7rem', maxWidth: '420px', margin: '0 auto' }}>
                                    <div style={{
                                      width: '48px',
                                      height: '48px',
                                      borderRadius: '0.9rem',
                                      backgroundColor: 'var(--bg-card-hover)',
                                      border: '1px solid var(--border-light)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      color: 'var(--text-muted)'
                                    }}>
                                      <Package size={22} />
                                    </div>
                                    <div>
                                      <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                                        Tidak Ada Item yang Cocok
                                      </h4>
                                      <p style={{ margin: '0.25rem 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                                        Coba ubah kata kunci pencarian atau reset filter kategori dan status yang sedang aktif.
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAdminSearch('');
                                        setAdminProductTypeFilter('all');
                                        setAdminClassFilter('all');
                                        setAdminActiveFilter('all');
                                        setAdminPage(1);
                                      }}
                                      style={{
                                        marginTop: '0.2rem',
                                        padding: '0.52rem 1rem',
                                        borderRadius: '0.6rem',
                                        border: '1px solid var(--border-light)',
                                        backgroundColor: 'var(--bg-card-hover)',
                                        color: 'var(--text-primary)',
                                        fontSize: '0.8rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.4rem',
                                        cursor: 'pointer'
                                      }}
                                    >
                                      <RotateCcw size={14} />
                                      <span>Reset Filter</span>
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ) : (
                            displayedAdminItems.map((item) => {
                              const itemType = (item.product_type || 'physical') as ItemCategoryType;
                              const typeCfg = PRODUCT_TYPE_META[itemType] || PRODUCT_TYPE_META.physical;

                              return (
                                <tr key={item.id}>
                                  <td>
                                    <div style={{ width: '54px', height: '42px', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--border-light)' }}>
                                      <img
                                        src={toProductCardThumbnailUrl(item.image_url)}
                                        alt={item.name}
                                        loading="lazy"
                                        decoding="async"
                                        style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: resolvePrimaryImageFocus(item) }}
                                        onError={(e) => {
                                          applyThumbnailErrorFallback(
                                            e.currentTarget,
                                            item.image_url,
                                            'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?auto=format&fit=crop&w=150&q=80',
                                          );
                                        }}
                                      />
                                    </div>
                                  </td>
                                  <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                      <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.88rem' }}>{item.name}</span>
                                      {isProductFeatured(item) && (
                                        <span style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.2rem',
                                          padding: '0.12rem 0.42rem',
                                          borderRadius: '5px',
                                          fontSize: '0.66rem',
                                          fontWeight: 800,
                                          backgroundColor: 'rgba(245, 158, 11, 0.14)',
                                          color: 'var(--status-warning-text, #d97706)',
                                          border: '1px solid rgba(245, 158, 11, 0.35)'
                                        }}>
                                          <Star size={10} fill="currentColor" strokeWidth={2.2} />
                                          <span>Unggulan</span>
                                        </span>
                                      )}
                                    </div>
                                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                                      <span>{formatCatalogCardSpecLine(item) || item.class || '-'}</span>
                                    </div>
                                  </td>
                                  <td>
                                    <span
                                      style={{
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        padding: '0.2rem 0.55rem',
                                        borderRadius: '6px',
                                        backgroundColor: typeCfg.bgAlpha,
                                        color: typeCfg.textColor,
                                        border: `1px solid ${typeCfg.borderAlpha}`,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        maxWidth: '180px',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis'
                                      }}
                                      title={item.class || 'Umum'}
                                    >
                                      {item.class || 'Umum'}
                                    </span>
                                  </td>
                                  <td>
                                    {(() => {
                                      const promo = resolveProductPromoDisplay(item.price, item.compare_at_price);
                                      return (
                                        <div>
                                          <div style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '0.88rem' }}>
                                            {formatRupiah(item.price)}
                                          </div>
                                          {promo.hasDiscount && promo.compareAtPrice !== null && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.15rem', flexWrap: 'wrap' }}>
                                              <del style={{ fontSize: '0.72rem', color: 'var(--text-muted, #94a3b8)' }}>
                                                {formatRupiah(promo.compareAtPrice)}
                                              </del>
                                              <span style={{ fontSize: '0.66rem', fontWeight: 800, color: 'var(--status-danger-text, #dc2626)' }}>
                                                -{promo.discountPercent}%
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })()}
                                  </td>
                                  <td>
                                    {(() => {
                                      const modMeta = getItemModerationMeta((item as any).moderation_status);
                                      if (modMeta) {
                                        return (
                                          <span
                                            style={{
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '0.3rem',
                                              padding: '0.22rem 0.65rem',
                                              borderRadius: '6px',
                                              fontSize: '0.74rem',
                                              fontWeight: 700,
                                              backgroundColor: modMeta.bg,
                                              color: modMeta.color,
                                              border: `1px solid ${modMeta.border}`
                                            }}
                                            title={modMeta.title}
                                          >
                                            <ShieldAlert size={12} strokeWidth={2.5} />
                                            <span>{modMeta.label}</span>
                                          </span>
                                        );
                                      }
                                      return (item as any).is_active !== false ? (
                                      <span
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.3rem',
                                          padding: '0.22rem 0.65rem',
                                          borderRadius: '6px',
                                          fontSize: '0.74rem',
                                          fontWeight: 700,
                                          backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                          color: 'var(--status-success-text, #047857)',
                                          border: '1px solid rgba(16, 185, 129, 0.3)'
                                        }}
                                        title="Status: Aktif (Tayang di etalase publik)"
                                      >
                                        <CheckCircle2 size={12} strokeWidth={2.5} />
                                        <span>Aktif</span>
                                      </span>
                                    ) : (
                                      <span
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '0.3rem',
                                          padding: '0.22rem 0.65rem',
                                          borderRadius: '6px',
                                          fontSize: '0.74rem',
                                          fontWeight: 700,
                                          backgroundColor: 'rgba(245, 158, 11, 0.12)',
                                          color: 'var(--status-warning-text, #b45309)',
                                          border: '1px solid rgba(245, 158, 11, 0.3)'
                                        }}
                                        title="Status: Diarsipkan (Disembunyikan dari pembeli)"
                                      >
                                        <Archive size={12} strokeWidth={2.5} />
                                        <span>Diarsipkan</span>
                                      </span>
                                    );
                                    })()}
                                  </td>
                                  <td>
                                    <div className="action-buttons" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                      <button 
                                        className="btn-secondary btn-small"
                                        onClick={() => fetchDetails(item.id)}
                                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.3rem 0.6rem', fontSize: '0.74rem' }}
                                        title="Lihat Detail Produk"
                                      >
                                        <Eye size={12} />
                                        Detail
                                      </button>

                                      {(item as any).is_active !== false ? (
                                        <button
                                          type="button"
                                          className="btn-secondary btn-small"
                                          onClick={() => openArchiveConfirmModal(item, false)}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '0.25rem',
                                            padding: '0.3rem 0.6rem',
                                            fontSize: '0.74rem',
                                            color: 'var(--status-warning-text, #b45309)',
                                            borderColor: 'rgba(245, 158, 11, 0.3)'
                                          }}
                                          title="Arsipkan Item (Sembunyikan dari pembeli)"
                                        >
                                          <Archive size={12} />
                                          Arsipkan
                                        </button>
                                      ) : (() => {
                                        const rowModMeta = getItemModerationMeta((item as any).moderation_status);
                                        if (rowModMeta && rowModMeta.status === 'needs_fix') {
                                          return (
                                            <button
                                              type="button"
                                              className="btn-secondary btn-small"
                                              onClick={() => openEditModal(item)}
                                              style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '0.25rem',
                                                padding: '0.3rem 0.6rem',
                                                fontSize: '0.74rem',
                                                color: rowModMeta.color,
                                                borderColor: rowModMeta.border,
                                                backgroundColor: rowModMeta.bg
                                              }}
                                              title={rowModMeta.title}
                                            >
                                              <Edit3 size={12} />
                                              Perbaiki
                                            </button>
                                          );
                                        }
                                        if (rowModMeta && rowModMeta.isLocked) {
                                          return (
                                            <button
                                              type="button"
                                              className="btn-secondary btn-small"
                                              disabled
                                              aria-disabled="true"
                                              style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '0.25rem',
                                                padding: '0.3rem 0.6rem',
                                                fontSize: '0.74rem',
                                                color: rowModMeta.color,
                                                borderColor: rowModMeta.border,
                                                backgroundColor: rowModMeta.bg,
                                                cursor: 'not-allowed',
                                                opacity: 0.65
                                              }}
                                              title={rowModMeta.title}
                                            >
                                              <Lock size={12} />
                                              {rowModMeta.shortLabel}
                                            </button>
                                          );
                                        }
                                        return (
                                          <button
                                            type="button"
                                            className="btn-secondary btn-small"
                                            onClick={() => openArchiveConfirmModal(item, true)}
                                            style={{
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '0.25rem',
                                              padding: '0.3rem 0.6rem',
                                              fontSize: '0.74rem',
                                              color: 'var(--status-success-text, #047857)',
                                              borderColor: 'rgba(16, 185, 129, 0.3)'
                                            }}
                                            title="Aktifkan Kembali ke Katalog"
                                          >
                                            <CheckCircle2 size={12} />
                                            Aktifkan
                                          </button>
                                        );
                                      })()}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Desktop Pagination Bar */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem 0.25rem', fontSize: '0.8rem', color: 'var(--text-secondary)', flexWrap: 'wrap', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <div>
                          {displayedTotalItems > 0 ? (
                            <>
                              Menampilkan <strong style={{ color: 'var(--text-primary)' }}>{((adminPage - 1) * adminPerPage) + 1} – {Math.min(adminPage * adminPerPage, displayedTotalItems)}</strong> dari <strong style={{ color: 'var(--text-primary)' }}>{displayedTotalItems}</strong> data
                            </>
                          ) : (
                            <>Menampilkan <strong style={{ color: 'var(--text-primary)' }}>0</strong> data</>
                          )}
                        </div>
                        {isServerFiltering && (
                          <Loader size={13} className="animate-spin" style={{ color: 'var(--primary)', opacity: 0.8 }} />
                        )}
                      </div>

                      {displayedTotalPages > 1 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            disabled={adminPage === 1 || isServerFiltering}
                            onClick={() => setAdminPage(1)}
                            className="desktop-pagination-btn"
                            title="Halaman Awal"
                          >
                            Awal
                          </button>
                          <button
                            type="button"
                            disabled={adminPage === 1 || isServerFiltering}
                            onClick={() => setAdminPage(prev => Math.max(prev - 1, 1))}
                            className="desktop-pagination-btn"
                            title="Halaman Sebelumnya"
                          >
                            &larr; Sebelumnya
                          </button>

                            {Array.from({ length: displayedTotalPages }).map((_, idx) => {
                              const pageNum = idx + 1;
                              if (
                                displayedTotalPages > 7 &&
                                pageNum !== 1 &&
                                pageNum !== displayedTotalPages &&
                                Math.abs(pageNum - adminPage) > 2
                              ) {
                                if (pageNum === 2 && adminPage > 4) {
                                  return <span key={pageNum} style={{ color: 'var(--text-muted)', padding: '0 0.25rem' }}>...</span>;
                                }
                                if (pageNum === displayedTotalPages - 1 && adminPage < displayedTotalPages - 3) {
                                  return <span key={pageNum} style={{ color: 'var(--text-muted)', padding: '0 0.25rem' }}>...</span>;
                                }
                                return null;
                              }

                              return (
                                <button
                                  type="button"
                                  key={pageNum}
                                  disabled={isServerFiltering}
                                  onClick={() => setAdminPage(pageNum)}
                                  className={`desktop-pagination-btn ${pageNum === adminPage ? 'active' : ''}`}
                                >
                                  {pageNum}
                                </button>
                              );
                            })}

                            <button
                              type="button"
                              disabled={adminPage === displayedTotalPages || isServerFiltering}
                              onClick={() => setAdminPage(prev => Math.min(prev + 1, displayedTotalPages))}
                              className="desktop-pagination-btn"
                              title="Halaman Berikutnya"
                            >
                              Selanjutnya &rarr;
                            </button>
                            <button
                              type="button"
                              disabled={adminPage === displayedTotalPages || isServerFiltering}
                              onClick={() => setAdminPage(displayedTotalPages)}
                              className="desktop-pagination-btn"
                              title="Halaman Akhir"
                            >
                              Akhir
                            </button>
                            <form
                              onSubmit={(ev) => {
                                ev.preventDefault();
                                const input = ev.currentTarget.elements.namedItem('quickJumpPage') as HTMLInputElement | null;
                                const raw = parseInt(input?.value || '', 10);
                                if (!Number.isNaN(raw)) {
                                  setAdminPage(Math.min(displayedTotalPages, Math.max(1, raw)));
                                  if (input) input.value = '';
                                }
                              }}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', marginLeft: '0.35rem' }}
                            >
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Ke hal:</span>
                              <input
                                name="quickJumpPage"
                                type="number"
                                min={1}
                                max={displayedTotalPages}
                                placeholder={String(adminPage)}
                                aria-label="Lompat ke halaman"
                                style={{
                                  width: '54px',
                                  height: '30px',
                                  padding: '0 0.4rem',
                                  fontSize: '0.78rem',
                                  borderRadius: '6px',
                                  border: '1px solid var(--border-light)',
                                  backgroundColor: 'var(--bg-card)',
                                  color: 'var(--text-primary)'
                                }}
                              />
                            </form>
                          </div>
                        )}
                      </div>
                    </div>
                )
              )}

              {adminTab === 'analytics' && (
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat analitik...</div>}>
                  <AnalyticsPage
                    analyticsData={analyticsData}
                    loading={analyticsLoading}
                    period={analyticsPeriod}
                    onPeriodChange={(p) => {
                      setAnalyticsPeriod(p);
                      fetchAnalytics(p);
                    }}
                    onRefresh={() => fetchAnalytics(analyticsPeriod, true)}
                    storeSlug={storeSlug || undefined}
                    storeTitle={settings.store_title}
                    isMobile={false}
                    onViewProduct={(pId) => fetchDetails(pId)}
                  />
                </React.Suspense>
              )}

              {FEATURE_MERCHANT_SPONSORED_ADS_ENABLED && adminTab === 'ads' && (
                <div className="animate-fade-in" style={{ padding: '0.25rem 0 2rem 0' }}>
                  <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat promosi & iklan...</div>}>
                  <MerchantAdsView
                    device="desktop"
                    isDark={themeMode === 'dark'}
                    token={token}
                    storeSlug={storeSlug}
                    settings={{ ...settings, ...platformSettings }}
                    onToast={(msg, type) => showToast(msg, type || 'success')}
                  />
                  </React.Suspense>
                </div>
              )}

              {adminTab === 'settings' && (
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat pengaturan toko...</div>}>
                  <DesktopMerchantSettingsView
                    authFetch={authFetch}
                    fetchMyQuota={fetchMyQuota}
                    handleCoverUpload={handleCoverUpload}
                    handleLogoUpload={handleLogoUpload}
                    handleSettingsSave={handleSettingsSave}
                    handleThemeSelect={handleThemeSelect}
                    isUserNavRef={isUserNavRef}
                    coverUploading={coverUploading}
                    logoUploading={logoUploading}
                    pendingStoreCover={pendingStoreCover}
                    pendingStoreLogo={pendingStoreLogo}
                    setPendingStoreCover={setPendingStoreCover}
                    setPendingStoreLogo={setPendingStoreLogo}
                    setSettingsFieldErrors={setSettingsFieldErrors}
                    setSettingsForm={setSettingsForm}
                    setSettingsSlug={setSettingsSlug}
                    setSettingsSubTab={setSettingsSubTab}
                    setShowSlugConfirmModal={setShowSlugConfirmModal}
                    setShowSubscriptionModal={setShowSubscriptionModal}
                    settings={settings}
                    settingsFieldErrors={settingsFieldErrors}
                    settingsForm={settingsForm}
                    settingsLoading={settingsLoading}
                    settingsSlug={settingsSlug}
                    settingsSubTab={settingsSubTab}
                    settingsSuccess={settingsSuccess}
                    showSlugConfirmModal={showSlugConfirmModal}
                    showToast={showToast}
                    slugCheckMessage={slugCheckMessage}
                    slugCheckStatus={slugCheckStatus}
                    storeQuota={storeQuota}
                    storeSlug={storeSlug}
                  />
                </React.Suspense>
              )}

              {/* Dedicated Standalone Categories Tab (Single Clean Header Owned by Manager) */}
              {adminTab === "categories" && (
                <div style={{ marginTop: "0.25rem" }} className="animate-fade-in">
                  {<React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat kategori...</div>}>
  <DesktopCategoryTaxonomyManager
    catalogMetrics={catalogMetrics}
    faunas={faunas}
    getCategoryOptionsForType={getCategoryOptionsForType}
    handleAddMasterOption={handleAddMasterOption}
    handleDeleteMasterOption={handleDeleteMasterOption}
    masterCategoryContextTab={masterCategoryContextTab}
    newClassInput={newClassInput}
    setMasterCategoryContextTab={setMasterCategoryContextTab}
    setNewClassInput={setNewClassInput}
    setRenameMasterModalData={setRenameMasterModalData}
  />
</React.Suspense>}
                </div>
              )}

              {(adminTab === 'profile' || adminTab === 'audit_logs') && (
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat akun & keamanan...</div>}>
                  <DesktopAccountSecurityView
                    activityCategory={activityCategory}
                    activityHasMore={activityHasMore}
                    activityLimit={activityLimit}
                    activityLoading={activityLoading}
                    activityLogs={activityLogs}
                    activityPage={activityPage}
                    activitySearch={activitySearch}
                    activitySearchInput={activitySearchInput}
                    activitySearchTimerRef={activitySearchTimerRef}
                    activitySelectedLog={activitySelectedLog}
                    activityTotal={activityTotal}
                    adminUser={adminUser}
                    backupPasswordError={backupPasswordError}
                    backupPasswordForm={backupPasswordForm}
                    backupPasswordLoading={backupPasswordLoading}
                    backupPasswordSuccess={backupPasswordSuccess}
                    copiedActivityDiff={copiedActivityDiff}
                    fetchActivityLogs={fetchActivityLogs}
                    getStoreSlug={getStoreSlug}
                    handleCatalogDeleted={handleCatalogDeleted}
                    handleExportCatalog={handleExportCatalog}
                    handleLogout={handleLogout}
                    handleProfileUpdate={handleProfileUpdate}
                    handleResetProfileBackupPassword={handleResetProfileBackupPassword}
                    handleSaveBackupPassword={handleSaveBackupPassword}
                    handleSendProfileBackupOTP={handleSendProfileBackupOTP}
                    handleSwitchStore={handleSwitchStore}
                    isExportingActivity={isExportingActivity}
                    isUserNavRef={isUserNavRef}
                    profileError={profileError}
                    profileFieldErrors={profileFieldErrors}
                    profileForm={profileForm}
                    profileLoading={profileLoading}
                    profileOtpCode={profileOtpCode}
                    profileOtpCooldown={profileOtpCooldown}
                    profileOtpError={profileOtpError}
                    profileOtpLoading={profileOtpLoading}
                    profileOtpSent={profileOtpSent}
                    profileOtpSuccess={profileOtpSuccess}
                    profilePasswordMode={profilePasswordMode}
                    profileSubTab={profileSubTab}
                    profileSuccess={profileSuccess}
                    setActivityCategory={setActivityCategory}
                    setActivityLimit={setActivityLimit}
                    setActivityPage={setActivityPage}
                    setActivitySearch={setActivitySearch}
                    setActivitySearchInput={setActivitySearchInput}
                    setActivitySelectedLog={setActivitySelectedLog}
                    setAdminTab={setAdminTab}
                    setBackupPasswordError={setBackupPasswordError}
                    setBackupPasswordForm={setBackupPasswordForm}
                    setBackupPasswordSuccess={setBackupPasswordSuccess}
                    setCopiedActivityDiff={setCopiedActivityDiff}
                    setIsExportingActivity={setIsExportingActivity}
                    setProfileFieldErrors={setProfileFieldErrors}
                    setProfileForm={setProfileForm}
                    setProfileOtpCode={setProfileOtpCode}
                    setProfileOtpError={setProfileOtpError}
                    setProfileOtpSuccess={setProfileOtpSuccess}
                    setProfilePasswordMode={setProfilePasswordMode}
                    setProfileSubTab={setProfileSubTab}
                    setShowBackupConfirmPasswordText={setShowBackupConfirmPasswordText}
                    setShowBackupCurrentPasswordText={setShowBackupCurrentPasswordText}
                    setShowBackupPasswordSection={setShowBackupPasswordSection}
                    setShowBackupPasswordText={setShowBackupPasswordText}
                    setToken={setToken}
                    setUserStores={setUserStores}
                    settings={settings}
                    showBackupConfirmPasswordText={showBackupConfirmPasswordText}
                    showBackupCurrentPasswordText={showBackupCurrentPasswordText}
                    showBackupPasswordSection={showBackupPasswordSection}
                    showBackupPasswordText={showBackupPasswordText}
                    showToast={showToast}
                    storeSlug={storeSlug}
                    token={token}
                    userStores={userStores}
                  />
                </React.Suspense>
              )}

              {adminTab === 'policies' && (
                <ErrorBoundary sectionName="Kebijakan Platform">
                  <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat dokumen kebijakan...</div>}>
                  <PlatformPoliciesView
                    onOpenHelpdesk={() => {
                      setAdminTab('help');
                      const slug = storeSlug || getStoreSlug();
                      if (slug) window.history.pushState({}, '', `/${slug}/admin/help`);
                    }}
                  />
                  </React.Suspense>
                </ErrorBoundary>
              )}

              {adminTab === 'notifications' && (
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat pusat notifikasi...</div>}>
                  <DesktopMerchantNotificationsView
                    extractTicketFromNotif={extractTicketFromNotif}
                    fetchNotificationsFromBackend={fetchNotificationsFromBackend}
                    fetchTicketDetails={fetchTicketDetails}
                    filteredNotifications={filteredNotifications}
                    getStoreSlug={getStoreSlug}
                    handleClearSelectedNotification={handleClearSelectedNotification}
                    handleMarkAllAsRead={handleMarkAllAsRead}
                    handleMarkAsRead={handleMarkAsRead}
                    handleNavigateToTicketFromNotif={handleNavigateToTicketFromNotif}
                    handleNotifFilterChange={handleNotifFilterChange}
                    handleOpenAppealTicket={handleOpenAppealTicket}
                    handleOpenFixItem={handleOpenFixItem}
                    handleSafeExternalRedirect={handleSafeExternalRedirect}
                    handleTrackNotifClick={handleTrackNotifClick}
                    loadMoreNotifications={loadMoreNotifications}
                    notifCategoryFilter={notifCategoryFilter}
                    notifFilter={notifFilter}
                    notifHasMore={notifHasMore}
                    notifInitialLoading={notifInitialLoading}
                    notifLoadingMore={notifLoadingMore}
                    notifPage={notifPage}
                    notifSearchQuery={notifSearchQuery}
                    notifSecurityCount={notifSecurityCount}
                    notifSupportCount={notifSupportCount}
                    notifBillingCount={notifBillingCount}
                    notifSentinelRef={notifSentinelRef}
                    notifSystemCount={notifSystemCount}
                    notifications={notifications}
                    parseModerationCase={parseModerationCase}
                    readCount={readCount}
                    selectedNotificationDetail={selectedNotificationDetail}
                    setAdminTab={setAdminTab}
                    setNewTicketForm={setNewTicketForm}
                    setNotifSearchQuery={setNotifSearchQuery}
                    setPendingNotifDelete={setPendingNotifDelete}
                    setSelectedNotificationDetail={setSelectedNotificationDetail}
                    setSelectedTicket={setSelectedTicket}
                    setSettingsSubTab={setSettingsSubTab}
                    setShowCreateTicketModal={setShowCreateTicketModal}
                    settings={settings}
                    showToast={showToast}
                    storeSlug={storeSlug}
                    tickets={tickets}
                    totalNotificationsCount={totalNotificationsCount}
                    unreadCount={unreadCount}
                  />
                </React.Suspense>
              )}

              {adminTab === 'help' && (
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat pusat bantuan & tiket...</div>}>
                  <DesktopMerchantHelpView
                    adminUser={adminUser}
                    csatComment={csatComment}
                    csatHoverRating={csatHoverRating}
                    csatRating={csatRating}
                    desktopTicketChatContainerRef={desktopTicketChatContainerRef}
                    fetchSupportTickets={fetchSupportTickets}
                    fetchTicketDetails={fetchTicketDetails}
                    filteredTickets={filteredTickets}
                    getAuthHeaders={getAuthHeaders}
                    getStoreSlug={getStoreSlug}
                    handleDownloadDocument={handleDownloadDocument}
                    handleSubmitCSAT={handleSubmitCSAT}
                    handleUploadSupportAttachment={handleUploadSupportAttachment}
                    isSubmittingCSAT={isSubmittingCSAT}
                    isSubmittingReply={isSubmittingReply}
                    isSubmittingTicket={isSubmittingTicket}
                    isUploadingAttachment={isUploadingAttachment}
                    loadingTickets={loadingTickets}
                    markTicketIdRead={markTicketIdRead}
                    merchantTicketTextareaRef={merchantTicketTextareaRef}
                    messagesEndRef={messagesEndRef}
                    newTicketForm={newTicketForm}
                    openDocumentPreview={openDocumentPreview}
                    platformSettings={platformSettings}
                    readTicketIds={readTicketIds}
                    resolveActiveStoreSlug={resolveActiveStoreSlug}
                    selectedTicket={selectedTicket}
                    setAdminTab={setAdminTab}
                    setCsatComment={setCsatComment}
                    setCsatHoverRating={setCsatHoverRating}
                    setCsatRating={setCsatRating}
                    setIsSubmittingReply={setIsSubmittingReply}
                    setIsSubmittingTicket={setIsSubmittingTicket}
                    setNewTicketForm={setNewTicketForm}
                    setSelectedTicket={setSelectedTicket}
                    setShowCreateTicketModal={setShowCreateTicketModal}
                    setShowOfficialContactModal={setShowOfficialContactModal}
                    setTicketFieldErrors={setTicketFieldErrors}
                    setTicketFilter={setTicketFilter}
                    setTicketJumpPage={setTicketJumpPage}
                    setTicketLimit={setTicketLimit}
                    setTicketNewAttachments={setTicketNewAttachments}
                    setTicketPage={setTicketPage}
                    setTicketReplyAttachments={setTicketReplyAttachments}
                    setTicketReplyText={setTicketReplyText}
                    setTicketSearch={setTicketSearch}
                    setTickets={setTickets}
                    settings={settings}
                    showCreateTicketModal={showCreateTicketModal}
                    showOfficialContactModal={showOfficialContactModal}
                    showToast={showToast}
                    storeSlug={storeSlug}
                    supportAttachmentSrc={supportAttachmentSrc}
                    supportCreateIdemRef={supportCreateIdemRef}
                    supportReplyIdemRef={supportReplyIdemRef}
                    ticketFieldErrors={ticketFieldErrors}
                    ticketFilter={ticketFilter}
                    ticketJumpPage={ticketJumpPage}
                    ticketLimit={ticketLimit}
                    ticketMetrics={ticketMetrics}
                    ticketNewAttachments={ticketNewAttachments}
                    ticketPage={ticketPage}
                    ticketReplyAttachments={ticketReplyAttachments}
                    ticketReplyText={ticketReplyText}
                    ticketSearch={ticketSearch}
                    ticketTotalItems={ticketTotalItems}
                    ticketTotalPages={ticketTotalPages}
                    tickets={tickets}
                    userStores={userStores}
                  />
                </React.Suspense>
              )}

              {/* TAB 8: PAKET & LANGGANAN TOKO (FULL-PAGE VIEW) */}
              {adminTab === 'subscription' && (
                <div className="animate-fade-in" style={{ padding: '0.25rem 0 2rem 0' }}>
                  <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat paket & langganan...</div>}>
                  <SubscriptionPage
                    currentQuota={storeQuota}
                    plans={subscriptionPlans}
                    settings={{ ...settings, ...platformSettings }}
                    initialOrders={initialSubscriptionOrders || undefined}
                    initialSelectedOrder={initialProofOrder || undefined}
                    initialProofUrl={initialProofUrl || undefined}
                    onOpenHelp={() => {
                      setAdminTab('help');
                      const slug = storeSlug || getStoreSlug();
                      if (slug) window.history.pushState({}, '', appendViewParam(`/${slug}/admin/help`));
                    }}
                    onSuccessUpgrade={() => {
                      fetchMyQuota();
                      loadData();
                      showToast('Status langganan dan kuota berhasil diperbarui!', 'success');
                    }}
                    apiBase={API_BASE}
                    token={token}
                    onBack={() => {
                      const slug = getStoreSlug();
                      smartBack(() => {
                        setAdminTab('items');
                        if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
                      });
                    }}
                  />
                  </React.Suspense>
                </div>
              )}

              {/* TAB 9: STAF & HAK AKSES RBAC (SUPERADMIN ONLY) */}
              {adminTab === 'rbac' && (
                <div className="animate-fade-in" style={{ padding: '0.25rem 0 2rem 0' }}>
                  <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat manajemen staf...</div>}>
                    <AdminRBACManagement
                      token={token || ''}
                      currentUserEmail={adminUser?.email}
                      onClose={() => {
                        const slug = getStoreSlug();
                        smartBack(() => {
                          setAdminTab('items');
                          if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
                        });
                      }}
                    />
                  </React.Suspense>
                </div>
              )}

              {/* TAB 10: PORTAL OPERASIONAL STAF (PLATFORM ADMIN) */}
              {adminTab === 'portal' && (
                <div className="animate-fade-in" style={{ padding: '0.25rem 0 2rem 0' }}>
                  <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat portal operasional...</div>}>
                    <PlatformRolePortal
                      token={token || ''}
                      currentUser={adminUser}
                      onNavigateToTab={(tab: any) => {
                        setAdminTab(tab as any);
                        const slug = getStoreSlug();
                        if (slug) window.history.pushState({}, '', `/${slug}/admin/${tab}`);
                      }}
                      onClose={() => {
                        const slug = getStoreSlug();
                        smartBack(() => {
                          setAdminTab('items');
                          if (slug) window.history.pushState({}, '', `/${slug}/admin/items`);
                        });
                      }}
                    />
                  </React.Suspense>
                </div>
              )}

              {/* TAB 11: BAGIKAN KATALOG & QR CODE */}
              {adminTab === 'share' && (
                <React.Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Memuat halaman bagikan katalog...</div>}>
                <DesktopShareCatalogView
                  storeSlug={storeSlug || ''}
                  storeTitle={settings.store_title}
                  storeLogoUrl={settings.store_logo_url}
                  storeCoverUrl={settings.store_cover_url}
                  storeCoverPosition={settings.store_cover_position}
                  storeSlogan={settings.about_slogan || settings.store_slogan}
                  aboutDescription={settings.about_description}
                  storeTheme={settings.store_theme}
                  themeConfig={settings.theme_config}
                  plan={settings.plan || storeQuota?.plan?.code}
                  whatsappNumber={settings.whatsapp_number}
                  customDomain={(settings as any).custom_domain || storeQuota?.custom_domain}
                  customDomainStatus={(settings as any).custom_domain_status || storeQuota?.custom_domain_status}
                  onToast={showToast}
                />
                </React.Suspense>
              )}
              </>
            )}
            </MerchantAdminShell>
            </React.Suspense>
          )
        )
  );
};
