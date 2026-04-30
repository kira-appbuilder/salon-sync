import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, deleteDoc, doc, updateDoc, where } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { useAuthState } from 'react-firebase-hooks/auth';
import { db, storage, auth } from '../lib/firebase';
import { checkEntitlements } from '../lib/revenuecat';

const PhotoGallery = () => {
  const [user] = useAuthState(auth);
  const [photos, setPhotos] = useState([]);
  const [clients, setClients] = useState([]);
  const [selectedClient, setSelectedClient] = useState('');
  const [uploadingBefore, setUploadingBefore] = useState(false);
  const [uploadingAfter, setUploadingAfter] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [filter, setFilter] = useState('all');
  const [isPro, setIsPro] = useState(false);
  const [language, setLanguage] = useState('ja');
  const [consentModal, setConsentModal] = useState(false);
  const [currentClient, setCurrentClient] = useState(null);
  const [pendingUpload, setPendingUpload] = useState(null);

  const texts = {
    ja: {
      title: 'フォトギャラリー',
      subtitle: '美しさの軌跡。変化の記録。',
      beforeAfter: 'ビフォー・アフター',
      uploadBefore: 'ビフォー写真',
      uploadAfter: 'アフター写真',
      selectClient: 'お客様を選択',
      filter: 'フィルター',
      all: 'すべて',
      recent: '最新',
      consent: '撮影同意',
      consentTitle: '撮影・掲載同意書',
      consentText: 'お客様の施術前後の写真を撮影し、サービス向上およびポートフォリオとして使用することにご同意いただけますか？',
      agree: '同意する',
      decline: 'お断りする',
      consentGiven: '同意済み',
      noConsent: '同意なし',
      addNote: 'メモを追加',
      saveNote: '保存',
      delete: '削除',
      premium: 'プレミアム機能',
      upgradeMessage: '無制限のフォト保存にはプロプランが必要です',
      noPhotos: 'まだ写真がありません',
      uploadFirst: '最初の変化を記録しましょう',
    },
    en: {
      title: 'Photo Gallery',
      subtitle: 'Beauty journeys. Transformation records.',
      beforeAfter: 'Before & After',
      uploadBefore: 'Before Photo',
      uploadAfter: 'After Photo',
      selectClient: 'Select Client',
      filter: 'Filter',
      all: 'All',
      recent: 'Recent',
      consent: 'Photo Consent',
      consentTitle: 'Photo & Usage Consent',
      consentText: 'Do you consent to having before/after photos taken and used for service improvement and portfolio purposes?',
      agree: 'I Agree',
      decline: 'Decline',
      consentGiven: 'Consent Given',
      noConsent: 'No Consent',
      addNote: 'Add Note',
      saveNote: 'Save',
      delete: 'Delete',
      premium: 'Premium Feature',
      upgradeMessage: 'Pro plan required for unlimited photo storage',
      noPhotos: 'No photos yet',
      uploadFirst: "Let's record the first transformation",
    }
  };

  const t = texts[language];

  useEffect(() => {
    if (!user) return;

    checkEntitlements().then(setIsPro);

    // Load clients
    const clientsQuery = query(
      collection(db, 'clients'),
      where('userId', '==', user.uid),
      orderBy('name')
    );

    const unsubscribeClients = onSnapshot(clientsQuery, (snapshot) => {
      const clientsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setClients(clientsData);
    });

    // Load photos
    const photosQuery = query(
      collection(db, 'photos'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribePhotos = onSnapshot(photosQuery, (snapshot) => {
      const photosData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPhotos(photosData);
    });

    return () => {
      unsubscribeClients();
      unsubscribePhotos();
    };
  }, [user]);

  const handleFileUpload = async (file, type, clientId) => {
    if (!file || !clientId) return;

    const client = clients.find(c => c.id === clientId);
    if (!client) return;

    // Check consent
    if (!client.photoConsent) {
      setCurrentClient(client);
      setPendingUpload({ file, type, clientId });
      setConsentModal(true);
      return;
    }

    await uploadPhoto(file, type, clientId);
  };

  const uploadPhoto = async (file, type, clientId) => {
    try {
      if (type === 'before') setUploadingBefore(true);
      else setUploadingAfter(true);

      const timestamp = Date.now();
      const fileName = `${user.uid}/${clientId}/${type}_${timestamp}.${file.name.split('.').pop()}`;
      const storageRef = ref(storage, `photos/${fileName}`);

      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);

      await addDoc(collection(db, 'photos'), {
        userId: user.uid,
        clientId,
        clientName: clients.find(c => c.id === clientId)?.name || '',
        type,
        url: downloadURL,
        fileName,
        createdAt: new Date(),
        note: ''
      });
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      if (type === 'before') setUploadingBefore(false);
      else setUploadingAfter(false);
    }
  };

  const handleConsentResponse = async (granted) => {
    if (!currentClient) return;

    try {
      await updateDoc(doc(db, 'clients', currentClient.id), {
        photoConsent: granted,
        consentDate: new Date()
      });

      if (granted && pendingUpload) {
        await uploadPhoto(pendingUpload.file, pendingUpload.type, pendingUpload.clientId);
      }
    } catch (error) {
      console.error('Consent update failed:', error);
    } finally {
      setConsentModal(false);
      setCurrentClient(null);
      setPendingUpload(null);
    }
  };

  const updatePhotoNote = async (photoId, note) => {
    try {
      await updateDoc(doc(db, 'photos', photoId), { note });
    } catch (error) {
      console.error('Note update failed:', error);
    }
  };

  const deletePhoto = async (photo) => {
    if (!isPro) return;

    try {
      const storageRef = ref(storage, `photos/${photo.fileName}`);
      await deleteObject(storageRef);
      await deleteDoc(doc(db, 'photos', photo.id));
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  const filteredPhotos = photos.filter(photo => {
    if (selectedClient && photo.clientId !== selectedClient) return false;
    if (filter === 'recent') {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      return photo.createdAt.toDate() > weekAgo;
    }
    return true;
  });

  const groupedPhotos = filteredPhotos.reduce((acc, photo) => {
    const key = `${photo.clientId}_${Math.floor(photo.createdAt.toDate().getTime() / (1000 * 60 * 60 * 24))}`;
    if (!acc[key]) acc[key] = { before: null, after: null, client: photo.clientName, date: photo.createdAt };
    acc[key][photo.type] = photo;
    return acc;
  }, {});

  return (
    <div className="photo-gallery">
      {/* Background Glow */}
      <div className="glow-top" />
      <div className="glow-bottom" />

      {/* Header */}
      <div className="header">
        <div className="eyebrow">{t.beforeAfter}</div>
        <h1>{t.title}</h1>
        <p className="subtitle">{t.subtitle}</p>
        
        <button 
          className="language-toggle"
          onClick={() => setLanguage(language === 'ja' ? 'en' : 'ja')}
        >
          {language === 'ja' ? 'EN' : 'JA'}
        </button>
      </div>

      {/* Upload Section */}
      <div className="upload-section">
        <div className="client-selector">
          <select 
            value={selectedClient} 
            onChange={(e) => setSelectedClient(e.target.value)}
            className="client-select"
          >
            <option value="">{t.selectClient}</option>
            {clients.map(client => (
              <option key={client.id} value={client.id}>
                {client.name} {client.photoConsent ? '✓' : '⚠️'}
              </option>
            ))}
          </select>
        </div>

        <div className="upload-buttons">
          <label className={`upload-btn ${uploadingBefore ? 'uploading' : ''}`}>
            <input 
              type="file" 
              accept="image/*" 
              onChange={(e) => handleFileUpload(e.target.files[0], 'before', selectedClient)}
              disabled={!selectedClient || uploadingBefore}
            />
            {uploadingBefore ? '...' : t.uploadBefore}
          </label>

          <label className={`upload-btn ${uploadingAfter ? 'uploading' : ''}`}>
            <input 
              type="file" 
              accept="image/*" 
              onChange={(e) => handleFileUpload(e.target.files[0], 'after', selectedClient)}
              disabled={!selectedClient || uploadingAfter}
            />
            {uploadingAfter ? '...' : t.uploadAfter}
          </label>
        </div>
      </div>

      {/* Filter Section */}
      <div className="filter-section">
        <div className="filter-label">{t.filter}</div>
        <div className="filter-buttons">
          <button 
            className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            {t.all}
          </button>
          <button 
            className={`filter-btn ${filter === 'recent' ? 'active' : ''}`}
            onClick={() => setFilter('recent')}
          >
            {t.recent}
          </button>
        </div>
      </div>

      {/* Photos Grid */}
      <div className="photos-grid">
        {Object.keys(groupedPhotos).length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📸</div>
            <h3>{t.noPhotos}</h3>
            <p>{t.uploadFirst}</p>
          </div>
        ) : (
          Object.entries(groupedPhotos).map(([key, group]) => (
            <div key={key} className="photo-pair">
              <div className="photo-pair-header">
                <h3>{group.client}</h3>
                <div className="photo-date">
                  {group.date.toDate().toLocaleDateString(language === 'ja' ? 'ja-JP' : 'en-US')}
                </div>
              </div>
              
              <div className="photo-comparison">
                <div className="photo-container">
                  <div className="photo-label">Before</div>
                  {group.before ? (
                    <img 
                      src={group.before.url} 
                      alt="Before"
                      onClick={() => setSelectedPhoto(group.before)}
                      className="photo"
                    />
                  ) : (
                    <div className="photo-placeholder">No before photo</div>
                  )}
                </div>
                
                <div className="photo-divider" />
                
                <div className="photo-container">
                  <div className="photo-label">After</div>
                  {group.after ? (
                    <img 
                      src={group.after.url} 
                      alt="After"
                      onClick={() => setSelectedPhoto(group.after)}
                      className="photo"
                    />
                  ) : (
                    <div className="photo-placeholder">No after photo</div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Photo Modal */}
      {selectedPhoto && (
        <div className="photo-modal" onClick={() => setSelectedPhoto(null)}>
          <div className="photo-modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setSelectedPhoto(null)}>×</button>
            <img src={selectedPhoto.url} alt={selectedPhoto.type} />
            
            <div className="photo-details">
              <div className="photo-info">
                <span className="client-name">{selectedPhoto.clientName}</span>
                <span className="photo-type">{selectedPhoto.type}</span>
                <span className="photo-timestamp">
                  {selectedPhoto.createdAt.toDate().toLocaleString(language === 'ja' ? 'ja-JP' : 'en-US')}
                </span>
              </div>
              
              <textarea
                placeholder={t.addNote}
                value={selectedPhoto.note || ''}
                onChange={(e) => updatePhotoNote(selectedPhoto.id, e.target.value)}
                className="photo-note"
              />
              
              {isPro && (
                <button 
                  className="delete-photo-btn"
                  onClick={() => {
                    deletePhoto(selectedPhoto);
                    setSelectedPhoto(null);
                  }}
                >
                  {t.delete}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Consent Modal */}
      {consentModal && currentClient && (
        <div className="consent-modal">
          <div className="consent-modal-content">
            <h3>{t.consentTitle}</h3>
            <p className="client-name">{currentClient.name} 様</p>
            <p className="consent-text">{t.consentText}</p>
            
            <div className="consent-buttons">
              <button 
                className="consent-btn agree"
                onClick={() => handleConsentResponse(true)}
              >
                {t.agree}
              </button>
              <button 
                className="consent-btn decline"
                onClick={() => handleConsentResponse(false)}
              >
                {t.decline}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Premium Upgrade Notice */}
      {!isPro && photos.length >= 20 && (
        <div className="premium-notice">
          <div className="premium-icon">✨</div>
          <div>
            <div className="premium-title">{t.premium}</div>
            <div className="premium-message">{t.upgradeMessage}</div>
          </div>
        </div>
      )}

      <style jsx>{`
        .photo-gallery {
          position: relative;
          max-width: 640px;
          margin: 0 auto;
          padding: 48px 24px;
          background: #0b0b0f;
          min-height: 100vh;
          color: rgba(245, 240, 250, 0.92);
          overflow-x: hidden;
        }

        .glow-top {
          position: absolute;
          top: -120px;
          left: 50%;
          transform: translateX(-50%);
          width: 600px;
          height: 600px;
          background: radial-gradient(ellipse, rgba(240, 196, 212, 0.08) 0%, transparent 70%);
          pointer-events: none;
        }

        .glow-bottom {
          position: absolute;
          bottom: -120px;
          right: -200px;
          width: 400px;
          height: 400px;
          background: radial-gradient(ellipse, rgba(240, 122, 106, 0.06) 0%, transparent 70%);
          pointer-events: none;
        }

        .header {
          position: relative;
          text-align: center;
          margin-bottom: 48px;
          animation: fadeInUp 0.6s ease both;
        }

        .eyebrow {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.25em;
          color: #f07a6a;
          text-transform: uppercase;
          opacity: 0.7;
          margin-bottom: 16px;
        }

        .header h1 {
          font-family: 'Cormorant Garamond', serif;
          font-size: 48px;
          font-weight: 300;
          margin: 0 0 12px 0;
          letter-spacing: -0.02em;
          background: linear-gradient(135deg, rgba(245, 240, 250, 0.92), rgba(240, 196, 212, 0.8));
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .subtitle {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 16px;
          font-weight: 300;
          color: rgba(245, 240, 250, 0.45);
          margin: 0;
          font-style: italic;
        }

        .language-toggle {
          position: absolute;
          top: 0;
          right: 0;
          background: rgba(240, 196, 212, 0.1);
          border: 0.5px solid rgba(240, 196, 212, 0.35);
          border-radius: 40px;
          padding: 8px 16px;
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.15em;
          color: #f0c4d4;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.2s;
        }

        .language-toggle:hover {
          background: rgba(240, 196, 212, 0.18);
          border-color: rgba(240, 196, 212, 0.6);
          transform: translateY(-1px);
        }

        .upload-section {
          background: rgba(240, 122, 106, 0.04);
          border: 0.5px solid rgba(240, 122, 106, 0.18);
          border-radius: 16px;
          padding: 24px;
          margin-bottom: 32px;
          animation: fadeInUp 0.6s ease 0.15s both;
        }

        .client-selector {
          margin-bottom: 16px;
        }

        .client-select {
          width: 100%;
          background: rgba(245, 240, 250, 0.03);
          border: 0.5px solid rgba(240, 122, 106, 0.25);
          border-radius: 12px;
          padding: 12px 16px;
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 14px;
          color: rgba(245, 240, 250, 0.92);
          transition: all 0.3s;
        }

        .client-select:focus {
          outline: none;
          border-color: rgba(240, 122, 106, 0.45);
          background: rgba(240, 122, 106, 0.06);
        }

        .upload-buttons {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .upload-btn {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(240, 196, 212, 0.1);
          border: 0.5px solid rgba(240, 196, 212, 0.35);
          border-radius: 40px;
          padding: 12px 24px;
          font-family: 'Space Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.15em;
          color: #f0c4d4;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.2s;
          overflow: hidden;
        }

        .upload-btn input {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          opacity: 0;
          cursor: pointer;
        }

        .upload-btn:hover {
          background: rgba(240, 196, 212, 0.18);
          border-color: rgba(240, 196, 212, 0.6);
          transform: translateY(-1px);
        }

        .upload-btn.uploading {
          opacity: 0.5;
          pointer-events: none;
        }

        .filter-section {
          display: flex;
          align-items: center;
          gap: 16px;
          margin-bottom: 32px;
          animation: fadeInUp 0.6s ease 0.3s both;
        }

        .filter-label {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.25em;
          color: rgba(245, 240, 250, 0.45);
          text-transform: uppercase;
        }

        .filter-buttons {
          display: flex;
          gap: 8px;
        }

        .filter-btn {
          background: rgba(245, 240, 250, 0.03);
          border: 0.5px solid rgba(245, 240, 250, 0.15);
          border-radius: 40px;
          padding: 6px 16px;
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.15em;
          color: rgba(245, 240, 250, 0.45);
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.2s;
        }

        .filter-btn.active,
        .filter-btn:hover {
          background: rgba(240, 122, 106, 0.1);
          border-color: rgba(240, 122, 106, 0.35);
          color: #f07a6a;
        }

        .photos-grid {
          display: flex;
          flex-direction: column;
          gap: 32px;
          animation: fadeInUp 0.6s ease 0.45s both;
        }

        .empty-state {
          text-align: center;
          padding: 48px 24px;
          color: rgba(245, 240, 250, 0.45);
        }

        .empty-icon {
          font-size: 48px;
          margin-bottom: 16px;
          opacity: 0.3;
        }

        .photo-pair {
          position: relative;
          background: rgba(245, 240, 250, 0.03);
          border: 0.5px solid rgba(240, 122, 106, 0.18);
          border-radius: 16px;
          padding: 24px;
          overflow: hidden;
        }

        .photo-pair::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 2px;
          height: 100%;
          background: linear-gradient(to bottom, #f07a6a, #f0c4d4);
          opacity: 0.4;
        }

        .photo-pair-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }

        .photo-pair-header h3 {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 18px;
          font-weight: 400;
          margin: 0;
          color: rgba(245, 240, 250, 0.92);
        }

        .photo-date {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.15em;
          color: rgba(245, 240, 250, 0.45);
          text-transform: uppercase;
        }

        .photo-comparison {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          gap: 16px;
          align-items: center;
        }

        .photo-container {
          text-align: center;
        }

        .photo-label {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.15em;
          color: rgba(245, 240, 250, 0.45);
          text-transform: uppercase;
          margin-bottom: 8px;
        }

        .photo {
          width: 100%;
          max-width: 240px;
          height: 180px;
          object-fit: cover;
          border-radius: 12px;
          cursor: pointer;
          transition: transform 0.2s;
        }

        .photo:hover {
          transform: scale(1.02);
        }

        .photo-placeholder {
          width: 100%;
          max-width: 240px;
          height: 180px;
          background: rgba(245, 240, 250, 0.03);
          border: 0.5px dashed rgba(245, 240, 250, 0.15);
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          color: rgba(245, 240, 250, 0.2);
        }

        .photo-divider {
          width: 1px;
          height: 32px;
          background: linear-gradient(to bottom, transparent, rgba(240, 122, 106, 0.25), transparent);
        }

        .photo-modal {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.9);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 24px;
        }

        .photo-modal-content {
          position: relative;
          max-width: 90vw;
          max-height: 90vh;
          background: rgba(11, 11, 15, 0.95);
          border: 0.5px solid rgba(240, 122, 106, 0.25);
          border-radius: 16px;
          padding: 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
        }

        .close-btn {
          position: absolute;
          top: 12px;
          right: 12px;
          background: none;
          border: none;
          font-size: 24px;
          color: rgba(245, 240, 250, 0.45);
          cursor: pointer;
        }

        .photo-modal img {
          max-width: 100%;
          max-height: 60vh;
          border-radius: 12px;
        }

        .photo-details {
          width: 100%;
          max-width: 400px;
        }

        .photo-info {
          display: flex;
          gap: 12px;
          margin-bottom: 12px;
          flex-wrap: wrap;
        }

        .photo-info span {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.15em;
          color: rgba(245, 240, 250, 0.45);
          text-transform: uppercase;
        }

        .photo-note {
          width: 100%;
          min-height: 60px;
          background: rgba(245, 240, 250, 0.03);
          border: 0.5px solid rgba(240, 122, 106, 0.18);
          border-radius: 8px;
          padding: 12px;
          font-family: 'Zen Kaku Gothic New', sans-serif;
          color: rgba(245, 240, 250, 0.92);
          resize: vertical;
        }

        .photo-note:focus {
          outline: none;
          border-color: rgba(240, 122, 106, 0.45);
        }

        .delete-photo-btn {
          background: rgba(220, 38, 127, 0.1);
          border: 0.5px solid rgba(220, 38, 127, 0.35);
          border-radius: 8px;
          padding: 8px 16px;
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          color: #dc267f;
          cursor: pointer;
          margin-top: 12px;
        }

        .consent-modal {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.8);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1001;
          padding: 24px;
        }

        .consent-modal-content {
          background: rgba(11, 11, 15, 0.98);
          border: 0.5px solid rgba(240, 122, 106, 0.25);
          border-radius: 16px;
          padding: 32px;
          max-width: 400px;
          text-align: center;
        }

        .consent-modal-content h3 {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          margin: 0 0 16px 0;
          color: rgba(245, 240, 250, 0.92);
        }

        .client-name {
          font-weight: 500;
          color: #f0c4d4;
          margin-bottom: 16px;
          display: block;
        }

        .consent-text {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          line-height: 1.6;
          color: rgba(245, 240, 250, 0.7);
          margin-bottom: 24px;
        }

        .consent-buttons {
          display: flex;
          gap: 12px;
          justify-content: center;
        }

        .consent-btn {
          background: rgba(240, 196, 212, 0.1);
          border: 0.5px solid rgba(240, 196, 212, 0.35);
          border-radius: 40px;
          padding: 10px 24px;
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.2s;
        }

        .consent-btn.agree {
          color: #90EE90;
          border-color: rgba(144, 238, 144, 0.35);
          background: rgba(144, 238, 144, 0.1);
        }

        .consent-btn.decline {
          color: #dc267f;
          border-color: rgba(220, 38, 127, 0.35);
          background: rgba(220, 38, 127, 0.1);
        }

        .premium-notice {
          display: flex;
          align-items: center;
          gap: 16px;
          background: rgba(245, 197, 24, 0.04);
          border: 0.5px solid rgba(245, 197, 24, 0.18);
          border-radius: 16px;
          padding: 16px 24px;
          margin-top: 32px;
        }

        .premium-icon {
          font-size: 24px;
        }

        .premium-title {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.15em;
          color: #f5c518;
          text-transform: uppercase;
        }

        .premium-message {
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 14px;
          color: rgba(245, 240, 250, 0.7);
          margin-top: 4px;
        }

        @media (max-width: 768px) {
          .photo-gallery {
            padding: 32px 16px;
          }

          .header h1 {
            font-size: 36px;
          }

          .upload-buttons {
            grid-template-columns: 1fr;
          }

          .photo-comparison {
            grid-template-columns: 1fr;
            gap: 24px;
          }

          .photo-divider {
            width: 32px;
            height: 1px;
            background: linear-gradient(to right, transparent, rgba(240, 122, 106, 0.25), transparent);
            justify-self: center;
          }

          .filter-section {
            flex-direction: column;
            align-items: flex-start;
            gap: 12px;
          }
        }

        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default PhotoGallery;