/**
 * Pick Hung Hăng - Pickleball Club Manager
 * Single Page Application JavaScript Logic
 */

class PickHungHangApp {
  constructor() {
    this.currentUser = null;
    this.html5QrCode = null;
    this.chartInstance = null;
    this.authMode = 'login'; // 'login', 'register', 'admin'
    
    // Core database collections in localStorage
    this.db = {
      users: [],
      bookings: [],
      matches: [],
      transactions: [],
      challenges: [],
      settings: {}
    };

    this.init();
  }

  init() {
    this.loadDatabase();
    this.checkSession();
    this.checkPenalties();
    this.setupEventListeners();
    this.navigateTo('home');
    
    // Periodically check penalties every 30 seconds
    setInterval(() => this.checkPenalties(), 30000);
  }

  // --- DATABASE & SESSION MANAGEMENT ---
  loadDatabase() {
    // Default config values
    const defaultSettings = {
      bank: 'techcombank',
      accountNumber: '19035390667018',
      accountName: 'NGUYEN HUY HOAN',
      courtQRKey: 'PICK_HUNG_HANG_COURT'
    };

    // Default mock users
    const defaultUsers = [
      { username: 'admin', password: 'admin123', fullname: 'Ban Quản Trị', role: 'admin', balance: 0 },
      { username: 'hung', password: '123', fullname: 'Hùng Smash', role: 'player', balance: 150000 },
      { username: 'lam', password: '123', fullname: 'Lâm Pickle', role: 'player', balance: 80000 },
      { username: 'vy', password: '123', fullname: 'Vy Tạt Bóng', role: 'player', balance: 350000 }
    ];

    // Get today's date in YYYY-MM-DD
    const today = new Date().toLocaleDateString('sv');

    // Default mock bookings
    const defaultBookings = [
      {
        id: 'b1',
        username: 'vy',
        fullname: 'Vy Tạt Bóng',
        court: 'Sân 1',
        date: today,
        time: '08:00',
        duration: '90',
        cost: 90000,
        status: 'checked-in'
      },
      {
        id: 'b2',
        username: 'lam',
        fullname: 'Lâm Pickle',
        court: 'Sân 2',
        date: today,
        time: '10:00',
        duration: '60',
        cost: 60000,
        status: 'late-penalized' // Missed the check-in
      },
      {
        id: 'b3',
        username: 'hung',
        fullname: 'Hùng Smash',
        court: 'Sân 1',
        date: today,
        time: '20:00', // Upcoming booking tonight
        duration: '120',
        cost: 120000,
        status: 'booked'
      }
    ];

    // Default mock match results
    const defaultMatches = [
      { id: 'm1', player: 'hung', type: 'solo', partner: '', opponent1: 'lam', opponent2: '', scoreSelf: 11, scoreOpp: 8, result: 'win', date: today },
      { id: 'm2', player: 'hung', type: 'doubles', partner: 'vy', opponent1: 'lam', opponent2: 'admin', scoreSelf: 11, scoreOpp: 9, result: 'win', date: today },
      { id: 'm3', player: 'lam', type: 'solo', partner: '', opponent1: 'hung', opponent2: '', scoreSelf: 8, scoreOpp: 11, result: 'loss', date: today },
      { id: 'm4', player: 'vy', type: 'doubles', partner: 'hung', opponent1: 'lam', opponent2: 'admin', scoreSelf: 11, scoreOpp: 9, result: 'win', date: today }
    ];

    const defaultChallenges = [
      { id: 'ch_1', challenger: 'hung', opponent: 'lam', betAmount: 50000, date: today, time: '18:00', status: 'pending', result: null },
      { id: 'ch_2', challenger: 'vy', opponent: 'hung', betAmount: 100000, date: today, time: '21:00', status: 'active', result: null },
      { id: 'ch_3', challenger: 'lam', opponent: 'vy', betAmount: 30000, date: today, time: '15:00', status: 'waiting-confirm', result: { winner: 'lam', scoreChallenger: 11, scoreOpponent: 8, submittedBy: 'lam' } }
    ];

    // Fetch or save defaults
    let settings = JSON.parse(localStorage.getItem('phh_settings'));
    if (!settings || settings.accountNumber === '1029384756') {
      settings = defaultSettings;
    }
    if (!settings.courtQRKey) {
      settings.courtQRKey = 'PICK_HUNG_HANG_COURT';
    }
    this.db.settings = settings;
    this.db.users = JSON.parse(localStorage.getItem('phh_users')) || defaultUsers;
    this.db.bookings = JSON.parse(localStorage.getItem('phh_bookings')) || defaultBookings;
    this.db.matches = JSON.parse(localStorage.getItem('phh_matches')) || defaultMatches;
    this.db.transactions = JSON.parse(localStorage.getItem('phh_transactions')) || [];
    this.db.challenges = JSON.parse(localStorage.getItem('phh_challenges')) || defaultChallenges;

    this.saveData();
  }

  saveData() {
    localStorage.setItem('phh_settings', JSON.stringify(this.db.settings));
    localStorage.setItem('phh_users', JSON.stringify(this.db.users));
    localStorage.setItem('phh_bookings', JSON.stringify(this.db.bookings));
    localStorage.setItem('phh_matches', JSON.stringify(this.db.matches));
    localStorage.setItem('phh_transactions', JSON.stringify(this.db.transactions));
    localStorage.setItem('phh_challenges', JSON.stringify(this.db.challenges));
  }

  checkSession() {
    const savedUser = sessionStorage.getItem('phh_session');
    if (savedUser) {
      const user = this.db.users.find(u => u.username === savedUser);
      if (user) {
        this.currentUser = user;
        this.updateHeaderUI();
      }
    }
  }

  // --- AUTOMATED LATE CHECK-IN CHECKER (CRON SIMULATION) ---
  checkPenalties() {
    let dataChanged = false;
    const now = new Date();
    const todayStr = now.toLocaleDateString('sv'); // YYYY-MM-DD
    
    this.db.bookings.forEach(booking => {
      // Only process bookings with status 'booked'
      if (booking.status === 'booked') {
        const bookingDateTime = new Date(`${booking.date}T${booking.time}`);
        
        // Add 5 minutes penalty buffer
        const penaltyTimeLimit = new Date(bookingDateTime.getTime() + 5 * 60 * 1000);

        // If the current time has passed the booking start time + 5 minutes
        if (now > penaltyTimeLimit) {
          booking.status = 'late-penalized';
          
          // Deduct 30,000 VND penalty from player's balance
          const player = this.db.users.find(u => u.username === booking.username);
          if (player) {
            player.balance -= 30000;
            
            // Record penalty transaction
            this.db.transactions.push({
              id: 'tx_p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
              username: player.username,
              amount: -30000,
              note: `Phạt muộn đặt sân ${booking.court} lúc ${booking.time} (${booking.date})`,
              timestamp: new Date().toLocaleString('vi-VN'),
              status: 'approved'
            });
            
            dataChanged = true;

            // If it's the currently logged-in user, alert them
            if (this.currentUser && this.currentUser.username === player.username) {
              this.currentUser.balance = player.balance; // Sync session
              this.showToast(`Bạn bị phạt 30k do trễ lịch sân ${booking.court} (${booking.time})!`, 'danger');
            }
          }
        }
      }
    });

    if (dataChanged) {
      this.saveData();
      this.updateHeaderUI();
      this.renderHome();
      this.renderSchedule();
    }
  }

  // --- NAVIGATION & ROUTING ---
  navigateTo(viewId) {
    // Stop QR scanner if navigating away from check-in
    if (viewId !== 'checkin' && this.html5QrCode) {
      this.stopScanner();
    }

    // Hide all views, display the selected one
    document.querySelectorAll('.view').forEach(view => {
      view.classList.remove('active');
    });
    
    const targetView = document.getElementById(`view-${viewId}`);
    if (targetView) {
      targetView.classList.add('active');
    }

    // Update nav links active status
    document.querySelectorAll('nav a').forEach(link => {
      link.classList.remove('active');
    });
    const activeLink = document.getElementById(`nav-${viewId}`);
    if (activeLink) {
      activeLink.classList.add('active');
    }

    // Render logic per view
    switch(viewId) {
      case 'home':
        this.renderHome();
        break;
      case 'booking':
        this.renderBookingForm();
        break;
      case 'schedule':
        this.renderSchedule();
        break;
      case 'challenges':
        this.renderChallenges();
        break;
      case 'matches':
        this.renderMatches();
        break;
      case 'deposit':
        this.renderDeposit();
        break;
      case 'admin':
        if (!this.currentUser || this.currentUser.role !== 'admin') {
          this.showToast('Bạn không có quyền truy cập trang quản trị!', 'danger');
          this.navigateTo('home');
        } else {
          this.renderAdmin();
        }
        break;
    }
    
    window.scrollTo(0, 0);
  }

  // --- UI RENDERING & COMPONENT BUILDERS ---
  updateHeaderUI() {
    const container = document.getElementById('user-status-container');
    const adminNav = document.getElementById('nav-admin');

    if (this.currentUser) {
      // Show admin nav link if appropriate
      if (this.currentUser.role === 'admin') {
        adminNav.style.display = 'block';
      } else {
        adminNav.style.display = 'none';
      }

      const balanceText = this.currentUser.role === 'admin' 
        ? 'Admin Account' 
        : `${this.formatMoney(this.currentUser.balance)}`;

      container.innerHTML = `
        ${this.currentUser.role !== 'admin' ? `<div class="balance-badge" title="Số dư ví">${balanceText}</div>` : `<span style="color: var(--primary); font-weight:700;">ADMIN</span>`}
        <span style="font-weight: 500; font-size: 0.95rem;">${this.currentUser.fullname}</span>
        <button class="btn btn-outline btn-sm" onclick="app.handleLogout()">Đăng Xuất</button>
      `;
    } else {
      adminNav.style.display = 'none';
      container.innerHTML = `
        <button class="btn-login-nav" onclick="app.navigateTo('auth')">Đăng Nhập</button>
      `;
    }
  }

  renderHome() {
    const statsContainer = document.getElementById('dashboard-stats-container');
    const ctaContainer = document.getElementById('home-cta-container');
    const quickBookingContainer = document.getElementById('quick-bookings-list');

    if (!this.currentUser) {
      statsContainer.style.display = 'none';
      ctaContainer.innerHTML = `<button class="btn btn-primary" onclick="app.navigateTo('auth')">Đăng Nhập / Đăng Ký Ngay</button>`;
      quickBookingContainer.innerHTML = `<p style="padding: 1rem; text-align: center; color: var(--color-text-muted);">Hãy đăng nhập để xem lịch đặt sân của bạn.</p>`;
      return;
    }

    statsContainer.style.display = 'grid';
    ctaContainer.innerHTML = `<button class="btn btn-primary" onclick="app.navigateTo('booking')">Đặt Lịch Ra Sân Ngay</button>`;

    // Calculate user stats
    const userBookings = this.db.bookings.filter(b => b.username === this.currentUser.username);
    const upcomingBookings = userBookings.filter(b => {
      if (b.status !== 'booked') return false;
      const bDate = new Date(`${b.date}T${b.time}`);
      return bDate > new Date();
    }).length;

    const userMatches = this.db.matches.filter(m => m.player === this.currentUser.username);
    const winMatches = userMatches.filter(m => m.result === 'win').length;
    const winRate = userMatches.length > 0 ? Math.round((winMatches / userMatches.length) * 100) : 0;

    // Set stats UI
    document.getElementById('stat-balance').textContent = this.currentUser.role === 'admin' ? 'Vô hạn' : this.formatMoney(this.currentUser.balance);
    document.getElementById('stat-total-matches').textContent = userMatches.length;
    document.getElementById('stat-win-rate').textContent = `${winRate}%`;
    document.getElementById('stat-upcoming-bookings').textContent = upcomingBookings;

    // Render Quick bookings list (Only booked ones for this user)
    const activeBookings = userBookings.filter(b => b.status === 'booked' || b.status === 'checked-in');
    
    // Sort active bookings by earliest to latest
    activeBookings.sort((a, b) => new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`));

    if (activeBookings.length === 0) {
      quickBookingContainer.innerHTML = `<p style="padding: 1.5rem; text-align: center; color: var(--color-text-muted);">Bạn không có lịch đặt sân sắp tới nào.</p>`;
      return;
    }

    let html = `
      <table>
        <thead>
          <tr>
            <th>Ngày Đặt</th>
            <th>Thời Gian</th>
            <th>Trạng Thái</th>
          </tr>
        </thead>
        <tbody>
    `;

    activeBookings.slice(0, 10).forEach(b => {
      let badgeClass = 'badge-pending';
      let statusText = 'Đã đặt';
      if (b.status === 'checked-in') {
        badgeClass = 'badge-success';
        statusText = 'Đã Check-in';
      }
      
      html += `
        <tr>
          <td>${this.formatDate(b.date)}</td>
          <td><strong>${b.time}</strong></td>
          <td><span class="badge ${badgeClass}">${statusText}</span></td>
        </tr>
      `;
    });

    html += `</tbody></table>`;
    quickBookingContainer.innerHTML = html;
  }

  renderBookingForm() {
    if (!this.currentUser) {
      this.showToast('Vui lòng đăng nhập để thực hiện đặt sân!', 'warning');
      this.navigateTo('auth');
      return;
    }

    // Set default date input to today
    const dateInput = document.getElementById('booking-date');
    const today = new Date().toLocaleDateString('sv');
    dateInput.value = today;
    dateInput.min = today;

    // Listen to form input changes to calculate booking cost dynamically
    const durationSelect = document.getElementById('booking-duration');
    const costDisplay = document.getElementById('booking-cost');
    
    const updateCost = () => {
      costDisplay.textContent = 'Miễn Phí';
    };

    durationSelect.onchange = updateCost;
    updateCost();
  }

  renderSchedule() {
    const tbody = document.getElementById('schedule-list-body');
    tbody.innerHTML = '';

    // Sort bookings by date and time (earliest to latest)
    let filteredBookings = [...this.db.bookings];
    filteredBookings.sort((a, b) => {
      const aDateTime = new Date(`${a.date}T${a.time}`);
      const bDateTime = new Date(`${b.date}T${b.time}`);
      return aDateTime - bDateTime;
    });

    if (filteredBookings.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--color-text-muted); padding: 2rem;">Không tìm thấy lịch đặt sân nào.</td></tr>`;
      return;
    }

    filteredBookings.forEach(b => {
      let statusBadge = '';
      switch (b.status) {
        case 'booked':
          statusBadge = '<span class="badge badge-pending">Đã đặt</span>';
          break;
        case 'checked-in':
          statusBadge = '<span class="badge badge-success">Đã check-in</span>';
          break;
        case 'late-penalized':
          statusBadge = '<span class="badge badge-danger" title="Trễ quá 5 phút bị phạt 30k">Muộn (Phạt 30k)</span>';
          break;
        case 'missed-no-show':
          statusBadge = '<span class="badge badge-danger">Vắng mặt (Phạt 30k)</span>';
          break;
      }

      tbody.innerHTML += `
        <tr>
          <td><strong>${b.fullname}</strong> <span class="info-text-sm">(@${b.username})</span></td>
          <td>${this.formatDate(b.date)}</td>
          <td><strong>${b.time}</strong></td>
          <td>${statusBadge}</td>
        </tr>
      `;
    });
  }

  renderMatches() {
    if (!this.currentUser) {
      this.showToast('Vui lòng đăng nhập để xem phân tích trận đấu!', 'warning');
      this.navigateTo('auth');
      return;
    }

    // Populate user selects for partner/opponents (excluding current user)
    const partnerSelect = document.getElementById('match-partner');
    const opp1Select = document.getElementById('match-opponent1');
    const opp2Select = document.getElementById('match-opponent2');

    const selectOptions = `<option value="">-- Chọn thành viên --</option>` + 
      this.db.users
        .filter(u => u.username !== this.currentUser.username && u.role !== 'admin')
        .map(u => `<option value="${u.username}">${u.fullname} (@${u.username})</option>`)
        .join('');

    partnerSelect.innerHTML = selectOptions;
    opp1Select.innerHTML = selectOptions;
    opp2Select.innerHTML = selectOptions;

    this.toggleMatchPartnerField();
    this.renderMatchHistoryList();
    this.renderMatchStatsDashboard();
  }

  toggleMatchPartnerField() {
    const type = document.getElementById('match-type').value;
    const partnerGroup = document.getElementById('group-partner');
    const opp2Group = document.getElementById('group-opponent2');
    const labelOpp1 = document.getElementById('label-opponent1');

    if (type === 'doubles') {
      partnerGroup.style.display = 'block';
      opp2Group.style.display = 'block';
      labelOpp1.textContent = 'Chọn Đối Thủ 1';
      document.getElementById('match-partner').setAttribute('required', 'true');
      document.getElementById('match-opponent2').setAttribute('required', 'true');
    } else {
      partnerGroup.style.display = 'none';
      opp2Group.style.display = 'none';
      labelOpp1.textContent = 'Chọn Đối Thủ';
      document.getElementById('match-partner').removeAttribute('required');
      document.getElementById('match-opponent2').removeAttribute('required');
    }
  }

  renderMatchHistoryList() {
    const container = document.getElementById('match-history-list');
    container.innerHTML = '';

    const userMatches = this.db.matches.filter(m => m.player === this.currentUser.username);

    if (userMatches.length === 0) {
      container.innerHTML = `<p style="text-align: center; color: var(--color-text-muted); padding: 1.5rem;">Bạn chưa ghi nhận kết quả trận đấu nào.</p>`;
      return;
    }

    // Sort by latest match
    const sortedMatches = [...userMatches].reverse();

    sortedMatches.forEach(m => {
      const matchTypeLabel = m.type === 'solo' ? 'Solo' : 'Đánh đôi';
      const myTeam = m.partner ? `Bạn + ${this.getPlayerFullname(m.partner)}` : 'Bạn';
      const oppTeam = m.opponent2 ? `${this.getPlayerFullname(m.opponent1)} + ${this.getPlayerFullname(m.opponent2)}` : this.getPlayerFullname(m.opponent1);
      
      const badgeClass = m.result === 'win' ? 'badge-success' : 'badge-danger';
      const resultText = m.result === 'win' ? 'THẮNG' : 'THUA';

      container.innerHTML += `
        <div class="match-list-item">
          <div>
            <div class="badge ${badgeClass}" style="margin-bottom: 0.5rem;">${resultText} (${matchTypeLabel})</div>
            <div class="match-team">
              ${myTeam} <span class="match-vs">VS</span> ${oppTeam}
            </div>
            <div class="info-text-sm">Ngày đấu: ${this.formatDate(m.date)}</div>
          </div>
          <div class="match-scores">
            ${m.scoreSelf} - ${m.scoreOpp}
          </div>
        </div>
      `;
    });
  }

  renderMatchStatsDashboard() {
    const placeholder = document.getElementById('stats-placeholder');
    const dashboard = document.getElementById('stats-dashboard');

    const userMatches = this.db.matches.filter(m => m.player === this.currentUser.username);

    if (userMatches.length === 0) {
      placeholder.style.display = 'block';
      dashboard.style.display = 'none';
      return;
    }

    placeholder.style.display = 'none';
    dashboard.style.display = 'block';

    const winCount = userMatches.filter(m => m.result === 'win').length;
    const lossCount = userMatches.filter(m => m.result === 'loss').length;
    const soloCount = userMatches.filter(m => m.type === 'solo').length;
    const doublesCount = userMatches.filter(m => m.type === 'doubles').length;

    // Update ratio texts
    document.getElementById('stats-win-loss-ratio').textContent = `${winCount} - ${lossCount}`;
    document.getElementById('stats-doubles-singles-ratio').textContent = `${doublesCount} / ${soloCount}`;

    // Destroy existing chart to prevent canvas reuse issue
    if (this.chartInstance) {
      this.chartInstance.destroy();
    }

    // Draw dynamic Chart.js win/loss donut chart
    const ctx = document.getElementById('winLossChart').getContext('2d');
    this.chartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Thắng', 'Thua'],
        datasets: [{
          data: [winCount, lossCount],
          backgroundColor: ['#84cc16', '#ef4444'],
          borderColor: '#18181b',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: '#f4f4f5',
              font: {
                family: 'Outfit',
                size: 14
              }
            }
          }
        }
      }
    });
  }

  renderDeposit() {
    if (!this.currentUser) {
      this.showToast('Vui lòng đăng nhập để xem thông tin nạp tiền!', 'warning');
      this.navigateTo('auth');
      return;
    }

    // Pre-set memo input value: Player's unaccented name
    const nameNoAccents = this.currentUser.fullname
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/Đ/g, "D")
      .replace(/[^A-Z0-9 ]/g, "");
    const memo = nameNoAccents;
    document.getElementById('deposit-note').value = memo;

    // Reset UI state to show default QR directly
    document.getElementById('deposit-action-card').style.display = 'none';
    document.getElementById('vietqr-placeholder').style.display = 'none';
    document.getElementById('vietqr-container').style.display = 'block';

    // Set Default static QR code image
    const imgEl = document.getElementById('vietqr-image');
    imgEl.src = 'qr_default.png';

    const settings = this.db.settings;
    document.getElementById('qr-bank-name').textContent = settings.bank.toUpperCase();
    document.getElementById('qr-bank-acct').textContent = settings.accountNumber;
    document.getElementById('qr-bank-owner').textContent = settings.accountName;
    document.getElementById('qr-bank-memo').textContent = memo;

    this.renderTransactionHistory();
  }

  renderTransactionHistory() {
    const tbody = document.getElementById('transaction-history-body');
    tbody.innerHTML = '';

    const userTxs = this.db.transactions.filter(t => t.username === this.currentUser.username);

    if (userTxs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--color-text-muted); padding: 1.5rem;">Bạn chưa thực hiện giao dịch nào.</td></tr>`;
      return;
    }

    // Sort transactions latest first
    const sortedTxs = [...userTxs].reverse();

    sortedTxs.forEach(tx => {
      let badgeClass = '';
      let statusText = '';
      switch(tx.status) {
        case 'pending':
          badgeClass = 'badge-pending';
          statusText = 'Chờ duyệt';
          break;
        case 'approved':
          badgeClass = 'badge-success';
          statusText = 'Đã nạp';
          break;
        case 'rejected':
          badgeClass = 'badge-danger';
          statusText = 'Từ chối';
          break;
      }

      const isPositive = tx.amount > 0;
      const amountColor = isPositive ? 'var(--secondary)' : 'var(--danger)';
      const amountPrefix = isPositive ? '+' : '';

      tbody.innerHTML += `
        <tr>
          <td><code>${tx.id}</code></td>
          <td><strong style="color: ${amountColor};">${amountPrefix}${this.formatMoney(tx.amount)}</strong></td>
          <td>${tx.note}</td>
          <td>${tx.timestamp}</td>
          <td><span class="badge ${badgeClass}">${statusText}</span></td>
        </tr>
      `;
    });
  }

  renderAdmin() {
    // Update Cash Flow Summary
    const totalMemberBalance = this.db.users
      .filter(u => u.role !== 'admin')
      .reduce((sum, u) => sum + u.balance, 0);
      
    const totalBookingRevenue = this.db.bookings.reduce((sum, b) => sum + b.cost, 0);
    
    const penaltyBookingsCount = this.db.bookings.filter(b => b.status === 'late-penalized' || b.status === 'missed-no-show').length;
    const totalPenaltyRevenue = penaltyBookingsCount * 30000;
    
    const totalPendingAmount = this.db.transactions
      .filter(t => t.status === 'pending')
      .reduce((sum, t) => sum + t.amount, 0);

    document.getElementById('admin-stat-total-member-balance').textContent = this.formatMoney(totalMemberBalance);
    document.getElementById('admin-stat-total-booking-revenue').textContent = this.formatMoney(totalBookingRevenue);
    document.getElementById('admin-stat-total-penalty-revenue').textContent = this.formatMoney(totalPenaltyRevenue);
    document.getElementById('admin-stat-total-pending-amount').textContent = this.formatMoney(totalPendingAmount);

    // Render QR Code Preview inside Admin dashboard
    const qrKey = this.db.settings.courtQRKey || 'PICK_HUNG_HANG_COURT';
    document.getElementById('admin-qr-key').value = qrKey;
    document.getElementById('admin-qr-preview-key').textContent = qrKey;
    document.getElementById('admin-qr-preview-img').src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrKey)}`;

    // 1. Load configuration
    const settings = this.db.settings;
    document.getElementById('config-bank').value = settings.bank;
    document.getElementById('config-account-number').value = settings.accountNumber;
    document.getElementById('config-account-name').value = settings.accountName;

    // 2. Render pending transactions
    const txTbody = document.getElementById('admin-pending-transactions');
    txTbody.innerHTML = '';

    const pendingTxs = this.db.transactions.filter(t => t.status === 'pending');
    
    if (pendingTxs.length === 0) {
      txTbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--color-text-muted); padding: 1.5rem;">Không có yêu cầu nạp tiền chờ duyệt.</td></tr>`;
    } else {
      pendingTxs.forEach(tx => {
        txTbody.innerHTML += `
          <tr>
            <td><strong>${this.getPlayerFullname(tx.username)}</strong> (@${tx.username})</td>
            <td><strong style="color: var(--secondary);">${this.formatMoney(tx.amount)}</strong></td>
            <td><code>${tx.note}</code></td>
            <td>${tx.timestamp}</td>
            <td><span class="badge badge-pending">Chờ duyệt</span></td>
            <td>
              <button class="btn btn-secondary btn-sm" onclick="app.approveTransaction('${tx.id}')">Duyệt</button>
              <button class="btn btn-danger btn-sm" onclick="app.rejectTransaction('${tx.id}')">Hủy</button>
            </td>
          </tr>
        `;
      });
    }

    // 3. Render players list
    this.renderAdminPlayers();

    // 4. Render all bookings in Admin View
    const bookTbody = document.getElementById('admin-bookings-list');
    bookTbody.innerHTML = '';

    if (this.db.bookings.length === 0) {
      bookTbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--color-text-muted); padding: 1.5rem;">Không có lịch đặt sân nào.</td></tr>`;
    } else {
      // Sort bookings: latest first for admin oversight
      const sortedBookings = [...this.db.bookings].reverse();

      sortedBookings.forEach(b => {
        let statusBadge = '';
        let penaltyAction = '';

        switch (b.status) {
          case 'booked':
            statusBadge = '<span class="badge badge-pending">Đã đặt</span>';
            // Allow manual no-show penalization for admin
            penaltyAction = `<button class="btn btn-danger btn-sm" onclick="app.adminPenalizeBooking('${b.id}')" title="Phạt 30k vắng mặt">Phạt</button>`;
            break;
          case 'checked-in':
            statusBadge = '<span class="badge badge-success">Đã check-in</span>';
            break;
          case 'late-penalized':
            statusBadge = '<span class="badge badge-danger">Trễ (Phạt 30k)</span>';
            break;
          case 'missed-no-show':
            statusBadge = '<span class="badge badge-danger">Vắng mặt (Phạt 30k)</span>';
            break;
        }

        bookTbody.innerHTML += `
          <tr>
            <td><strong>${b.fullname}</strong> (@${b.username})</td>
            <td>${this.formatDate(b.date)}</td>
            <td><strong>${b.time}</strong></td>
            <td>${statusBadge}</td>
            <td>${penaltyAction || '-'}</td>
          </tr>
        `;
      });
    }
  }

  renderAdminPlayers() {
    const searchVal = document.getElementById('admin-player-search').value.toLowerCase();
    const tbody = document.getElementById('admin-players-list');
    tbody.innerHTML = '';

    const players = this.db.users.filter(u => u.role !== 'admin');
    
    const filteredPlayers = players.filter(p => 
      p.username.toLowerCase().includes(searchVal) || 
      p.fullname.toLowerCase().includes(searchVal)
    );

    if (filteredPlayers.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--color-text-muted); padding: 1.5rem;">Không tìm thấy người chơi nào.</td></tr>`;
      return;
    }

    filteredPlayers.forEach(p => {
      tbody.innerHTML += `
        <tr>
          <td><code>@${p.username}</code></td>
          <td><strong>${p.fullname}</strong></td>
          <td><strong style="color: var(--secondary);">${this.formatMoney(p.balance)}</strong></td>
          <td>
            <button class="btn btn-accent btn-sm" onclick="app.showBalanceAdjustment('${p.username}')">Điều chỉnh</button>
          </td>
        </tr>
      `;
    });
  }

  // --- ACTIONS & HANDLERS ---
  
  // Auth actions
  toggleAuthTab(tabType) {
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const tabAdmin = document.getElementById('tab-admin');
    const formLogin = document.getElementById('form-login');
    const formRegister = document.getElementById('form-register');
    const btnSubmit = document.getElementById('btn-login-submit');

    // Reset all tabs
    tabLogin.classList.remove('active');
    tabRegister.classList.remove('active');
    tabAdmin.classList.remove('active');

    // Keep track of auth mode
    this.authMode = tabType; // 'login', 'register', 'admin'

    if (tabType === 'login') {
      tabLogin.classList.add('active');
      formLogin.style.display = 'block';
      formRegister.style.display = 'none';
      btnSubmit.textContent = 'Đăng Nhập Thành Viên';
      btnSubmit.className = 'btn btn-primary';
    } else if (tabType === 'admin') {
      tabAdmin.classList.add('active');
      formLogin.style.display = 'block';
      formRegister.style.display = 'none';
      btnSubmit.textContent = 'Đăng Nhập Admin';
      btnSubmit.className = 'btn btn-accent';
    } else {
      tabRegister.classList.add('active');
      formLogin.style.display = 'none';
      formRegister.style.display = 'block';
    }
  }

  handleLogin(event) {
    event.preventDefault();
    const usernameInput = document.getElementById('login-username').value.trim().toLowerCase();
    const passwordInput = document.getElementById('login-password').value;

    const user = this.db.users.find(u => u.username === usernameInput && u.password === passwordInput);
    if (!user) {
      this.showToast('Sai tên đăng nhập hoặc mật khẩu!', 'danger');
      return;
    }

    // Role-based login restriction
    if (this.authMode === 'admin') {
      if (user.role !== 'admin') {
        this.showToast('Tài khoản này không có quyền Quản Trị Viên!', 'danger');
        return;
      }
    } else { // Member login
      if (user.role === 'admin') {
        this.showToast('Tài khoản admin vui lòng đăng nhập tại tab Quản Trị Viên!', 'warning');
        return;
      }
    }

    this.currentUser = user;
    sessionStorage.setItem('phh_session', user.username);
    this.updateHeaderUI();
    this.showToast(`Chào mừng trở lại, ${user.fullname}!`, 'success');
    
    // Check penalties upon logging in
    this.checkPenalties();
    
    if (user.role === 'admin') {
      this.navigateTo('admin');
    } else {
      this.navigateTo('home');
    }

    // Reset form
    document.getElementById('form-login').reset();
  }

  handleRegister(event) {
    event.preventDefault();
    const usernameInput = document.getElementById('register-username').value.trim().toLowerCase();
    const fullnameInput = document.getElementById('register-fullname').value.trim();
    const passwordInput = document.getElementById('register-password').value;

    if (usernameInput.length < 3) {
      this.showToast('Tên đăng nhập phải dài hơn 2 ký tự!', 'warning');
      return;
    }

    if (passwordInput.length < 6) {
      this.showToast('Mật khẩu phải dài tối thiểu 6 ký tự!', 'warning');
      return;
    }

    // Check availability
    const exists = this.db.users.some(u => u.username === usernameInput);
    if (exists) {
      this.showToast('Tên đăng nhập đã tồn tại trên hệ thống!', 'danger');
      return;
    }

    const newUser = {
      username: usernameInput,
      fullname: fullnameInput,
      password: passwordInput,
      role: 'player',
      balance: 0 // New users start at 0 balance
    };

    this.db.users.push(newUser);
    this.saveData();

    this.showToast('Đăng ký tài khoản thành công! Hãy đăng nhập.', 'success');
    this.toggleAuthTab('login');
    
    // Autofill username
    document.getElementById('login-username').value = usernameInput;

    // Reset form
    document.getElementById('form-register').reset();
  }

  handleLogout() {
    this.currentUser = null;
    sessionStorage.removeItem('phh_session');
    this.updateHeaderUI();
    this.showToast('Đã đăng xuất tài khoản thành công!', 'info');
    this.navigateTo('home');
  }

  // Booking actions
  handleBooking(event) {
    event.preventDefault();
    if (!this.currentUser) return;

    // Check user balance (must have balance >= 30,000 VND to book, to ensure they can pay penalty if late)
    if (this.currentUser.role !== 'admin' && this.currentUser.balance < 30000) {
      this.showToast(`Đặt lịch thất bại! Bạn cần có tối thiểu 30,000 VND trong tài khoản để đăng ký lịch ra sân phòng trường hợp đi muộn bị phạt.`, 'danger');
      return;
    }

    const date = document.getElementById('booking-date').value;
    const time = document.getElementById('booking-time').value;

    // 4. Create booking record
    const newBooking = {
      id: 'bk_' + Date.now(),
      username: this.currentUser.username,
      fullname: this.currentUser.fullname,
      court: 'Sân Chung',
      date: date,
      time: time,
      duration: '60',
      cost: 0,
      status: 'booked'
    };

    this.db.bookings.push(newBooking);
    this.saveData();
    this.updateHeaderUI();
    this.showToast('Đặt sân thành công! Bạn không mất phí đặt lịch.', 'success');
    this.navigateTo('schedule');
  }

  cancelBooking(bookingId) {
    // Booking cancellation is disabled by user request. Keeping the function signature empty to prevent script errors.
  }

  // QR Check-in logic using Device Camera
  startScanner() {
    if (!this.currentUser) {
      this.showToast('Hãy đăng nhập trước khi thực hiện Check-in QR!', 'warning');
      this.navigateTo('auth');
      return;
    }

    const readerContainer = document.getElementById('reader');
    const laserEffect = document.getElementById('laser-effect');
    const resultContainer = document.getElementById('scanner-result');
    const btnStart = document.getElementById('btn-start-camera');
    const btnStop = document.getElementById('btn-stop-camera');

    resultContainer.textContent = 'Đang khởi động camera...';
    resultContainer.style.color = 'var(--color-text-muted)';
    
    // Hide start button, show stop button
    btnStart.style.display = 'none';
    btnStop.style.display = 'inline-flex';
    laserEffect.style.display = 'block';

    // Initialize Html5Qrcode directly to prevent gallery file inputs
    this.html5QrCode = new Html5Qrcode("reader");

    const config = { 
      fps: 15, 
      qrbox: { width: 250, height: 250 },
      aspectRatio: 1.0 
    };

    // Open front camera on laptop or main back camera on mobile (facing environment)
    this.html5QrCode.start(
      { facingMode: "environment" }, 
      config,
      (decodedText) => {
        // Success callback
        this.handleQRCodeScanned(decodedText);
      },
      (errorMessage) => {
        // Verbose error logging from camera frames, ignore to prevent clutter
      }
    ).then(() => {
      resultContainer.textContent = 'Đang quét mã... Vui lòng đưa mã QR sân vào vùng hiển thị.';
    }).catch(err => {
      console.error(err);
      this.showToast('Không thể mở camera. Hãy đảm bảo bạn đã cấp quyền sử dụng camera cho ứng dụng.', 'danger');
      resultContainer.textContent = 'Khởi động Camera thất bại!';
      resultContainer.style.color = 'var(--danger)';
      this.stopScanner();
    });
  }

  stopScanner() {
    const btnStart = document.getElementById('btn-start-camera');
    const btnStop = document.getElementById('btn-stop-camera');
    const laserEffect = document.getElementById('laser-effect');

    btnStart.style.display = 'inline-flex';
    btnStop.style.display = 'none';
    laserEffect.style.display = 'none';

    if (this.html5QrCode) {
      this.html5QrCode.stop().then(() => {
        this.html5QrCode = null;
        document.getElementById('scanner-result').textContent = '';
      }).catch(err => {
        console.error(err);
        this.html5QrCode = null;
      });
    }
  }

  handleQRCodeScanned(qrContent) {
    this.stopScanner();
    this.processCheckIn(qrContent);
  }

  simulateQRScan() {
    if (!this.currentUser) {
      this.showToast('Vui lòng đăng nhập trước khi giả lập quét!', 'warning');
      this.navigateTo('auth');
      return;
    }
    const currentKey = this.db.settings.courtQRKey || 'PICK_HUNG_HANG_COURT';
    this.processCheckIn(currentKey);
  }

  processCheckIn(qrContent) {
    const resultDisplay = document.getElementById('scanner-result');
    const validKey = this.db.settings.courtQRKey || 'PICK_HUNG_HANG_COURT';
    
    // 1. Verify barcode string matches club QR code
    if (qrContent !== validKey) {
      this.showToast('Mã QR không hợp lệ! Vui lòng quét chính xác mã QR dán tại sân Pick Hung Hăng.', 'danger');
      if (resultDisplay) {
        resultDisplay.textContent = 'Lỗi: Mã QR không khớp với mã sân!';
        resultDisplay.style.color = 'var(--danger)';
      }
      return;
    }

    const now = new Date();
    const todayStr = now.toLocaleDateString('sv');

    // 2. Find booking scheduled for today that is current
    const userBookings = this.db.bookings.filter(b => 
      b.username === this.currentUser.username && 
      b.date === todayStr
    );

    if (userBookings.length === 0) {
      this.showToast('Không tìm thấy lịch đặt sân nào của bạn cho hôm nay!', 'warning');
      if (resultDisplay) {
        resultDisplay.textContent = 'Thất bại: Không có lịch đặt sân hôm nay!';
        resultDisplay.style.color = 'var(--warning)';
      }
      return;
    }

    // Find the closest booking by time difference
    let targetBooking = null;
    let minTimeDiff = Infinity; // In milliseconds

    userBookings.forEach(b => {
      const bTime = new Date(`${todayStr}T${b.time}`);
      const timeDiff = Math.abs(now - bTime);

      // Check-in range: allowed from 30 minutes before to 60 minutes after start time
      // But penalty triggers after 5 minutes late
      const allowedStart = new Date(bTime.getTime() - 30 * 60 * 1000);
      const allowedEnd = new Date(bTime.getTime() + 60 * 60 * 1000);

      if (now >= allowedStart && now <= allowedEnd) {
        if (timeDiff < minTimeDiff) {
          minTimeDiff = timeDiff;
          targetBooking = b;
        }
      }
    });

    if (!targetBooking) {
      this.showToast('Không có lịch đặt sân nào nằm trong khung giờ check-in khả dụng lúc này.', 'warning');
      if (resultDisplay) {
        resultDisplay.textContent = 'Check-in thất bại: Sai khung giờ đặt lịch!';
        resultDisplay.style.color = 'var(--warning)';
      }
      return;
    }

    // 3. Process check-in status
    const bStartTime = new Date(`${todayStr}T${targetBooking.time}`);
    const penaltyDeadline = new Date(bStartTime.getTime() + 5 * 60 * 1000); // 5 minutes late max

    if (targetBooking.status === 'checked-in') {
      this.showToast(`Bạn đã check-in thành công lịch đặt này trước đó rồi.`, 'info');
      if (resultDisplay) {
        resultDisplay.textContent = `Thành công: Đã check-in từ trước!`;
        resultDisplay.style.color = 'var(--success)';
      }
      return;
    }

    if (now <= penaltyDeadline) {
      // Checked in on time!
      targetBooking.status = 'checked-in';
      this.saveData();
      this.showToast(`Check-in thành công cho ${targetBooking.court} (${targetBooking.time}) đúng giờ!`, 'success');
      if (resultDisplay) {
        resultDisplay.textContent = `Check-in THÀNH CÔNG cho ${targetBooking.court} lúc ${targetBooking.time}!`;
        resultDisplay.style.color = 'var(--success)';
      }
    } else {
      // Checked in late (> 5 mins late)
      if (targetBooking.status === 'booked') {
        targetBooking.status = 'late-penalized';
        
        // Deduct 30k penalty
        const player = this.db.users.find(u => u.username === this.currentUser.username);
        if (player) {
          player.balance -= 30000;
          this.currentUser.balance = player.balance; // Sync
          
          this.db.transactions.push({
            id: 'tx_p_' + Date.now(),
            username: player.username,
            amount: -30000,
            note: `Phạt check-in muộn quá 5 phút (${targetBooking.court} lúc ${targetBooking.time})`,
            timestamp: new Date().toLocaleString('vi-VN'),
            status: 'approved'
          });
        }
        
        this.saveData();
        this.updateHeaderUI();
        this.showToast(`Check-in muộn quá 5 phút! Bạn bị phạt trừ 30,000 VND từ ví.`, 'danger');
        if (resultDisplay) {
          resultDisplay.textContent = `Check-in MUỘN (Đã phạt 30k) cho sân ${targetBooking.court}!`;
          resultDisplay.style.color = 'var(--danger)';
        }
      } else if (targetBooking.status === 'late-penalized') {
        // System already marked as penalized, just inform them
        this.showToast(`Ghi nhận check-in muộn (Đã bị trừ 30k trước đó).`, 'warning');
        if (resultDisplay) {
          resultDisplay.textContent = `Ghi nhận Check-in Muộn!`;
          resultDisplay.style.color = 'var(--warning)';
        }
      }
    }

    // Refresh UI
    this.renderHome();
  }

  // Match result actions
  handleRecordMatch(event) {
    event.preventDefault();
    if (!this.currentUser) return;

    const type = document.getElementById('match-type').value;
    const partner = document.getElementById('match-partner').value;
    const opp1 = document.getElementById('match-opponent1').value;
    const opp2 = document.getElementById('match-opponent2').value;
    const scoreSelf = parseInt(document.getElementById('match-score-my-team').value);
    const scoreOpp = parseInt(document.getElementById('match-score-opponents').value);

    // Validations
    if (type === 'doubles' && (!partner || !opp2)) {
      this.showToast('Vui lòng chọn đầy đủ đồng đội và đối thủ khi đánh đôi!', 'warning');
      return;
    }

    if (opp1 === partner || opp2 === partner || opp1 === this.currentUser.username || opp2 === this.currentUser.username) {
      this.showToast('Người chơi bị trùng lặp vị trí trong trận đấu!', 'danger');
      return;
    }

    if (type === 'doubles' && opp1 === opp2) {
      this.showToast('Vui lòng chọn 2 đối thủ khác nhau!', 'danger');
      return;
    }

    const result = scoreSelf > scoreOpp ? 'win' : 'loss';
    const oppResult = scoreSelf > scoreOpp ? 'loss' : 'win';

    const matchId = 'm_' + Date.now();
    const dateToday = new Date().toLocaleDateString('sv');

    // 1. Save match record for currentUser
    const myMatch = {
      id: matchId + '_1',
      player: this.currentUser.username,
      type: type,
      partner: partner,
      opponent1: opp1,
      opponent2: opp2,
      scoreSelf: scoreSelf,
      scoreOpp: scoreOpp,
      result: result,
      date: dateToday
    };
    this.db.matches.push(myMatch);

    // 2. Mirror match record automatically for teammates and opponents to keep database synchronized
    if (type === 'doubles' && partner) {
      this.db.matches.push({
        id: matchId + '_2',
        player: partner,
        type: type,
        partner: this.currentUser.username,
        opponent1: opp1,
        opponent2: opp2,
        scoreSelf: scoreSelf,
        scoreOpp: scoreOpp,
        result: result,
        date: dateToday
      });
    }

    // Opponent 1 record
    this.db.matches.push({
      id: matchId + '_3',
      player: opp1,
      type: type,
      partner: type === 'doubles' ? opp2 : '',
      opponent1: this.currentUser.username,
      opponent2: type === 'doubles' ? partner : '',
      scoreSelf: scoreOpp,
      scoreOpp: scoreSelf,
      result: oppResult,
      date: dateToday
    });

    // Opponent 2 record
    if (type === 'doubles' && opp2) {
      this.db.matches.push({
        id: matchId + '_4',
        player: opp2,
        type: type,
        partner: opp1,
        opponent1: this.currentUser.username,
        opponent2: partner,
        scoreSelf: scoreOpp,
        scoreOpp: scoreSelf,
        result: oppResult,
        date: dateToday
      });
    }

    this.saveData();
    this.showToast('Đã ghi nhận trận đấu thành công!', 'success');

    // Reset Form & Rerender
    document.getElementById('form-match').reset();
    document.getElementById('match-type').value = 'solo';
    this.toggleMatchPartnerField();
    
    this.renderMatchHistoryList();
    this.renderMatchStatsDashboard();
    this.renderHome();
  }

  // QR Payment & Deposit actions
  handleGenerateQR(event) {
    event.preventDefault();
    if (!this.currentUser) return;

    const amount = parseInt(document.getElementById('deposit-amount').value);
    if (amount < 10000) {
      this.showToast('Số tiền nạp tối thiểu là 10,000 VND!', 'warning');
      return;
    }

    const memo = document.getElementById('deposit-note').value;
    const settings = this.db.settings;

    // Use VietQR dynamic QR code image generation API
    // Format: https://img.vietqr.io/image/<BANK_ID>-<ACCOUNT_NO>-compact.png?amount=<AMOUNT>&addInfo=<INFO>&accountName=<NAME>
    const encodedMemo = encodeURIComponent(memo);
    const encodedName = encodeURIComponent(settings.accountName);
    
    const qrUrl = `https://img.vietqr.io/image/${settings.bank}-${settings.accountNumber}-compact.png?amount=${amount}&addInfo=${encodedMemo}&accountName=${encodedName}`;

    // Update bank details UI
    document.getElementById('qr-bank-name').textContent = settings.bank.toUpperCase();
    document.getElementById('qr-bank-acct').textContent = settings.accountNumber;
    document.getElementById('qr-bank-owner').textContent = settings.accountName;
    document.getElementById('qr-bank-memo').textContent = memo;

    // Render image
    const imgEl = document.getElementById('vietqr-image');
    imgEl.src = qrUrl;
    
    document.getElementById('vietqr-placeholder').style.display = 'none';
    document.getElementById('vietqr-container').style.display = 'block';

    // Show confirm button
    document.getElementById('deposit-action-card').style.display = 'block';
  }

  confirmDepositTransfer() {
    if (!this.currentUser) return;

    const amount = parseInt(document.getElementById('deposit-amount').value);
    const memo = document.getElementById('deposit-note').value;

    // Create pending transaction in db
    const tx = {
      id: 'tx_d_' + Date.now(),
      username: this.currentUser.username,
      amount: amount,
      note: memo,
      timestamp: new Date().toLocaleString('vi-VN'),
      status: 'pending'
    };

    this.db.transactions.push(tx);
    this.saveData();

    this.showToast('Yêu cầu nạp tiền đã được gửi. Chờ Admin duyệt tiền!', 'info');

    // Reset Deposit view state
    this.renderDeposit();
  }

  // Admin settings config actions
  handleSaveAdminSettings(event) {
    event.preventDefault();
    if (!this.currentUser || this.currentUser.role !== 'admin') return;

    const bank = document.getElementById('config-bank').value;
    const acct = document.getElementById('config-account-number').value.trim();
    const name = document.getElementById('config-account-name').value.trim().toUpperCase();

    this.db.settings = {
      bank: bank,
      accountNumber: acct,
      accountName: name
    };
    this.saveData();
    this.showToast('Đã cập nhật thông tin tài khoản nhận tiền!', 'success');
  }

  approveTransaction(txId) {
    if (!this.currentUser || this.currentUser.role !== 'admin') return;

    const tx = this.db.transactions.find(t => t.id === txId);
    if (!tx || tx.status !== 'pending') return;

    // Credit money to the player
    const player = this.db.users.find(u => u.username === tx.username);
    if (player) {
      player.balance += tx.amount;
      tx.status = 'approved';
      this.saveData();
      this.showToast(`Đã duyệt nạp ${this.formatMoney(tx.amount)} cho thành viên @${tx.username}!`, 'success');
      this.renderAdmin();
    }
  }

  rejectTransaction(txId) {
    if (!this.currentUser || this.currentUser.role !== 'admin') return;

    const tx = this.db.transactions.find(t => t.id === txId);
    if (!tx || tx.status !== 'pending') return;

    tx.status = 'rejected';
    this.saveData();
    this.showToast(`Từ chối lệnh nạp tiền mã ${txId}.`, 'info');
    this.renderAdmin();
  }

  // Admin adjustments
  showBalanceAdjustment(username) {
    const player = this.db.users.find(u => u.username === username);
    if (!player) return;

    document.getElementById('adjust-player-name').textContent = player.fullname;
    document.getElementById('adjust-player-username').textContent = player.username;
    document.getElementById('adjust-player-balance').textContent = this.formatMoney(player.balance);
    
    document.getElementById('adjust-amount').value = '';
    document.getElementById('adjust-reason').value = '';
    
    document.getElementById('admin-balance-adjust-card').style.display = 'block';
    
    // Smooth scroll to card
    document.getElementById('admin-balance-adjust-card').scrollIntoView({ behavior: 'smooth' });
  }

  cancelBalanceAdjustment() {
    document.getElementById('admin-balance-adjust-card').style.display = 'none';
  }

  submitBalanceAdjustment() {
    if (!this.currentUser || this.currentUser.role !== 'admin') return;

    const username = document.getElementById('adjust-player-username').textContent;
    const type = document.getElementById('adjust-type').value;
    const amountInput = document.getElementById('adjust-amount').value;
    const reason = document.getElementById('adjust-reason').value.trim() || 'Admin điều chỉnh số dư';

    if (!amountInput || isNaN(amountInput)) {
      this.showToast('Vui lòng nhập số tiền hợp lệ!', 'warning');
      return;
    }

    const amount = parseInt(amountInput);
    if (amount <= 0) {
      this.showToast('Số tiền phải lớn hơn 0!', 'warning');
      return;
    }

    const player = this.db.users.find(u => u.username === username);
    if (!player) return;

    const delta = type === 'add' ? amount : -amount;
    player.balance += delta;

    // Add transaction log
    this.db.transactions.push({
      id: 'tx_adj_' + Date.now(),
      username: player.username,
      amount: delta,
      note: reason,
      timestamp: new Date().toLocaleString('vi-VN'),
      status: 'approved'
    });

    this.saveData();
    this.showToast(`Đã điều chỉnh số dư tài khoản @${player.username} thành công!`, 'success');
    
    this.cancelBalanceAdjustment();
    this.renderAdmin();
  }

  adminPenalizeBooking(bookingId) {
    if (!this.currentUser || this.currentUser.role !== 'admin') return;

    const booking = this.db.bookings.find(b => b.id === bookingId);
    if (!booking || booking.status !== 'booked') return;

    booking.status = 'missed-no-show';
    
    // Deduct 30,000 VND penalty
    const player = this.db.users.find(u => u.username === booking.username);
    if (player) {
      player.balance -= 30000;
      
      this.db.transactions.push({
        id: 'tx_p_' + Date.now(),
        username: player.username,
        amount: -30000,
        note: `Phạt vắng mặt đặt sân ${booking.court} lúc ${booking.time} (${booking.date}) - Admin áp dụng`,
        timestamp: new Date().toLocaleString('vi-VN'),
        status: 'approved'
      });
    }

    this.saveData();
    this.showToast(`Đã phạt vắng mặt (Trừ 30k) thành công đối với @${booking.username}!`, 'success');
    this.renderAdmin();
  }

  // --- CHALLENGES & BETTING ACTIONS & RENDERING ---
  renderChallenges() {
    if (!this.currentUser) {
      this.showToast('Vui lòng đăng nhập để xem thách đấu!', 'warning');
      this.navigateTo('auth');
      return;
    }

    // Populate Opponent dropdown
    const oppSelect = document.getElementById('challenge-opponent');
    const selectOptions = `<option value="">-- Chọn đối thủ --</option>` + 
      this.db.users
        .filter(u => u.username !== this.currentUser.username && u.role !== 'admin')
        .map(u => `<option value="${u.username}">${u.fullname} (@${u.username})</option>`)
        .join('');
    oppSelect.innerHTML = selectOptions;

    // Set default date for challenge to today
    document.getElementById('challenge-date').value = new Date().toLocaleDateString('sv');
    document.getElementById('challenge-time').value = '17:00';

    // 1. Pending Challenges List (Sent or Received)
    const pendingList = document.getElementById('pending-challenges-list');
    pendingList.innerHTML = '';
    
    const myPending = this.db.challenges.filter(c => 
      c.status === 'pending' && 
      (c.challenger === this.currentUser.username || c.opponent === this.currentUser.username)
    );

    if (myPending.length === 0) {
      pendingList.innerHTML = `<p style="color: var(--color-text-muted); text-align: center; padding: 1rem; font-size: 0.9rem;">Không có lời thách đấu nào đang chờ.</p>`;
    } else {
      myPending.forEach(c => {
        const isReceived = c.opponent === this.currentUser.username;
        const opponentName = isReceived ? this.getPlayerFullname(c.challenger) : this.getPlayerFullname(c.opponent);
        const directionLabel = isReceived ? 'Thách đấu bạn' : 'Bạn thách đấu';
        const badgeColor = isReceived ? 'var(--secondary)' : 'var(--primary)';
        
        let actionButtons = '';
        if (isReceived) {
          actionButtons = `
            <div style="margin-top: 0.75rem; display: flex; gap: 0.5rem;">
              <button class="btn btn-secondary btn-sm" onclick="app.acceptChallenge('${c.id}')">Chấp Nhận</button>
              <button class="btn btn-outline btn-sm" onclick="app.rejectChallenge('${c.id}')">Từ Chối</button>
            </div>
          `;
        } else {
          actionButtons = `<div class="info-text-sm" style="margin-top: 0.5rem;">Đang chờ đối thủ đồng ý...</div>`;
        }

        pendingList.innerHTML += `
          <div style="background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); border-radius: 0.75rem; padding: 1rem; margin-bottom: 0.75rem;">
            <div class="flex-between">
              <span class="badge" style="background: rgba(255,255,255,0.05); color: ${badgeColor}; font-weight: 700;">${directionLabel}</span>
              <strong style="color: var(--secondary);">${this.formatMoney(c.betAmount)}</strong>
            </div>
            <div style="margin-top: 0.5rem; font-weight: 600;">Đối thủ: ${opponentName}</div>
            <div class="info-text-sm">Lịch đấu: ${this.formatDate(c.date)} lúc ${c.time}</div>
            ${actionButtons}
          </div>
        `;
      });
    }

    // 2. Active Matches List (Approved, waiting for scores)
    const activeList = document.getElementById('active-challenges-list');
    activeList.innerHTML = '';

    const myActive = this.db.challenges.filter(c => 
      c.status === 'active' && 
      (c.challenger === this.currentUser.username || c.opponent === this.currentUser.username)
    );

    if (myActive.length === 0) {
      activeList.innerHTML = `<p style="color: var(--color-text-muted); text-align: center; padding: 1rem; font-size: 0.9rem;">Không có trận thách cược nào đang diễn ra.</p>`;
    } else {
      myActive.forEach(c => {
        const isChallenger = c.challenger === this.currentUser.username;
        const oppUsername = isChallenger ? c.opponent : c.challenger;
        const oppName = this.getPlayerFullname(oppUsername);

        activeList.innerHTML += `
          <div style="background: rgba(6, 182, 212, 0.05); border: 1px solid rgba(6, 182, 212, 0.2); border-radius: 0.75rem; padding: 1rem; margin-bottom: 0.75rem;">
            <div class="flex-between">
              <span class="badge badge-secondary">SẴN SÀNG ĐẤU</span>
              <strong style="color: var(--secondary);">${this.formatMoney(c.betAmount)}</strong>
            </div>
            <div style="margin-top: 0.5rem; font-weight: 600;">Bạn vs ${oppName}</div>
            <div class="info-text-sm">Ngày hẹn: ${this.formatDate(c.date)} lúc ${c.time}</div>
            
            <div style="margin-top: 1rem; background: rgba(0,0,0,0.2); padding: 0.75rem; border-radius: 0.5rem; border: 1px solid var(--border-color);">
              <div style="font-size: 0.85rem; font-weight: 600; margin-bottom: 0.5rem; color: var(--accent);">Nhập Kết Quả Trận Đấu</div>
              <div style="display: flex; gap: 0.5rem; align-items: center;">
                <input type="number" id="score-self-${c.id}" class="form-control" style="padding: 0.3rem 0.5rem; font-size: 0.9rem;" placeholder="Điểm của bạn" min="0">
                <span>-</span>
                <input type="number" id="score-opp-${c.id}" class="form-control" style="padding: 0.3rem 0.5rem; font-size: 0.9rem;" placeholder="Điểm đối thủ" min="0">
                <button class="btn btn-accent btn-sm" onclick="app.submitChallengeResult('${c.id}', '${oppUsername}')">Gửi</button>
              </div>
            </div>
          </div>
        `;
      });
    }

    // 3. Confirming Challenges List (Waiting for other side to verify)
    const confirmingList = document.getElementById('confirming-challenges-list');
    confirmingList.innerHTML = '';

    const myConfirming = this.db.challenges.filter(c => 
      c.status === 'waiting-confirm' && 
      (c.challenger === this.currentUser.username || c.opponent === this.currentUser.username)
    );

    if (myConfirming.length === 0) {
      confirmingList.innerHTML = `<p style="color: var(--color-text-muted); text-align: center; padding: 1rem; font-size: 0.9rem;">Không có kết quả nào đang chờ xác nhận.</p>`;
    } else {
      myConfirming.forEach(c => {
        const isSubmitter = c.result.submittedBy === this.currentUser.username;
        const submitterName = this.getPlayerFullname(c.result.submittedBy);
        
        let displayScoreText = '';
        let displayWinnerName = '';

        if (c.result.submittedBy === c.challenger) {
          displayScoreText = `${c.result.scoreChallenger} - ${c.result.scoreOpponent}`;
          displayWinnerName = this.getPlayerFullname(c.result.winner);
        } else {
          displayScoreText = `${c.result.scoreOpponent} - ${c.result.scoreChallenger}`;
          displayWinnerName = this.getPlayerFullname(c.result.winner);
        }

        const opponentUsername = c.challenger === this.currentUser.username ? c.opponent : c.challenger;
        const opponentName = this.getPlayerFullname(opponentUsername);

        let actions = '';
        if (!isSubmitter) {
          actions = `
            <div style="margin-top: 0.75rem; display: flex; gap: 0.5rem;">
              <button class="btn btn-secondary btn-sm" onclick="app.confirmChallengeResult('${c.id}', true)">Đồng Ý (Xác Nhận)</button>
              <button class="btn btn-danger btn-sm" onclick="app.confirmChallengeResult('${c.id}', false)">Khiếu Nại (Hủy Bỏ)</button>
            </div>
          `;
        } else {
          actions = `<div class="info-text-sm" style="margin-top: 0.5rem; color: var(--warning);">Chờ ${opponentName} xác nhận...</div>`;
        }

        confirmingList.innerHTML += `
          <div style="background: rgba(245, 158, 11, 0.05); border: 1px solid rgba(245, 158, 11, 0.2); border-radius: 0.75rem; padding: 1rem; margin-bottom: 0.75rem;">
            <div class="flex-between">
              <span class="badge badge-pending">ĐỢI XÁC NHẬN</span>
              <strong style="color: var(--secondary);">${this.formatMoney(c.betAmount)}</strong>
            </div>
            <div style="margin-top: 0.5rem; font-weight: 600;">Bạn vs ${opponentName}</div>
            <div style="margin-top: 0.25rem; font-size: 0.9rem;">
              Tỷ số gửi bởi <strong>${submitterName}</strong>: <strong style="color: var(--primary);">${displayScoreText}</strong>
              <br>Người thắng cuộc: <strong style="color: var(--secondary);">${displayWinnerName}</strong>
            </div>
            ${actions}
          </div>
        `;
      });
    }

    // 4. Render Challenge History
    const historyTbody = document.getElementById('challenge-history-body');
    historyTbody.innerHTML = '';

    const myHistory = this.db.challenges.filter(c => 
      c.challenger === this.currentUser.username || c.opponent === this.currentUser.username
    );

    if (myHistory.length === 0) {
      historyTbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--color-text-muted); padding: 1.5rem;">Bạn chưa có lịch sử thách đấu nào.</td></tr>`;
      return;
    }

    // Sort by latest
    const sortedHistory = [...myHistory].reverse();

    sortedHistory.forEach(c => {
      let statusBadge = '';
      switch(c.status) {
        case 'pending':
          statusBadge = '<span class="badge badge-pending">Chờ đối thủ</span>';
          break;
        case 'rejected':
          statusBadge = '<span class="badge badge-danger">Từ chối</span>';
          break;
        case 'active':
          statusBadge = '<span class="badge badge-secondary">Đang đấu</span>';
          break;
        case 'waiting-confirm':
          statusBadge = '<span class="badge badge-pending">Chờ xác nhận</span>';
          break;
        case 'completed':
          statusBadge = '<span class="badge badge-success">Đã tất toán</span>';
          break;
      }

      let resultText = '-';
      if (c.status === 'completed' && c.result) {
        const isWinner = c.result.winner === this.currentUser.username;
        const color = isWinner ? 'var(--secondary)' : 'var(--danger)';
        const text = isWinner ? 'Thắng Cược (+)' : 'Thua Cược (-)';
        resultText = `<strong style="color: ${color};">${text}</strong>`;
      } else if (c.status === 'rejected') {
        resultText = 'Đã hủy';
      }

      historyTbody.innerHTML += `
        <tr>
          <td><strong>${this.getPlayerFullname(c.challenger)}</strong></td>
          <td><strong>${this.getPlayerFullname(c.opponent)}</strong></td>
          <td><strong style="color: var(--secondary);">${this.formatMoney(c.betAmount)}</strong></td>
          <td>${this.formatDate(c.date)}</td>
          <td>${resultText}</td>
          <td>${statusBadge}</td>
        </tr>
      `;
    });
  }

  handleCreateChallenge(event) {
    event.preventDefault();
    if (!this.currentUser) return;

    const opponent = document.getElementById('challenge-opponent').value;
    const betAmount = parseInt(document.getElementById('challenge-bet-amount').value);
    const date = document.getElementById('challenge-date').value;
    const time = document.getElementById('challenge-time').value;

    if (!opponent) {
      this.showToast('Vui lòng chọn đối thủ thách đấu!', 'warning');
      return;
    }

    if (betAmount < 10000) {
      this.showToast('Số tiền cược tối thiểu là 10,000 VND!', 'warning');
      return;
    }

    // Check challenger balance
    const challengerUser = this.db.users.find(u => u.username === this.currentUser.username);
    if (challengerUser && challengerUser.role !== 'admin' && challengerUser.balance < betAmount) {
      this.showToast(`Bạn không đủ tiền ví để thách cược mức này (${this.formatMoney(challengerUser.balance)} / Cần ${this.formatMoney(betAmount)}).`, 'danger');
      return;
    }

    // Check opponent balance
    const oppUser = this.db.users.find(u => u.username === opponent);
    if (oppUser && oppUser.balance < betAmount) {
      this.showToast(`Đối thủ @${opponent} hiện không đủ số dư ví (${this.formatMoney(oppUser.balance)}) để chấp nhận mức cược này!`, 'danger');
      return;
    }

    // Create challenge
    const newChallenge = {
      id: 'ch_' + Date.now(),
      challenger: this.currentUser.username,
      opponent: opponent,
      betAmount: betAmount,
      date: date,
      time: time,
      status: 'pending',
      result: null
    };

    this.db.challenges.push(newChallenge);
    this.saveData();
    this.showToast('Đã gửi lời thách đấu thành công! Đang chờ đối thủ phản hồi.', 'success');

    // Reset Form
    document.getElementById('form-create-challenge').reset();
    this.renderChallenges();
  }

  acceptChallenge(challengeId) {
    if (!this.currentUser) return;

    const challenge = this.db.challenges.find(c => c.id === challengeId);
    if (!challenge || challenge.status !== 'pending') return;

    // Check balance again
    const challengerUser = this.db.users.find(u => u.username === challenge.challenger);
    const oppUser = this.db.users.find(u => u.username === challenge.opponent);

    if (challengerUser && challengerUser.balance < challenge.betAmount) {
      this.showToast('Thách đấu không hợp lệ! Người thách đấu hiện không đủ số dư.', 'danger');
      return;
    }

    if (oppUser && oppUser.balance < challenge.betAmount) {
      this.showToast(`Bạn không đủ số dư trong ví (${this.formatMoney(oppUser.balance)}) để chấp nhận lời thách đấu này.`, 'danger');
      return;
    }

    // Change status to active
    challenge.status = 'active';
    this.saveData();
    this.showToast('Đã chấp nhận lời thách đấu! Trận đấu cược hiện đã kích hoạt.', 'success');
    this.renderChallenges();
  }

  rejectChallenge(challengeId) {
    const challenge = this.db.challenges.find(c => c.id === challengeId);
    if (!challenge || challenge.status !== 'pending') return;

    challenge.status = 'rejected';
    this.saveData();
    this.showToast('Đã từ chối lời thách đấu.', 'info');
    this.renderChallenges();
  }

  submitChallengeResult(challengeId, oppUsername) {
    if (!this.currentUser) return;

    const challenge = this.db.challenges.find(c => c.id === challengeId);
    if (!challenge || challenge.status !== 'active') return;

    const selfScoreInput = document.getElementById(`score-self-${challengeId}`).value;
    const oppScoreInput = document.getElementById(`score-opp-${challengeId}`).value;

    if (selfScoreInput === '' || oppScoreInput === '') {
      this.showToast('Vui lòng nhập điểm số của cả hai bên!', 'warning');
      return;
    }

    const selfScore = parseInt(selfScoreInput);
    const oppScore = parseInt(oppScoreInput);

    if (selfScore === oppScore) {
      this.showToast('Pickleball không có tỷ số hòa! Vui lòng chọn bên thắng cuộc.', 'warning');
      return;
    }

    // Determine winner based on score
    const isSelfWinner = selfScore > oppScore;
    const winner = isSelfWinner ? this.currentUser.username : oppUsername;

    // Set result
    challenge.result = {
      winner: winner,
      scoreChallenger: challenge.challenger === this.currentUser.username ? selfScore : oppScore,
      scoreOpponent: challenge.opponent === this.currentUser.username ? selfScore : oppScore,
      submittedBy: this.currentUser.username
    };

    challenge.status = 'waiting-confirm';
    this.saveData();
    this.showToast('Đã gửi kết quả trận đấu! Chờ đối thủ bấm xác nhận để tất toán tiền.', 'info');
    this.renderChallenges();
  }

  confirmChallengeResult(challengeId, isConfirmed) {
    if (!this.currentUser) return;

    const challenge = this.db.challenges.find(c => c.id === challengeId);
    if (!challenge || challenge.status !== 'waiting-confirm') return;

    if (!isConfirmed) {
      // Disputed - Reset match to active
      challenge.status = 'active';
      challenge.result = null;
      this.saveData();
      this.showToast('Bạn đã khiếu nại kết quả! Trận đấu đã quay về trạng thái chưa có điểm để nhập lại.', 'warning');
      this.renderChallenges();
      return;
    }

    // CONFIRMED - Execute payouts
    const challengerUser = this.db.users.find(u => u.username === challenge.challenger);
    const oppUser = this.db.users.find(u => u.username === challenge.opponent);
    const bet = challenge.betAmount;

    if (challenge.result.winner === challenge.challenger) {
      // Challenger won, Opponent lost
      if (challengerUser) challengerUser.balance += bet;
      if (oppUser) oppUser.balance -= bet;
      
      // Log transactions
      this.db.transactions.push({
        id: 'tx_c_win_' + Date.now(),
        username: challenge.challenger,
        amount: bet,
        note: `Thắng cược thách đấu đối thủ @${challenge.opponent}`,
        timestamp: new Date().toLocaleString('vi-VN'),
        status: 'approved'
      });
      this.db.transactions.push({
        id: 'tx_c_loss_' + Date.now(),
        username: challenge.opponent,
        amount: -bet,
        note: `Thua cược thách đấu đối thủ @${challenge.challenger}`,
        timestamp: new Date().toLocaleString('vi-VN'),
        status: 'approved'
      });
    } else {
      // Opponent won, Challenger lost
      if (oppUser) oppUser.balance += bet;
      if (challengerUser) challengerUser.balance -= bet;

      // Log transactions
      this.db.transactions.push({
        id: 'tx_c_win_' + Date.now(),
        username: challenge.opponent,
        amount: bet,
        note: `Thắng cược thách đấu đối thủ @${challenge.challenger}`,
        timestamp: new Date().toLocaleString('vi-VN'),
        status: 'approved'
      });
      this.db.transactions.push({
        id: 'tx_c_loss_' + Date.now(),
        username: challenge.challenger,
        amount: -bet,
        note: `Thua cược thách đấu đối thủ @${challenge.opponent}`,
        timestamp: new Date().toLocaleString('vi-VN'),
        status: 'approved'
      });
    }

    // Sync session user
    if (this.currentUser.username === challenge.challenger && challengerUser) {
      this.currentUser.balance = challengerUser.balance;
    } else if (this.currentUser.username === challenge.opponent && oppUser) {
      this.currentUser.balance = oppUser.balance;
    }

    // Add match to standard history logs for both players
    const matchDate = challenge.date;
    const scoreChal = challenge.result.scoreChallenger;
    const scoreOpp = challenge.result.scoreOpponent;

    // Challenger match history log
    this.db.matches.push({
      id: 'match_c_' + challenge.id + '_1',
      player: challenge.challenger,
      type: 'solo',
      partner: '',
      opponent1: challenge.opponent,
      opponent2: '',
      scoreSelf: scoreChal,
      scoreOpp: scoreOpp,
      result: challenge.result.winner === challenge.challenger ? 'win' : 'loss',
      date: matchDate
    });

    // Opponent match history log
    this.db.matches.push({
      id: 'match_c_' + challenge.id + '_2',
      player: challenge.opponent,
      type: 'solo',
      partner: '',
      opponent1: challenge.challenger,
      opponent2: '',
      scoreSelf: scoreOpp,
      scoreOpp: scoreChal,
      result: challenge.result.winner === challenge.opponent ? 'win' : 'loss',
      date: matchDate
    });

    challenge.status = 'completed';
    this.saveData();
    this.updateHeaderUI();
    this.showToast('Xác nhận tỷ số và tất toán tiền cược thành công!', 'success');
    this.renderChallenges();
  }

  handleSaveQRKey(event) {
    event.preventDefault();
    if (!this.currentUser || this.currentUser.role !== 'admin') return;

    const newKey = document.getElementById('admin-qr-key').value.trim();
    if (!newKey) {
      this.showToast('Vui lòng nhập mã khóa bảo mật QR!', 'warning');
      return;
    }

    this.db.settings.courtQRKey = newKey;
    this.saveData();
    this.showToast('Đã tạo mã khóa check-in QR sân mới thành công!', 'success');
    this.renderAdmin();
  }



  // --- HELPERS ---
  getPlayerFullname(username) {
    const u = this.db.users.find(x => x.username === username);
    return u ? u.fullname : username;
  }

  formatMoney(number) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(number);
  }

  formatDate(dateStr) {
    if (!dateStr) return '';
    // YYYY-MM-DD to DD/MM/YYYY
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toast-message');
    const toastIcon = document.getElementById('toast-icon');

    // Remove old classes
    toast.className = 'show';
    
    let icon = '🔔';
    if (type === 'success') {
      toast.classList.add('toast-success');
      icon = '✅';
    } else if (type === 'danger') {
      toast.classList.add('toast-danger');
      icon = '❌';
    } else if (type === 'warning') {
      toast.classList.add('toast-warning');
      icon = '⚠️';
    }

    toastIcon.textContent = icon;
    toastMsg.textContent = message;

    // Clear previous timeout if exists
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }

    this.toastTimeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 4000);
  }

  setupEventListeners() {
    // Form submission default preventions are in HTML inline scripts, but we handle details here
  }
}

// Global App Initialization
let app;
document.addEventListener('DOMContentLoaded', () => {
  app = new PickHungHangApp();
});
