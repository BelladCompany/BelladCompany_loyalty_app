const rawApiBase = ((typeof import.meta !== 'undefined' && import.meta?.env?.VITE_API_URL) || '/api').trim();
const cleanBase = rawApiBase.replace(/\/+$/, '');
const API_BASE = cleanBase.startsWith('http') && !cleanBase.endsWith('/api')
  ? `${cleanBase}/api`
  : cleanBase;

export class ApiService {
  static getApiBase() {
    return API_BASE;
  }

  static getBaseUrl() {
    return API_BASE;
  }

  getApiBase() {
    return API_BASE;
  }

  getBaseUrl() {
    return API_BASE;
  }

  /**
   * Proactively warm up backend service on Render free tier (prevents long wait on first user action)
   */
  static wakeUpBackend() {
    try {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 8000);
      if (API_BASE.startsWith('http')) {
        fetch(`${API_BASE}/health`, { signal: controller.signal, mode: 'no-cors' }).catch(() => {});
      }
      fetch('/health', { signal: controller.signal, mode: 'no-cors' }).catch(() => {});
    } catch (e) {
      // ignore wake-up errors
    }
  }

  static async fetchWithTimeout(url, config, timeoutMs = 20000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...config, signal: controller.signal });
      clearTimeout(timer);
      return response;
    } catch (err) {
      clearTimeout(timer);
      if (err.name === 'AbortError') {
        const timeoutErr = new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s.`);
        timeoutErr.isTimeout = true;
        throw timeoutErr;
      }
      throw err;
    }
  }
  static getToken() {
    return (typeof localStorage !== 'undefined' ? localStorage.getItem('bac_loyalty_token') : '') || '';
  }

  static setToken(token) {
    if (token) {
      localStorage.setItem('bac_loyalty_token', token);
    } else {
      localStorage.removeItem('bac_loyalty_token');
    }
  }

  static getUser() {
    try {
      const userStr = localStorage.getItem('bac_loyalty_user');
      return userStr ? JSON.parse(userStr) : null;
    } catch (e) {
      return null;
    }
  }

  static setUser(user) {
    if (user) {
      localStorage.setItem('bac_loyalty_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('bac_loyalty_user');
    }
  }

  static async request(endpoint, options = {}) {
    const token = this.getToken();
    const isFormData = options.body instanceof FormData;
    const tenantId = (import.meta.env.VITE_TENANT_ID || 'bellad_and_company').trim();
    const headers = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      'x-tenant-id': tenantId,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };

    const config = {
      method: options.method || 'GET',
      headers,
      ...(options.body ? { body: isFormData ? options.body : JSON.stringify(options.body) } : {}),
    };

    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const requestTimeout = options.timeoutMs || 18000;
    const fallbackTimeout = options.timeoutMs ? Math.min(options.timeoutMs, 60000) : 12000;

    let res;
    try {
      res = await this.fetchWithTimeout(`${API_BASE}${cleanEndpoint}`, config, requestTimeout);
    } catch (fetchErr) {
      if ((fetchErr.name === 'TypeError' || fetchErr.message === 'Failed to fetch' || fetchErr.isTimeout) && API_BASE.startsWith('http')) {
        try {
          res = await this.fetchWithTimeout(`/api${cleanEndpoint}`, config, fallbackTimeout);
        } catch (proxyErr) {
          // both direct and proxy failed
        }
      }

      if (!res) {
        if (fetchErr.isTimeout) {
          throw new Error(
            `The cloud backend at (${API_BASE}) took longer than expected to respond. If it is sleeping or on another Render account, please check the URL.`
          );
        }
        if (fetchErr.name === 'TypeError' || fetchErr.message === 'Failed to fetch') {
          throw new Error(
            `Unable to connect to backend server (${API_BASE}). If Render backend is waking up, please wait 30 seconds and try again.`
          );
        }
        throw fetchErr;
      }
    }
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 401 || (res.status === 403 && String(data?.error || '').toLowerCase().includes('token'))) {
        this.setToken(null);
        this.setUser(null);
        if (data?.code === 'SESSION_SUPERSEDED' || String(data?.error || '').includes('another browser')) {
          try {
            window.dispatchEvent(
              new CustomEvent('bac_session_superseded', {
                detail: {
                  code: 'SESSION_SUPERSEDED',
                  message: data?.error || 'Your account was logged in from another browser or device. You have been logged out to prevent unauthorized multiple logins.',
                },
              })
            );
          } catch (e) {}
        }
      }
      let errorMsg = data?.error || data?.message || data?.details?.[0]?.message;
      if (!errorMsg) {
        if (res.status === 405) {
          errorMsg = 'HTTP Error 405 (Method Not Allowed): The API request hit a static host route instead of the backend server. Please verify VITE_API_URL or Vercel proxy rewrites to your Render backend.';
        } else if (res.status === 404) {
          errorMsg = `HTTP Error 404: Endpoint not found (${cleanEndpoint}). Please verify backend routing.`;
        } else if (res.status === 502 || res.status === 503 || res.status === 504) {
          errorMsg = `HTTP Error ${res.status}: Backend service is starting up or temporarily unavailable. If hosted on Render free tier, please wait 30 seconds for the instance to wake up and try again.`;
        } else {
          errorMsg = `HTTP Error ${res.status}`;
        }
      }
      const err = new Error(errorMsg);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  // Auth Endpoints
  static async login(username, password) {
    const res = await this.request('/auth/login', {
      method: 'POST',
      body: { username, password },
    });
    if (res.data?.token) {
      this.setToken(res.data.token);
      this.setUser(res.data.user);
    }
    return res.data;
  }

  static async getMe() {
    return this.request('/auth/me');
  }

  static async validateSession() {
    return this.request('/auth/validate-session');
  }

  static async logout() {
    try {
      await this.request('/auth/logout', { method: 'POST' }).catch(() => {});
    } catch (e) {
      // ignore network errors on logout
    } finally {
      this.setToken(null);
      this.setUser(null);
    }
  }

  // Customer Portal /v1 Endpoints
  static async portalRequestOtp({ name, phone, aadhaar_number, referral_code }) {
    return this.request('/v1/auth/request-otp', {
      method: 'POST',
      body: { name, phone, aadhaar_number, referral_code },
    });
  }

  static async portalOtpVerify({ name, phone, otp, aadhaar_number, referral_code }) {
    const res = await this.request('/v1/auth/otp-verify', {
      method: 'POST',
      body: { name, phone, otp, aadhaar_number, referral_code },
    });
    if (res?.token) {
      this.setToken(res.token);
      this.setUser({ ...res.customer, is_new_enrollment: res.is_new_enrollment });
    }
    return res;
  }

  static async portalVerifyOtp(payload) {
    return this.portalOtpVerify(payload);
  }

  static async portalGetMe() {
    return this.request('/v1/me');
  }

  static async portalGetLedger(cursor = null) {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
    return this.request(`/v1/me/ledger${query}`);
  }

  // Search Endpoint
  static async search(query) {
    const encoded = encodeURIComponent(query.trim());
    return this.request(`/search?q=${encoded}`);
  }

  static async searchByName(name, limit = 10) {
    const encoded = encodeURIComponent(name.trim());
    return this.request(`/search?name=${encoded}&limit=${limit}`);
  }

  // Customer 360 & Ledger
  static async getCustomer(customerId) {
    return this.request(`/customers/${customerId}`);
  }

  static async updateCustomer(customerId, payload) {
    return this.request(`/customers/${customerId}`, {
      method: 'PUT',
      body: payload,
    });
  }

  static async getCustomerLedger(customerId) {
    return this.request(`/customers/${customerId}/ledger?limit=100`);
  }

  // Points Earning
  static async earnPoints(payload) {
    return this.request('/points/earn', {
      method: 'POST',
      body: payload,
    });
  }

  static async grantInhouseBonus(payload) {
    return this.request('/points/inhouse-bonus', {
      method: 'POST',
      body: payload,
    });
  }

  // Transactions Sync & Idempotency Lookup
  static async syncTransaction(payload) {
    return this.request('/transactions/sync', {
      method: 'POST',
      body: payload,
    });
  }

  static async lookupTransaction(category, identifier, branchId = 1) {
    const params = new URLSearchParams({
      category: category || 'service',
      identifier: identifier || '',
      branch_id: branchId,
    });
    return this.request(`/transactions/lookup?${params.toString()}`);
  }

  // Create Customer
  static async requestCustomerCreationOtp(phone) {
    return this.request('/customers/request-creation-otp', {
      method: 'POST',
      body: { phone },
    });
  }

  static async createCustomer(payload) {
    return this.request('/customers', {
      method: 'POST',
      body: payload,
    });
  }

  // Redemptions & Earning OTP Request
  static async requestOtp(param) {
    let body = {};
    if (typeof param === 'object' && param !== null) {
      if (param.phone_number) {
        body = { phone: String(param.phone_number).replace(/[^\d+]/g, '') };
      } else {
        body = { ...param };
        if (body.phone) body.phone = String(body.phone).replace(/[^\d+]/g, '');
      }
    } else {
      const clean = String(param || '').trim();
      const digitsOnly = clean.replace(/[^\d]/g, '');
      if (digitsOnly.length >= 10) {
        body = { phone: digitsOnly.length === 10 ? digitsOnly : (digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly) };
      } else if (clean) {
        body = { customer_id: clean };
      }
    }
    return this.request('/redemptions/otp/request', {
      method: 'POST',
      body,
    });
  }

  static async redeemPoints(payload) {
    return this.request('/redemptions/redeem', {
      method: 'POST',
      body: payload,
    });
  }

  static async pushRealbooksSync(payload) {
    return this.request('/redemptions/realbooks/push', {
      method: 'POST',
      body: payload,
      timeoutMs: 45000,
    });
  }

  /**
   * Returns locked/eligible/expired status for a vehicle before the cashier initiates OTP.
   * @param {number} vehicleId
   * @param {string} [category] - optional redemption category (e.g. 'accessories')
   */
  static async getVehicleRedemptionStatus(vehicleId, category = null) {
    const query = category ? `?category=${encodeURIComponent(category)}` : '';
    return this.request(`/redemptions/vehicle/${vehicleId}/status${query}`);
  }

  // Admin Customer Redemptions List (Admin Dashboard only)
  static async getCustomerRedemptions(params = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        searchParams.append(k, v);
      }
    });
    const query = searchParams.toString();
    return this.request(`/admin/customer-redemptions${query ? `?${query}` : ''}`);
  }

  // Admin & Duplicates Merge
  static async getDuplicateQueue() {
    return this.request('/admin/duplicates/queue');
  }

  static async approveMerge(payload) {
    return this.request('/admin/duplicates/merge', {
      method: 'POST',
      body: payload,
    });
  }

  static async getMergeLogs() {
    return this.request('/admin/duplicates/logs');
  }

  static async getAppSheetWebhookLogs() {
    return this.request('/admin/appsheet-logs');
  }

  static async syncAppSheetPrDone() {
    return this.request('/appsheet/sync-pr-done', { method: 'POST' });
  }

  static async getAppSheetSyncStatus() {
    return this.request('/appsheet/sync-status');
  }

  // Referrals
  static async getByReferralCode(code) {
    const encoded = encodeURIComponent(code.trim());
    return this.request(`/customers/by-referral-code/${encoded}`);
  }

  static async getReferrals(status) {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/referrals${query}`);
  }

  static async registerReferral(payload) {
    return this.request('/referrals', {
      method: 'POST',
      body: payload,
    });
  }

  static async approveReferral(referralId, payload) {
    return this.request(`/referrals/${referralId}/approve`, {
      method: 'POST',
      body: payload,
    });
  }

  static async getReferralApprovers() {
    return this.request('/referrals/approvers/list');
  }

  // Public Referral Lead Generation
  static async getPublicReferralInfo(referrerCode) {
    const encoded = encodeURIComponent(referrerCode.trim());
    return this.request(`/public/referral-info/${encoded}`);
  }

  static async requestPublicLeadOtp(payload) {
    return this.request('/public/referral-leads/request-otp', {
      method: 'POST',
      body: payload,
    });
  }

  static async verifyPublicLeadOtp(payload) {
    return this.request('/public/referral-leads/verify-otp', {
      method: 'POST',
      body: payload,
    });
  }

  // Admin Referral Leads Pipeline
  static async getReferralLeadsPipeline(status = 'all', search = '') {
    const params = new URLSearchParams();
    if (status && status !== 'all') params.append('status', status);
    if (search) params.append('search', search);
    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request(`/referrals/leads/pipeline${query}`);
  }

  static async confirmRcCompletion(leadId) {
    return this.request(`/referrals/leads/${leadId}/confirm-rc`, {
      method: 'POST',
    });
  }

  static async sendReferralReminder(customerId, phone) {
    return this.request('/referrals/send-reminder', {
      method: 'POST',
      body: { customer_id: customerId, phone },
    });
  }

  // Corrections API
  static async previewCorrection(payload) {
    return this.request('/corrections/preview', {
      method: 'POST',
      body: payload,
    });
  }

  static async raiseCorrection(formData) {
    return this.request('/corrections/raise', {
      method: 'POST',
      body: formData,
    });
  }

  static async getCorrectionRequests(status = 'pending', customerId = null) {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (customerId) params.append('customer_id', customerId);
    const query = params.toString() ? `?${params.toString()}` : '';
    return this.request(`/admin/corrections/list${query}`);
  }

  static async approveCorrection(id, reviewNotes) {
    return this.request(`/admin/corrections/${id}/approve`, {
      method: 'POST',
      body: { review_notes: reviewNotes },
    });
  }

  static async rejectCorrection(id, reviewNotes) {
    return this.request(`/admin/corrections/${id}/reject`, {
      method: 'POST',
      body: { review_notes: reviewNotes },
    });
  }

  static getCorrectionProofUrl(filename) {
    const token = this.getToken();
    return `${API_BASE}/corrections/proof/${encodeURIComponent(filename)}?token=${encodeURIComponent(token)}`;
  }

  // WhatsApp Message Logs (Admin)
  static async getWhatsAppLogs(status) {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/admin/whatsapp-logs${query}`);
  }

  // Manual WhatsApp Sends & Message Log Viewer
  static async sendPointsEarnedNow(payload) {
    return this.request('/notifications/points-earned/send', {
      method: 'POST',
      body: payload,
    });
  }

  static async sendRedemptionNow(payload) {
    return this.request('/notifications/redemption/send', {
      method: 'POST',
      body: payload,
    });
  }

  static async getNotificationLogs(limit = 20) {
    return this.request(`/notifications/logs?limit=${encodeURIComponent(limit)}`);
  }

  // Metadata
  static async getBranches() {
    return this.request('/branches');
  }

  // KYC Change Requests
  static async submitKycChange(customerId, formData) {
    return this.request(`/customers/${customerId}/kyc-change`, {
      method: 'POST',
      body: formData,
    });
  }

  static async getPendingKycRequests(status = 'pending') {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/admin/kyc-change/pending${q}`);
  }

  static async approveKycRequest(requestId, reviewNotes) {
    return this.request(`/admin/kyc-change/${requestId}/approve`, {
      method: 'POST',
      body: { review_notes: reviewNotes },
    });
  }

  static async rejectKycRequest(requestId, reviewNotes) {
    return this.request(`/admin/kyc-change/${requestId}/reject`, {
      method: 'POST',
      body: { review_notes: reviewNotes },
    });
  }

  // Public Balance Pass
  static async getPublicBalance(token) {
    return this.request(`/public/balance/${encodeURIComponent(token)}`);
  }

  // ─── Executive Director & Management Persona ──────────────────────────────
  static async getDirectorOverview(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([_, v]) => v !== '' && v !== null && v !== undefined)
    );
    const query = new URLSearchParams(cleanParams).toString();
    return this.request(`/director/overview${query ? `?${query}` : ''}`);
  }

  static async getDirectorRecords(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([_, v]) => v !== '' && v !== null && v !== undefined)
    );
    const query = new URLSearchParams(cleanParams).toString();
    return this.request(`/director/records${query ? `?${query}` : ''}`);
  }

  static async downloadDirectorRecordsCsv(params = {}) {
    const token = this.getToken();
    const cleanParams = Object.fromEntries(
      Object.entries({ ...params, format: 'csv' }).filter(([_, v]) => v !== '' && v !== null && v !== undefined)
    );
    const queryParams = new URLSearchParams(cleanParams).toString();
    const res = await fetch(`${API_BASE}/director/records?${queryParams}`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'x-tenant-id': (import.meta.env.VITE_TENANT_ID || 'bellad_and_company').trim(),
      },
    });
    if (!res.ok) {
      throw new Error(`Failed to export Director records CSV (HTTP ${res.status})`);
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bellad_Director_Audit_Records_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  }

  // Order Form & Excel Workbook Importer
  static async inspectWorkbook(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.request('/import/inspect', {
      method: 'POST',
      body: formData,
      timeoutMs: 300000, // 5 min for large files (up to 250MB)
    });
  }

  static async importOrderWorkbook(file, { sheetName, allowHistorical = true, customCutoffDate = '2020-01-01', updateAadhaarAndDateOnly = false, updateAadhaarOnly = false } = {}) {
    const formData = new FormData();
    formData.append('file', file);
    if (sheetName) formData.append('sheetName', sheetName);
    formData.append('allowHistorical', String(allowHistorical));
    formData.append('customCutoffDate', customCutoffDate);
    formData.append('updateAadhaarAndDateOnly', String(updateAadhaarAndDateOnly || updateAadhaarOnly));
    return this.request('/import/order-form', {
      method: 'POST',
      body: formData,
      timeoutMs: 600000, // 10 min for large batches (33,000+ rows)
    });
  }

  // Reports
  static async getPointsSummaryReport(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/reports/points-summary${query ? `?${query}` : ''}`);
  }

  static async getCustomerDistributionReport(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/reports/customer-distribution${query ? `?${query}` : ''}`);
  }

  static async getPointsLiabilityReport(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/reports/liability${query ? `?${query}` : ''}`);
  }

  static async getReferralConversionReport(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/reports/referrals${query ? `?${query}` : ''}`);
  }

  static async getKycAuditReport(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/reports/kyc-audit${query ? `?${query}` : ''}`);
  }

  static async downloadReportCsv(reportEndpoint, params = {}, customFilename = null) {
    const token = this.getToken();
    const queryParams = new URLSearchParams({ ...params, format: 'csv' }).toString();
    const res = await fetch(`${API_BASE}/reports/${reportEndpoint}?${queryParams}`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      throw new Error(`Failed to export CSV (HTTP ${res.status})`);
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = customFilename || `${reportEndpoint}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  }

  // ─── Gift Cards (Amazon Style) ─────────────────────────────────────────────
  static async getGiftCards(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/gift-cards${query ? `?${query}` : ''}`);
  }

  static async issueGiftCard(payload) {
    return this.request('/gift-cards/issue', {
      method: 'POST',
      body: payload,
    });
  }

  static async lookupGiftCard(cardNumber, pinCode) {
    return this.request('/gift-cards/lookup', {
      method: 'POST',
      body: { card_number: cardNumber, pin_code: pinCode },
    });
  }

  static async claimGiftCard(payload) {
    return this.request('/gift-cards/claim', {
      method: 'POST',
      body: payload,
    });
  }

  static async redeemGiftCardAtPos(payload) {
    return this.request('/gift-cards/redeem', {
      method: 'POST',
      body: payload,
    });
  }

  static async portalGetMyGiftCards() {
    return this.request('/v1/me/gift-cards');
  }

  static async portalClaimGiftCard(cardNumber, pinCode) {
    return this.request('/v1/me/gift-cards/claim', {
      method: 'POST',
      body: { card_number: cardNumber, pin_code: pinCode },
    });
  }

  static async portalGetReferrals(customerId) {
    const qs = customerId ? `?customer_id=${encodeURIComponent(customerId)}` : '';
    return this.request(`/v1/me/referrals${qs}`);
  }

  static async portalShareReferral(payload = {}) {
    return this.request('/v1/me/referrals/share', {
      method: 'POST',
      body: payload,
    });
  }

  static async portalSubmitReferral(payload) {
    return this.request('/v1/me/referrals/submit', {
      method: 'POST',
      body: payload,
    });
  }

  static async portalClaimReferral(referral_id) {
    return this.request('/v1/me/referrals/claim', {
      method: 'POST',
      body: { referral_id },
    });
  }

  // ─── Multi-Tenant Firms Management ─────────────────────────────────────────
  static async getFirms() {
    return this.request('/tenants/firms');
  }

  static async createFirm(payload) {
    return this.request('/tenants/firms', {
      method: 'POST',
      body: payload,
    });
  }

  static async updateFirm(tenantId, payload) {
    return this.request(`/tenants/firms/${encodeURIComponent(tenantId)}`, {
      method: 'PATCH',
      body: payload,
    });
  }

  // ─── Master Rule Editor ("App Brain") ─────────────────────────────────────
  static async getMasterRules(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/master-rules${qs ? `?${qs}` : ''}`);
  }

  static async getMasterRuleLookups() {
    return this.request('/master-rules/lookups');
  }

  static async createMasterRule(payload) {
    return this.request('/master-rules', {
      method: 'POST',
      body: payload,
    });
  }

  static async updateMasterRule(id, payload) {
    return this.request(`/master-rules/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
    });
  }

  static async deleteMasterRule(id) {
    return this.request(`/master-rules/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  static async approveMasterRule(id, approval_notes = 'Approved by Executive Director') {
    return this.request(`/master-rules/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: { approval_notes },
    });
  }

  static async rejectMasterRule(id, rejection_reason = 'Rejected by management') {
    return this.request(`/master-rules/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: { rejection_reason },
    });
  }

  static async toggleActiveMasterRule(id) {
    return this.request(`/master-rules/${encodeURIComponent(id)}/toggle-active`, {
      method: 'POST',
    });
  }

  static async simulateMasterRule(payload) {
    return this.request('/master-rules/simulate', {
      method: 'POST',
      body: payload,
    });
  }

  // ─── Master Rule User Control & Custom Schemes ─────────────────────────
  static async getMasterUsers() {
    return this.request('/master-rules/users/list');
  }

  static async updateMasterUserRole(id, role) {
    return this.request(`/master-rules/users/${encodeURIComponent(id)}/role`, {
      method: 'PATCH',
      body: { role },
    });
  }

  static async updateMasterUserBranch(id, branch_id) {
    return this.request(`/master-rules/users/${encodeURIComponent(id)}/branch`, {
      method: 'PATCH',
      body: { branch_id },
    });
  }

  static async createMasterUser(payload) {
    return this.request('/master-rules/users', {
      method: 'POST',
      body: payload,
    });
  }

  static async resetMasterUserPassword(id, password) {
    return this.request(`/master-rules/users/${encodeURIComponent(id)}/reset-password`, {
      method: 'POST',
      body: { password },
    });
  }

  static async deleteMasterUser(id) {
    return this.request(`/master-rules/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  static async registerCustomScheme(payload) {
    return this.request('/master-rules/schemes/register', {
      method: 'POST',
      body: payload,
    });
  }

  // ─── Customer Priority Tiers (Silver, Gold, Platinum/VIP) ──────────────────
  static async getMasterPriorityTiers(tenantId) {
    const q = tenantId ? `?tenant_id=${encodeURIComponent(tenantId)}` : '';
    return this.request(`/master-rules/priority-tiers${q}`);
  }

  static async saveMasterPriorityTier(payload) {
    return this.request('/master-rules/priority-tiers', {
      method: 'POST',
      body: payload,
    });
  }

  // ─── Dealership Specific Policy & Active Modules ────────────────────────────
  static async getDealershipPolicy(tenantId) {
    const q = tenantId ? `?tenant_id=${encodeURIComponent(tenantId)}` : '';
    return this.request(`/master-rules/dealerships/policy${q}`);
  }

  static async saveDealershipPolicy(payload) {
    return this.request('/master-rules/dealerships/policy', {
      method: 'POST',
      body: payload,
    });
  }

  // ─── Points Gain Formulas across All 6 Categories ───────────────────────────
  static async getPointsFormulas(tenantId) {
    const q = tenantId ? `?tenant_id=${encodeURIComponent(tenantId)}` : '';
    return this.request(`/master-rules/points-formulas${q}`);
  }

  static async savePointsFormula(payload) {
    return this.request('/master-rules/points-formulas', {
      method: 'POST',
      body: payload,
    });
  }

  // ─── Model Redemption Percentage Caps & Dynamic Calculator ────────────────────
  static async getModelRedemptionCaps(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/master-rules/model-caps${qs ? `?${qs}` : ''}`);
  }

  static async saveModelRedemptionCap(payload) {
    return this.request('/master-rules/model-caps', {
      method: 'POST',
      body: payload,
    });
  }

  static async deleteModelRedemptionCap(id) {
    return this.request(`/master-rules/model-caps/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  static async resolveModelRedemptionCap(brand_name, model_name, tenantId) {
    const params = new URLSearchParams();
    if (brand_name) params.append('brand_name', brand_name);
    if (model_name) params.append('model_name', model_name);
    if (tenantId) params.append('tenant_id', tenantId);
    return this.request(`/master-rules/model-caps/resolve?${params.toString()}`);
  }

  static async simulateModelRedemptionCap(payload) {
    return this.request('/master-rules/model-caps/simulate', {
      method: 'POST',
      body: payload,
    });
  }

  // ─── Vehicle Model / Variant / Fuel Type GST Master (Pre-GST Ex-Showroom) ───
  static async getVehicleGstRates(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const qs = new URLSearchParams(cleanParams).toString();
    return this.request(`/master-rules/vehicle-gst${qs ? `?${qs}` : ''}`);
  }

  static async saveVehicleGstRate(payload) {
    if (payload?.id) {
      return this.request(`/master-rules/vehicle-gst/${encodeURIComponent(payload.id)}`, {
        method: 'PUT',
        body: payload,
      });
    }
    return this.request('/master-rules/vehicle-gst', {
      method: 'POST',
      body: payload,
    });
  }

  static async deleteVehicleGstRate(id) {
    return this.request(`/master-rules/vehicle-gst/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  static async syncVehicleGstFromVehicles() {
    return this.request('/master-rules/vehicle-gst/sync-from-vehicles', {
      method: 'POST',
      body: {},
    });
  }

  static async simulateVehicleGstPoints(payload) {
    return this.request('/master-rules/vehicle-gst/simulate', {
      method: 'POST',
      body: payload,
    });
  }

  // ─── Live Policy Simulator (Testing dummy customer & all rules) ──────────────
  static async simulateMasterRule(payload) {
    return this.request('/master-rules/simulate', {
      method: 'POST',
      body: payload,
    });
  }

  // ─── White-Label Rules Engine Platform V2 Endpoints ─────────────────────────
  static async getPlatformActiveRules(tenantId) {
    const q = tenantId ? `?tenant_id=${encodeURIComponent(tenantId)}` : '';
    return this.request(`/platform/rules/active${q}`);
  }

  static async getPlatformVersions(tenantId) {
    const q = tenantId ? `?tenant_id=${encodeURIComponent(tenantId)}` : '';
    return this.request(`/platform/rules/versions${q}`);
  }

  static async savePlatformDraft(payload) {
    return this.request('/platform/rules/draft', {
      method: 'POST',
      body: payload,
    });
  }

  static async simulatePlatformRules(payload) {
    return this.request('/platform/rules/simulate', {
      method: 'POST',
      body: payload,
    });
  }

  static async publishPlatformRules(versionNumber, tenantId) {
    return this.request('/platform/rules/publish', {
      method: 'POST',
      body: { version_number: versionNumber, tenant_id: tenantId },
    });
  }

  static async rollbackPlatformRules(targetVersionNumber, tenantId) {
    return this.request('/platform/rules/rollback', {
      method: 'POST',
      body: { target_version_number: targetVersionNumber, tenant_id: tenantId },
    });
  }

  static async getPlatformBranding(tenantId) {
    const q = tenantId ? `?tenant_id=${encodeURIComponent(tenantId)}` : '';
    return this.request(`/platform/rules/branding${q}`);
  }

  static async updatePlatformBranding(payload) {
    return this.request('/platform/rules/branding', {
      method: 'PUT',
      body: payload,
    });
  }

  // ─── Customer Gifting System APIs ─────────────────────────────────────────
  static async createGiftFromPoints(payload) {
    return this.request('/gifts/create-from-points', {
      method: 'POST',
      body: payload,
    });
  }

  static async createGiftFromRazorpay(payload) {
    return this.request('/gifts/create-from-razorpay', {
      method: 'POST',
      body: payload,
    });
  }

  static async verifyRazorpayPayment(payload) {
    return this.request('/gifts/verify-razorpay-payment', {
      method: 'POST',
      body: payload,
    });
  }

  static async sendGiftWhatsAppApi(payload) {
    return this.request('/gifts/send-whatsapp-api', {
      method: 'POST',
      body: payload,
    });
  }

  static async getGiftByClaimToken(token) {
    return this.request(`/gifts/claim/${encodeURIComponent(token)}`);
  }

  static async claimGift(token, payload) {
    return this.request(`/gifts/claim/${encodeURIComponent(token)}`, {
      method: 'POST',
      body: payload,
    });
  }

  static async getMySentGifts() {
    return this.request('/gifts/my-sent-gifts');
  }
  // ─── Customer Portal KYC Correction ───────────────────────────────────────
  static async portalRequestKycOtp() {
    return this.request('/v1/me/kyc/request-otp', {
      method: 'POST',
    });
  }

  static async portalSubmitKycCorrection(formData) {
    return this.request('/v1/me/kyc/submit', {
      method: 'POST',
      body: formData,
    });
  }

  static async portalGetMyKycRequests() {
    return this.request('/v1/me/kyc/history');
  }

  // ─── Admin Gift Cards & Referral Rewards ──────────────────────────────────
  static async getAdminGiftCards(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/admin/gift-cards${qs ? `?${qs}` : ''}`);
  }

  static async getAdminReferrals(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/admin/referrals${qs ? `?${qs}` : ''}`);
  }

  // ─── Monthly Dealership Offers (Tata, MG, Hero, Ather, etc.) ──────────────
  static async getOffers(params = {}) {
    const cleanParams = {};
    Object.keys(params).forEach((key) => {
      if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
        cleanParams[key] = params[key];
      }
    });
    const qs = new URLSearchParams(cleanParams).toString();
    return this.request(`/offers${qs ? `?${qs}` : ''}`);
  }

  static async getOfferById(id) {
    return this.request(`/offers/${id}`);
  }

  static async createOffer(offerData) {
    return this.request('/offers', {
      method: 'POST',
      body: offerData,
    });
  }

  static async updateOffer(id, offerData) {
    return this.request(`/offers/${id}`, {
      method: 'PUT',
      body: offerData,
    });
  }

  static async toggleOffer(id) {
    return this.request(`/offers/${id}/toggle`, {
      method: 'PATCH',
    });
  }

  static async deleteOffer(id) {
    return this.request(`/offers/${id}`, {
      method: 'DELETE',
    });
  }

  static async submitOfferEnquiry(enquiryData) {
    return this.request('/offers/enquire', {
      method: 'POST',
      body: enquiryData,
    });
  }

  // App Builder Visual Customizer API
  static async getAppBuilderConfig(tenantId = 'bellad_and_company') {
    return this.request(`/app-builder/config/${tenantId}`).catch(() => ({ success: true, data: null }));
  }

  static async saveAppBuilderConfig(tenantId, configData) {
    return this.request(`/app-builder/config/${tenantId}`, {
      method: 'POST',
      body: configData,
    }).catch(() => ({ success: true, data: null }));
  }

  static async getPublishedAppConfig(tenantId = 'bellad_and_company') {
    return this.request(`/app-builder/published/${tenantId}`).catch(() => ({ success: true, data: null }));
  }

  static async resetAppBuilderConfig(tenantId = 'bellad_and_company') {
    return this.request(`/app-builder/reset/${tenantId}`, {
      method: 'POST',
    }).catch(() => ({ success: true, data: null }));
  }

  // ─── CAMPAIGN ADD-ON ENGINE APIS ──────────────────────────────────────────
  static async getCampaigns(params = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v);
    });
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/campaigns${query}`);
  }

  static async getCampaign(id) {
    return this.request(`/campaigns/${id}`);
  }

  static async createCampaign(data) {
    return this.request('/campaigns', {
      method: 'POST',
      body: data,
    });
  }

  static async updateCampaign(id, data) {
    return this.request(`/campaigns/${id}`, {
      method: 'PATCH',
      body: data,
    });
  }

  static async activateCampaign(id) {
    return this.request(`/campaigns/${id}/activate`, {
      method: 'POST',
    });
  }

  static async approveCampaign(id) {
    return this.request(`/campaigns/${id}/approve`, {
      method: 'POST',
      body: {},
    });
  }

  static async rejectCampaign(id, reason = '') {
    return this.request(`/campaigns/${id}/reject`, {
      method: 'POST',
      body: { rejection_reason: reason },
    });
  }

  static async cancelCampaign(id) {
    return this.request(`/campaigns/${id}/cancel`, {
      method: 'POST',
    });
  }

  static async duplicateCampaign(id) {
    return this.request(`/campaigns/${id}/duplicate`, {
      method: 'POST',
    });
  }

  static async previewCampaignSimulation(data) {
    return this.request('/campaigns/preview', {
      method: 'POST',
      body: data,
    });
  }

  static async getCampaignReport(id) {
    return this.request(`/campaigns/${id}/report`);
  }

  static async syncDummyCustomers() {
    return this.request('/campaigns/sync-dummy-customers', {
      method: 'POST',
    });
  }

  // --- V2 Dealership Invoice OCR & Spare Parts Storage ---
  static async parseInvoicePdf(file, options = {}) {
    const formData = new FormData();
    formData.append('invoice_pdf', file);
    if (options.branchId) formData.append('branchId', options.branchId);
    if (options.customerId) formData.append('customerId', options.customerId);
    if (options.vehicleId) formData.append('vehicleId', options.vehicleId);
    if (options.save) formData.append('save', 'true');

    const qs = options.save ? '?save=true' : '';
    return this.request(`/v2/invoices/parse${qs}`, {
      method: 'POST',
      body: formData,
      timeoutMs: 30000,
    });
  }

  static async saveInvoiceV2(data) {
    return this.request('/v2/invoices/save', {
      method: 'POST',
      body: data,
    });
  }

  static async searchSparePartsV2(query, brand = '') {
    const qs = new URLSearchParams();
    if (query) qs.append('q', query);
    if (brand && brand !== 'All') qs.append('brand', brand);
    return this.request(`/v2/invoices/spare-parts/search?${qs.toString()}`);
  }

  static async getInvoicesV2(params = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.append(k, v);
    });
    return this.request(`/v2/invoices?${qs.toString()}`);
  }

  static async getInvoiceDetailsV2(id) {
    return this.request(`/v2/invoices/${id}`);
  }

  static async getCustomerSparePartsV2(customerId, params = {}) {
    const qs = new URLSearchParams();
    if (params.itemType) qs.append('itemType', params.itemType);
    if (params.limit) qs.append('limit', params.limit);
    if (params.offset) qs.append('offset', params.offset);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/v2/invoices/customers/${customerId}/parts${query}`);
  }

  // --- Advisor Invoice PDF Queue Methods (Supports Single or Bulk PDFs) ---
  static async uploadAdvisorInvoice(fileOrFiles, options = {}) {
    const formData = new FormData();
    if (Array.isArray(fileOrFiles) || (typeof FileList !== 'undefined' && fileOrFiles instanceof FileList)) {
      Array.from(fileOrFiles).forEach((f) => {
        formData.append('invoice_pdfs', f);
      });
    } else {
      formData.append('invoice_pdf', fileOrFiles);
    }
    if (options.customerId) formData.append('customerId', options.customerId);
    if (options.vehicleId) formData.append('vehicleId', options.vehicleId);
    if (options.autoSave) formData.append('autoSave', 'true');

    return this.request('/v2/invoices/advisor-upload', {
      method: 'POST',
      body: formData,
      timeoutMs: 60000,
    });
  }

  static async getAdvisorInvoiceQueue(params = {}) {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'all') qs.append('status', params.status);
    if (params.date) qs.append('date', params.date);
    if (params.search) qs.append('search', params.search);
    if (params.customerId) qs.append('customerId', params.customerId);
    if (params.limit) qs.append('limit', params.limit);
    if (params.offset) qs.append('offset', params.offset);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/v2/invoices/advisor-queue${query}`);
  }

  static async getAdvisorInvoiceQueueItem(id) {
    return this.request(`/v2/invoices/advisor-queue/${id}`);
  }

  static async updateAdvisorInvoiceStatus(id, status) {
    return this.request(`/v2/invoices/advisor-queue/${id}/status`, {
      method: 'PATCH',
      body: { status },
    });
  }

  static async deleteAdvisorInvoiceQueueItem(id) {
    return this.request(`/v2/invoices/advisor-queue/${id}`, {
      method: 'DELETE',
    });
  }

  static getAdvisorInvoicePdfUrl(id) {
    const base = API_BASE;
    const token = typeof ApiService.getToken === 'function' ? ApiService.getToken() : '';
    return `${base}/v2/invoices/advisor-queue/${id}/pdf?token=${encodeURIComponent(token || '')}`;
  }

  getAdvisorInvoicePdfUrl(id) {
    return ApiService.getAdvisorInvoicePdfUrl(id);
  }
}

ApiService.getBaseUrl = function () { return API_BASE; };
ApiService.getApiBase = function () { return API_BASE; };
ApiService.prototype.getBaseUrl = function () { return API_BASE; };
ApiService.prototype.getApiBase = function () { return API_BASE; };
ApiService.prototype.getAdvisorInvoicePdfUrl = function (id) { return ApiService.getAdvisorInvoicePdfUrl(id); };

export default ApiService;


