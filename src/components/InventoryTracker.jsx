import React, { useState, useEffect } from 'react';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, orderBy, where } from 'firebase/firestore';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db } from '../lib/firebase';
import { checkEntitlements } from '../lib/revenuecat';

const InventoryTracker = () => {
  const [user] = useAuthState(auth);
  const [inventory, setInventory] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPro, setIsPro] = useState(false);
  const [language, setLanguage] = useState('ja');
  const [newItem, setNewItem] = useState({
    name: '',
    brand: '',
    category: '',
    currentStock: 0,
    minStock: 0,
    maxStock: 0,
    unit: '',
    costPerUnit: 0,
    supplier: '',
    notes: ''
  });

  const categories = {
    ja: {
      'lashes': 'まつげエクステンション',
      'adhesives': 'グルー・接着剤',
      'tools': 'ツール・器具',
      'aftercare': 'アフターケア用品',
      'cleaning': 'クリーニング用品',
      'other': 'その他'
    },
    en: {
      'lashes': 'Eyelash Extensions',
      'adhesives': 'Adhesives & Glue',
      'tools': 'Tools & Equipment',
      'aftercare': 'Aftercare Products',
      'cleaning': 'Cleaning Supplies',
      'other': 'Other'
    }
  };

  const units = {
    ja: {
      'pieces': '個',
      'sets': 'セット',
      'ml': 'ml',
      'g': 'g',
      'bottles': 'ボトル',
      'packs': 'パック'
    },
    en: {
      'pieces': 'pieces',
      'sets': 'sets',
      'ml': 'ml',
      'g': 'g',
      'bottles': 'bottles',
      'packs': 'packs'
    }
  };

  const text = {
    ja: {
      title: '在庫管理',
      subtitle: '美しさを支える、確かな備え',
      addItem: '商品追加',
      itemName: '商品名',
      brand: 'ブランド',
      category: 'カテゴリー',
      currentStock: '現在庫数',
      minStock: '最小在庫数',
      maxStock: '最大在庫数',
      unit: '単位',
      costPerUnit: '単価',
      supplier: '仕入先',
      notes: 'メモ',
      save: '保存',
      cancel: 'キャンセル',
      delete: '削除',
      lowStock: '在庫少',
      outOfStock: '在庫切れ',
      inStock: '在庫あり',
      totalItems: '総商品数',
      lowStockItems: '在庫少商品',
      totalValue: '総在庫価値',
      premiumFeature: 'プロ機能',
      upgradeForAlerts: 'アラート機能を使用するにはプロプランにアップグレードしてください',
      stockAlerts: '在庫アラート',
      supplierIntegration: '仕入先連携',
      updateStock: '在庫更新',
      addStock: '入庫',
      removeStock: '出庫',
      stockHistory: '在庫履歴'
    },
    en: {
      title: 'Inventory Tracker',
      subtitle: 'Reliable preparation supporting beauty',
      addItem: 'Add Item',
      itemName: 'Item Name',
      brand: 'Brand',
      category: 'Category',
      currentStock: 'Current Stock',
      minStock: 'Min Stock',
      maxStock: 'Max Stock',
      unit: 'Unit',
      costPerUnit: 'Cost per Unit',
      supplier: 'Supplier',
      notes: 'Notes',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      lowStock: 'Low Stock',
      outOfStock: 'Out of Stock',
      inStock: 'In Stock',
      totalItems: 'Total Items',
      lowStockItems: 'Low Stock Items',
      totalValue: 'Total Stock Value',
      premiumFeature: 'Pro Feature',
      upgradeForAlerts: 'Upgrade to Pro to use alert features',
      stockAlerts: 'Stock Alerts',
      supplierIntegration: 'Supplier Integration',
      updateStock: 'Update Stock',
      addStock: 'Add Stock',
      removeStock: 'Remove Stock',
      stockHistory: 'Stock History'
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
      collection(db, 'inventory'),
      where('userId', '==', user.uid),
      orderBy('name')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const inventoryData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setInventory(inventoryData);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const getStockStatus = (item) => {
    if (item.currentStock === 0) return 'out';
    if (item.currentStock <= item.minStock) return 'low';
    return 'in';
  };

  const getLowStockCount = () => {
    return inventory.filter(item => getStockStatus(item) !== 'in').length;
  };

  const getTotalValue = () => {
    return inventory.reduce((total, item) => {
      return total + (item.currentStock * item.costPerUnit);
    }, 0);
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!user) return;

    try {
      await addDoc(collection(db, 'inventory'), {
        ...newItem,
        userId: user.uid,
        createdAt: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
        stockHistory: []
      });

      setNewItem({
        name: '',
        brand: '',
        category: '',
        currentStock: 0,
        minStock: 0,
        maxStock: 0,
        unit: '',
        costPerUnit: 0,
        supplier: '',
        notes: ''
      });
      setShowAddForm(false);
    } catch (error) {
      console.error('Error adding item:', error);
    }
  };

  const handleDeleteItem = async (id) => {
    try {
      await deleteDoc(doc(db, 'inventory', id));
    } catch (error) {
      console.error('Error deleting item:', error);
    }
  };

  const handleStockUpdate = async (itemId, newStock, type) => {
    if (!isPro) {
      alert(text[language].upgradeForAlerts);
      return;
    }

    try {
      const item = inventory.find(i => i.id === itemId);
      const stockChange = {
        type,
        amount: type === 'add' ? newStock - item.currentStock : item.currentStock - newStock,
        timestamp: new Date().toISOString(),
        previousStock: item.currentStock
      };

      await updateDoc(doc(db, 'inventory', itemId), {
        currentStock: newStock,
        lastUpdated: new Date().toISOString(),
        stockHistory: [...(item.stockHistory || []), stockChange]
      });
    } catch (error) {
      console.error('Error updating stock:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="inventory-loading">
        <div className="loading-text">{text[language].title}...</div>
      </div>
    );
  }

  return (
    <div className="inventory-tracker">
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
      <header className="inventory-header">
        <div className="header-meta">inventory management</div>
        <h1 className="header-title">{text[language].title}</h1>
        <p className="header-subtitle">{text[language].subtitle}</p>
      </header>

      {/* Stats dashboard */}
      <div className="inventory-stats">
        <div className="stat-card">
          <div className="stat-number">{inventory.length}</div>
          <div className="stat-label">{text[language].totalItems}</div>
        </div>
        <div className="stat-card warning">
          <div className="stat-number">{getLowStockCount()}</div>
          <div className="stat-label">{text[language].lowStockItems}</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">¥{getTotalValue().toLocaleString()}</div>
          <div className="stat-label">{text[language].totalValue}</div>
        </div>
      </div>

      {/* Add item button */}
      <div className="add-item-section">
        <button
          className="pill-button primary"
          onClick={() => setShowAddForm(true)}
        >
          + {text[language].addItem}
        </button>
      </div>

      {/* Pro features notice */}
      {!isPro && (
        <div className="pro-features-notice">
          <div className="pro-header">
            <span className="pro-badge">{text[language].premiumFeature}</span>
            <div className="pro-title">{text[language].stockAlerts} & {text[language].supplierIntegration}</div>
          </div>
          <div className="pro-description">
            {text[language].upgradeForAlerts}
          </div>
        </div>
      )}

      {/* Add item form */}
      {showAddForm && (
        <div className="inventory-form">
          <div className="form-header">
            <div className="eyebrow">{text[language].addItem}</div>
          </div>
          
          <form onSubmit={handleAddItem}>
            <div className="form-grid">
              <input
                type="text"
                placeholder={text[language].itemName}
                value={newItem.name}
                onChange={(e) => setNewItem({...newItem, name: e.target.value})}
                required
              />
              <input
                type="text"
                placeholder={text[language].brand}
                value={newItem.brand}
                onChange={(e) => setNewItem({...newItem, brand: e.target.value})}
              />
              <select
                value={newItem.category}
                onChange={(e) => setNewItem({...newItem, category: e.target.value})}
                required
              >
                <option value="">{text[language].category}</option>
                {Object.entries(categories[language]).map(([key, value]) => (
                  <option key={key} value={key}>{value}</option>
                ))}
              </select>
              <div className="stock-inputs">
                <input
                  type="number"
                  placeholder={text[language].currentStock}
                  value={newItem.currentStock}
                  onChange={(e) => setNewItem({...newItem, currentStock: parseInt(e.target.value) || 0})}
                  min="0"
                />
                <input
                  type="number"
                  placeholder={text[language].minStock}
                  value={newItem.minStock}
                  onChange={(e) => setNewItem({...newItem, minStock: parseInt(e.target.value) || 0})}
                  min="0"
                />
                <input
                  type="number"
                  placeholder={text[language].maxStock}
                  value={newItem.maxStock}
                  onChange={(e) => setNewItem({...newItem, maxStock: parseInt(e.target.value) || 0})}
                  min="0"
                />
              </div>
              <div className="unit-cost-row">
                <select
                  value={newItem.unit}
                  onChange={(e) => setNewItem({...newItem, unit: e.target.value})}
                  required
                >
                  <option value="">{text[language].unit}</option>
                  {Object.entries(units[language]).map(([key, value]) => (
                    <option key={key} value={key}>{value}</option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder={text[language].costPerUnit + " (¥)"}
                  value={newItem.costPerUnit}
                  onChange={(e) => setNewItem({...newItem, costPerUnit: parseFloat(e.target.value) || 0})}
                  min="0"
                  step="0.01"
                />
              </div>
              <input
                type="text"
                placeholder={text[language].supplier}
                value={newItem.supplier}
                onChange={(e) => setNewItem({...newItem, supplier: e.target.value})}
              />
              <textarea
                placeholder={text[language].notes}
                value={newItem.notes}
                onChange={(e) => setNewItem({...newItem, notes: e.target.value})}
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

      {/* Inventory list */}
      <div className="inventory-section">
        {inventory.length === 0 ? (
          <div className="empty-state">
            <div className="empty-message">
              {language === 'ja' ? 'まだ在庫商品がありません' : 'No inventory items yet'}
            </div>
          </div>
        ) : (
          <div className="inventory-grid">
            {inventory.map((item, index) => {
              const status = getStockStatus(item);
              return (
                <div 
                  key={item.id} 
                  className={`inventory-card status-${status}`}
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  <div className="card-header">
                    <div className="item-info">
                      <div className="item-name">{item.name}</div>
                      {item.brand && <div className="item-brand">{item.brand}</div>}
                    </div>
                    <div className="card-actions">
                      <div className={`status-badge status-${status}`}>
                        {status === 'out' && text[language].outOfStock}
                        {status === 'low' && text[language].lowStock}
                        {status === 'in' && text[language].inStock}
                      </div>
                      <button
                        className="delete-button"
                        onClick={() => handleDeleteItem(item.id)}
                      >
                        ×
                      </button>
                    </div>
                  </div>

                  <div className="item-category">
                    {categories[language][item.category] || item.category}
                  </div>

                  <div className="stock-info">
                    <div className="stock-main">
                      <span className="stock-number">{item.currentStock}</span>
                      <span className="stock-unit">{units[language][item.unit] || item.unit}</span>
                    </div>
                    <div className="stock-range">
                      <span className="stock-min">{text[language].minStock}: {item.minStock}</span>
                      <span className="stock-max">{text[language].maxStock}: {item.maxStock}</span>
                    </div>
                  </div>

                  {item.costPerUnit > 0 && (
                    <div className="cost-info">
                      <div className="unit-cost">
                        ¥{item.costPerUnit.toLocaleString()}/{units[language][item.unit] || item.unit}
                      </div>
                      <div className="total-value">
                        総額: ¥{(item.currentStock * item.costPerUnit).toLocaleString()}
                      </div>
                    </div>
                  )}

                  {item.supplier && (
                    <div className="supplier-info">
                      <span className="supplier-label">{text[language].supplier}:</span>
                      <span className="supplier-name">{item.supplier}</span>
                    </div>
                  )}

                  {item.notes && (
                    <div className="item-notes">{item.notes}</div>
                  )}

                  {isPro && (
                    <div className="pro-actions">
                      <button 
                        className="stock-action add"
                        onClick={() => {
                          const newStock = prompt(`${text[language].addStock} (${text[language].currentStock}: ${item.currentStock})`);
                          if (newStock && !isNaN(newStock) && parseInt(newStock) > item.currentStock) {
                            handleStockUpdate(item.id, parseInt(newStock), 'add');
                          }
                        }}
                      >
                        + {text[language].addStock}
                      </button>
                      <button 
                        className="stock-action remove"
                        onClick={() => {
                          const newStock = prompt(`${text[language].removeStock} (${text[language].currentStock}: ${item.currentStock})`);
                          if (newStock && !isNaN(newStock) && parseInt(newStock) >= 0 && parseInt(newStock) < item.currentStock) {
                            handleStockUpdate(item.id, parseInt(newStock), 'remove');
                          }
                        }}
                      >
                        - {text[language].removeStock}
                      </button>
                    </div>
                  )}
                  
                  {!isPro && (
                    <div className="locked-actions">
                      <span className="lock-icon">🔒</span>
                      <span className="lock-text">{text[language].premiumFeature}</span>
                    </div>
                  )}

                  <div className="last-updated">
                    {language === 'ja' ? '最終更新' : 'Last updated'}: {new Date(item.lastUpdated || item.createdAt).toLocaleDateString()}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <style jsx>{`
        .inventory-tracker {
          min-height: 100vh;
          background: #0b0b0f;
          color: rgba(245, 240, 250, 0.92);
          position: relative;
          padding: 48px 24px;
          max-width: 1000px;
          margin: 0 auto;
        }

        .bg-glow-top {
          position: absolute;
          top: -120px;
          left: 50%;
          transform: translateX(-50%);
          width: 600px;
          height: 600px;
          background: radial-gradient(ellipse, rgba(170, 220, 120, 0.08) 0%, transparent 70%);
          pointer-events: none;
        }

        .bg-glow-bottom {
          position: absolute;
          bottom: -120px;
          right: -100px;
          width: 400px;
          height: 400px;
          background: radial-gradient(ellipse, rgba(158, 196, 168, 0.06) 0%, transparent 70%);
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
          background: rgba(170, 220, 120, 0.06);
          border: 0.5px solid rgba(170, 220, 120, 0.15);
          border-radius: 40px;
          color: rgba(170, 220, 120, 0.5);
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.1em;
          cursor: pointer;
          transition: all 0.2s;
        }

        .language-toggle button:hover,
        .language-toggle button.active {
          background: rgba(170, 220, 120, 0.12);
          border-color: rgba(170, 220, 120, 0.35);
          color: rgba(170, 220, 120, 0.8);
        }

        .inventory-loading {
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

        .inventory-header {
          text-align: center;
          margin-bottom: 48px;
          animation: fadeInUp 0.6s ease both;
        }

        .header-meta {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.25em;
          text-transform: uppercase;
          color: rgba(170, 220, 120, 0.5);
          margin-bottom: 12px;
        }

        .header-title {
          font-family: 'Cormorant Garamond', serif;
          font-size: 48px;
          font-weight: 300;
          letter-spacing: -0.02em;
          margin: 0 0 16px 0;
          background: linear-gradient(135deg, rgba(245, 240, 250, 0.92), rgba(170, 220, 120, 0.8));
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

        .inventory-stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 24px;
          margin-bottom: 32px;
          animation: fadeInUp 0.6s ease 0.15s both;
        }

        .stat-card {
          padding: 24px;
          background: rgba(170, 220, 120, 0.04);
          border: 0.5px solid rgba(170, 220, 120, 0.18);
          border-radius: 16px;
          text-align: center;
        }

        .stat-card.warning {
          background: rgba(240, 107, 106, 0.04);
          border-color: rgba(240, 107, 106, 0.18);
        }

        .stat-number {
          font-family: 'Space Mono', monospace;
          font-size: 32px;
          color: rgba(170, 220, 120, 0.8);
          margin-bottom: 8px;
        }

        .stat-card.warning .stat-number {
          color: rgba(240, 107, 106, 0.8);
        }

        .stat-label {
          font-size: 12px;
          color: rgba(245, 240, 250, 0.45);
          text-transform: uppercase;
          letter-spacing: 0.1em;
        }

        .add-item-section {
          text-align: center;
          margin-bottom: 32px;
          animation: fadeInUp 0.6s ease 0.3s both;
        }

        .pill-button {
          background: rgba(170, 220, 120, 0.1);
          border: 0.5px solid rgba(170, 220, 120, 0.35);
          border-radius: 40px;
          padding: 12px 32px;
          font-family: 'Space Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.15em;
          color: rgba(170, 220, 120, 0.8);
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.2s;
        }

        .pill-button:hover {
          background: rgba(170, 220, 120, 0.18);
          border-color: rgba(170, 220, 120, 0.6);
          transform: translateY(-1px);
        }

        .pill-button:active {
          transform: translateY(0) scale(0.98);
        }

        .pill-button.primary {
          background: rgba(170, 220, 120, 0.15);
          color: rgba(170, 220, 120, 0.9);
        }

        .pill-button.secondary {
          background: rgba(245, 240, 250, 0.03);
          border-color: rgba(245, 240, 250, 0.2);
          color: rgba(245, 240, 250, 0.45);
        }

        .pro-features-notice {
          background: rgba(158, 196, 168, 0.04);
          border: 0.5px solid rgba(158, 196, 168, 0.18);
          border-radius: 16px;
          padding: 24px;
          margin-bottom: 32px;
          animation: fadeInUp 0.6s ease 0.45s both;
        }

        .pro-header {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 8px;
        }

        .pro-badge {
          padding: 4px 10px;
          background: rgba(158, 196, 168, 0.1);
          border: 0.5px solid rgba(158, 196, 168, 0.25);
          border-radius: 40px;
          font-family: 'Space Mono', monospace;
          font-size: 9px;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: rgba(158, 196, 168, 0.6);
        }

        .pro-title {
          font-size: 16px;
          color: rgba(245, 240, 250, 0.72);
        }

        .pro-description {
          font-size: 13px;
          color: rgba(245, 240, 250, 0.45);
          font-style: italic;
        }

        .inventory-form {
          background: rgba(170, 220, 120, 0.04);
          border: 0.5px solid rgba(170, 220, 120, 0.18);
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
          color: rgba(170, 220, 120, 0.5);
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
          border: 0.5px solid rgba(170, 220, 120, 0.25);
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
          border-color: rgba(170, 220, 120, 0.45);
          background: rgba(170, 220, 120, 0.06);
        }

        .form-grid input::placeholder,
        .form-grid textarea::placeholder {
          color: rgba(245, 240, 250, 0.2);
        }

        .stock-inputs {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
        }

        .unit-cost-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .form-actions {
          display: flex;
          gap: 16px;
          justify-content: flex-end;
        }

        .inventory-section {
          animation: fadeInUp 0.6s ease 0.6s both;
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

        .inventory-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
          gap: 24px;
        }

        .inventory-card {
          position: relative;
          padding: 24px;
          background: rgba(170, 220, 120, 0.04);
          border: 0.5px solid rgba(170, 220, 120, 0.18);
          border-radius: 16px;
          overflow: hidden;
          animation: fadeIn 0.4s ease both;
          transition: background 0.3s;
        }

        .inventory-card:hover {
          background: rgba(170, 220, 120, 0.06);
        }

        .inventory-card.status-low {
          border-color: rgba(240, 180, 100, 0.25);
          background: rgba(240, 180, 100, 0.04);
        }

        .inventory-card.status-out {
          border-color: rgba(240, 107, 106, 0.25);
          background: rgba(240, 107, 106, 0.04);
        }

        .inventory-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 2px;
          height: 100%;
          background: linear-gradient(to bottom, #aadc78, #9ec4a8);
          opacity: 0.4;
        }

        .inventory-card.status-low::before {
          background: linear-gradient(to bottom, #f5c87a, #f0b464);
        }

        .inventory-card.status-out::before {
          background: linear-gradient(to bottom, #f06b6a, #e05554);
        }

        .card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 12px;
        }

        .item-info {
          flex: 1;
        }

        .item-name {
          font-size: 18px;
          font-weight: 400;
          color: rgba(245, 240, 250, 0.92);
          margin-bottom: 2px;
        }

        .item-brand {
          font-size: 13px;
          color: rgba(245, 240, 250, 0.45);
          font-style: italic;
        }

        .card-actions {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .status-badge {
          padding: 4px 12px;
          border-radius: 40px;
          font-family: 'Space Mono', monospace;
          font-size: 9px;
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }

        .status-badge.status-in {
          background: rgba(170, 220, 120, 0.1);
          border: 0.5px solid rgba(170, 220, 120, 0.25);
          color: rgba(170, 220, 120, 0.6);
        }

        .status-badge.status-low {
          background: rgba(240, 180, 100, 0.1);
          border: 0.5px solid rgba(240, 180, 100, 0.25);
          color: rgba(240, 180, 100, 0.7);
        }

        .status-badge.status-out {
          background: rgba(240, 107, 106, 0.1);
          border: 0.5px solid rgba(240, 107, 106, 0.25);
          color: rgba(240, 107, 106, 0.7);
          animation: pulse 2s infinite;
        }

        .delete-button {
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

        .delete-button:hover {
          background: rgba(240, 100, 100, 0.1);
          border-color: rgba(240, 100, 100, 0.3);
          color: rgba(240, 100, 100, 0.6);
        }

        .item-category {
          font-size: 12px;
          color: rgba(245, 240, 250, 0.45);
          text-transform: uppercase;
          letter-spacing: 0.1em;
          margin-bottom: 16px;
        }

        .stock-info {
          margin-bottom: 16px;
        }

        .stock-main {
          display: flex;
          align-items: baseline;
          gap: 8px;
          margin-bottom: 8px;
        }

        .stock-number {
          font-family: 'Space Mono', monospace;
          font-size: 32px;
          color: rgba(170, 220, 120, 0.8);
        }

        .inventory-card.status-low .stock-number {
          color: rgba(240, 180, 100, 0.8);
        }

        .inventory-card.status-out .stock-number {
          color: rgba(240, 107, 106, 0.8);
        }

        .stock-unit {
          font-size: 14px;
          color: rgba(245, 240, 250, 0.45);
        }

        .stock-range {
          display: flex;
          justify-content: space-between;
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          color: rgba(245, 240, 250, 0.2);
          letter-spacing: 0.1em;
        }

        .cost-info {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
          padding: 12px;
          background: rgba(245, 240, 250, 0.02);
          border: 0.5px solid rgba(245, 240, 250, 0.05);
          border-radius: 8px;
        }

        .unit-cost {
          font-size: 13px;
          color: rgba(245, 240, 250, 0.45);
        }

        .total-value {
          font-family: 'Space Mono', monospace;
          font-size: 12px;
          color: rgba(170, 220, 120, 0.6);
          letter-spacing: 0.1em;
        }

        .supplier-info {
          margin-bottom: 12px;
          font-size: 12px;
        }

        .supplier-label {
          color: rgba(245, 240, 250, 0.45);
        }

        .supplier-name {
          color: rgba(245, 240, 250, 0.72);
          margin-left: 8px;
        }

        .item-notes {
          font-size: 12px;
          color: rgba(245, 240, 250, 0.45);
          font-style: italic;
          margin-bottom: 16px;
          line-height: 1.4;
        }

        .pro-actions {
          display: flex;
          gap: 8px;
          margin-bottom: 12px;
        }

        .stock-action {
          flex: 1;
          padding: 8px 16px;
          border-radius: 8px;
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.2s;
        }

        .stock-action.add {
          background: rgba(170, 220, 120, 0.1);
          border: 0.5px solid rgba(170, 220, 120, 0.25);
          color: rgba(170, 220, 120, 0.7);
        }

        .stock-action.add:hover {
          background: rgba(170, 220, 120, 0.15);
          border-color: rgba(170, 220, 120, 0.4);
        }

        .stock-action.remove {
          background: rgba(240, 107, 106, 0.1);
          border: 0.5px solid rgba(240, 107, 106, 0.25);
          color: rgba(240, 107, 106, 0.7);
        }

        .stock-action.remove:hover {
          background: rgba(240, 107, 106, 0.15);
          border-color: rgba(240, 107, 106, 0.4);
        }

        .locked-actions {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 12px;
          background: rgba(245, 240, 250, 0.02);
          border: 0.5px solid rgba(245, 240, 250, 0.05);
          border-radius: 8px;
          margin-bottom: 12px;
        }

        .lock-icon {
          font-size: 14px;
        }

        .lock-text {
          font-family: 'Space Mono', monospace;
          font-size: 10px;
          color: rgba(245, 240, 250, 0.2);
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }

        .last-updated {
          font-family: 'Space Mono', monospace;
          font-size: 9px;
          color: rgba(245, 240, 250, 0.2);
          letter-spacing: 0.1em;
          text-align: right;
          text-transform: uppercase;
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

        @keyframes pulse {
          0%, 100% {
            opacity: 0.3;
          }
          50% {
            opacity: 0.8;
          }
        }

        @media (max-width: 768px) {
          .inventory-tracker {
            padding: 24px 16px;
          }

          .header-title {
            font-size: 36px;
          }

          .inventory-stats {
            grid-template-columns: 1fr;
          }

          .stock-inputs {
            grid-template-columns: 1fr;
          }

          .unit-cost-row {
            grid-template-columns: 1fr;
          }

          .form-actions {
            flex-direction: column;
          }

          .inventory-grid {
            grid-template-columns: 1fr;
          }

          .cost-info {
            flex-direction: column;
            align-items: flex-start;
            gap: 8px;
          }
        }
      `}</style>
    </div>
  );
};

export default InventoryTracker;