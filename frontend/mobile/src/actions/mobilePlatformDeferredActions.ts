import React from 'react';
import { apiClient } from '../utils/apiClient';
import { resolveOrUploadDeferredImage, rollbackUploadedStorageObject, stageDeferredImageFile } from '../../../shared/upload/deferredImageUpload';
import { buildPaymentSettingsPayload } from '../../../shared/finance/paymentSettingsHelper';
import { normalizeCouponPlanCodes } from '../../../shared/finance/couponPlanScope';

export async function runFetchCannedTemplates(ctx: Record<string, any>, targetPageOrIncludeInactive?: number | boolean, targetSearch?: any, targetCategory?: any, targetLimit?: any, includeInactive = true, fetchAll = false) {
  const {
    debouncedTemplateSearch,
    fetch,
    setCannedTemplates,
    setLoadingTemplates,
    setTemplateCategoryCounts,
    setTemplatePagination,
    templateCategoryFilter,
    templateLimit,
    templatePage,
  } = ctx;
  if (targetPageOrIncludeInactive === undefined) targetPageOrIncludeInactive = templatePage;
  if (targetSearch === undefined) targetSearch = debouncedTemplateSearch;
  if (targetCategory === undefined) targetCategory = templateCategoryFilter;
  if (targetLimit === undefined) targetLimit = templateLimit;

    let pageNum = templatePage;
    let inact = includeInactive;
    if (typeof targetPageOrIncludeInactive === 'boolean') {
      inact = targetPageOrIncludeInactive;
    } else if (typeof targetPageOrIncludeInactive === 'number') {
      pageNum = targetPageOrIncludeInactive;
    }

    setLoadingTemplates(true);
    try {
      const params = new URLSearchParams();
      if (fetchAll) {
        params.set('all', 'true');
      } else {
        params.set('page', String(pageNum));
        params.set('limit', String(targetLimit));
      }
      if (inact) params.set('include_inactive', 'true');
      if (targetCategory && targetCategory !== 'all') params.set('category', targetCategory);
      if (targetSearch && targetSearch.trim()) params.set('search', targetSearch.trim());

      const url = `/api/admin/support/templates?${params.toString()}`;
      const res = await fetch(url, {
        credentials: 'include'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCannedTemplates(data.data || []);
        if (data.pagination) {
          setTemplatePagination(data.pagination);
        }
        if (Array.isArray(data.categories)) {
          setTemplateCategoryCounts(data.categories.filter((c: any) => c && c.category && c.count > 0));
        } else {
          // Dynamic fallback aggregation: only categories with count > 0
          const countMap: Record<string, number> = {};
          (data.data || []).forEach((t: any) => {
            const cat = t.category || 'general';
            countMap[cat] = (countMap[cat] || 0) + 1;
          });
          setTemplateCategoryCounts(Object.entries(countMap).map(([category, count]) => ({ category, count })));
        }
      }
    } catch (e) {
      console.error('Failed to load canned response templates:', e);
    } finally {
      setLoadingTemplates(false);
    }
  
}

export async function runHandleSaveTemplate(ctx: Record<string, any>, e: React.FormEvent) {
  const {
    editingTemplate,
    fetch,
    fetchCannedTemplates,
    setSavingTemplate,
    setShowTemplateFormModal,
    showToast,
    templateForm,
  } = ctx;

    e.preventDefault();
    if (!templateForm.title.trim() || !templateForm.content.trim()) {
      showToast('Judul dan isi template wajib diisi!', 'error');
      return;
    }

    setSavingTemplate(true);
    try {
      const isEdit = !!editingTemplate?.id;
      const url = isEdit ? `/api/admin/support/templates/${editingTemplate.id}` : '/api/admin/support/templates';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(templateForm)
      });
      const data = await res.json();

      if (res.ok && data.success) {
        showToast(isEdit ? 'Template berhasil diperbarui!' : 'Template baru berhasil ditambahkan!', 'success');
        setShowTemplateFormModal(false);
        fetchCannedTemplates(true);
      } else {
        showToast(data.message || 'Gagal menyimpan template', 'error');
      }
    } catch (e: any) {
      showToast(e.message || 'Terjadi kesalahan saat menyimpan template', 'error');
    } finally {
      setSavingTemplate(false);
    }
  
}

export async function runHandleDownloadDocument(ctx: Record<string, any>, att: any, e?: React.MouseEvent) {
  const {
    fetch,
    supportAttachmentSrc,
  } = ctx;

    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (!att) return;
    const isImage = (att.file_type && att.file_type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_name || '') ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico|heic)(\?.*)?$/i.test(att.file_url || '');
    const fileName = att.file_name || (isImage ? 'Lampiran_Gambar.jpg' : 'Dokumen.pdf');

    try {
      const targetUrl = att.id ? `/api/support/attachments/${att.id}?download=1` : (att.file_url || supportAttachmentSrc(att));
      const res = await fetch(targetUrl, {
        credentials: 'include'
      });
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        return;
      }
    } catch (err) {
      console.warn('Direct download blob error, falling back:', err);
    }

    const link = document.createElement('a');
    link.href = att.id ? `/api/support/attachments/${att.id}?download=1` : (att.file_url || supportAttachmentSrc(att) || '#');
    link.download = fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  
}

export async function runHandleOpenTicketChat(ctx: Record<string, any>, ticket: any, pushToHistory = true) {
  const {
    fetch,
    readTicketIdsRef,
    setIsInternalNote,
    setReplyText,
    setSelectedTicket,
    setTicketDetailsLoading,
    setTicketReplyAttachments,
    setTickets,
    updatePlatformUrl,
  } = ctx;

    const rawId = ticket.id || ticket.ticket_number || ticket.ticket?.id;
    readTicketIdsRef.current.add(ticket.id);
    readTicketIdsRef.current.add(String(ticket.id));
    if (ticket.ticket_number) {
      readTicketIdsRef.current.add(ticket.ticket_number);
    }

    // Hapus tanda unread secara instan di state UI lokal
    setTickets((prev: any) => prev.map((t: any) => (t.id === ticket.id || String(t.id) === String(ticket.id) || t.ticket_number === ticket.ticket_number) ? { ...t, unread_count: 0, has_unread: false } : t));

    setSelectedTicket({ ...ticket, unread_count: 0, has_unread: false });
    setTicketDetailsLoading(true);
    setReplyText('');
    setTicketReplyAttachments([]);
    setIsInternalNote(false);

    if (pushToHistory) {
      const ticketRef = ticket.ticket_number || ticket.id;
      updatePlatformUrl('support', ticketRef);
    }

    try {
      const res = await fetch(`/api/admin/support/tickets/${rawId}`, {
        credentials: 'include'
      });
      if (res.ok) {
        const d = await res.json();
        if (d.data) {
          const ticketObj = d.data.ticket || d.data;
          const messagesList = d.data.messages || ticketObj.messages || [];
          setSelectedTicket({
            ...ticketObj,
            unread_count: 0,
            has_unread: false,
            messages: messagesList
          });
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setTicketDetailsLoading(false);
    }
  
}

export async function runHandleAdminReply(ctx: Record<string, any>, shouldResolve = false) {
  const {
    fetch,
    fetchTickets,
    handleUpdateTicketStatus,
    isInternalNote,
    replyText,
    selectedTicket,
    setActionLoading,
    setIsInternalNote,
    setReplyText,
    setSelectedTicket,
    setTicketReplyAttachments,
    showToast,
    ticketReplyAttachments,
  } = ctx;

    const targetTicketId = selectedTicket?.id || selectedTicket?.ticket?.id || selectedTicket?.ticket_number;
    if (!targetTicketId || (!replyText.trim() && ticketReplyAttachments.length === 0)) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/support/tickets/${targetTicketId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: replyText.trim(),
          is_internal_note: isInternalNote,
          attachments: ticketReplyAttachments
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const createdMsg = data.data;
        setReplyText('');
        setTicketReplyAttachments([]);
        setIsInternalNote(false);
        showToast(isInternalNote ? 'Catatan internal CS berhasil disimpan' : 'Balasan berhasil dikirim ke merchant', 'success');

        if (createdMsg) {
          setSelectedTicket((prev: any) => {
            if (!prev) return null;
            const currentMsgs = prev.messages || [];
            const exists = currentMsgs.some((m: any) => m.id === createdMsg.id);
            const newMsgs = exists ? currentMsgs : [...currentMsgs, createdMsg];
            return {
              ...prev,
              status: isInternalNote ? prev.status : (prev.status === 'resolved' || prev.status === 'closed' ? prev.status : 'waiting_user'),
              messages: newMsgs
            };
          });
        }

        if (shouldResolve) {
          await handleUpdateTicketStatus(targetTicketId, 'resolved');
        }
        // Perbarui ringkasan antrean tiket tanpa mereset riwayat chat aktif
        fetchTickets(1, false);
      } else {
        showToast(data.message || 'Gagal mengirim balasan', 'error');
      }
    } catch {
      showToast('Koneksi terputus saat mengirim balasan', 'error');
    } finally {
      setActionLoading(false);
    }
  
}

export async function runHandleUploadTicketAttachment(ctx: Record<string, any>, files: FileList | null) {
  const {
    fetch,
    setIsUploadingTicketAttachment,
    setTicketReplyAttachments,
    showToast,
  } = ctx;

    if (!files || files.length === 0) return;
    setIsUploadingTicketAttachment(true);
    try {
      const uploaded: any[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file.size > 10 * 1024 * 1024) {
          showToast(`File ${file.name} melebihi batas 10MB.`, 'error');
          continue;
        }
        const formData = new FormData();
        formData.append('image', file);
        formData.append('category', 'support');
        const res = await fetch('/api/admin/support/upload?category=support', {
          method: 'POST',
          credentials: 'include',
          body: formData
        });
        const data = await res.json();
        if (res.ok && data.success) {
          const lowerName = (file.name || '').toLowerCase();
          let detectedType = file.type || '';
          if (!detectedType) {
            if (lowerName.endsWith('.pdf')) detectedType = 'application/pdf';
            else if (lowerName.endsWith('.png')) detectedType = 'image/png';
            else if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) detectedType = 'image/jpeg';
            else if (lowerName.endsWith('.webp')) detectedType = 'image/webp';
            else if (lowerName.endsWith('.gif')) detectedType = 'image/gif';
            else detectedType = 'application/octet-stream';
          }
          const localBlobUrl = URL.createObjectURL(file);
          uploaded.push({
            file_url: data.file_url || data.url || localBlobUrl,
            storage_key: data.key || data.storage_key || '',
            file_name: file.name,
            file_size: file.size,
            file_type: detectedType,
            blob_url: localBlobUrl
          });
        } else {
          showToast(data.message || `Gagal mengunggah ${file.name}`, 'error');
        }
      }
      if (uploaded.length > 0) {
        setTicketReplyAttachments((prev: any) => [...prev, ...uploaded]);
        showToast(`${uploaded.length} gambar/screenshot terlampir!`, 'info');
      }
    } catch (e) {
      console.error(e);
      showToast('Gagal mengunggah lampiran', 'error');
    } finally {
      setIsUploadingTicketAttachment(false);
    }
  
}

export async function runHandleAssignTicket(ctx: Record<string, any>, ticketId: number | string, payload: { self?: boolean; assigned_agent_id?: number | null }) {
  const {
    fetch,
    fetchTickets,
    selectedTicket,
    setAssigningTicketId,
    setSelectedTicket,
    setTickets,
    showToast,
    ticketsPagination,
  } = ctx;

    setAssigningTicketId(Number(ticketId));
    try {
      const res = await fetch(`/api/admin/support/tickets/${ticketId}/assign`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        showToast(json.message || 'Penugasan tiket berhasil diperbarui.', 'success');
        setTickets((prev: any) =>
          prev.map((t: any) =>
            String(t.id) === String(ticketId)
              ? { ...t, assigned_agent_id: json.data.assigned_agent_id, assigned_agent: json.data.assigned_agent }
              : t
          )
        );
        if (selectedTicket && String(selectedTicket.id) === String(ticketId)) {
          setSelectedTicket((prev: any) =>
            prev
              ? { ...prev, assigned_agent_id: json.data.assigned_agent_id, assigned_agent: json.data.assigned_agent }
              : prev
          );
        }
        fetchTickets(ticketsPagination.page || 1, false);
      } else {
        showToast(json?.message || 'Gagal memperbarui penugasan tiket.', 'error');
      }
    } catch {
      showToast('Koneksi gagal saat memperbarui penugasan tiket.', 'error');
    } finally {
      setAssigningTicketId(null);
    }
  
}

export async function runHandleUpdateTicketStatus(ctx: Record<string, any>, ticketId: number | string, status: string) {
  const {
    fetch,
    fetchTickets,
    handleOpenTicketChat,
    loadData,
    selectedTicket,
    setSelectedTicket,
    setTickets,
    showToast,
  } = ctx;

    const prevStatus = selectedTicket && String(selectedTicket.id) === String(ticketId) ? selectedTicket.status : undefined;
    if (selectedTicket && String(selectedTicket.id) === String(ticketId)) {
      setSelectedTicket((prev: any) => (prev ? { ...prev, status } : prev));
    }
    if (typeof setTickets === 'function') {
      setTickets((prev: any[]) =>
        prev.map((t: any) => (String(t.id) === String(ticketId) ? { ...t, status } : t))
      );
    }

    try {
      const res = await fetch(`/api/admin/support/tickets/${ticketId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        const statusLabel =
          status === 'open' ? 'Baru Masuk' :
            status === 'waiting_agent' ? 'Menunggu Agen' :
              status === 'in_progress' ? 'Sedang Ditangani' :
                status === 'waiting_user' ? 'Menunggu Merchant' :
                  status === 'resolved' ? 'Selesai' :
                    status === 'closed' ? 'Ditutup' : status.toUpperCase();
        showToast(`Status tiket diubah ke ${statusLabel}`, 'success');
        if (typeof fetchTickets === 'function') {
          void fetchTickets(1, false);
        } else {
          loadData();
        }
        if (selectedTicket && String(selectedTicket.id) === String(ticketId)) {
          if (typeof handleOpenTicketChat === 'function') {
            await handleOpenTicketChat({ ...selectedTicket, status }, false);
          } else {
            const detailRes = await fetch(`/api/admin/support/tickets/${ticketId}`, { credentials: 'include' });
            if (detailRes.ok) {
              const d = await detailRes.json().catch(() => null);
              if (d?.data) {
                const ticketObj = d.data.ticket || d.data;
                const messagesList = d.data.messages || ticketObj.messages || [];
                setSelectedTicket({ ...ticketObj, unread_count: 0, has_unread: false, messages: messagesList });
              }
            }
          }
        }
      } else {
        if (prevStatus !== undefined && selectedTicket && String(selectedTicket.id) === String(ticketId)) {
          setSelectedTicket((prev: any) => (prev ? { ...prev, status: prevStatus } : prev));
        }
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.message || 'Gagal memperbarui status tiket', 'error');
      }
    } catch {
      if (prevStatus !== undefined && selectedTicket && String(selectedTicket.id) === String(ticketId)) {
        setSelectedTicket((prev: any) => (prev ? { ...prev, status: prevStatus } : prev));
      }
      showToast('Gagal memperbarui tiket', 'error');
    }
  
}

export async function runHandleUpdateReportStatus(
  ctx: Record<string, any>,
  reportId: number,
  status: string,
  actionTaken: string = 'none',
  internalNotes: string = '',
  applyEnforcement: boolean = true,
  officialReason: string = '',
  suspendDurationDays?: number
) {
  const {
    fetch,
    fetchReportsList,
    handleCloseModerationPage,
    handleDismissBannedConfirmModal,
    isSubmittingModerationRef,
    moderationModalReport,
    reportsPagination,
    setIsSubmittingModeration,
    showToast,
  } = ctx;

    if (isSubmittingModerationRef.current) return;
    isSubmittingModerationRef.current = true;
    setIsSubmittingModeration(true);
    try {
      const payload: Record<string, any> = {
        status,
        action_taken: actionTaken,
        official_reason: officialReason,
        internal_notes: internalNotes,
        admin_notes: internalNotes,
        apply_enforcement: applyEnforcement,
      };
      if (actionTaken === 'catalog_suspended' && typeof suspendDurationDays === 'number' && suspendDurationDays > 0) {
        payload.suspend_duration_days = suspendDurationDays;
      }
      const res = await fetch(`/api/admin/reports/${reportId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast('Tindakan moderasi berhasil diterapkan dan audit trail tercatat', 'success');
        apiClient.invalidate();
        try {
          if (moderationModalReport?.store_slug) {
            localStorage.removeItem(`catavor_store_${moderationModalReport.store_slug.toLowerCase()}`);
          }
          localStorage.removeItem('catavor_settings');
        } catch { }
        await fetchReportsList(reportsPagination.page);
        handleDismissBannedConfirmModal();
        handleCloseModerationPage();
      } else {
        const errData = await res.json().catch(() => ({}));
        if (errData?.message) console.error('Update report error:', errData.message);
        showToast(errData?.message || 'Laporan gagal diperbarui', 'error');
      }
    } catch (err) {
      console.error('Update report error:', err);
      showToast('Laporan gagal diperbarui', 'error');
    } finally {
      setIsSubmittingModeration(false);
      isSubmittingModerationRef.current = false;
    }
  
}

export async function runHandleUpdateOrderStatus(ctx: Record<string, any>, orderId: number, status: 'active' | 'rejected' | 'pending_verification', reason?: string) {
  const {
    fetch,
    loadData,
    selectedProofOrder,
    setRejectingOrder,
    setSelectedProofOrder,
    showToast,
  } = ctx;

    try {
      const res = await fetch(`/api/admin/subscription/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason: reason || undefined, rejection_reason: reason || undefined })
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success !== false) {
        const msg = status === 'active'
          ? 'Paket langganan berhasil diverifikasi & diaktifkan!'
          : status === 'rejected'
            ? 'Pesanan langganan berhasil ditolak.'
            : 'Pesanan dikembalikan ke antrean verifikasi.';
        showToast(msg, 'success');
        await loadData();
        if (d.order && selectedProofOrder?.id === orderId) {
          setSelectedProofOrder((prev: any) => prev ? { ...prev, ...d.order } : null);
        } else if (status !== 'pending_verification') {
          setSelectedProofOrder(null);
        }
        setRejectingOrder(null);
      } else {
        showToast(d.message || 'Gagal memproses pesanan', 'error');
      }
    } catch {
      showToast('Kesalahan server saat memproses pesanan', 'error');
    }
  
}

export async function runHandleSyncOrderWithAulaa(ctx: Record<string, any>, orderId: number) {
  const {
    fetch,
    loadData,
    selectedProofOrder,
    setAdminSyncFeedback,
    setSelectedProofOrder,
    setSyncingOrderId,
    showToast,
  } = ctx;

    setSyncingOrderId(orderId);
    setAdminSyncFeedback(null);
    try {
      let res = await fetch(`/api/admin/subscription/orders/${orderId}/sync`, {
        method: 'POST',
        credentials: 'include'
      });
      if (!res.ok && res.status === 404) {
        res = await fetch(`/api/subscription/orders/${orderId}/sync`, {
          method: 'POST',
          credentials: 'include'
        });
      }
      const d = await res.json().catch(() => ({}));
      const updatedOrder = d.order || d.data;
      if (updatedOrder && selectedProofOrder?.id === orderId) {
        setSelectedProofOrder((prev: any) => prev ? { ...prev, ...updatedOrder } : null);
      }
      if (res.ok && d.success) {
        const msg = d.message || 'Sinkronisasi status gateway Aulaa selesai';
        const syncedSt = String(updatedOrder?.payment_status || d.remote_status || '').toLowerCase();
        const isPaid = syncedSt === 'paid';
        const isFailed = syncedSt === 'failed';
        const isExpiredOrCancel = syncedSt === 'expired' || syncedSt === 'cancelled' || syncedSt === 'canceled';
        setAdminSyncFeedback({
          orderId,
          tone: isPaid || d.sync_action === 'session_created' ? 'success' : isFailed ? 'error' : isExpiredOrCancel ? 'warning' : 'info',
          title: isPaid ? 'Pembayaran Lunas Terverifikasi' : isFailed ? 'Pembayaran Gagal di Gateway' : syncedSt === 'expired' ? 'Tagihan Kedaluwarsa' : 'Hasil Sinkronisasi Aulaa',
          message: msg,
          paymentUrl: (!isPaid && !isFailed && !isExpiredOrCancel) ? (d.payment_url || undefined) : undefined
        });
        showToast(msg, isPaid || d.sync_action === 'session_created' ? 'success' : isFailed ? 'error' : 'info');
        await loadData();
      } else {
        const errMsg = d.message || 'Gagal menyinkronkan status ke gateway Aulaa';
        setAdminSyncFeedback({
          orderId,
          tone: d.code === 'GATEWAY_SESSION_UNINITIALIZED' ? 'warning' : 'error',
          title: d.code === 'GATEWAY_SESSION_UNINITIALIZED' ? 'Sesi Pembayaran Gateway Belum Terbentuk' : 'Sinkronisasi Aulaa Gagal',
          message: errMsg
        });
        showToast(errMsg, 'error');
      }
    } catch {
      const errMsg = 'Gagal menghubungi server sinkronisasi Aulaa';
      setAdminSyncFeedback({
        orderId,
        tone: 'error',
        title: 'Koneksi Gateway Terputus',
        message: errMsg
      });
      showToast(errMsg, 'error');
    } finally {
      setSyncingOrderId(null);
    }
  
}

export async function runHandleSaveGoogleSettings(ctx: Record<string, any>, e: React.FormEvent) {
  const {
    fetch,
    googleSettings,
    loadData,
    setSavingSettings,
    showToast,
  } = ctx;

    e.preventDefault();
    setSavingSettings(true);
    try {
      const payload = {
        ads_enabled: googleSettings.ads_enabled ?? '0',
        ads_client_id: googleSettings.ads_client_id ?? '',
        ads_auto_enabled: googleSettings.ads_auto_enabled ?? '1',
        ads_slot_header: googleSettings.ads_slot_header ?? '',
        ads_slot_infeed: googleSettings.ads_slot_infeed ?? '',
        ads_slot_product_detail: googleSettings.ads_slot_product_detail ?? '',
        ads_slot_bottom: googleSettings.ads_slot_bottom ?? '',
        ads_test_mode: googleSettings.ads_test_mode ?? '1',
        ads_txt_content: googleSettings.ads_txt_content ?? '',
        ga_enabled: googleSettings.ga_enabled ?? '0',
        ga_measurement_id: googleSettings.ga_measurement_id ?? '',
      };
      const res = await fetch('/api/admin/monetization/settings', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        showToast('Pengaturan Google AdSense & Analytics berhasil disimpan!', 'success');
        loadData();
      } else {
        const errData = await res.json().catch(() => null);
        showToast(errData?.message || 'Gagal menyimpan pengaturan Google', 'error');
      }
    } catch {
      showToast('Kesalahan jaringan saat menyimpan', 'error');
    } finally {
      setSavingSettings(false);
    }
  
}

export async function runHandleSaveRekberSettings(ctx: Record<string, any>, e?: React.FormEvent) {
  const {
    fetch,
    googleSettings,
    loadData,
    pendingRekberLogo,
    setGoogleSettings,
    setPendingRekberLogo,
    setSavingSettings,
    showToast,
  } = ctx;

    if (e) e.preventDefault();
    setSavingSettings(true);
    let uploadedRekberKey = '';
    const authHeaders: Record<string, string> | undefined = undefined;
    try {
      const stripIcons = (s?: string) => (s || '').replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').replace(/^[ \t]+/gm, '');
      const resolvedLogo = await resolveOrUploadDeferredImage({
        currentValue: googleSettings.rekber_logo_url,
        staged: pendingRekberLogo,
        uploadOpts: {
          endpoint: '/api/admin/storage/upload?category=rekber',
          headers: authHeaders,
          extraFields: { category: 'rekber' },
        },
      });
      uploadedRekberKey = resolvedLogo.uploadedKey;
      setPendingRekberLogo(null);
      setGoogleSettings((prev: any) => ({ ...prev, rekber_logo_url: resolvedLogo.finalUrl }));

      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          rekber_enabled: googleSettings.rekber_enabled !== undefined ? googleSettings.rekber_enabled : '1',
          rekber_partner_name: googleSettings.rekber_partner_name || 'Rekber Syariah',
          rekber_website_url: googleSettings.rekber_website_url || 'https://rekbersyariah.com',
          rekber_wa_number: (googleSettings.rekber_wa_number || '').trim(),
          rekber_logo_url: resolvedLogo.finalUrl,
          rekber_template_physical: stripIcons(googleSettings.rekber_template_physical),
          rekber_template_general: stripIcons(googleSettings.rekber_template_physical || googleSettings.rekber_template_general),
          rekber_template_food: stripIcons(googleSettings.rekber_template_food),
          rekber_template_digital: stripIcons(googleSettings.rekber_template_digital),
          rekber_template_service: stripIcons(googleSettings.rekber_template_service),
          rekber_template_plant: stripIcons(googleSettings.rekber_template_plant),
          rekber_template_fauna: stripIcons(googleSettings.rekber_template_fauna),
        }),
      });
      if (res.ok) {
        showToast('Konfigurasi Rekber Syariah berhasil disimpan!', 'success');
        loadData();
      } else {
        if (uploadedRekberKey) {
          await rollbackUploadedStorageObject({ key: uploadedRekberKey, headers: authHeaders, apiBase: '/api/admin' });
        }
        const errData = await res.json().catch(() => null);
        showToast(errData?.message || 'Gagal menyimpan konfigurasi Rekber', 'error');
      }
    } catch (err: any) {
      if (uploadedRekberKey) {
        await rollbackUploadedStorageObject({ key: uploadedRekberKey, headers: authHeaders, apiBase: '/api/admin' });
      }
      showToast(err?.message || 'Kesalahan jaringan saat menyimpan', 'error');
    } finally {
      setSavingSettings(false);
    }
  
}

export async function runHandleSavePaymentSettings(ctx: Record<string, any>, e?: React.FormEvent) {
  const {
    fetch,
    googleSettings,
    loadData,
    pendingQRISImage,
    savedQrisImageRef,
    setGoogleSettings,
    setPendingQRISImage,
    setSavedQrisImage,
    setSavingSettings,
    showToast,
  } = ctx;

    if (e) e.preventDefault();
    setSavingSettings(true);
    let uploadedQrisKey = '';
    const authHeaders: Record<string, string> | undefined = undefined;
    try {
      const resolvedQris = await resolveOrUploadDeferredImage({
        currentValue: googleSettings.payment_qris_manual_image,
        staged: pendingQRISImage,
        uploadOpts: {
          endpoint: '/api/admin/storage/upload?category=platform_qris',
          headers: authHeaders,
          extraFields: { category: 'platform_qris' },
        },
      });
      uploadedQrisKey = resolvedQris.uploadedKey;
      setPendingQRISImage(null);
      setGoogleSettings((prev: any) => ({ ...prev, payment_qris_manual_image: resolvedQris.finalUrl }));

      const payload = buildPaymentSettingsPayload(googleSettings, resolvedQris.finalUrl);
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        savedQrisImageRef.current = resolvedQris.finalUrl;
        setSavedQrisImage?.(resolvedQris.finalUrl);
        try {
          localStorage.setItem('catavor_platform_settings_updated', String(Date.now()));
          window.dispatchEvent(new Event('catavor_platform_settings_updated'));
        } catch { }
        showToast('Konfigurasi sistem pembayaran berhasil disimpan!', 'success');
        loadData();
      } else {
        if (uploadedQrisKey) {
          await rollbackUploadedStorageObject({ key: uploadedQrisKey, headers: authHeaders, apiBase: '/api/admin' });
        }
        const errData = await res.json().catch(() => null);
        showToast(errData?.message || 'Gagal menyimpan konfigurasi sistem pembayaran', 'error');
      }
    } catch (err: any) {
      if (uploadedQrisKey) {
        await rollbackUploadedStorageObject({ key: uploadedQrisKey, headers: authHeaders, apiBase: '/api/admin' });
      }
      showToast(err?.message || 'Kesalahan jaringan saat menyimpan konfigurasi pembayaran', 'error');
    } finally {
      setSavingSettings(false);
    }
  
}

export async function runHandleTestAulaaConnection(ctx: Record<string, any>) {
  const {
    fetch,
    googleSettings,
    setAulaaTestResult,
    setIsTestingAulaa,
    showToast,
  } = ctx;

    setIsTestingAulaa(true);
    setAulaaTestResult(null);
    try {
      const res = await fetch('/api/admin/payments/aulaa/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          api_key: googleSettings.aulaa_api_key || '',
          base_url: googleSettings.aulaa_base_url || 'https://api.aulaa.co/v1'
        })
      });
      const data = await res.json();
      setAulaaTestResult(data);
      if (data.success) {
        showToast('Koneksi ke Gateway Aulaa.co berhasil diverifikasi!', 'success');
      } else {
        showToast(data.message || 'Uji koneksi Aulaa gagal.', 'error');
      }
    } catch {
      setAulaaTestResult({
        success: false,
        message: 'Gagal menghubungi server platform Catavor.'
      });
      showToast('Gagal menghubungi backend.', 'error');
    } finally {
      setIsTestingAulaa(false);
    }
  
}

export async function runHandleUploadQRISImage(ctx: Record<string, any>, file: File) {
  const {
    pendingQRISRef,
    setGoogleSettings,
    setIsUploadingQRISImage,
    setPendingQRISImage,
    showToast,
  } = ctx;

    if (!file) return;
    setIsUploadingQRISImage(true);
    try {
      const staged = await stageDeferredImageFile(file, {
        maxSizeBytes: 5 * 1024 * 1024,
        maxSizeLabel: 'Ukuran berkas QRIS maksimal 5MB',
        allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'],
        allowedExtRegex: /\.(png|jpe?g|webp|svg)$/i,
        invalidTypeMessage: 'Format berkas harus berupa gambar (PNG, JPG, WebP, SVG)',
        prevPreviewUrl: pendingQRISRef.current?.previewUrl,
      });
      if (!staged.ok) {
        showToast(staged.error, 'error');
        return;
      }
      setPendingQRISImage(staged.selection);
      setGoogleSettings((prev: any) => ({
        ...prev,
        payment_qris_manual_image: staged.selection.previewUrl,
      }));
      showToast('Pratinjau QRIS diperbarui (klik Simpan untuk mengunggah & menerapkan)', 'info');
    } finally {
      setIsUploadingQRISImage(false);
    }
  
}

export async function runHandleSaveCoupon(ctx: Record<string, any>, e: React.FormEvent) {
  const {
    couponForm,
    editingCoupon,
    fetch,
    fetchCoupons,
    setSavingCoupon,
    setShowCouponModal,
    showToast,
    token,
  } = ctx;

    e.preventDefault();
    if (!token) return;
    const cleanCode = couponForm.code.trim().toUpperCase();
    if (!cleanCode) {
      showToast('Kode kupon wajib diisi.', 'error');
      return;
    }
    if (couponForm.type === 'discount' && Number(couponForm.discount) <= 0) {
      showToast('Nominal potongan diskon harus lebih dari Rp 0.', 'error');
      return;
    }
    setSavingCoupon(true);
    try {
      const payload: any = {
        code: cleanCode,
        label: couponForm.label.trim() || `Kupon ${cleanCode}`,
        type: couponForm.type,
        discount: couponForm.type === 'free' ? 0 : Number(couponForm.discount),
        applicable_plans: normalizeCouponPlanCodes(couponForm.applicable_plans),
        usage_limit: Number(couponForm.usage_limit) || 0,
        is_active: couponForm.is_active
      };
      if (couponForm.expires_at) {
        payload.expires_at = new Date(`${couponForm.expires_at}T23:59:59Z`).toISOString();
      } else {
        payload.expires_at = null;
      }

      const url = editingCoupon ? `/api/admin/coupons/${encodeURIComponent(editingCoupon.code)}` : '/api/admin/coupons';
      const method = editingCoupon ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      let data: any = null;
      try {
        data = await res.json();
      } catch {
        const textErr = await res.text().catch(() => '');
        throw new Error(textErr || `Server error (${res.status} ${res.statusText})`);
      }
      if (res.ok && data?.success) {
        showToast(data.message || (editingCoupon ? 'Kupon berhasil diperbarui!' : 'Kupon baru berhasil ditambahkan!'), 'success');
        setShowCouponModal(false);
        fetchCoupons();
      } else {
        showToast(data?.message || 'Gagal menyimpan kupon.', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Terjadi kesalahan saat menyimpan kupon.', 'error');
    } finally {
      setSavingCoupon(false);
    }
  
}
