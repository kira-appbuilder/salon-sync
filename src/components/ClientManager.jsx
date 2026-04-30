import React, { useState, useEffect } from 'react';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, orderBy, where } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db, storage } from '../lib/firebase';
import { checkEntitlements } from '../lib/revenuecat';

const ClientManager = () => {
  const [user] = useAuthState(auth);
  const [clients, setClients] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPro, setIsPro] = useState(false);
  const [language, setLanguage] = useState('ja');
  const [newClient, setNewClient] = useState({
    name: '',
    phone: '',
    email: '',
    preferences: '',
    allergies: '',
    notes: ''
  });

  const text = {
    ja: {
      title: 'クライアント管理',
      subtitle: 'お客様との美しい関係を築く',
      searchPlaceholder: 'クライアント検索...',
      addClient: '新規クライアント',
      name: 'お名前',
      phone: '電話番号',
      email: 'メールアドレス',
      preferences: '施術の好み',
      allergies: 'アレルギー情報',
      notes: 'メモ',
      save: '保存',
      cancel: 'キャンセル',
      delete: '削除',
      serviceHistory: '施術履歴',
      photoGallery: 'ビフォー・アフター',
      premiumFeature: 'プロ機能',
      upgradeForPhotos: '写真機能を使用するにはプロプランにアップグレードしてください',
      totalClients: '総クライアント数',
      viewProfile: 'プロフィール表示',
      lastVisit: '最終来店',
      totalVisits: '来店回数'
    },
    en: {
      title: 'Client Manager',
      subtitle: 'Building beautiful relationships with your clients',
      searchPlaceholder: 'Search clients...',
      addClient: 'Add Client',
      name: 'Name',
      phone: 'Phone Number',
      email: 'Email Address',
      preferences: 'Service Preferences',
      allergies: 'Allergy Information',
      notes: 'Notes',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      serviceHistory: 'Service History',
      photoGallery: 'Before & After',
      premiumFeature: 'Pro Feature',
      upgradeForPhotos: 'Upgrade to Pro to use photo features',
      totalClients: 'Total Clients',
      viewProfile: 'View Profile',
      lastVisit: 'Last Visit',
      totalVisits: 'Total Visits'
    }
  };

  useEffect(() => {
    const checkProStatus = async () => {
      if (user) {
        const proStatus = await checkEntitlements();
        setIsPro(proStatus);
      }
    };
    checkProStatus();
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'clients'),
      where('userId', '==', user.uid),
      orderBy('name')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const clientData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setClients(clientData);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const filteredClients = clients.filter(client => 
    client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.phone.includes(searchTerm)
  );

  const handleAddClient = async (e) => {
    e.preventDefault();
    if (!user) return;

    try {
      await addDoc(collection(db, 'clients'), {
        ...newClient,
        userId: user.uid,
        createdAt: new Date().toISOString(),
        totalVisits: 0,
        lastVisit: null,
        photos: []
      });

      setNewClient({
        name: '',
        phone: '',
        email: '',
        preferences: '',
        allergies: '',
        notes: ''
      });
      setShowAddForm(false);
    } catch (error) {
      console.error('Error adding client:', error);
    }
  };

  const handleDeleteClient = async (id) => {
    try {
      await deleteDoc(doc(db, 'clients', id));
    } catch (error) {
      console.error('Error deleting client:', error);
    }
  };

  const handlePhotoUpload = async (clientId, file) => {
    if (!isPro) {
      alert(text[language].upgradeForPhotos);
      return;
    }

    try {
      const storageRef = ref(storage, `client-photos/${user.uid}/${clientId}/${Date.now()}_${file.name}`);
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);
      
      // Update client with new photo
      const client = clients.find(c => c.id === clientId);
      const updatedPhotos = [...(client.photos || []), {
        url: downloadURL,
        uploadedAt: new Date().toISOString(),
        type: 'before' // or 'after'
      }];
      
      await updateDoc(doc(db, 'clients', clientId), {
        photos: updatedPhotos
      });
    } catch (error) {
      console.error('Error uploading photo:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="client-loading">
        <div className="loading-text">{text[language].title}...</div>
      </div>
    );
  }

  return (
    <div className="client-manager">
      {/* Background glow */}
      <div className="bg-glow-top"></div>
      <div className="bg-glow-bottom"></div>

      {/* Language toggle */}
      <div className="language-toggle">
        <button 
          className={language === 'ja' ? 'active' : ''}
          onClick={() => setLanguage('ja')}
        >
          日本語
        </button>
        <button 
          className={language === 'en' ? 'active' : ''}
          onClick={() => setLanguage('en')}
        >
          EN
        </button>
      </div>

      {/* Header */}
      <header className="client-header">
        <div className="header-meta">client management</div>
        <h1 className="header-title">{text[language].title}</h1>
        <p className="header-subtitle">{text[language].subtitle}</p>
      </header>

      {/* Stats */}
      <div className="client-stats">
        <div className="stat-item">
          <div className="stat-number">{clients.length}</div>
          <div className="stat-label">{text[language].totalClients}</div>
        </div>
        {!isPro && clients.length >= 50 && (
          <div className="limit-notice">
            <span className="pro-badge">{text[language].premiumFeature}</span>
            {language === 'ja' ? '無制限クライアント管理にはプロプランが必要です' : 'Unlimited clients require Pro plan'}
          </div>
        )}
      </div>

      {/* Search and Add */}
      <div className="search-section">
        <div className="search-container">
          <input
            type="text"
            placeholder={text[language].searchPlaceholder}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
        <button
          className="pill-button primary"
          onClick={() => setShowAddForm(true)}
          disabled={!isPro && clients.length >= 50}
        >
          + {text[language].addClient}
        </button>
      </div>

      {/* Add client form */}
      {showAddForm && (
        <div className="client-form">
          <div className="form-header">
            <div className="eyebrow">{text[language].addClient}</div>
          </div>
          
          <form onSubmit={handleAddClient}>
            <div className="form-grid">
              <input
                type="text"
                placeholder={text[language].name}
                value={newClient.name}
                onChange={(e) => setNewClient({...newClient, name: e.target.value})}
                required
              />
              <input
                type="tel"
                placeholder={text[language].phone}
                value={newClient.phone}
                onChange={(e) => setNewClient({...newClient, phone: e.target.value})}
                required
              />
              <input
                type="email"
                placeholder={text[language].email}
                value={newClient.email}
                onChange={(e) => setNewClient({...newClient, email: e.target.value})}
              />
              <textarea
                placeholder={text[language].preferences}
                value={newClient.preferences}
                onChange={(e) => setNewClient({...newClient, preferences: e.target.value})}
                rows={2}
              />
              <textarea
                placeholder={text[language].allergies}
                value={newClient.allergies}
                onChange={(e) => setNewClient({...newClient, allergies: e.target.value})}
                rows={2}
              />
              <textarea
                placeholder={text[language].notes}
                value={newClient.notes}
                onChange={(e) => setNewClient({...newClient, notes: e.target.value})}
                rows={3}
              />
            </div>

            <div className="form-actions">
              <button type="submit" className="pill-button primary">
                {text[language].save}
              </button>
              <button 
                type="button" 
                className="pill-button secondary"
                onClick={() => setShowAddForm(false)}
              >
                {text[language].cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Clients list */}
      <div className="clients-section">
        {filteredClients.length === 0 ? (
          <div className="empty-state">
            <div className="empty-message">
              {searchTerm ? 
                (language === 'ja' ? '検索結果がありません' : 'No clients found') :
                (language === 'ja' ? 'まだクライアントがいません' : 'No clients yet')
              }
            </div>
          </div>
        ) : (
          <div className="clients-grid">
            {filteredClients.map((client, index) => (
              <div 
                key={client.id} 
                className="client-card"
                style={{ animationDelay: `${index * 0.1}s` }}
                onClick={() => setSelectedClient(client)}
              >
                <div className="client-header">
                  <div className="client-name">{client.name}</div>
                  <div className="client-actions">
                    <button
                      className="action-button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteClient(client.id);
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>
                
                <div className="client-info">
                  <div className="info-item">
                    <span className="info-label">{text[language].phone}:</span>
                    <span className="info-value">{client.phone}</span>
                  </div>
                  {client.email && (
                    <div className="info-item">
                      <span className="info-label">Email:</span>
                      <span className="info-value">{client.email}</span>
                    </div>
                  )}
                </div>

                <div className="client-stats-mini">
                  <div className="mini-stat">
                    <span className="stat-value">{client.totalVisits || 0}</span>
                    <span className="stat-name">{text[language].totalVisits}</span>
                  </div>
                  {client.lastVisit && (
                    <div className="mini-stat">
                      <span className="stat-value">{new Date(client.lastVisit).toLocaleDateString()}</span>
                      <span className="stat-name">{text[language].lastVisit}</span>
                    </div>
                  )}
                </div>

                {(client.preferences || client.allergies) && (
                  <div className="client-notes">
                    {client.preferences && (
                      <div className="note-item">
                        <span className="note-label">{text[language].preferences}:</span>
                        <span className="note-text">{client.preferences}</span>
                      </div>
                    )}
                    {client.allergies && (
                      <div className="note-item allergies">
                        <span className="note-label">{text[language].allergies}:</span>
                        <span className="note-text">{client.allergies}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="client-features">
                  {isPro && (
                    <>
                      <div className="feature-badge">
                        📸 {text[language].photoGallery}
                      </div>
                      <div className="feature-badge">
                        📊 {text[language].serviceHistory}
                      </div>
                    </>
                  )}
                  {!isPro && (
                    <div className="feature-badge locked">
                      🔒 {text[language].premiumFeature}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Client detail modal */}
      {selectedClient && (
        <div className="client-modal-overlay" onClick={() => setSelectedClient(null)}>
          <div className="client-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{selectedClient.name}</h3>
              <button 
                className="close-button"
                onClick={() => setSelectedClient(null)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-content">
              <div className="client-details">
                <div className="detail-row">
                  <span className="detail-label">{text[language].phone}:</span>
                  <span>{selectedClient.phone}</span>
                </div>
                {selectedClient.email && (
                  <div className="detail-row">
                    <span className="detail-label">Email:</span>
                    <span>{selectedClient.email}</span>
                  </div>
                )}
              </div>

              {isPro ? (
                <div className="photo-section">
                  <div className="section-title">{text[language].photoGallery}</div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files[0]) {
                        handlePhotoUpload(selectedClient.id, e.target.files[0]);
                      }
                    }}
                    className="photo-input"
                  />
                  <div className="photos-grid">
                    {selectedClient.photos?.map((photo, index) => (
                      <img
                        key={index}
                        src={photo.url}
                        alt={`Client photo ${index + 1}`}
                        className="client-photo"
                      />
                    )) || <div className="no-photos">{language === 'ja' ? '写真がまだありません' : 'No photos yet'}</div>}
                  </div>
                </div>
              ) : (
                <div className="locked-section">
                  <div className="lock-icon">🔒</div>
                  <div className="lock-message">{text[language].upgradeForPhotos}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .client-manager {
          min-height: 100vh;
          background: #0b0b0f;
          color: rgba(245, 240, 250, 0.92);
          position: relative;
          padding: 48px 24px;
          max-width: 840px;
          margin: 0 auto;
        }

        .bg-glow-top {
          position: absolute;
          top: -120px;
          left: 50%;
          transform: translateX(-50%);
          width: 600px;
          height: 600px;
          background: radial-gradient(ellipse, rgba(201, 168, 224, 0.08) 0%, transparent 70%);
          pointer-events: none;
        }

        .bg-glow-bottom {
          position: absolute;
          bottom: -120px;
          right: -100px;
          width: 400px;
          height: 400px;
          background: radial-gradient(ellipse, rgba(240, 196, 212, 0.06) 0%, transparent 70%);
          pointer-events: none;
        }

        .language-toggle {
          position: absolute;
          top: 24px;
          right: 24px;
          display: flex;
          gap: 8px;
          z-index: 10;
        }

        .language-toggle button {
          padding: 6px 14px;
          background: rgba(201, 168, 224, 0.06);
          border: 0.5px solid rgba(201, 168, 224, 0.15);
          border-radius: 40px;
          color: rgba(201, 168, 224, 0.5);
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.1em;
          cursor: pointer;
          transition: all 0.2s;
        }

        .language-toggle button:hover,
        .language-toggle button.active {
          background: rgba(201, 168, 224, 0.12);
          border-color: rgba(201, 168, 224, 0.35);
          color: rgba(201, 168, 224, 0.8);
        }

        .client-loading {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          background: #0b0b0f;
        }

        .loading-text {
          color: rgba(245, 240, 250, 0.45);
          font-family: 'Cormorant Garamond', serif;
          font-size: 24px;
          font-weight: 300;
        }

        .client-header {
          text-align: center;
          margin-bottom: 48px;
          animation: fadeInUp 0.6s ease both;
        }

        .header-meta {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.25em;
          text-transform: uppercase;
          color: rgba(201, 168, 224, 0.5);
          margin-bottom: 12px;
        }

        .header-title {
          font-family: 'Cormorant Garamond', serif;
          font-size: 48px;
          font-weight: 300;
          letter-spacing: -0.02em;
          margin: 0 0 16px 0;
          background: linear-gradient(135deg, rgba(245, 240, 250, 0.92), rgba(201, 168, 224, 0.8));
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .header-subtitle {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 18px;
          font-weight: 300;
          color: rgba(245, 240, 250, 0.45);
          font-style: italic;
        }

        .client-stats {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 32px;
          margin-bottom: 32px;
          padding: 24px;
          background: rgba(201, 168, 224, 0.04);
          border: 0.5px solid rgba(201, 168, 224, 0.18);
          border-radius: 16px;
          animation: fadeInUp 0.6s ease 0.15s both;
        }

        .stat-item {
          text-align: center;
        }

        .stat-number {
          font-family: 'Space Mono', monospace;
          font-size: 32px;
          color: rgba(201, 168, 224, 0.8);
          margin-bottom: 4px;
        }

        .stat-label {
          font-size: 12px;
          color: rgba(245, 240, 250, 0.45);
          text-transform: uppercase;
          letter-spacing: 0.1em;
        }

        .limit-notice {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          color: rgba(245, 240, 250, 0.45);
          text-align: center;
        }

        .pro-badge {
          padding: 4px 10px;
          background: rgba(201, 168, 224, 0.1);
          border: 0.5px solid rgba(201, 168, 224, 0.25);
          border-radius: 40px;
          font-family: 'Space Mono', monospace;
          font-size: 9px;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: rgba(201, 168, 224, 0.6);
        }

        .search-section {
          display: flex;
          gap: 16px;
          margin-bottom: 32px;
          align-items: center;
          animation: fadeInUp 0.6s ease 0.3s both;
        }

        .search-container {
          flex: 1;
        }

        .search-input {
          width: 100%;
          background: rgba(245, 240, 250, 0.03);
          border: 0.5px solid rgba(201, 168, 224, 0.25);
          border-radius: 12px;
          padding: 16px;
          color: rgba(245, 240, 250, 0.92);
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 15px;
          transition: border-color 0.3s, background 0.3s;
        }

        .search-input:focus {
          outline: none;
          border-color: rgba(201, 168, 224, 0.45);
          background: rgba(201, 168, 224, 0.06);
        }

        .search-input::placeholder {
          color: rgba(245, 240, 250, 0.2);
        }

        .pill-button {
          background: rgba(201, 168, 224, 0.1);
          border: 0.5px solid rgba(201, 168, 224, 0.35);
          border-radius: 40px;
          padding: 12px 32px;
          font-family: 'Space Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.15em;
          color: rgba(201, 168, 224, 0.8);
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
        }

        .pill-button:hover:not(:disabled) {
          background: rgba(201, 168, 224, 0.18);
          border-color: rgba(201, 168, 224, 0.6);
          transform: translateY(-1px);
        }

        .pill-button:active {
          transform: translateY(0) scale(0.98);
        }

        .pill-button:disabled {
          opacity: 0.3;
          cursor: not-allowed;
        }

        .pill-button.primary {
          background: rgba(201, 168, 224, 0.15);
          color: rgba(201, 168, 224, 0.9);
        }

        .pill-button.secondary {
          background: rgba(245, 240, 250, 0.03);
          border-color: rgba(245, 240, 250, 0.2);
          color: rgba(245, 240, 250, 0.45);
        }

        .client-form {
          background: rgba(201, 168, 224, 0.04);
          border: 0.5px solid rgba(201, 168, 224, 0.18);
          border-radius: 16px;
          padding: 32px;
          margin-bottom: 32px;
          animation: fadeIn 0.4s ease;
        }

        .form-header {
          margin-bottom: 24px;
        }

        .eyebrow {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.25em;
          color: rgba(201, 168, 224, 0.5);
          text-transform: uppercase;
        }

        .form-grid {
          display: grid;
          gap: 16px;
          margin-bottom: 24px;
        }

        .form-grid input,
        .form-grid textarea {
          background: rgba(245, 240, 250, 0.03);
          border: 0.5px solid rgba(201, 168, 224, 0.25);
          border-radius: 12px;
          padding: 16px;
          color: rgba(245, 240, 250, 0.92);
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 15px;
          transition: border-color 0.3s, background 0.3s;
        }

        .form-grid input:focus,
        .form-grid textarea:focus {
          outline: none;
          border-color: rgba(201, 168, 224, 0.45);
          background: rgba(201, 168, 224, 0.06);
        }

        .form-grid input::placeholder,
        .form-grid textarea::placeholder {
          color: rgba(245, 240, 250, 0.2);
        }

        .form-actions {
          display: flex;
          gap: 16px;
          justify-content: flex-end;
        }

        .clients-section {
          animation: fadeInUp 0.6s ease 0.45s both;
        }

        .empty-state {
          text-align: center;
          padding: 48px 24px;
          color: rgba(245, 240, 250, 0.2);
        }

        .empty-message {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 16px;
          font-style: italic;
        }

        .clients-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 24px;
        }

        .client-card {
          position: relative;
          padding: 24px;
          background: rgba(201, 168, 224, 0.04);
          border: 0.5px solid rgba(201, 168, 224, 0.18);
          border-radius: 16px;
          overflow: hidden;
          cursor: pointer;
          animation: fadeIn 0.4s ease both;
          transition: all 0.3s;
        }

        .client-card:hover {
          background: rgba(201, 168, 224, 0.06);
          transform: translateY(-2px);
        }

        .client-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 2px;
          height: 100%;
          background: linear-gradient(to bottom, #c9a8e0, #f0c4d4);
          opacity: 0.4;
        }

        .client-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 16px;
        }

        .client-name {
          font-size: 20px;
          font-weight: 400;
          color: rgba(245, 240, 250, 0.92);
        }

        .client-actions {
          display: flex;
          gap: 8px;
        }

        .action-button {
          background: rgba(245, 240, 250, 0.03);
          border: 0.5px solid rgba(245, 240, 250, 0.1);
          border-radius: 50%;
          width: 28px;
          height: 28px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: rgba(245, 240, 250, 0.2);
          cursor: pointer;
          transition: all 0.2s;
          font-size: 16px;
        }

        .action-button:hover {
          background: rgba(240, 100, 100, 0.1);
          border-color: rgba(240, 100, 100, 0.3);
          color: rgba(240, 100, 100, 0.6);
        }

        .client-info {
          margin-bottom: 16px;
        }

        .info-item {
          display: flex;
          gap: 8px;
          margin-bottom: 4px;
          font-size: 13px;
        }

        .info-label {
          color: rgba(245, 240, 250, 0.45);
          min-width: 60px;
        }

        .info-value {
          color: rgba(245, 240, 250, 0.72);
        }

        .client-stats-mini {
          display: flex;
          gap: 24px;
          margin-bottom: 16px;
        }

        .mini-stat {
          text-align: center;
        }

        .stat-value {
          display: block;
          font-family: 'Space Mono', monospace;
          font-size: 16px;
          color: rgba(201, 168, 224, 0.8);
        }

        .stat-name {
          font-size: 10px;
          color: rgba(245, 240, 250, 0.2);
          text-transform: uppercase;
          letter-spacing: 0.1em;
        }

        .client-notes {
          margin-bottom: 16px;
        }

        .note-item {
          margin-bottom: 8px;
          font-size: 12px;
        }

        .note-item.allergies {
          padding: 8px;
          background: rgba(240, 100, 100, 0.05);
          border: 0.5px solid rgba(240, 100, 100, 0.15);
          border-radius: 8px;
        }

        .note-label {
          display: block;
          color: rgba(245, 240, 250, 0.45);
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          margin-bottom: 2px;
        }

        .note-text {
          color: rgba(245, 240, 250, 0.72);
          line-height: 1.4;
        }

        .client-features {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .feature-badge {
          padding: 4px 12px;
          background: rgba(201, 168, 224, 0.08);
          border: 0.5px solid rgba(201, 168, 224, 0.2);
          border-radius: 40px;
          font-size: 10px;
          color: rgba(201, 168, 224, 0.6);
        }

        .feature-badge.locked {
          background: rgba(245, 240, 250, 0.03);
          border-color: rgba(245, 240, 250, 0.1);
          color: rgba(245, 240, 250, 0.2);
        }

        .client-modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(11, 11, 15, 0.8);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 24px;
        }

        .client-modal {
          background: #0b0b0f;
          border: 0.5px solid rgba(201, 168, 224, 0.25);
          border-radius: 16px;
          padding: 32px;
          max-width: 600px;
          width: 100%;
          max-height: 80vh;
          overflow-y: auto;
        }

        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
        }

        .modal-header h3 {
          font-family: 'Cormorant Garamond', serif;
          font-size: 28px;
          font-weight: 300;
          margin: 0;
          color: rgba(245, 240, 250, 0.92);
        }

        .close-button {
          background: rgba(245, 240, 250, 0.03);
          border: 0.5px solid rgba(245, 240, 250, 0.1);
          border-radius: 50%;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: rgba(245, 240, 250, 0.2);
          cursor: pointer;
          transition: all 0.2s;
          font-size: 18px;
        }

        .close-button:hover {
          background: rgba(245, 240, 250, 0.06);
          color: rgba(245, 240, 250, 0.45);
        }

        .modal-content {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .client-details {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .detail-row {
          display: flex;
          gap: 16px;
          align-items: center;
        }

        .detail-label {
          font-size: 12px;
          color: rgba(245, 240, 250, 0.45);
          min-width: 80px;
          text-transform: uppercase;
          letter-spacing: 0.1em;
        }

        .photo-section {
          border-top: 0.5px solid rgba(201, 168, 224, 0.15);
          padding-top: 24px;
        }

        .section-title {
          font-size: 16px;
          margin-bottom: 16px;
          color: rgba(245, 240, 250, 0.72);
        }

        .photo-input {
          margin-bottom: 16px;
        }

        .photos-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
          gap: 12px;
        }

        .client-photo {
          width: 100%;
          height: 120px;
          object-fit: cover;
          border-radius: 8px;
          border: 0.5px solid rgba(201, 168, 224, 0.15);
        }

        .no-photos {
          color: rgba(245, 240, 250, 0.2);
          font-style: italic;
          text-align: center;
          padding: 48px 24px;
        }

        .locked-section {
          text-align: center;
          padding: 48px 24px;
          border-top: 0.5px solid rgba(245, 240, 250, 0.1);
        }

        .lock-icon {
          font-size: 32px;
          margin-bottom: 16px;
        }

        .lock-message {
          color: rgba(245, 240, 250, 0.45);
          font-style: italic;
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

        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (max-width: 768px) {
          .client-manager {
            padding: 24px 16px;
          }

          .header-title {
            font-size: 36px;
          }

          .client-stats {
            flex-direction: column;
            gap: 16px;
          }

          .search-section {
            flex-direction: column;
            gap: 16px;
          }

          .clients-grid {
            grid-template-columns: 1fr;
          }

          .form-actions {
            flex-direction: column;
          }

          .client-modal {
            padding: 24px;
            margin: 16px;
          }
        }
      `}</style>
    </div>
  );
};

export default ClientManager;