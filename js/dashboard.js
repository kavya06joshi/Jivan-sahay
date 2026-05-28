/**
 * Jivan Sahay Yojna - Dashboard Logic
 */

document.addEventListener('DOMContentLoaded', () => {
  // Protect page
  const user = window.auth.protect('user');
  if (!user) return;

  // Header UI
  document.getElementById('navUserName').textContent = user.name;
  document.getElementById('navAvatar').textContent = user.avatar;
  document.getElementById('logoutBtn').addEventListener('click', () => window.auth.logout());

  // State
  let currentFilter = 'all';
  let payments = [];

  // DOM Elements
  const paymentsGrid = document.getElementById('paymentsGrid');
  const emptyState = document.getElementById('emptyState');
  const filterTabs = document.querySelectorAll('.filter-tab');
  
  // Stats Elements
  const statPending = document.getElementById('statPending');
  const statAwaiting = document.getElementById('statAwaiting');
  const statPaid = document.getElementById('statPaid');

  // Modal Elements
  const paymentModal = document.getElementById('paymentModal');
  const modalClose = document.getElementById('modalClose');
  const iHavePaidBtn = document.getElementById('iHavePaidBtn');
  const closeAwaitBtn = document.getElementById('closeAwaitBtn');
  const closePaidBtn = document.getElementById('closePaidBtn');

  /**
   * Render Dashboard
   */
  async function refreshDashboard() {
    try {
      payments = await window.db.getPaymentsByUser(user.uid);
      renderStats();
      renderCards();
    } catch (err) {
      console.error("Dashboard Refresh Error:", err);
      showToast("Error loading dashboard data.");
    }
  }

  function renderStats() {
    const pendingCount = payments.filter(p => p.status === 'pending').length;
    const awaitingCount = payments.filter(p => p.status === 'awaiting').length;
    const paidCount = payments.filter(p => p.status === 'paid').length;

    statPending.textContent = pendingCount;
    statAwaiting.textContent = awaitingCount;
    statPaid.textContent = paidCount;
  }

  function renderCards() {
    const filtered = currentFilter === 'all' 
      ? payments 
      : payments.filter(p => p.status === currentFilter);

    paymentsGrid.innerHTML = '';
    
    if (filtered.length === 0) {
      emptyState.style.display = 'block';
      return;
    }

    emptyState.style.display = 'none';
    filtered.forEach(p => {
      const card = createPaymentCard(p);
      paymentsGrid.appendChild(card);
    });
  }

  function createPaymentCard(p) {
    const div = document.createElement('div');
    div.className = 'payment-card';
    
    const statusText = p.status.charAt(0).toUpperCase() + p.status.slice(1);
    const statusClass = `status-${p.status}`;
    const btnText = p.status === 'pending' ? 'Pay Now' : 'View Details';
    const btnClass = p.status === 'pending' ? 'btn-pay' : 'btn-view';

    div.innerHTML = `
      <div class="card-top">
        <div class="event-details">
          <h3>${p.eventName}</h3>
          <span class="event-date">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            ${p.eventDate}
          </span>
        </div>
        <span class="status-badge ${statusClass}">${statusText}</span>
      </div>
      <div class="card-amount">
        ₹${p.amount}<span>/ per request</span>
      </div>
      <button class="btn-card ${btnClass}" data-id="${p.id}">
        ${btnText}
      </button>
    `;

    div.querySelector('.btn-card').addEventListener('click', () => openPaymentModal(p));
    return div;
  }

  /**
   * Modal Logic
   */
  let activePaymentId = null;

  function openPaymentModal(p) {
    activePaymentId = p.id;
    paymentModal.style.display = 'flex';
    
    // Reset views
    document.getElementById('modalPayView').style.display = 'none';
    document.getElementById('modalAwaitView').style.display = 'none';
    document.getElementById('modalPaidView').style.display = 'none';
    
    // Reset button state
    iHavePaidBtn.disabled = false;
    iHavePaidBtn.textContent = 'I Have Paid';

    if (p.status === 'pending') {
      document.getElementById('modalPayView').style.display = 'block';
      document.getElementById('modalDeceasedName').textContent = p.eventName;
      document.getElementById('modalDate').textContent = p.eventDate;
    } else if (p.status === 'awaiting') {
      document.getElementById('modalAwaitView').style.display = 'block';
      document.getElementById('modalAwaitName').textContent = p.eventName;
    } else if (p.status === 'paid') {
      document.getElementById('modalPaidView').style.display = 'block';
      document.getElementById('modalPaidName').textContent = p.eventName;
    }
  }

  function closeModal() {
    paymentModal.style.display = 'none';
    activePaymentId = null;
  }

  iHavePaidBtn.addEventListener('click', async () => {
    if (activePaymentId) {
      // Prevent multiple clicks
      iHavePaidBtn.disabled = true;
      iHavePaidBtn.textContent = 'Processing...';

      try {
        await window.db.updatePaymentStatus(activePaymentId, 'awaiting');
        closeModal();
        await refreshDashboard();
        showToast('Payment submitted for verification!');
      } catch (err) {
        console.error("Payment Update Error:", err);
        showToast("Error updating payment status.");
        iHavePaidBtn.disabled = false;
        iHavePaidBtn.textContent = 'I Have Paid';
      }
    }
  });

  // Modal events
  modalClose.addEventListener('click', closeModal);
  closeAwaitBtn.addEventListener('click', closeModal);
  closePaidBtn.addEventListener('click', closeModal);
  paymentModal.addEventListener('click', (e) => {
    if (e.target === paymentModal) closeModal();
  });

  /**
   * Filter Tabs
   */
  filterTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      filterTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentFilter = tab.dataset.filter;
      renderCards();
    });
  });

  /**
   * Utilities
   */
  function showToast(msg) {
    // Simple alert or custom toast if implemented in CSS
    alert(msg);
  }

  // Init
  refreshDashboard();
});
