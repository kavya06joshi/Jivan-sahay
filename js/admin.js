/**
 * Jivan Sahay Yojna - Admin Logic (Event-Based Payment System)
 */

document.addEventListener('DOMContentLoaded', () => {
  // Protect page
  const admin = window.auth.protect('admin');
  if (!admin) return;

  // Header UI
  document.getElementById('adminLogoutBtn').addEventListener('click', () => window.auth.logout());

  // ===== DOM Elements =====
  const addEventForm = document.getElementById('addEventForm');
  const deceasedNameInput = document.getElementById('deceasedName');
  const deathDateInput = document.getElementById('deathDate');
  const eventAmountInput = document.getElementById('eventAmount');
  const eventFormError = document.getElementById('eventFormError');
  const eventFormErrorMsg = document.getElementById('eventFormErrorMsg');
 
  // User Generation
  const addUserForm = document.getElementById('addUserForm');
  const newUserNameInput = document.getElementById('newUserName');
  const newUserEmailInput = document.getElementById('newUserEmail');
  const newUserPasswordInput = document.getElementById('newUserPassword');
  const userFormError = document.getElementById('userFormError');
  const userFormErrorMsg = document.getElementById('userFormErrorMsg');
  const userGeneratedDisplay = document.getElementById('userGeneratedDisplay');
  const dispEmail = document.getElementById('dispEmail');
  const dispPass = document.getElementById('dispPass');

  // Stats
  const totalUsersEl = document.getElementById('totalUsers');
  const totalPaidEl = document.getElementById('totalPaid');
  const totalPendingEl = document.getElementById('totalPending');
  const totalCollectedEl = document.getElementById('totalCollected');
  const statEventSelector = document.getElementById('statEventSelector');

  // Event List
  const eventListContainer = document.getElementById('eventListContainer');
  const eventListEmpty = document.getElementById('eventListEmpty');
  const eventListSection = document.getElementById('eventListSection');

  // Event Detail
  const eventDetailSection = document.getElementById('eventDetailSection');
  const backToEventsBtn = document.getElementById('backToEventsBtn');
  const detailEventName = document.getElementById('detailEventName');
  const detailEventDate = document.getElementById('detailEventDate');
  const detailEventAmount = document.getElementById('detailEventAmount');
  const detailFilterTabs = document.getElementById('detailFilterTabs');
  const memberSearchInput = document.getElementById('memberSearchInput');
  const memberSortSelect = document.getElementById('memberSortSelect');
  const detailMembersBody = document.getElementById('detailMembersBody');
  const detailTableWrapper = document.getElementById('detailTableWrapper');
  const detailEmptyState = document.getElementById('detailEmptyState');
  const selectAllCheckbox = document.getElementById('selectAllCheckbox');
  const bulkActionBar = document.getElementById('bulkActionBar');
  const selectedCountEl = document.getElementById('selectedCount');
  const bulkMarkPaidBtn = document.getElementById('bulkMarkPaidBtn');
  const notifyRemainingBtn = document.getElementById('notifyRemainingBtn');

  // Notify Modal
  const notifyModal = document.getElementById('notifyModal');
  const notifyModalClose = document.getElementById('notifyModalClose');
  const notifyDesc = document.getElementById('notifyDesc');
  const notifyNamesList = document.getElementById('notifyNamesList');
  const notifyMessageText = document.getElementById('notifyMessageText');
  const copyMessageBtn = document.getElementById('copyMessageBtn');

  // Awaiting Confirmations
  const adminPaymentsContainer = document.getElementById('adminPaymentsContainer');
  const adminEmptyState = document.getElementById('adminEmptyState');

  // Toast
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');

  // ===== State =====
  let allEvents = [];
  let currentEventId = null;
  let currentEventData = null;
  let currentPayments = [];
  let currentFilter = 'all';
  let currentSearch = '';
  let currentSort = 'name';
  let selectedPaymentIds = new Set();

  // ===== INITIALIZATION =====
  async function init() {
    try {
      await loadEvents();
      await renderStats();
      await renderConfirmations();
    } catch (err) {
      console.error("Admin Init Error:", err);
      showToast("Error loading admin data.");
    }
  }

  // ===== AWAITING CONFIRMATIONS =====
  async function renderConfirmations() {
    try {
      const awaiting = await window.db.getAwaitingPayments();
      adminPaymentsContainer.innerHTML = '';

      if (awaiting.length === 0) {
        adminEmptyState.style.display = 'block';
        return;
      }

      adminEmptyState.style.display = 'none';
      awaiting.forEach(p => {
        const card = document.createElement('div');
        card.className = 'confirm-payment-card';
        card.innerHTML = `
          <div class="payment-user-info">
            <div class="user-avatar">${(p.userName || 'U').charAt(0)}</div>
            <div class="payment-user-details">
              <h4>${p.userName || 'Unknown'}</h4>
              <p>For: <strong>${p.eventName || 'Unknown Event'}</strong></p>
            </div>
          </div>
          <button class="btn-confirm" data-id="${p.id}">
            Confirm Receipt
          </button>
        `;

        card.querySelector('.btn-confirm').addEventListener('click', async (e) => {
          const btn = e.target;
          btn.disabled = true;
          btn.textContent = 'Confirming...';

          try {
            await window.db.updatePaymentStatus(p.id, 'paid');
            showToast(`Payment confirmed for ${p.userName || 'user'}`);
            await renderConfirmations();
            await renderStats();
            await loadEvents();
          } catch (err) {
            console.error("Confirmation Error:", err);
            showToast("Error confirming payment.");
            btn.disabled = false;
            btn.textContent = 'Confirm Receipt';
          }
        });

        adminPaymentsContainer.appendChild(card);
      });
    } catch (err) {
      console.error("Confirmations Load Error:", err);
    }
  }

  // ===== STATS =====
  async function renderStats() {
    try {
      const users = (await window.db.getUsers()).filter(u => u.role === 'user');
      totalUsersEl.textContent = users.length;

      const selectedEventId = statEventSelector.value;

      if (selectedEventId === 'all') {
        // Aggregate stats across all events
        const payments = await window.db.getPayments();
        const paid = payments.filter(p => p.status === 'paid');
        const pending = payments.filter(p => p.status !== 'paid');
        const collected = paid.reduce((s, p) => s + (p.amount || 0), 0);

        totalPaidEl.textContent = paid.length;
        totalPendingEl.textContent = pending.length;
        totalCollectedEl.textContent = '₹' + collected.toLocaleString('en-IN');
      } else {
        const stats = await window.db.getEventStats(selectedEventId);
        totalPaidEl.textContent = stats.paidCount;
        totalPendingEl.textContent = stats.pendingCount + stats.awaitingCount;
        totalCollectedEl.textContent = '₹' + stats.totalCollected.toLocaleString('en-IN');
      }
    } catch (err) {
      console.error("Stats Error:", err);
    }
  }

  statEventSelector.addEventListener('change', () => renderStats());

  // ===== EVENT LIST =====
  async function loadEvents() {
    try {
      allEvents = await window.db.getEvents();
      renderEventList();
      populateEventSelector();
    } catch (err) {
      console.error("Load Events Error:", err);
    }
  }

  function populateEventSelector() {
    // Keep the "All Events" option, rebuild the rest
    statEventSelector.innerHTML = '<option value="all">All Events</option>';
    allEvents.forEach(ev => {
      const opt = document.createElement('option');
      opt.value = ev.id;
      opt.textContent = ev.name + ' (' + ev.date + ')';
      statEventSelector.appendChild(opt);
    });
  }

  async function renderEventList() {
    eventListContainer.innerHTML = '';

    if (allEvents.length === 0) {
      eventListEmpty.style.display = 'block';
      return;
    }

    eventListEmpty.style.display = 'none';

    // Fetch stats for each event
    for (const ev of allEvents) {
      const stats = await window.db.getEventStats(ev.id);
      const card = createEventCard(ev, stats);
      eventListContainer.appendChild(card);
    }
  }

  function createEventCard(ev, stats) {
    const card = document.createElement('div');
    card.className = 'event-list-card';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');

    const paidPercent = stats.total > 0 ? Math.round((stats.paidCount / stats.total) * 100) : 0;

    card.innerHTML = `
      <div class="elc-top">
        <div class="elc-info">
          <h3 class="elc-name">${ev.name}</h3>
          <span class="elc-date">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            ${ev.date}
          </span>
        </div>
        <span class="elc-amount">₹${ev.amount || 100}</span>
      </div>
      <div class="elc-progress">
        <div class="elc-progress-bar">
          <div class="elc-progress-fill" style="width:${paidPercent}%"></div>
        </div>
        <span class="elc-progress-text">${paidPercent}%</span>
      </div>
      <div class="elc-bottom">
        <div class="elc-stat elc-stat-paid">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          ${stats.paidCount} Paid
        </div>
        <div class="elc-stat elc-stat-pending">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          ${stats.pendingCount + stats.awaitingCount} Pending
        </div>
        <div class="elc-stat elc-stat-total">
          ${stats.total} Total
        </div>
      </div>
    `;

    card.addEventListener('click', () => openEventDetail(ev));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openEventDetail(ev);
      }
    });

    return card;
  }

  // ===== EVENT DETAIL =====
  async function openEventDetail(ev) {
    currentEventId = ev.id;
    currentEventData = ev;
    currentFilter = 'all';
    currentSearch = '';
    currentSort = 'name';
    selectedPaymentIds.clear();

    // Update header
    detailEventName.textContent = ev.name;
    detailEventDate.textContent = ev.date;
    detailEventAmount.textContent = '₹' + (ev.amount || 100);

    // Reset controls
    memberSearchInput.value = '';
    memberSortSelect.value = 'name';
    detailFilterTabs.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    detailFilterTabs.querySelector('[data-filter="all"]').classList.add('active');
    selectAllCheckbox.checked = false;
    bulkActionBar.style.display = 'none';

    // Show detail, hide list
    eventListSection.style.display = 'none';
    eventDetailSection.style.display = 'block';

    await loadEventPayments();
  }

  function closeEventDetail() {
    currentEventId = null;
    currentEventData = null;
    currentPayments = [];
    selectedPaymentIds.clear();

    eventDetailSection.style.display = 'none';
    eventListSection.style.display = 'block';

    // Refresh the list + stats + confirmations
    loadEvents();
    renderStats();
    renderConfirmations();
  }

  backToEventsBtn.addEventListener('click', closeEventDetail);

  async function loadEventPayments() {
    try {
      currentPayments = await window.db.getPaymentsByEvent(currentEventId);
      renderMemberTable();
    } catch (err) {
      console.error("Load Event Payments Error:", err);
      showToast("Error loading payment data.");
    }
  }

  // ===== MEMBER TABLE =====
  function getFilteredPayments() {
    let filtered = [...currentPayments];

    // Filter by status
    if (currentFilter === 'paid') {
      filtered = filtered.filter(p => p.status === 'paid');
    } else if (currentFilter === 'awaiting') {
      filtered = filtered.filter(p => p.status === 'awaiting');
    } else if (currentFilter === 'pending') {
      filtered = filtered.filter(p => p.status === 'pending');
    }

    // Search by name
    if (currentSearch) {
      const q = currentSearch.toLowerCase();
      filtered = filtered.filter(p => (p.userName || '').toLowerCase().includes(q));
    }

    // Sort
    if (currentSort === 'name') {
      filtered.sort((a, b) => (a.userName || '').localeCompare(b.userName || ''));
    } else if (currentSort === 'status') {
      const order = { pending: 0, awaiting: 1, paid: 2 };
      filtered.sort((a, b) => (order[a.status] || 0) - (order[b.status] || 0));
    } else if (currentSort === 'date') {
      filtered.sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0));
    }

    return filtered;
  }

  function renderMemberTable() {
    const filtered = getFilteredPayments();
    detailMembersBody.innerHTML = '';

    if (filtered.length === 0) {
      detailTableWrapper.style.display = 'none';
      detailEmptyState.style.display = 'block';
      bulkActionBar.style.display = 'none';
      return;
    }

    detailTableWrapper.style.display = 'block';
    detailEmptyState.style.display = 'none';

    filtered.forEach(p => {
      const tr = document.createElement('tr');
      const isChecked = selectedPaymentIds.has(p.id);
      const statusText = p.status.charAt(0).toUpperCase() + p.status.slice(1);
      const statusClass = 'status-' + p.status;

      // Format date
      let updatedStr = '—';
      if (p.updatedAt && p.updatedAt.seconds) {
        const d = new Date(p.updatedAt.seconds * 1000);
        updatedStr = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) +
          ' ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      }

      // Action button
      let actionHtml = '';
      if (p.status === 'pending') {
        actionHtml = `<button class="btn-action btn-mark-awaiting" data-id="${p.id}">Mark Awaiting</button>`;
      } else if (p.status === 'awaiting') {
        actionHtml = `<button class="btn-action btn-confirm-paid" data-id="${p.id}">Confirm Paid</button>`;
      } else {
        actionHtml = `<button class="btn-action btn-disabled" disabled>Confirmed</button>`;
      }

      tr.innerHTML = `
        <td>
          <input type="checkbox" class="row-checkbox" data-id="${p.id}" ${isChecked ? 'checked' : ''} ${p.status === 'paid' ? 'disabled' : ''} />
        </td>
        <td>
          <div style="display:flex; align-items:center; gap:0.75rem">
            <div class="user-avatar" style="width:32px; height:32px; font-size:0.8rem">${(p.userName || 'U').charAt(0)}</div>
            <span style="font-weight:600">${p.userName || 'Unknown'}</span>
          </div>
        </td>
        <td><span class="status-badge ${statusClass}">${statusText}</span></td>
        <td class="td-date">${updatedStr}</td>
        <td>${actionHtml}</td>
      `;

      // Checkbox event
      tr.querySelector('.row-checkbox').addEventListener('change', (e) => {
        if (e.target.checked) {
          selectedPaymentIds.add(p.id);
        } else {
          selectedPaymentIds.delete(p.id);
        }
        updateBulkBar();
      });

      // Action button event
      const actionBtn = tr.querySelector('.btn-action:not(.btn-disabled)');
      if (actionBtn) {
        actionBtn.addEventListener('click', async (e) => {
          const btn = e.target;
          const payId = btn.dataset.id;
          btn.disabled = true;
          btn.textContent = 'Updating...';

          try {
            if (btn.classList.contains('btn-mark-awaiting')) {
              await window.db.updatePaymentStatus(payId, 'awaiting');
              showToast('Marked as awaiting confirmation.');
            } else if (btn.classList.contains('btn-confirm-paid')) {
              await window.db.updatePaymentStatus(payId, 'paid');
              showToast('Payment confirmed!');
            }
            await loadEventPayments();
            await renderStats();
            await renderConfirmations();
          } catch (err) {
            console.error("Action Error:", err);
            showToast("Error performing action.");
            btn.disabled = false;
            btn.textContent = btn.classList.contains('btn-mark-awaiting') ? 'Mark Awaiting' : 'Confirm Paid';
          }
        });
      }

      detailMembersBody.appendChild(tr);
    });

    updateBulkBar();
  }

  // ===== FILTERS / SEARCH / SORT =====
  detailFilterTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('.filter-tab');
    if (!tab) return;
    detailFilterTabs.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    currentFilter = tab.dataset.filter;
    selectedPaymentIds.clear();
    selectAllCheckbox.checked = false;
    renderMemberTable();
  });

  memberSearchInput.addEventListener('input', (e) => {
    currentSearch = e.target.value.trim();
    renderMemberTable();
  });

  memberSortSelect.addEventListener('change', (e) => {
    currentSort = e.target.value;
    renderMemberTable();
  });

  // ===== SELECT ALL =====
  selectAllCheckbox.addEventListener('change', (e) => {
    const filtered = getFilteredPayments().filter(p => p.status !== 'paid');
    if (e.target.checked) {
      filtered.forEach(p => selectedPaymentIds.add(p.id));
    } else {
      selectedPaymentIds.clear();
    }
    renderMemberTable();
  });

  // ===== BULK ACTIONS =====
  function updateBulkBar() {
    const count = selectedPaymentIds.size;
    if (count > 0) {
      bulkActionBar.style.display = 'flex';
      selectedCountEl.textContent = count + ' selected';
    } else {
      bulkActionBar.style.display = 'none';
    }
  }

  bulkMarkPaidBtn.addEventListener('click', async () => {
    if (selectedPaymentIds.size === 0) return;

    bulkMarkPaidBtn.disabled = true;
    bulkMarkPaidBtn.textContent = 'Processing...';

    try {
      await window.db.bulkUpdatePayments([...selectedPaymentIds], 'paid');
      showToast(`${selectedPaymentIds.size} payment(s) marked as paid!`);
      selectedPaymentIds.clear();
      selectAllCheckbox.checked = false;
      await loadEventPayments();
      await renderStats();
      await renderConfirmations();
    } catch (err) {
      console.error("Bulk Action Error:", err);
      showToast("Error performing bulk action.");
    } finally {
      bulkMarkPaidBtn.disabled = false;
      bulkMarkPaidBtn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
        Mark as Paid`;
    }
  });

  // ===== NOTIFICATION HELPER =====
  notifyRemainingBtn.addEventListener('click', () => {
    if (!currentEventData || !currentPayments) return;

    const unpaid = currentPayments.filter(p => p.status !== 'paid');

    if (unpaid.length === 0) {
      showToast('All members have paid for this event!');
      return;
    }

    // Populate modal
    notifyDesc.textContent = `${unpaid.length} member(s) have not yet paid for "${currentEventData.name}":`;

    notifyNamesList.innerHTML = '';
    unpaid.forEach(p => {
      const item = document.createElement('div');
      item.className = 'notify-name-item';
      const statusLabel = p.status === 'awaiting' ? '(awaiting)' : '(pending)';
      item.innerHTML = `
        <span class="notify-name">${p.userName || 'Unknown'}</span>
        <span class="notify-status ${p.status === 'awaiting' ? 'text-blue' : 'text-orange'}">${statusLabel}</span>
      `;
      notifyNamesList.appendChild(item);
    });

    // Generate message
    const message = `Payment pending for "${currentEventData.name}". Please pay ₹${currentEventData.amount || 100}. Contact admin for details.`;
    notifyMessageText.value = message;

    notifyModal.style.display = 'flex';
  });

  copyMessageBtn.addEventListener('click', () => {
    notifyMessageText.select();
    navigator.clipboard.writeText(notifyMessageText.value).then(() => {
      copyMessageBtn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
        Copied!`;
      setTimeout(() => {
        copyMessageBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
          Copy Message`;
      }, 2000);
    }).catch(() => {
      // Fallback
      document.execCommand('copy');
      showToast('Message copied!');
    });
  });

  notifyModalClose.addEventListener('click', () => {
    notifyModal.style.display = 'none';
  });
  notifyModal.addEventListener('click', (e) => {
    if (e.target === notifyModal) notifyModal.style.display = 'none';
  });

  // ===== EVENT CREATION =====
  addEventForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    eventFormError.style.display = 'none';

    const name = deceasedNameInput.value.trim();
    const date = deathDateInput.value;
    const amount = eventAmountInput.value || 100;

    if (!name || !date) {
      eventFormError.style.display = 'flex';
      eventFormErrorMsg.textContent = 'Please fill all required fields.';
      return;
    }

    if (Number(amount) <= 0) {
      eventFormError.style.display = 'flex';
      eventFormErrorMsg.textContent = 'Amount must be greater than 0.';
      return;
    }

    const submitBtn = addEventForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating...';

    try {
      await window.db.addEvent(name, date, Number(amount));
      deceasedNameInput.value = '';
      deathDateInput.value = '';
      eventAmountInput.value = '100';

      showToast(`Event created for ${name}! Requests sent to all members.`);
      await loadEvents();
      await renderStats();
      await renderConfirmations();
    } catch (err) {
      console.error("Event Creation Error:", err);
      showToast("Error creating death event.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="16"/>
          <line x1="8" y1="12" x2="16" y2="12"/>
        </svg>
        Create Event &amp; Notify All`;
    }
  });

  // ===== USER GENERATION =====
  addUserForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    userFormError.style.display = 'none';
    userGeneratedDisplay.style.display = 'none';
 
    const name = newUserNameInput.value.trim();
    const email = newUserEmailInput.value.trim();
    const password = newUserPasswordInput.value.trim();
 
    if (!name || !email || !password) {
      userFormError.style.display = 'flex';
      userFormErrorMsg.textContent = 'Please fill all fields.';
      return;
    }
 
    if (password.length < 6) {
      userFormError.style.display = 'flex';
      userFormErrorMsg.textContent = 'Password must be at least 6 characters.';
      return;
    }
 
    const submitBtn = document.getElementById('addUserBtn');
    submitBtn.disabled = true;
    const originalBtnHtml = submitBtn.innerHTML;
    submitBtn.textContent = 'Generating...';
 
    try {
      await window.db.createUser(name, email, password);
      
      // Display credentials
      dispEmail.textContent = email;
      dispPass.textContent = password;
      userGeneratedDisplay.style.display = 'block';
      
      // Clear form
      newUserNameInput.value = '';
      newUserEmailInput.value = '';
      newUserPasswordInput.value = '';
 
      showToast(`User account created for ${name}!`);
      
      // Refresh stats to show new user count
      await renderStats();
    } catch (err) {
      console.error("DETAILED USER CREATION ERROR:", err);
      userFormError.style.display = 'flex';
      
      // Provide more specific error messages if possible
      let msg = err.message || 'Error creating user account.';
      if (err.code === 'auth/email-already-in-use') msg = 'This email is already registered.';
      if (err.code === 'auth/invalid-email') msg = 'The email address is invalid.';
      if (err.code === 'auth/operation-not-allowed') msg = 'Email/Password accounts are not enabled in Firebase Console.';
      if (err.code === 'permission-denied') msg = 'Firestore permission denied. Check your security rules.';
      
      userFormErrorMsg.textContent = msg;
    } finally {

      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnHtml;
    }
  });
 
  // Copy Credential Buttons
  document.querySelectorAll('.btn-copy-cred').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.copy;
      const textToCopy = document.getElementById(targetId).textContent;
      
      navigator.clipboard.writeText(textToCopy).then(() => {
        const originalHtml = btn.innerHTML;
        btn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"/>
          </svg>`;
        showToast('Copied to clipboard!');
        setTimeout(() => {
          btn.innerHTML = originalHtml;
        }, 2000);
      });
    });
  });
 
  // ===== UTILITIES =====
  function showToast(msg) {
    toastMsg.textContent = msg;
    toast.style.display = 'flex';
    toast.style.animation = 'toastIn 0.3s ease';
    setTimeout(() => {
      toast.style.animation = 'toastOut 0.3s ease';
      setTimeout(() => {
        toast.style.display = 'none';
      }, 280);
    }, 3000);
  }

  // ===== INIT =====
  init();
});
