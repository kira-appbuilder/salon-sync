import React, { useState, useEffect } from 'react';
import { auth, getDocuments, subscribeToCollection, COLLECTIONS } from '../lib/firebase';
import { checkProAccess } from '../lib/revenuecat';

const Dashboard = ({ language, onNavigate }) => {
  const [appointments, setAppointments] = useState([]);
  const [clients, setClients] = useState([]);
  const [revenue, setRevenue] = useState({ today: 0, week: 0, month: 0 });
  const [hasProAccess, setHasProAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const isJapanese = language === 'ja';

  const texts = {
    en: {
      title: 'SalonSync Dashboard',
      subtitle: 'Your beauty business at a glance',
      tagline: 'Beautiful appointments. Perfect service.',
      today: 'Today',
      thisWeek: 'This Week',
      thisMonth: 'This Month',
      appointments: 'Appointments',
      clients: 'Clients',
      revenue: 'Revenue',
      quickActions: 'Quick Actions',
      newAppointment: 'New Appointment',
      addClient: 'Add Client',
      manageInventory: 'Manage Inventory',
      viewPhotos: 'Photo Gallery',
      upgrade: 'Upgrade to Pro',
      proFeature: 'Pro Feature',
      yen: '¥',
      noData: 'No data available',
      loadingError: 'Failed to load dashboard data',
      retry: 'Retry'
    },
    ja: {
      title: 'SalonSync ダッシュボード',
      subtitle: 'あなたのビューティービジネスを一目で確認',
      tagline: '美しい予約。完璧なサービス。',
      today: '今日',
      thisWeek: '今週',
      thisMonth: '今月',
      appointments: '予約',
      clients: 'お客様',
      revenue: '売上',
      quickActions: 'クイックアクション',
      newAppointment: '新しい予約',
      addClient: 'お客様追加',
      manageInventory: '在庫管理',
      viewPhotos: 'フォトギャラリー',
      upgrade: 'プロにアップグレード',
      proFeature: 'プロ機能',
      yen: '￥',
      noData: 'データがありません',
      loadingError: 'ダッシュボードデータの読み込みに失敗しました',
      retry: '再試行'
    }
  };

  const t = texts[language];

  useEffect(() => {
    loadDashboardData();
    checkSubscriptionStatus();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Load appointments for today
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const todayAppointments = await getDocuments(COLLECTIONS.APPOINTMENTS, [
        // Add date filters when implementing Firestore queries
      ]);
      
      const allClients = await getDocuments(COLLECTIONS.CLIENTS);
      
      setAppointments(todayAppointments);
      setClients(allClients);
      
      // Calculate revenue (simplified)
      const todayRevenue = todayAppointments.reduce((sum, apt) => sum + (apt.price || 0), 0);
      setRevenue({ today: todayRevenue, week: todayRevenue * 5, month: todayRevenue * 20 });
      
    } catch (err) {
      console.error('Error loading dashboard data:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const checkSubscriptionStatus = async () => {
    const proAccess = await checkProAccess();
    setHasProAccess(proAccess);
  };

  const handleQuickAction = (action) => {
    if (['inventory', 'photos', 'analytics'].includes(action) && !hasProAccess) {
      onNavigate('upgrade');
      return;
    }
    onNavigate(action);
  };

  if (loading) {
    return (
      <div className="dashboard-container" style={{ minHeight: '100vh' }}>
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p className="loading-text">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-container">
        <div className="error-state">
          <p className="error-text">{t.loadingError}</p>
          <button className="retry-button" onClick={loadDashboardData}>
            {t.retry}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="dashboard-glow-top"></div>
      
      <div className="dashboard-container">
        {/* Header */}
        <header className="dashboard-header">
          <div className="header-content">
            <div className="title-section">
              <div className="eyebrow">SALON MANAGEMENT</div>
              <h1 className="main-title">
                <span className="title-main">{t.title.split(' ')[0]}</span>
                <span className="title-accent" style={{ fontStyle: 'italic' }}>{t.title.split(' ')[1]}</span>
              </h1>
              <p className="subtitle">{t.subtitle}</p>
              <div className="tagline-jp">{t.tagline}</div>
            </div>
            
            {!hasProAccess && (
              <div className="upgrade-prompt" onClick={() => onNavigate('upgrade')}>
                <div className="upgrade-badge">
                  <span className="upgrade-icon">✨</span>
                  <span className="upgrade-text">{t.upgrade}</span>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Stats Cards */}
        <section className="stats-section">
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-header">
                <div className="stat-label">{t.today}</div>
                <div className="stat-period">TODAY</div>
              </div>
              <div className="stat-content">
                <div className="stat-number">{appointments.length}</div>
                <div className="stat-description">{t.appointments}</div>
              </div>
              <div className="stat-revenue">
                {t.yen}{revenue.today.toLocaleString()}
              </div>
            </div>
            
            <div className="stat-card">
              <div className="stat-header">
                <div className="stat-label">{t.thisWeek}</div>
                <div className="stat-period">WEEK</div>
              </div>
              <div className="stat-content">
                <div className="stat-number">{clients.length}</div>
                <div className="stat-description">{t.clients}</div>
              </div>
              <div className="stat-revenue">
                {t.yen}{revenue.week.toLocaleString()}
              </div>
            </div>
            
            <div className="stat-card premium-stat">
              <div className="stat-header">
                <div className="stat-label">{t.thisMonth}</div>
                <div className="stat-period">MONTH</div>
                {!hasProAccess && <div className="pro-badge">{t.proFeature}</div>}
              </div>
              <div className="stat-content">
                <div className="stat-number">{hasProAccess ? '127' : '—'}</div>
                <div className="stat-description">{t.revenue}</div>
              </div>
              {hasProAccess && (
                <div className="stat-revenue">
                  {t.yen}{revenue.month.toLocaleString()}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Quick Actions */}
        <section className="actions-section">
          <div className="section-header">
            <div className="eyebrow">QUICK ACCESS</div>
            <h2 className="section-title">{t.quickActions}</h2>
          </div>
          
          <div className="actions-grid">
            <button className="action-card" onClick={() => handleQuickAction('appointments')}>
              <div className="action-icon">📅</div>
              <div className="action-label">{t.newAppointment}</div>
            </button>
            
            <button className="action-card" onClick={() => handleQuickAction('clients')}>
              <div className="action-icon">👥</div>
              <div className="action-label">{t.addClient}</div>
            </button>
            
            <button 
              className={`action-card ${!hasProAccess ? 'premium-action' : ''}`}
              onClick={() => handleQuickAction('inventory')}
            >
              <div className="action-icon">📦</div>
              <div className="action-label">{t.manageInventory}</div>
              {!hasProAccess && <div className="action-lock">🔒</div>}
            </button>
            
            <button 
              className={`action-card ${!hasProAccess ? 'premium-action' : ''}`}
              onClick={() => handleQuickAction('photos')}
            >
              <div className="action-icon">📸</div>
              <div className="action-label">{t.viewPhotos}</div>
              {!hasProAccess && <div className="action-lock">🔒</div>}
            </button>
          </div>
        </section>

        <div className="dashboard-divider"></div>
      </div>

      <style jsx>{`
        .dashboard-glow-top {
          position: absolute;
          top: -120px;
          left: 50%;
          transform: translateX(-50%);
          width: 600px;
          height: 600px;
          background: radial-gradient(ellipse, rgba(240, 122, 106, 0.08) 0%, transparent 70%);
          pointer-events: none;
        }

        .dashboard-container {
          max-width: 640px;
          margin: 0 auto;
          padding: 48px 24px;
          position: relative;
          z-index: 1;
          animation: fadeInUp 0.6s ease both;
        }

        .dashboard-header {
          margin-bottom: 48px;
          animation: fadeInUp 0.6s ease both;
        }

        .header-content {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 24px;
        }

        .title-section {
          flex: 1;
        }

        .eyebrow {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.25em;
          color: rgba(240, 122, 106, 0.7);
          text-transform: uppercase;
          margin-bottom: 12px;
        }

        .main-title {
          font-family: 'Cormorant Garamond', serif;
          font-size: 48px;
          font-weight: 300;
          letter-spacing: -0.02em;
          color: rgba(245, 240, 250, 0.92);
          margin-bottom: 16px;
          line-height: 1.1;
        }

        .title-accent {
          color: rgba(240, 122, 106, 0.8);
        }

        .subtitle {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 18px;
          font-weight: 300;
          color: rgba(245, 240, 250, 0.45);
          line-height: 1.7;
          margin-bottom: 8px;
        }

        .tagline-jp {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 14px;
          color: rgba(240, 122, 106, 0.6);
          font-weight: 300;
        }

        .upgrade-prompt {
          cursor: pointer;
          transition: transform 0.2s ease;
        }

        .upgrade-prompt:hover {
          transform: translateY(-1px);
        }

        .upgrade-badge {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 20px;
          background: rgba(240, 122, 106, 0.1);
          border: 0.5px solid rgba(240, 122, 106, 0.35);
          border-radius: 40px;
          font-family: 'Space Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.15em;
          color: rgba(240, 122, 106, 0.8);
          text-transform: uppercase;
        }

        .stats-section {
          margin-bottom: 48px;
          animation: fadeInUp 0.6s ease 0.15s both;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 16px;
        }

        .stat-card {
          position: relative;
          background: rgba(240, 122, 106, 0.04);
          border: 0.5px solid rgba(240, 122, 106, 0.18);
          border-radius: 16px;
          padding: 24px;
          overflow: hidden;
        }

        .stat-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 2px;
          height: 100%;
          background: linear-gradient(to bottom, rgba(240, 122, 106, 0.6), rgba(240, 196, 212, 0.4));
          opacity: 0.4;
        }

        .premium-stat {
          border-color: rgba(240, 196, 212, 0.25);
          background: rgba(240, 196, 212, 0.04);
        }

        .stat-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }

        .stat-label {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 12px;
          color: rgba(245, 240, 250, 0.45);
          font-weight: 300;
        }

        .stat-period {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.15em;
          color: rgba(240, 122, 106, 0.5);
          text-transform: uppercase;
        }

        .pro-badge {
          display: inline-flex;
          align-items: center;
          padding: 4px 10px;
          background: rgba(240, 196, 212, 0.06);
          border: 0.5px solid rgba(240, 196, 212, 0.15);
          border-radius: 20px;
          font-family: 'Space Mono', monospace;
          font-size: 9px;
          color: rgba(240, 196, 212, 0.6);
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }

        .stat-content {
          margin-bottom: 16px;
        }

        .stat-number {
          font-family: 'Cormorant Garamond', serif;
          font-size: 32px;
          font-weight: 300;
          color: rgba(245, 240, 250, 0.92);
          line-height: 1;
          margin-bottom: 8px;
        }

        .stat-description {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 14px;
          color: rgba(245, 240, 250, 0.45);
          font-weight: 300;
        }

        .stat-revenue {
          font-family: 'Space Mono', monospace;
          font-size: 12px;
          color: rgba(240, 122, 106, 0.7);
          letter-spacing: 0.05em;
        }

        .actions-section {
          animation: fadeInUp 0.6s ease 0.3s both;
        }

        .section-header {
          margin-bottom: 24px;
        }

        .section-title {
          font-family: 'Cormorant Garamond', serif;
          font-size: 24px;
          font-weight: 300;
          color: rgba(245, 240, 250, 0.92);
          margin-bottom: 8px;
        }

        .actions-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
          gap: 16px;
        }

        .action-card {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          padding: 24px 16px;
          background: rgba(240, 122, 106, 0.04);
          border: 0.5px solid rgba(240, 122, 106, 0.18);
          border-radius: 16px;
          cursor: pointer;
          transition: all 0.2s ease;
          color: rgba(245, 240, 250, 0.92);
        }

        .action-card:hover {
          background: rgba(240, 122, 106, 0.06);
          border-color: rgba(240, 122, 106, 0.35);
          transform: translateY(-1px);
        }

        .action-card:active {
          transform: scale(0.98);
        }

        .premium-action {
          border-color: rgba(240, 196, 212, 0.25);
          background: rgba(240, 196, 212, 0.04);
        }

        .premium-action:hover {
          background: rgba(240, 196, 212, 0.06);
          border-color: rgba(240, 196, 212, 0.35);
        }

        .action-icon {
          font-size: 24px;
          opacity: 0.8;
        }

        .action-label {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 13px;
          font-weight: 400;
          text-align: center;
          line-height: 1.4;
        }

        .action-lock {
          position: absolute;
          top: 8px;
          right: 8px;
          font-size: 12px;
          opacity: 0.5;
        }

        .dashboard-divider {
          width: 1px;
          height: 32px;
          background: linear-gradient(to bottom, transparent, rgba(240, 122, 106, 0.25), transparent);
          margin: 48px auto 0;
        }

        .loading-spinner {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 60vh;
        }

        .spinner {
          width: 32px;
          height: 32px;
          border: 2px solid rgba(240, 122, 106, 0.1);
          border-top: 2px solid rgba(240, 122, 106, 0.6);
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .loading-text {
          margin-top: 16px;
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 14px;
          color: rgba(245, 240, 250, 0.45);
        }

        .error-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 60vh;
          text-align: center;
        }

        .error-text {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 16px;
          color: rgba(245, 240, 250, 0.45);
          margin-bottom: 24px;
        }

        .retry-button {
          padding: 12px 24px;
          background: rgba(240, 122, 106, 0.1);
          border: 0.5px solid rgba(240, 122, 106, 0.35);
          border-radius: 40px;
          font-family: 'Space Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.15em;
          color: rgba(240, 122, 106, 0.8);
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .retry-button:hover {
          background: rgba(240, 122, 106, 0.18);
          border-color: rgba(240, 122, 106, 0.6);
          transform: translateY(-1px);
        }

        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        @media (max-width: 640px) {
          .dashboard-container {
            padding: 32px 16px;
          }
          
          .header-content {
            flex-direction: column;
            gap: 16px;
          }
          
          .main-title {
            font-size: 36px;
          }
          
          .stats-grid {
            grid-template-columns: 1fr;
          }
          
          .actions-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
      `}</style>
    </>
  );
};

export default Dashboard;