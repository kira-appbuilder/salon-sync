import React, { useState, useEffect } from 'react'
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom'
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { auth } from './lib/firebase'
import { configureRevenueCat, checkProAccess, getOfferings, purchasePackage } from './lib/revenuecat'
import Dashboard from './components/Dashboard'
import AppointmentManager from './components/AppointmentManager'
import ClientManager from './components/ClientManager'
import InventoryTracker from './components/InventoryTracker'
import PhotoGallery from './components/PhotoGallery'

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [language, setLanguage] = useState('ja')
  const [isPro, setIsPro] = useState(false)
  const [showPaywall, setShowPaywall] = useState(false)
  const [offerings, setOfferings] = useState(null)
  const [showFeedback, setShowFeedback] = useState(false)
  const [showError, setShowError] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const location = useLocation()

  const t = {
    ja: {
      title: 'SalonSync',
      subtitle: '美しさを、システムに。あなたのサロンの新しい形。',
      dashboard: 'ダッシュボード',
      appointments: '予約管理',
      clients: '顧客管理',
      inventory: '在庫管理',
      gallery: 'フォトギャラリー',
      upgrade: 'プロにアップグレード',
      proFeature: 'プロ機能',
      unlockFeature: 'この機能を解除するにはプロプランが必要です',
      monthly: '月額¥2,980',
      purchase: '購入する',
      cancel: 'キャンセル',
      feedback: 'フィードバック',
      error: 'エラーレポート',
      close: '閉じる'
    },
    en: {
      title: 'SalonSync',
      subtitle: 'Beauty meets system. Your salon, reimagined.',
      dashboard: 'Dashboard',
      appointments: 'Appointments',
      clients: 'Clients',
      inventory: 'Inventory',
      gallery: 'Gallery',
      upgrade: 'Upgrade to Pro',
      proFeature: 'Pro Feature',
      unlockFeature: 'Upgrade to Pro to unlock this feature',
      monthly: '¥2,980/month',
      purchase: 'Purchase',
      cancel: 'Cancel',
      feedback: 'Feedback',
      error: 'Error Report',
      close: 'Close'
    }
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setUser(user)
        try {
          // Configure RevenueCat with user ID
          await configureRevenueCat(user.uid)
          // Check Pro status
          const proStatus = await checkProAccess()
          setIsPro(proStatus)
        } catch (error) {
          console.error('Failed to configure RevenueCat or check pro status:', error)
          setErrorMessage('Failed to load subscription status')
          setShowError(true)
        }
      } else {
        // Sign in anonymously
        try {
          await signInAnonymously(auth)
        } catch (error) {
          setErrorMessage('Authentication failed')
          setShowError(true)
        }
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  const handleUpgrade = async () => {
    try {
      const offerings = await getOfferings()
      setOfferings(offerings)
      setShowPaywall(true)
    } catch (error) {
      setErrorMessage('Failed to load pricing')
      setShowError(true)
    }
  }

  const handlePurchase = async (pkg) => {
    try {
      const success = await purchasePackage(pkg)
      if (success) {
        setIsPro(true)
        setShowPaywall(false)
      }
    } catch (error) {
      setErrorMessage('Purchase failed')
      setShowError(true)
    }
  }

  const requiresPro = (component) => {
    if (isPro) return component
    return (
      <div className="pro-gate">
        <div className="pro-gate-content">
          <div className="pro-badge">{t[language].proFeature}</div>
          <h3>{t[language].unlockFeature}</h3>
          <button className="pill-button" onClick={handleUpgrade}>
            {t[language].upgrade}
          </button>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-content">
          <div className="loading-spinner"></div>
          <p>Loading SalonSync...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      {/* Background Glow Effects */}
      <div className="bg-glow bg-glow-top"></div>
      <div className="bg-glow bg-glow-bottom"></div>

      {/* Header */}
      <header className="app-header">
        <div className="header-content">
          <div className="brand">
            <h1 className="brand-title">{t[language].title}</h1>
            <p className="brand-subtitle">{t[language].subtitle}</p>
          </div>
          
          <div className="header-actions">
            <div className="lang-toggle">
              <button 
                className={`lang-btn ${language === 'ja' ? 'active' : ''}`}
                onClick={() => setLanguage('ja')}
              >
                JA
              </button>
              <button 
                className={`lang-btn ${language === 'en' ? 'active' : ''}`}
                onClick={() => setLanguage('en')}
              >
                EN
              </button>
            </div>
            
            {!isPro && (
              <button className="pill-button upgrade-btn" onClick={handleUpgrade}>
                {t[language].upgrade}
              </button>
            )}
            
            {isPro && (
              <div className="pro-badge active">PRO</div>
            )}
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="app-nav">
        <div className="nav-content">
          <Link to="/" className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}>
            {t[language].dashboard}
          </Link>
          <Link to="/appointments" className={`nav-link ${location.pathname === '/appointments' ? 'active' : ''}`}>
            {t[language].appointments}
          </Link>
          <Link to="/clients" className={`nav-link ${location.pathname === '/clients' ? 'active' : ''}`}>
            {t[language].clients}
          </Link>
          <Link to="/inventory" className={`nav-link ${location.pathname === '/inventory' ? 'active' : ''}`}>
            {t[language].inventory}
          </Link>
          <Link to="/gallery" className={`nav-link ${location.pathname === '/gallery' ? 'active' : ''}`}>
            {t[language].gallery}
          </Link>
        </div>
      </nav>

      {/* Main Content */}
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Dashboard language={language} isPro={isPro} />} />
          <Route path="/appointments" element={<AppointmentManager language={language} isPro={isPro} />} />
          <Route path="/clients" element={isPro ? <ClientManager language={language} /> : requiresPro(<ClientManager />)} />
          <Route path="/inventory" element={isPro ? <InventoryTracker language={language} /> : requiresPro(<InventoryTracker />)} />
          <Route path="/gallery" element={isPro ? <PhotoGallery language={language} /> : requiresPro(<PhotoGallery />)} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Paywall Modal */}
      {showPaywall && (
        <div className="modal-overlay" onClick={() => setShowPaywall(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{t[language].upgrade}</h3>
              <button className="close-btn" onClick={() => setShowPaywall(false)}>×</button>
            </div>
            <div className="modal-content">
              <div className="pricing-card">
                <div className="price">{t[language].monthly}</div>
                <ul className="features">
                  <li>Unlimited clients</li>
                  <li>Inventory tracking</li>
                  <li>SMS reminders</li>
                  <li>Photo galleries</li>
                  <li>Advanced analytics</li>
                </ul>
                {offerings && offerings.availablePackages && offerings.availablePackages.length > 0 && (
                  <button 
                    className="pill-button primary"
                    onClick={() => handlePurchase(offerings.availablePackages[0])}
                  >
                    {t[language].purchase}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Feedback Widget */}
      <div className="feedback-widget">
        <button 
          className="feedback-btn"
          onClick={() => setShowFeedback(true)}
        >
          💬
        </button>
      </div>

      {/* Error Reporter */}
      <div className="error-widget">
        <button 
          className="error-btn"
          onClick={() => setShowError(true)}
        >
          ⚠️
        </button>
      </div>

      {/* Feedback Modal */}
      {showFeedback && (
        <div className="modal-overlay" onClick={() => setShowFeedback(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{t[language].feedback}</h3>
              <button className="close-btn" onClick={() => setShowFeedback(false)}>×</button>
            </div>
            <div className="modal-content">
              <textarea placeholder="Your feedback..." className="feedback-textarea"></textarea>
              <button className="pill-button">Send Feedback</button>
            </div>
          </div>
        </div>
      )}

      {/* Error Modal */}
      {showError && (
        <div className="modal-overlay" onClick={() => setShowError(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{t[language].error}</h3>
              <button className="close-btn" onClick={() => setShowError(false)}>×</button>
            </div>
            <div className="modal-content">
              <p>{errorMessage}</p>
              <button className="pill-button" onClick={() => setShowError(false)}>
                {t[language].close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App