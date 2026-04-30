import React, { useState, useEffect } from 'react';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, orderBy, where } from 'firebase/firestore';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db } from '../lib/firebase';
import { checkEntitlements } from '../lib/revenuecat';

const AppointmentManager = () => {
  const [user] = useAuthState(auth);
  const [appointments, setAppointments] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPro, setIsPro] = useState(false);
  const [language, setLanguage] = useState('ja');
  const [newAppointment, setNewAppointment] = useState({
    clientName: '',
    clientPhone: '',
    service: '',
    time: '',
    notes: '',
    price: ''
  });

  const services = {
    ja: {
      'classic-lash': 'クラシックラッシュ - ¥8,000',
      'volume-lash': 'ボリュームラッシュ - ¥12,000',
      'mega-volume': 'メガボリューム - ¥15,000',
      'lash-lift': 'ラッシュリフト - ¥6,000',
      'eyebrow': '眉毛整え - ¥4,000'
    },
    en: {
      'classic-lash': 'Classic Lash - ¥8,000',
      'volume-lash': 'Volume Lash - ¥12,000',
      'mega-volume': 'Mega Volume - ¥15,000',
      'lash-lift': 'Lash Lift - ¥6,000',
      'eyebrow': 'Eyebrow Shaping - ¥4,000'
    }
  };

  const text = {
    ja: {
      title: '予約管理',
      subtitle: '美しい瞬間への第一歩',
      todaysAppointments: '本日のご予約',
      addAppointment: '新規予約',
      clientName: 'お客様名',
      clientPhone: '電話番号',
      service: 'サービス',
      time: '時間',
      notes: 'メモ',
      price: '料金',
      save: '保存',
      cancel: 'キャンセル',
      delete: '削除',
      smsReminder: 'SMS自動リマインダー',
      premiumFeature: 'プロ機能',
      upgradeForSms: 'SMS機能を使用するにはプロプランにアップグレードしてください'
    },
    en: {
      title: 'Appointment Manager',
      subtitle: 'Your gateway to beautiful moments',
      todaysAppointments: "Today's Appointments",
      addAppointment: 'Add Appointment',
      clientName: 'Client Name',
      clientPhone: 'Phone Number',
      service: 'Service',
      time: 'Time',
      notes: 'Notes',
      price: 'Price',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      smsReminder: 'Auto SMS Reminder',
      premiumFeature: 'Pro Feature',
      upgradeForSms: 'Upgrade to Pro to use SMS features'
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
      collection(db, 'appointments'),
      where('userId', '==', user.uid),
      where('date', '==', selectedDate),
      orderBy('time')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const appointmentData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setAppointments(appointmentData);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user, selectedDate]);

  const handleAddAppointment = async (e) => {
    e.preventDefault();
    if (!user) return;

    try {
      await addDoc(collection(db, 'appointments'), {
        ...newAppointment,
        userId: user.uid,
        date: selectedDate,
        createdAt: new Date().toISOString(),
        smsEnabled: isPro
      });

      setNewAppointment({
        clientName: '',
        clientPhone: '',
        service: '',
        time: '',
        notes: '',
        price: ''
      });
      setShowAddForm(false);
    } catch (error) {
      console.error('Error adding appointment:', error);
    }
  };

  const handleDeleteAppointment = async (id) => {
    try {
      await deleteDoc(doc(db, 'appointments', id));
    } catch (error) {
      console.error('Error deleting appointment:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="appointment-loading">
        <div className="loading-text">{text[language].title}...</div>
      </div>
    );
  }

  return (
    <div className="appointment-manager">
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
      <header className="appointment-header">
        <div className="header-meta">appointment manager</div>
        <h1 className="header-title">{text[language].title}</h1>
        <p className="header-subtitle">{text[language].subtitle}</p>
      </header>

      {/* Date selector */}
      <div className="date-selector">
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="date-input"
        />
        <div className="appointment-count">
          {appointments.length} appointments
        </div>
      </div>

      {/* Add appointment button */}
      <div className="add-appointment-section">
        <button
          className="pill-button primary"
          onClick={() => setShowAddForm(true)}
        >
          + {text[language].addAppointment}
        </button>
      </div>

      {/* Add appointment form */}
      {showAddForm && (
        <div className="appointment-form">
          <div className="form-header">
            <div className="eyebrow">{text[language].addAppointment}</div>
          </div>
          
          <form onSubmit={handleAddAppointment}>
            <div className="form-grid">
              <input
                type="text"
                placeholder={text[language].clientName}
                value={newAppointment.clientName}
                onChange={(e) => setNewAppointment({...newAppointment, clientName: e.target.value})}
                required
              />
              <input
                type="tel"
                placeholder={text[language].clientPhone}
                value={newAppointment.clientPhone}
                onChange={(e) => setNewAppointment({...newAppointment, clientPhone: e.target.value})}
                required
              />
              <select
                value={newAppointment.service}
                onChange={(e) => setNewAppointment({...newAppointment, service: e.target.value})}
                required
              >
                <option value="">{text[language].service}</option>
                {Object.entries(services[language]).map(([key, value]) => (
                  <option key={key} value={key}>{value}</option>
                ))}
              </select>
              <input
                type="time"
                value={newAppointment.time}
                onChange={(e) => setNewAppointment({...newAppointment, time: e.target.value})}
                required
              />
              <input
                type="number"
                placeholder={text[language].price + " (¥)"}
                value={newAppointment.price}
                onChange={(e) => setNewAppointment({...newAppointment, price: e.target.value})}
              />
              <textarea
                placeholder={text[language].notes}
                value={newAppointment.notes}
                onChange={(e) => setNewAppointment({...newAppointment, notes: e.target.value})}
                rows={2}
              />
            </div>

            {/* SMS reminder section */}
            <div className="sms-section">
              <div className="sms-header">
                <span>{text[language].smsReminder}</span>
                {!isPro && <span className="pro-badge">{text[language].premiumFeature}</span>}
              </div>
              {!isPro && (
                <div className="pro-notice">
                  {text[language].upgradeForSms}
                </div>
              )}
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

      {/* Appointments list */}
      <div className="appointments-section">
        <div className="section-header">
          <div className="eyebrow">{text[language].todaysAppointments}</div>
        </div>

        {appointments.length === 0 ? (
          <div className="empty-state">
            <div className="empty-message">
              {language === 'ja' ? 'まだ予約がありません' : 'No appointments yet'}
            </div>
          </div>
        ) : (
          <div className="appointments-list">
            {appointments.map((appointment, index) => (
              <div 
                key={appointment.id} 
                className="appointment-card"
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                <div className="appointment-time">
                  {appointment.time}
                </div>
                <div className="appointment-content">
                  <div className="client-name">{appointment.clientName}</div>
                  <div className="service-name">
                    {services[language][appointment.service] || appointment.service}
                  </div>
                  {appointment.notes && (
                    <div className="appointment-notes">{appointment.notes}</div>
                  )}
                  <div className="appointment-meta">
                    <span className="phone">{appointment.clientPhone}</span>
                    {appointment.price && (
                      <span className="price">¥{appointment.price}</span>
                    )}
                    {appointment.smsEnabled && (
                      <span className="sms-badge">SMS</span>
                    )}
                  </div>
                </div>
                <button
                  className="delete-button"
                  onClick={() => handleDeleteAppointment(appointment.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <style jsx>{`
        .appointment-manager {
          min-height: 100vh;
          background: #0b0b0f;
          color: rgba(245, 240, 250, 0.92);
          position: relative;
          padding: 48px 24px;
          max-width: 640px;
          margin: 0 auto;
        }

        .bg-glow-top {
          position: absolute;
          top: -120px;
          left: 50%;
          transform: translateX(-50%);
          width: 600px;
          height: 600px;
          background: radial-gradient(ellipse, rgba(240, 196, 212, 0.08) 0%, transparent 70%);
          pointer-events: none;
        }

        .bg-glow-bottom {
          position: absolute;
          bottom: -120px;
          right: -100px;
          width: 400px;
          height: 400px;
          background: radial-gradient(ellipse, rgba(201, 168, 224, 0.06) 0%, transparent 70%);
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
          background: rgba(240, 196, 212, 0.06);
          border: 0.5px solid rgba(240, 196, 212, 0.15);
          border-radius: 40px;
          color: rgba(240, 196, 212, 0.5);
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.1em;
          cursor: pointer;
          transition: all 0.2s;
        }

        .language-toggle button:hover,
        .language-toggle button.active {
          background: rgba(240, 196, 212, 0.12);
          border-color: rgba(240, 196, 212, 0.35);
          color: rgba(240, 196, 212, 0.8);
        }

        .appointment-loading {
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

        .appointment-header {
          text-align: center;
          margin-bottom: 48px;
          animation: fadeInUp 0.6s ease both;
        }

        .header-meta {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.25em;
          text-transform: uppercase;
          color: rgba(240, 196, 212, 0.5);
          margin-bottom: 12px;
        }

        .header-title {
          font-family: 'Cormorant Garamond', serif;
          font-size: 48px;
          font-weight: 300;
          letter-spacing: -0.02em;
          margin: 0 0 16px 0;
          background: linear-gradient(135deg, rgba(245, 240, 250, 0.92), rgba(240, 196, 212, 0.8));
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

        .date-selector {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 32px;
          padding: 16px 24px;
          background: rgba(240, 196, 212, 0.04);
          border: 0.5px solid rgba(240, 196, 212, 0.18);
          border-radius: 16px;
          animation: fadeInUp 0.6s ease 0.15s both;
        }

        .date-input {
          background: rgba(245, 240, 250, 0.03);
          border: 0.5px solid rgba(240, 196, 212, 0.25);
          border-radius: 8px;
          padding: 12px 16px;
          color: rgba(245, 240, 250, 0.92);
          font-family: 'Zen Kaku Gothic New', sans-serif;
          transition: border-color 0.3s;
        }

        .date-input:focus {
          outline: none;
          border-color: rgba(240, 196, 212, 0.45);
        }

        .appointment-count {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: rgba(240, 196, 212, 0.5);
        }

        .add-appointment-section {
          text-align: center;
          margin-bottom: 32px;
          animation: fadeInUp 0.6s ease 0.3s both;
        }

        .pill-button {
          background: rgba(240, 196, 212, 0.1);
          border: 0.5px solid rgba(240, 196, 212, 0.35);
          border-radius: 40px;
          padding: 12px 32px;
          font-family: 'Space Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.15em;
          color: rgba(240, 196, 212, 0.8);
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.2s;
        }

        .pill-button:hover {
          background: rgba(240, 196, 212, 0.18);
          border-color: rgba(240, 196, 212, 0.6);
          transform: translateY(-1px);
        }

        .pill-button:active {
          transform: translateY(0) scale(0.98);
        }

        .pill-button.primary {
          background: rgba(240, 196, 212, 0.15);
          color: rgba(240, 196, 212, 0.9);
        }

        .pill-button.secondary {
          background: rgba(245, 240, 250, 0.03);
          border-color: rgba(245, 240, 250, 0.2);
          color: rgba(245, 240, 250, 0.45);
        }

        .appointment-form {
          background: rgba(240, 196, 212, 0.04);
          border: 0.5px solid rgba(240, 196, 212, 0.18);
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
          color: rgba(240, 196, 212, 0.5);
          text-transform: uppercase;
        }

        .form-grid {
          display: grid;
          gap: 16px;
          margin-bottom: 24px;
        }

        .form-grid input,
        .form-grid select,
        .form-grid textarea {
          background: rgba(245, 240, 250, 0.03);
          border: 0.5px solid rgba(240, 196, 212, 0.25);
          border-radius: 12px;
          padding: 16px;
          color: rgba(245, 240, 250, 0.92);
          font-family: 'Zen Kaku Gothic New', sans-serif;
          font-size: 15px;
          transition: border-color 0.3s, background 0.3s;
        }

        .form-grid input:focus,
        .form-grid select:focus,
        .form-grid textarea:focus {
          outline: none;
          border-color: rgba(240, 196, 212, 0.45);
          background: rgba(240, 196, 212, 0.06);
        }

        .form-grid input::placeholder,
        .form-grid textarea::placeholder {
          color: rgba(245, 240, 250, 0.2);
        }

        .sms-section {
          margin-bottom: 24px;
          padding: 16px;
          background: rgba(201, 168, 224, 0.04);
          border: 0.5px solid rgba(201, 168, 224, 0.15);
          border-radius: 12px;
        }

        .sms-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 8px;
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

        .pro-notice {
          font-size: 13px;
          color: rgba(245, 240, 250, 0.45);
          font-style: italic;
        }

        .form-actions {
          display: flex;
          gap: 16px;
          justify-content: flex-end;
        }

        .appointments-section {
          animation: fadeInUp 0.6s ease 0.45s both;
        }

        .section-header {
          margin-bottom: 24px;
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

        .appointments-list {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .appointment-card {
          position: relative;
          display: flex;
          align-items: flex-start;
          gap: 20px;
          padding: 24px;
          background: rgba(240, 196, 212, 0.04);
          border: 0.5px solid rgba(240, 196, 212, 0.18);
          border-radius: 16px;
          overflow: hidden;
          animation: fadeIn 0.4s ease both;
          transition: background 0.3s;
        }

        .appointment-card:hover {
          background: rgba(240, 196, 212, 0.06);
        }

        .appointment-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 2px;
          height: 100%;
          background: linear-gradient(to bottom, #f0c4d4, #c9a8e0);
          opacity: 0.4;
        }

        .appointment-time {
          font-family: 'Space Mono', monospace;
          font-size: 14px;
          letter-spacing: 0.1em;
          color: rgba(240, 196, 212, 0.8);
          font-weight: 500;
          min-width: 60px;
        }

        .appointment-content {
          flex: 1;
        }

        .client-name {
          font-size: 18px;
          font-weight: 400;
          margin-bottom: 4px;
          color: rgba(245, 240, 250, 0.92);
        }

        .service-name {
          font-size: 14px;
          color: rgba(245, 240, 250, 0.45);
          margin-bottom: 8px;
        }

        .appointment-notes {
          font-size: 13px;
          color: rgba(245, 240, 250, 0.45);
          font-style: italic;
          margin-bottom: 8px;
        }

        .appointment-meta {
          display: flex;
          align-items: center;
          gap: 16px;
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.1em;
          color: rgba(245, 240, 250, 0.2);
        }

        .price {
          color: rgba(240, 196, 212, 0.6);
        }

        .sms-badge {
          padding: 2px 8px;
          background: rgba(201, 168, 224, 0.1);
          border: 0.5px solid rgba(201, 168, 224, 0.25);
          border-radius: 40px;
          color: rgba(201, 168, 224, 0.6);
          text-transform: uppercase;
        }

        .delete-button {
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

        .delete-button:hover {
          background: rgba(240, 100, 100, 0.1);
          border-color: rgba(240, 100, 100, 0.3);
          color: rgba(240, 100, 100, 0.6);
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
          .appointment-manager {
            padding: 24px 16px;
          }

          .header-title {
            font-size: 36px;
          }

          .date-selector {
            flex-direction: column;
            gap: 12px;
            text-align: center;
          }

          .form-actions {
            flex-direction: column;
          }

          .appointment-card {
            flex-direction: column;
            gap: 12px;
          }

          .appointment-time {
            min-width: auto;
          }
        }
      `}</style>
    </div>
  );
};

export default AppointmentManager;