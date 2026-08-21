import React, { useState, useEffect, useRef } from 'react';
import {
  getCurrentUser,
  getUserTransactions,
  saveUserTransactions,
  getUserCategories,
  saveUserCategories,
  getDefaultCategories,
  getSavedFunds,
  saveSavedFunds,
  addSavedFundsOperation,
  getSavedFundsHistory
} from '../../utils/userHelpers';
import { useCurrency } from '../../context/CurrencyContext';
import { useLanguage } from '../../context/LanguageContext';
import './Transactions.css';
import { categoryTranslations } from '../../utils/translations';

// Компонент попапа подтверждения
const ConfirmDialog = ({ isOpen, title, message, onConfirm, onCancel, confirmText, cancelText }) => {
  if (!isOpen) return null;
  
  return (
    <div className="confirm-dialog-overlay" onClick={onCancel}>
      <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="confirm-dialog__header">
          <div className="confirm-dialog__icon">
            <i className="fas fa-exclamation-triangle"></i>
          </div>
          <h3 className="confirm-dialog__title">{title}</h3>
        </div>
        <div className="confirm-dialog__body">
          <p className="confirm-dialog__message">{message}</p>
        </div>
        <div className="confirm-dialog__footer">
          <button className="confirm-dialog__btn confirm-dialog__btn--cancel" onClick={onCancel}>
            {cancelText}
          </button>
          <button className="confirm-dialog__btn confirm-dialog__btn--confirm" onClick={onConfirm}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

// Мини-прогресс-бар для таблицы
const TableLimitBar = ({ spent, limit, formatAmount }) => {
  if (!limit || limit <= 0) return <span className="table-limit-bar__empty">—</span>;
  
  const percentage = Math.min((spent / limit) * 100, 100);
  
  let barColor;
  if (percentage < 50) barColor = '#71b460';
  else if (percentage < 80) barColor = '#c5a43b';
  else barColor = '#da373f';
  
  return (
    <div className="table-limit-bar">
      <div className="table-limit-bar__track">
        <div 
          className="table-limit-bar__fill" 
          style={{ width: `${percentage}%`, backgroundColor: barColor }}
        />
      </div>
      <div className="table-limit-bar__text">
        {formatAmount(spent)} / {formatAmount(limit)}
      </div>
    </div>
  );
};

// Полноценный прогресс-бар для попапа лимитов
const CategoryLimitBar = ({ spent, limit, formatAmount, t }) => {
  if (!limit || limit <= 0) return null;
  
  const percentage = Math.min((spent / limit) * 100, 100);
  const remaining = limit - spent;
  
  let barColor;
  if (percentage < 50) barColor = '#71b460';
  else if (percentage < 80) barColor = '#c5a43b';
  else barColor = '#da373f';
  
  let statusText;
  let statusClass;
  if (percentage < 50) {
    statusText = t('limit_ok');
    statusClass = 'limit-bar__status--safe';
  } else if (percentage < 80) {
    statusText = t('limit_warning');
    statusClass = 'limit-bar__status--warning';
  } else if (percentage >= 95) {
    statusText = t('limit_almost_reached');
    statusClass = 'limit-bar__status--danger limit-bar__status--pulse';
  } else {
    statusText = t('limit_almost_reached');
    statusClass = 'limit-bar__status--danger';
  }
  
  return (
    <div className="limit-bar">
      <div className="limit-bar__header">
        <span className="limit-bar__label">{t('limit_spent')}</span>
        <span className={`limit-bar__status ${statusClass}`}>{statusText}</span>
      </div>
      <div className="limit-bar__track">
        <div 
          className="limit-bar__fill" 
          style={{ width: `${percentage}%`, backgroundColor: barColor }}
        />
      </div>
      <div className="limit-bar__info">
        <span className="limit-bar__spent">{formatAmount(spent)}</span>
        <span className="limit-bar__limit">{formatAmount(limit)}</span>
      </div>
      {remaining > 0 && (
        <div className="limit-bar__remaining">
          {t('limit_remaining')}: <strong>{formatAmount(remaining)}</strong>
        </div>
      )}
    </div>
  );
};

const Transactions = () => {
  const { formatAmount, currencySymbol } = useCurrency();
  const { t, language } = useLanguage();
  
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterDateRange, setFilterDateRange] = useState({ start: '', end: '' });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [tempDateRange, setTempDateRange] = useState({ start: '', end: '' });
  const [showAddPopup, setShowAddPopup] = useState(false);
  const [showCategoryPopup, setShowCategoryPopup] = useState(false);
  const [showEditCategoryPopup, setShowEditCategoryPopup] = useState(false);
  const [showLimitsPopup, setShowLimitsPopup] = useState(false);
  const [showBillsPopup, setShowBillsPopup] = useState(false);
  const [showSavedFundsPopup, setShowSavedFundsPopup] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [filterAmountMin, setFilterAmountMin] = useState('');
  const [filterAmountMax, setFilterAmountMax] = useState('');
  const [showAmountDropdown, setShowAmountDropdown] = useState(false);
  const [tempAmountMin, setTempAmountMin] = useState('');
  const [tempAmountMax, setTempAmountMax] = useState('');
  const [displayLimit, setDisplayLimit] = useState(15);
  const [limitsData, setLimitsData] = useState({});
  
  // Обязательные платежи
  const [bills, setBills] = useState([]);
  const [showAddBillForm, setShowAddBillForm] = useState(false);
  const [newBill, setNewBill] = useState({
    name: '',
    amount: '',
    category: '',
    dueDate: '',
    description: ''
  });
  const [billErrors, setBillErrors] = useState({});
  
  // Для добавления нового лимита внутри попапа
  const [showAddLimitForm, setShowAddLimitForm] = useState(false);
  const [newLimitCategory, setNewLimitCategory] = useState('');
  const [newLimitAmount, setNewLimitAmount] = useState('');
  const [newLimitError, setNewLimitError] = useState('');

  // Отложенные средства
  const [savedFundsAmount, setSavedFundsAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [savedFunds, setSavedFunds] = useState(0);
  const [savedFundsHistory, setSavedFundsHistory] = useState([]);
  const [savedFundsError, setSavedFundsError] = useState('');
  const [withdrawError, setWithdrawError] = useState('');
  
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: null,
    confirmText: '',
    cancelText: ''
  });
  
  const datePickerRef = useRef(null);
  const categoryDropdownRef = useRef(null);
  const amountDropdownRef = useRef(null);
  
  const [errors, setErrors] = useState({ amount: '', category: '' });
  const [categoryErrors, setCategoryErrors] = useState({ name: '', limit: '' });

  const [newTransaction, setNewTransaction] = useState({
    description: '',
    amount: '',
    category: '',
    type: 'expense',
    date: new Date().toISOString().split('T')[0]
  });
  const [newCategory, setNewCategory] = useState({
    name: '',
    type: 'expense',
    color: '#4F46E5',
    limit: ''
  });

  const showConfirmDialog = (title, message, onConfirm) => {
    setConfirmDialog({
      isOpen: true,
      title,
      message,
      onConfirm,
      confirmText: t('confirm_delete'),
      cancelText: t('confirm_cancel')
    });
  };

  const closeConfirmDialog = () => {
    setConfirmDialog(prev => ({ ...prev, isOpen: false }));
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (datePickerRef.current && !datePickerRef.current.contains(event.target)) {
        setShowDatePicker(false);
      }
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target)) {
        setShowCategoryDropdown(false);
      }
      if (amountDropdownRef.current && !amountDropdownRef.current.contains(event.target)) {
        setShowAmountDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const handleTransactionsUpdate = () => {
      loadData();
    };
    window.addEventListener('transactionsUpdated', handleTransactionsUpdate);
    return () => window.removeEventListener('transactionsUpdated', handleTransactionsUpdate);
  }, []);

  const loadData = () => {
    const currentUser = getCurrentUser();
    if (!currentUser) {
      setIsLoading(false);
      return;
    }

    const userTransactions = getUserTransactions();
    const sortedTransactions = [...userTransactions].sort((a, b) => {
      return new Date(b.date) - new Date(a.date);
    });
    setTransactions(sortedTransactions);

    let userCategories = getUserCategories();
    if (userCategories.length === 0) {
      userCategories = getDefaultCategories();
      saveUserCategories(userCategories);
    }
    setCategories(userCategories);

    const limits = {};
    userCategories.forEach(cat => {
      if (cat.limit) {
        limits[cat.id] = cat.limit;
      }
    });
    setLimitsData(limits);

    // Загружаем обязательные платежи
    const savedBills = localStorage.getItem(`bills_${currentUser.id}`);
    setBills(savedBills ? JSON.parse(savedBills) : []);

    // Загружаем отложенные средства
    setSavedFunds(getSavedFunds());
    setSavedFundsHistory(getSavedFundsHistory());

    setIsLoading(false);
  };

  // Сохранение платежей
  const saveBills = (updatedBills) => {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    localStorage.setItem(`bills_${currentUser.id}`, JSON.stringify(updatedBills));
    setBills(updatedBills);
  };

  // Проверка статуса платежа
  const getBillStatus = (bill) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    
    const isPaidThisMonth = transactions.some(t => {
      const tDate = new Date(t.date);
      return (
        t.type === 'expense' &&
        t.category === bill.category &&
        t.description?.toLowerCase().includes(bill.name.toLowerCase()) &&
        tDate.getMonth() === currentMonth &&
        tDate.getFullYear() === currentYear
      );
    });

    if (isPaidThisMonth) return 'paid';

    const dueDay = parseInt(bill.dueDate);
    const dueDateThisMonth = new Date(currentYear, currentMonth, dueDay);
    dueDateThisMonth.setHours(23, 59, 59, 999);
    
    const diffDays = Math.ceil((dueDateThisMonth - today) / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) return 'overdue';
    if (diffDays <= 3) return 'upcoming';
    return 'pending';
  };

  // Оплата платежа
  const handlePayBill = (bill) => {
    const today = new Date().toISOString().split('T')[0];
    const transaction = {
      id: Date.now().toString(),
      description: bill.name,
      amount: bill.amount,
      category: bill.category,
      type: 'expense',
      date: today,
      createdAt: new Date().toISOString()
    };

    const updatedTransactions = [transaction, ...transactions];
    const sortedTransactions = [...updatedTransactions].sort((a, b) => {
      return new Date(b.date) - new Date(a.date);
    });
    
    setTransactions(sortedTransactions);
    saveUserTransactions(sortedTransactions);
    window.dispatchEvent(new Event('transactionsUpdated'));
  };

  // Добавление нового обязательного платежа
  const handleAddBill = () => {
    const errors = {};
    if (!newBill.name.trim()) errors.name = t('error_name_required');
    if (!newBill.amount || parseFloat(newBill.amount) <= 0) errors.amount = t('error_amount_invalid');
    if (!newBill.category) errors.category = t('error_category_required');
    if (!newBill.dueDate || newBill.dueDate < 1 || newBill.dueDate > 31) errors.dueDate = t('bills_invalid_date');

    if (Object.keys(errors).length > 0) {
      setBillErrors(errors);
      return;
    }

    const bill = {
      id: Date.now().toString(),
      name: newBill.name.trim(),
      amount: parseFloat(newBill.amount),
      category: newBill.category,
      dueDate: newBill.dueDate,
      description: newBill.description.trim(),
      createdAt: new Date().toISOString()
    };

    const updatedBills = [...bills, bill];
    saveBills(updatedBills);

    setNewBill({ name: '', amount: '', category: '', dueDate: '', description: '' });
    setBillErrors({});
    setShowAddBillForm(false);
  };

  // Удаление платежа
  const handleDeleteBill = (billId) => {
    showConfirmDialog(
      t('bills_delete_title'),
      t('bills_delete_text'),
      () => {
        const updatedBills = bills.filter(b => b.id !== billId);
        saveBills(updatedBills);
        closeConfirmDialog();
      }
    );
  };

  const getCurrentMonthSpentByCategory = (categoryId) => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    return transactions
      .filter(t => {
        const tDate = new Date(t.date);
        return (
          t.category === categoryId &&
          t.type === 'expense' &&
          tDate.getMonth() === currentMonth &&
          tDate.getFullYear() === currentYear
        );
      })
      .reduce((sum, t) => sum + t.amount, 0);
  };

  const getCategoryName = (categoryId) => {
    const category = categories.find(c => c.id === categoryId);
    if (!category) return categoryTranslations['Без категории']?.[language] || 'Без категории';
    if (categoryTranslations[category.name]) {
      return categoryTranslations[category.name][language] || category.name;
    }
    return category.name;
  };

  const getCategoryColor = (categoryId) => {
    const category = categories.find(c => c.id === categoryId);
    return category ? category.color : '#6B7280';
  };

  const isCustomCategory = (categoryId) => {
    const defaultCategories = getDefaultCategories();
    return !defaultCategories.some(c => c.id === categoryId);
  };

  const getAmountFilterText = () => {
    if (filterAmountMin && filterAmountMax) {
      return `${filterAmountMin} - ${filterAmountMax} ${currencySymbol}`;
    } else if (filterAmountMin) {
      return `≥ ${filterAmountMin} ${currencySymbol}`;
    } else if (filterAmountMax) {
      return `≤ ${filterAmountMax} ${currencySymbol}`;
    }
    return t('transactions_sum');
  };

  const filteredTransactions = transactions
    .filter(t => {
      let categoryMatch = true;
      let dateMatch = true;
      let amountMatch = true;
      
      if (filterCategory !== 'all') categoryMatch = t.category === filterCategory;
      if (filterDateRange.start && filterDateRange.end) {
        dateMatch = t.date >= filterDateRange.start && t.date <= filterDateRange.end;
      } else if (filterDateRange.start) {
        dateMatch = t.date === filterDateRange.start;
      }
      if (filterAmountMin && filterAmountMax) {
        amountMatch = t.amount >= parseFloat(filterAmountMin) && t.amount <= parseFloat(filterAmountMax);
      } else if (filterAmountMin) {
        amountMatch = t.amount >= parseFloat(filterAmountMin);
      } else if (filterAmountMax) {
        amountMatch = t.amount <= parseFloat(filterAmountMax);
      }
      
      return categoryMatch && dateMatch && amountMatch;
    });

  const displayedTransactions = filteredTransactions.slice(0, displayLimit);
  const hasMoreTransactions = filteredTransactions.length > displayLimit;

  const loadMoreTransactions = () => {
    setDisplayLimit(prev => prev + 15);
  };

  useEffect(() => {
    setDisplayLimit(15);
  }, [filterCategory, filterDateRange, filterAmountMin, filterAmountMax]);

  const validateForm = () => {
    const newErrors = { amount: '', category: '' };
    let isValid = true;

    if (!newTransaction.amount || parseFloat(newTransaction.amount) <= 0) {
      newErrors.amount = t('error_amount_required');
      isValid = false;
    } else if (isNaN(parseFloat(newTransaction.amount))) {
      newErrors.amount = t('error_amount_invalid');
      isValid = false;
    }

    if (!newTransaction.category) {
      newErrors.category = t('error_category_required');
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const validateCategory = () => {
    const newErrors = { name: '', limit: '' };
    let isValid = true;

    if (!newCategory.name.trim()) {
      newErrors.name = t('error_category_name_required');
      isValid = false;
    } else if (newCategory.name.length < 2) {
      newErrors.name = t('error_category_name_short');
      isValid = false;
    }

    if (newCategory.limit !== '' && newCategory.limit !== null) {
      const limitValue = parseFloat(newCategory.limit);
      if (isNaN(limitValue) || limitValue <= 0) {
        newErrors.limit = t('error_limit_invalid');
        isValid = false;
      }
    }

    setCategoryErrors(newErrors);
    return isValid;
  };

  const handleSaveTransaction = () => {
    if (!validateForm()) return;

    const transaction = {
      id: editingTransaction ? editingTransaction.id : Date.now().toString(),
      description: newTransaction.description.trim() || '',
      amount: parseFloat(newTransaction.amount),
      category: newTransaction.category,
      type: newTransaction.type,
      date: newTransaction.date,
      createdAt: editingTransaction ? editingTransaction.createdAt : new Date().toISOString()
    };

    let updatedTransactions;
    if (editingTransaction) {
      // РЕДАКТИРОВАНИЕ: заменяем существующую транзакцию
      updatedTransactions = transactions.map(t => 
        t.id === editingTransaction.id ? transaction : t
      );
    } else {
      // НОВАЯ: добавляем в начало
      updatedTransactions = [transaction, ...transactions];
    }
    
    const sortedTransactions = [...updatedTransactions].sort((a, b) => {
      return new Date(b.date) - new Date(a.date);
    });
    
    setTransactions(sortedTransactions);
    saveUserTransactions(sortedTransactions);

    // Для новой транзакции — сбрасываем поля и оставляем попап открытым
    // Для редактирования — закрываем попап
    if (editingTransaction) {
      resetTransactionForm();
      setShowAddPopup(false);
      setEditingTransaction(null);
    } else {
      setNewTransaction({
        description: '',
        amount: '',
        category: '',
        type: newTransaction.type,
        date: new Date().toISOString().split('T')[0]
      });
      setErrors({ amount: '', category: '' });
    }
    
    window.dispatchEvent(new Event('transactionsUpdated'));
};

  const handleEditTransaction = (transaction) => {
    setEditingTransaction(transaction);
    setNewTransaction({
      description: transaction.description || '',
      amount: transaction.amount.toString(),
      category: transaction.category,
      type: transaction.type,
      date: transaction.date
    });
    setShowAddPopup(true);
  };

  const resetTransactionForm = () => {
    setNewTransaction({
      description: '',
      amount: '',
      category: '',
      type: 'expense',
      date: new Date().toISOString().split('T')[0]
    });
    setErrors({ amount: '', category: '' });
  };

  const handleAddCategory = () => {
    if (!validateCategory()) return;

    const category = {
      id: Date.now().toString(),
      name: newCategory.name,
      type: newCategory.type,
      color: newCategory.color,
      icon: '📌',
      isCustom: true,
      limit: newCategory.limit !== '' ? parseFloat(newCategory.limit) : null
    };

    const updatedCategories = [...categories, category];
    setCategories(updatedCategories);
    saveUserCategories(updatedCategories);

    if (category.limit) {
      setLimitsData(prev => ({ ...prev, [category.id]: category.limit }));
    }

    setNewTransaction({...newTransaction, category: category.id});
    
    setNewCategory({ name: '', type: 'expense', color: '#4F46E5', limit: '' });
    setCategoryErrors({ name: '', limit: '' });
    setShowCategoryPopup(false);
    setShowAddPopup(true);
  };

  const handleEditCategory = (category) => {
    setEditingCategory(category);
    setNewCategory({
      name: category.name,
      type: category.type,
      color: category.color,
      limit: category.limit ? category.limit.toString() : ''
    });
    setShowEditCategoryPopup(true);
  };

  const handleSaveEditedCategory = () => {
    if (!validateCategory()) return;

    const updatedCategories = categories.map(c => 
      c.id === editingCategory.id 
        ? { 
            ...c, 
            name: newCategory.name, 
            type: newCategory.type, 
            color: newCategory.color,
            limit: newCategory.limit !== '' ? parseFloat(newCategory.limit) : null
          }
        : c
    );
    
    setCategories(updatedCategories);
    saveUserCategories(updatedCategories);

    const updatedLimit = newCategory.limit !== '' ? parseFloat(newCategory.limit) : null;
    setLimitsData(prev => {
      const newLimits = { ...prev };
      if (updatedLimit) {
        newLimits[editingCategory.id] = updatedLimit;
      } else {
        delete newLimits[editingCategory.id];
      }
      return newLimits;
    });

    setNewCategory({ name: '', type: 'expense', color: '#4F46E5', limit: '' });
    setCategoryErrors({ name: '', limit: '' });
    setShowEditCategoryPopup(false);
    setEditingCategory(null);
  };

  const handleDeleteCategory = (categoryId) => {
    showConfirmDialog(
      t('confirm_delete_category_title'),
      t('confirm_delete_category_msg'),
      () => {
        const updatedCategories = categories.filter(c => c.id !== categoryId);
        setCategories(updatedCategories);
        saveUserCategories(updatedCategories);

        setLimitsData(prev => {
          const newLimits = { ...prev };
          delete newLimits[categoryId];
          return newLimits;
        });

        setShowEditCategoryPopup(false);
        setEditingCategory(null);
        closeConfirmDialog();
      }
    );
  };

  const handleDeleteTransaction = (id) => {
    showConfirmDialog(
      t('confirm_delete_transaction_title'),
      t('confirm_delete_transaction_msg'),
      () => {
        const updatedTransactions = transactions.filter(t => t.id !== id);
        setTransactions(updatedTransactions);
        saveUserTransactions(updatedTransactions);
        closeConfirmDialog();
      }
    );
  };

  const handleClearFilters = () => {
    setFilterCategory('all');
    setFilterDateRange({ start: '', end: '' });
    setTempDateRange({ start: '', end: '' });
    setFilterAmountMin('');
    setFilterAmountMax('');
    setTempAmountMin('');
    setTempAmountMax('');
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (date.toDateString() === today.toDateString()) return t('today');
    else if (date.toDateString() === yesterday.toDateString()) return t('yesterday');
    else return date.toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const handleAmountChange = (value) => {
    setNewTransaction({...newTransaction, amount: value});
    if (errors.amount) setErrors({...errors, amount: ''});
  };

  const handleCategoryChange = (categoryId) => {
    setNewTransaction({...newTransaction, category: categoryId});
    if (errors.category) setErrors({...errors, category: ''});
  };

  const applyDateFilter = () => {
    setFilterDateRange({ ...tempDateRange });
    setShowDatePicker(false);
  };

  const clearDateFilter = () => {
    setFilterDateRange({ start: '', end: '' });
    setTempDateRange({ start: '', end: '' });
    setShowDatePicker(false);
  };

  const applyAmountFilter = () => {
    setFilterAmountMin(tempAmountMin);
    setFilterAmountMax(tempAmountMax);
    setShowAmountDropdown(false);
  };

  const clearAmountFilter = () => {
    setFilterAmountMin('');
    setFilterAmountMax('');
    setTempAmountMin('');
    setTempAmountMax('');
    setShowAmountDropdown(false);
  };

  // Управление лимитами
  const openLimitsPopup = () => {
    const currentLimits = {};
    categories.forEach(cat => {
      if (cat.limit) {
        currentLimits[cat.id] = cat.limit;
      }
    });
    setLimitsData(prev => ({ ...currentLimits, ...prev }));
    setShowAddLimitForm(false);
    setNewLimitCategory('');
    setNewLimitAmount('');
    setNewLimitError('');
    setShowLimitsPopup(true);
  };

  const handleAddNewLimit = () => {
    if (!newLimitCategory) {
      setNewLimitError(t('limit_select_category'));
      return;
    }
    if (!newLimitAmount || parseFloat(newLimitAmount) <= 0) {
      setNewLimitError(t('error_limit_invalid'));
      return;
    }

    const amount = parseFloat(newLimitAmount);
    
    setLimitsData(prev => ({ ...prev, [newLimitCategory]: amount }));
    
    const updatedCategories = categories.map(cat => 
      cat.id === newLimitCategory ? { ...cat, limit: amount } : cat
    );
    setCategories(updatedCategories);
    saveUserCategories(updatedCategories);

    setNewLimitCategory('');
    setNewLimitAmount('');
    setNewLimitError('');
    setShowAddLimitForm(false);
  };

  const handleDeleteLimit = (categoryId) => {
    setLimitsData(prev => {
      const newLimits = { ...prev };
      delete newLimits[categoryId];
      return newLimits;
    });

    const updatedCategories = categories.map(cat => 
      cat.id === categoryId ? { ...cat, limit: null } : cat
    );
    setCategories(updatedCategories);
    saveUserCategories(updatedCategories);
  };

  const handleEditLimit = (categoryId, value) => {
    if (value === '') {
      handleDeleteLimit(categoryId);
      return;
    }
    const numValue = parseFloat(value);
    if (!isNaN(numValue) && numValue >= 0) {
      setLimitsData(prev => ({ ...prev, [categoryId]: numValue }));
      
      const updatedCategories = categories.map(cat => 
        cat.id === categoryId ? { ...cat, limit: numValue } : cat
      );
      setCategories(updatedCategories);
      saveUserCategories(updatedCategories);
    }
  };

  // Функции для отложенных средств
  const handleSaveFunds = () => {
    const amount = parseFloat(savedFundsAmount);
    if (!amount || amount <= 0) {
      setSavedFundsError(t('error_amount_invalid'));
      return;
    }
    if (amount > balance) {
      setSavedFundsError(t('saved_funds_not_enough_balance'));
      return;
    }

    const newTotal = savedFunds + amount;
    saveSavedFunds(newTotal);
    setSavedFunds(newTotal);
    
    addSavedFundsOperation({
      id: Date.now().toString(),
      type: 'save',
      amount: amount,
      date: new Date().toISOString(),
      description: t('saved_funds_save_operation')
    });
    
    setSavedFundsHistory(getSavedFundsHistory());
    setSavedFundsAmount('');
    setSavedFundsError('');
    
    window.dispatchEvent(new Event('savedFundsUpdated'));
  };

  const handleWithdrawFunds = () => {
    const amount = parseFloat(withdrawAmount);
    if (!amount || amount <= 0) {
      setWithdrawError(t('error_amount_invalid'));
      return;
    }
    if (amount > savedFunds) {
      setWithdrawError(t('saved_funds_not_enough_saved'));
      return;
    }

    const newTotal = savedFunds - amount;
    saveSavedFunds(newTotal);
    setSavedFunds(newTotal);
    
    addSavedFundsOperation({
      id: Date.now().toString(),
      type: 'withdraw',
      amount: amount,
      date: new Date().toISOString(),
      description: t('saved_funds_withdraw_operation')
    });
    
    setSavedFundsHistory(getSavedFundsHistory());
    setWithdrawAmount('');
    setWithdrawError('');
    
    window.dispatchEvent(new Event('savedFundsUpdated'));
  };

  const expenseCategories = categories.filter(c => c.type === 'expense');
  const incomeCategories = categories.filter(c => c.type === 'income');

  const categoriesWithoutLimits = expenseCategories.filter(cat => !limitsData[cat.id]);

  // Доходы и расходы за ТЕКУЩИЙ МЕСЯЦ
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  
  const currentMonthTransactions = transactions.filter(t => {
    const tDate = new Date(t.date);
    return tDate.getMonth() === currentMonth && tDate.getFullYear() === currentYear;
  });

  const totalIncome = currentMonthTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = currentMonthTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  
  // Общий баланс за всё время
  const allTimeIncome = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const allTimeExpense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const balance = allTimeIncome - allTimeExpense - savedFunds;

  const getDateFilterText = () => {
    if (filterDateRange.start && filterDateRange.end) {
      const start = new Date(filterDateRange.start).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US');
      const end = new Date(filterDateRange.end).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US');
      return `${start} - ${end}`;
    } else if (filterDateRange.start) {
      return new Date(filterDateRange.start).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US');
    }
    return t('transactions_date');
  };

  const getCategoryFilterText = () => {
    if (filterCategory !== 'all') {
      const cat = categories.find(c => c.id === filterCategory);
      return cat ? getCategoryName(cat.id) : t('transactions_category');
    }
    return t('transactions_category');
  };

  if (isLoading) {
    return (
      <div className="transactions__loading">
        <div className="transactions__spinner"></div>
        <p>{t('loading')}</p>
      </div>
    );
  }

  // Счётчики для бейджа на кнопке
  const upcomingBillsCount = bills.filter(b => getBillStatus(b) === 'upcoming').length;
  const overdueBillsCount = bills.filter(b => getBillStatus(b) === 'overdue').length;
  const urgentBillsCount = upcomingBillsCount + overdueBillsCount;

  return (
    <div className="transactions">
      {/* Статистические карточки */}
      <div className="transactions__stats">
        <div className="transactions__card transactions__card--balance">
          <div className="transactions__card-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2V4M12 20V22M4 12H2M6.31412 6.31412L4.8999 4.8999M17.6859 6.31412L19.1001 4.8999M6.31412 17.69L4.8999 19.1002M17.6859 17.69L19.1001 19.1002M22 12H20M17 12C17 14.7614 14.7614 17 12 17C9.23858 17 7 14.7614 7 12C7 9.23858 9.23858 7 12 7C14.7614 7 17 9.23858 17 12Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div className="transactions__card-info">
            <span className="transactions__card-label">{t('dashboard_total_balance')}</span>
            <span className="transactions__card-value transactions__card-value--balance">
              {formatAmount(balance)}
            </span>
          </div>
        </div>

        <div className="transactions__card transactions__card--income">
          <div className="transactions__card-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 5V19M12 5L8 9M12 5L16 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div className="transactions__card-info">
            <span className="transactions__card-label">{t('dashboard_income')}</span>
            <span className="transactions__card-value transactions__card-value--income">
              +{formatAmount(totalIncome)}
            </span>
          </div>
        </div>

        <div className="transactions__card transactions__card--expense">
          <div className="transactions__card-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 19V5M12 19L8 15M12 19L16 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div className="transactions__card-info">
            <span className="transactions__card-label">{t('dashboard_expense')}</span>
            <span className="transactions__card-value transactions__card-value--expense">
              -{formatAmount(totalExpense)}
            </span>
          </div>
        </div>
      </div>

      {/* Кнопки действий */}
      <div className="transactions__actions">
        <button className="transactions__add-btn" onClick={() => {
          resetTransactionForm();
          setEditingTransaction(null);
          setShowAddPopup(true);
        }}>
          + {t('transactions_new')}
        </button>
        <button className="transactions__limits-btn" onClick={openLimitsPopup}>
          <i className="fas fa-chart-bar"></i> {t('limits_title')}
        </button>
        <button className="transactions__limits-btn" onClick={() => setShowBillsPopup(true)}>
          <i className="fas fa-file-invoice-dollar"></i> {t('bills_title')}
          {urgentBillsCount > 0 && (
            <span className="transactions__bill-badge">{urgentBillsCount}</span>
          )}
        </button>
        <button className="transactions__limits-btn" onClick={() => setShowSavedFundsPopup(true)}>
          <i className="fas fa-piggy-bank"></i> {t('saved_funds_title')}
        </button>
      </div>

      {/* Таблица транзакций */}
      <div className="transactions__table-container">
        <table className="transactions__table">
          <thead>
            <tr>
              <th className="transactions__th-filter">
                <div className="transactions__filter-wrapper">
                  <span 
                    className={`transactions__filter-trigger ${filterDateRange.start ? 'transactions__filter-trigger--active' : ''}`}
                    onClick={() => setShowDatePicker(!showDatePicker)}
                  >
                    {getDateFilterText()}
                    {filterDateRange.start && <span className="transactions__filter-reset" onClick={(e) => {
                      e.stopPropagation();
                      clearDateFilter();
                    }}>✕</span>}
                  </span>
                  {showDatePicker && (
                    <div className="transactions__date-picker" ref={datePickerRef}>
                      <div className="transactions__date-picker-header">
                        <span>{t('transactions_select_date')}</span>
                      </div>
                      <div className="transactions__date-picker-inputs">
                        <input type="date" className="transactions__date-input" value={tempDateRange.start} onChange={(e) => setTempDateRange({...tempDateRange, start: e.target.value})} />
                        <span>—</span>
                        <input type="date" className="transactions__date-input" value={tempDateRange.end} onChange={(e) => setTempDateRange({...tempDateRange, end: e.target.value})} />
                      </div>
                      <div className="transactions__date-picker-buttons">
                        <button onClick={clearDateFilter} className="transactions__date-clear">{t('clear')}</button>
                        <button onClick={applyDateFilter} className="transactions__date-apply">{t('apply')}</button>
                      </div>
                    </div>
                  )}
                </div>
              </th>
              <th>{t('transactions_description')}</th>
              <th className="transactions__th-limit">{t('limit_column')}</th>
              <th className="transactions__th-filter">
                <div className="transactions__filter-wrapper">
                  <span 
                    className={`transactions__filter-trigger ${filterCategory !== 'all' ? 'transactions__filter-trigger--active' : ''}`}
                    onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
                  >
                    {getCategoryFilterText()}
                    {filterCategory !== 'all' && <span className="transactions__filter-reset" onClick={(e) => {
                      e.stopPropagation();
                      setFilterCategory('all');
                    }}>✕</span>}
                  </span>
                  {showCategoryDropdown && (
                    <div className="transactions__category-dropdown" ref={categoryDropdownRef}>
                      <div className={`transactions__category-option ${filterCategory === 'all' ? 'active' : ''}`} onClick={() => { setFilterCategory('all'); setShowCategoryDropdown(false); }}>
                        {t('transactions_all_categories')}
                      </div>
                      <div className="transactions__category-option transactions__manage-categories" onClick={() => { setShowCategoryDropdown(false); setShowEditCategoryPopup(true); }}>
                        <i className="fas fa-cog" style={{ marginRight: '8px' }}></i>
                        {t('transactions_manage_categories')}
                      </div>
                      <div className="transactions__dropdown-divider">{t('transactions_expenses')}</div>
                      {expenseCategories.map(cat => {
                        const spent = getCurrentMonthSpentByCategory(cat.id);
                        return (
                          <div key={cat.id} className={`transactions__category-option ${filterCategory === cat.id ? 'active' : ''}`} onClick={() => { setFilterCategory(cat.id); setShowCategoryDropdown(false); }}>
                            <span className="transactions__category-dot" style={{ backgroundColor: cat.color }}></span>
                            <div className="transactions__category-option-info">
                              <span className="transactions__category-option-name">{getCategoryName(cat.id)}</span>
                              {limitsData[cat.id] && (
                                <span className={`transactions__category-option-spent ${spent > limitsData[cat.id] * 0.8 ? 'transactions__category-option-spent--danger' : spent > limitsData[cat.id] * 0.5 ? 'transactions__category-option-spent--warning' : ''}`}>
                                  {formatAmount(spent)} / {formatAmount(limitsData[cat.id])}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      <div className="transactions__dropdown-divider">{t('transactions_incomes')}</div>
                      {incomeCategories.map(cat => (
                        <div key={cat.id} className={`transactions__category-option ${filterCategory === cat.id ? 'active' : ''}`} onClick={() => { setFilterCategory(cat.id); setShowCategoryDropdown(false); }}>
                          <span className="transactions__category-dot" style={{ backgroundColor: cat.color }}></span>
                          {getCategoryName(cat.id)}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </th>
              <th className="transactions__th-filter">
                <div className="transactions__filter-wrapper">
                  <span 
                    className={`transactions__filter-trigger ${(filterAmountMin || filterAmountMax) ? 'transactions__filter-trigger--active' : ''}`}
                    onClick={(e) => { e.stopPropagation(); setShowAmountDropdown(!showAmountDropdown); }}
                  >
                    {getAmountFilterText()}
                    {(filterAmountMin || filterAmountMax) && <span className="transactions__filter-reset" onClick={(e) => { e.stopPropagation(); clearAmountFilter(); }}>✕</span>}
                  </span>
                  {showAmountDropdown && (
                    <div className="transactions__amount-dropdown" ref={amountDropdownRef}>
                      <div className="transactions__amount-dropdown-header">
                        <span>{t('transactions_filter_amount')}</span>
                      </div>
                      <div className="transactions__amount-inputs">
                        <div className="transactions__amount-field">
                          <label>{t('transactions_from')}</label>
                          <input type="number" className="transactions__amount-input" value={tempAmountMin} onChange={(e) => setTempAmountMin(e.target.value)} placeholder="0" step="100" />
                        </div>
                        <div className="transactions__amount-field">
                          <label>{t('transactions_to')}</label>
                          <input type="number" className="transactions__amount-input" value={tempAmountMax} onChange={(e) => setTempAmountMax(e.target.value)} placeholder="100000" step="100" />
                        </div>
                      </div>
                      <div className="transactions__amount-presets">
                        <button onClick={() => { setTempAmountMin('1000'); setTempAmountMax(''); }} className="transactions__amount-preset">≥ 1000 {currencySymbol}</button>
                        <button onClick={() => { setTempAmountMin('5000'); setTempAmountMax(''); }} className="transactions__amount-preset">≥ 5000 {currencySymbol}</button>
                        <button onClick={() => { setTempAmountMin(''); setTempAmountMax('1000'); }} className="transactions__amount-preset">≤ 1000 {currencySymbol}</button>
                        <button onClick={() => { setTempAmountMin('1000'); setTempAmountMax('5000'); }} className="transactions__amount-preset">1000 - 5000 {currencySymbol}</button>
                      </div>
                      <div className="transactions__amount-buttons">
                        <button onClick={clearAmountFilter} className="transactions__amount-clear">{t('clear')}</button>
                        <button onClick={applyAmountFilter} className="transactions__amount-apply">{t('apply')}</button>
                      </div>
                    </div>
                  )}
                </div>
              </th>
              <th className="transactions__th-actions">
                {(filterCategory !== 'all' || filterDateRange.start || filterAmountMin || filterAmountMax) && (
                  <button className="transactions__clear-all-filters" onClick={handleClearFilters} title={t('clear')}>✕</button>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {displayedTransactions.length === 0 ? (
              <tr>
                <td colSpan="6" className="transactions__empty">
                  <div className="transactions__empty-state">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                      <path d="M9 5H7C5.89543 5 5 5.89543 5 7V19C5 20.1046 5.89543 21 7 21H17C18.1046 21 19 20.1046 19 19V7C19 5.89543 18.1046 5 17 5H15M9 5V3H15V5M9 5H15M12 12H15M12 16H15M9 12H9.01M9 16H9.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                    <p>{t('transactions_no_transactions')}</p>
                    <span>{t('transactions_add_first')}</span>
                  </div>
                </td>
              </tr>
            ) : (
              displayedTransactions.map((transaction, index) => {
                const limit = limitsData[transaction.category];
                const spent = transaction.type === 'expense' ? getCurrentMonthSpentByCategory(transaction.category) : 0;
                
                return (
                  <tr key={transaction.id} className="transactions__row" style={{ animationDelay: `${index * 0.03}s` }}>
                    <td className="transactions__cell-date">{formatDate(transaction.date)}</td>
                    <td className="transactions__cell-description">{transaction.description || t('transactions_no_description')}</td>
                    <td className="transactions__cell-limit">
                      {transaction.type === 'expense' ? (
                        <TableLimitBar spent={spent} limit={limit} formatAmount={formatAmount} />
                      ) : (
                        <span className="table-limit-bar__empty">—</span>
                      )}
                    </td>
                    <td className="transactions__cell-category">
                      <span className="transactions__category-badge" style={{ backgroundColor: getCategoryColor(transaction.category) + '15', color: getCategoryColor(transaction.category) }}>
                        <span className="transactions__category-dot" style={{ backgroundColor: getCategoryColor(transaction.category) }}></span>
                        {getCategoryName(transaction.category)}
                      </span>
                    </td>
                    <td className={`transactions__cell-amount ${transaction.type === 'income' ? 'income' : 'expense'}`}>
                      {transaction.type === 'income' ? '+' : '-'}{formatAmount(transaction.amount)}
                    </td>
                    <td className="transactions__cell-actions">
                      <button className="transactions__edit-btn" onClick={() => handleEditTransaction(transaction)} title={t('transactions_edit_hint')}>✎</button>
                      <button className="transactions__delete-btn" onClick={() => handleDeleteTransaction(transaction.id)} title={t('transactions_delete_hint')}>✕</button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        
        {hasMoreTransactions && (
          <div className="transactions__load-more">
            <button className="transactions__load-more-btn" onClick={loadMoreTransactions}>
              {t('transactions_load_more')} ({filteredTransactions.length - displayLimit} {t('transactions_operations')})
            </button>
          </div>
        )}
      </div>

      {/* Попап обязательных платежей */}
      {showBillsPopup && (
        <div className="transactions__popup-overlay" onClick={() => setShowBillsPopup(false)}>
          <div className="transactions__popup transactions__popup--wide" onClick={(e) => e.stopPropagation()}>
            <div className="transactions__popup-header">
              <h2 className="transactions__popup-title">
                <i className="fas fa-file-invoice-dollar" style={{ marginRight: '8px' }}></i>
                {t('bills_title')}
              </h2>
              <button className="transactions__popup-close" onClick={() => setShowBillsPopup(false)}>✕</button>
            </div>
            <div className="transactions__popup-body">
              <p className="transactions__limits-description">{t('bills_description')}</p>
              
              <div className="transactions__limits-list">
                {bills.length === 0 && !showAddBillForm && (
                  <div className="transactions__limits-empty">
                    <div className="transactions__limits-empty-icon">
                      <i className="fas fa-file-invoice"></i>
                    </div>
                    <p>{t('bills_no_bills')}</p>
                  </div>
                )}

                {bills.map(bill => {
                  const status = getBillStatus(bill);
                  const category = categories.find(c => c.id === bill.category);
                  
                  return (
                    <div key={bill.id} className={`transactions__bill-card transactions__bill-card--${status}`}>
                      <div className="transactions__bill-card-header">
                        <div className="transactions__bill-card-info">
                          <span className="transactions__category-dot" style={{ backgroundColor: category?.color || '#6B7280' }}></span>
                          <div>
                            <span className="transactions__bill-card-name">{bill.name}</span>
                            <span className="transactions__bill-card-date">
                              <i className="far fa-calendar-alt"></i> {t('bills_due_date')}: {bill.dueDate} {t('bills_day_of_month')}
                            </span>
                          </div>
                        </div>
                        <div className="transactions__bill-card-actions">
                          {status === 'paid' ? (
                            <span className="transactions__bill-status transactions__bill-status--paid">
                              <i className="fas fa-check-circle"></i> {t('bills_paid')}
                            </span>
                          ) : (
                            <button 
                              className="transactions__bill-pay-btn"
                              onClick={() => handlePayBill(bill)}
                              title={t('bills_pay_now')}
                            >
                              <i className="fas fa-check"></i> {t('bills_mark_paid')}
                            </button>
                          )}
                          <button 
                            className="transactions__limit-card-delete" 
                            onClick={() => handleDeleteBill(bill.id)}
                            title={t('bills_delete')}
                          >
                            <i className="fas fa-trash"></i>
                          </button>
                        </div>
                      </div>
                      <div className="transactions__bill-card-details">
                        <span className="transactions__bill-card-amount">{formatAmount(bill.amount)}</span>
                        <span className="transactions__bill-card-category">{getCategoryName(bill.category)}</span>
                      </div>
                      {status === 'overdue' && (
                        <div className="transactions__bill-warning transactions__bill-warning--overdue">
                          <i className="fas fa-exclamation-circle"></i> {t('bills_overdue_warning')}
                        </div>
                      )}
                      {status === 'upcoming' && (
                        <div className="transactions__bill-warning transactions__bill-warning--upcoming">
                          <i className="fas fa-clock"></i> {t('bills_upcoming_warning')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {showAddBillForm ? (
                <div className="transactions__add-limit-form">
                  <h4 className="transactions__add-limit-title">{t('bills_add_new')}</h4>
                  
                  <div className="transactions__form-group">
                    <label>{t('bills_name')}</label>
                    <input 
                      type="text" 
                      className={`transactions__input ${billErrors.name ? 'transactions__input--error' : ''}`} 
                      value={newBill.name} 
                      onChange={(e) => { setNewBill({...newBill, name: e.target.value}); setBillErrors({...billErrors, name: ''}); }} 
                      placeholder={t('bills_name_placeholder')}
                    />
                    {billErrors.name && <div className="transactions__error-message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{billErrors.name}</div>}
                  </div>
                  
                  <div className="transactions__form-group">
                    <label>{t('transactions_amount')} ({currencySymbol})</label>
                    <input 
                      type="number" 
                      className={`transactions__input ${billErrors.amount ? 'transactions__input--error' : ''}`} 
                      value={newBill.amount} 
                      onChange={(e) => { setNewBill({...newBill, amount: e.target.value}); setBillErrors({...billErrors, amount: ''}); }} 
                      placeholder="0" 
                      step="100"
                    />
                    {billErrors.amount && <div className="transactions__error-message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{billErrors.amount}</div>}
                  </div>
                  
                  <div className="transactions__form-group">
                    <label>{t('bills_category')}</label>
                    <select 
                      className={`transactions__input ${billErrors.category ? 'transactions__input--error' : ''}`}
                      value={newBill.category} 
                      onChange={(e) => { setNewBill({...newBill, category: e.target.value}); setBillErrors({...billErrors, category: ''}); }}
                    >
                      <option value="">{t('bills_select_category')}</option>
                      {expenseCategories.map(cat => (
                        <option key={cat.id} value={cat.id}>{getCategoryName(cat.id)}</option>
                      ))}
                    </select>
                    {billErrors.category && <div className="transactions__error-message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{billErrors.category}</div>}
                  </div>
                  
                  <div className="transactions__form-group">
                    <label>{t('bills_due_day')}</label>
                    <input 
                      type="number" 
                      className={`transactions__input ${billErrors.dueDate ? 'transactions__input--error' : ''}`} 
                      value={newBill.dueDate} 
                      onChange={(e) => { setNewBill({...newBill, dueDate: e.target.value}); setBillErrors({...billErrors, dueDate: ''}); }} 
                      placeholder="1-31" 
                      min="1" 
                      max="31"
                    />
                    {billErrors.dueDate && <div className="transactions__error-message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{billErrors.dueDate}</div>}
                  </div>
                  
                  <div className="transactions__form-group">
                    <label>{t('transactions_description')} ({t('bills_optional')})</label>
                    <input 
                      type="text" 
                      className="transactions__input" 
                      value={newBill.description} 
                      onChange={(e) => setNewBill({...newBill, description: e.target.value})} 
                      placeholder={t('bills_description_placeholder')}
                    />
                  </div>
                  
                  <div className="transactions__add-limit-actions">
                    <button className="transactions__cancel-btn" onClick={() => { setShowAddBillForm(false); setNewBill({ name: '', amount: '', category: '', dueDate: '', description: '' }); setBillErrors({}); }}>
                      {t('cancel')}
                    </button>
                    <button className="transactions__save-btn" onClick={handleAddBill}>
                      {t('add')}
                    </button>
                  </div>
                </div>
              ) : (
                <button 
                  className="transactions__add-limit-btn" 
                  onClick={() => setShowAddBillForm(true)}
                >
                  <i className="fas fa-plus"></i> {t('bills_add_new')}
                </button>
              )}
            </div>
            <div className="transactions__popup-footer">
              <button className="transactions__cancel-btn" onClick={() => setShowBillsPopup(false)}>{t('close')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Попап отложенных средств */}
      {showSavedFundsPopup && (
        <div className="transactions__popup-overlay" onClick={() => setShowSavedFundsPopup(false)}>
          <div className="transactions__popup transactions__popup--wide" onClick={(e) => e.stopPropagation()}>
            <div className="transactions__popup-header">
              <h2 className="transactions__popup-title">
                <i className="fas fa-piggy-bank" style={{ marginRight: '8px' }}></i>
                {t('saved_funds_title')}
              </h2>
              <button className="transactions__popup-close" onClick={() => setShowSavedFundsPopup(false)}>✕</button>
            </div>
            <div className="transactions__popup-body">
              <div className="transactions__saved-funds-balance">
                <span className="transactions__saved-funds-label">{t('saved_funds_total')}</span>
                <span className="transactions__saved-funds-value">{formatAmount(savedFunds)}</span>
              </div>

              <div className="transactions__saved-funds-actions">
                <div className="transactions__add-limit-form">
                  <h4 className="transactions__add-limit-title">
                    <i className="fas fa-arrow-down" style={{ color: '#87c278' }}></i> {t('saved_funds_save')}
                  </h4>
                  <p className="transactions__limits-description">{t('saved_funds_save_desc', { balance: formatAmount(balance) })}</p>
                  <div className="transactions__form-group">
                    <label>{t('transactions_amount')} ({currencySymbol})</label>
                    <input 
                      type="number" 
                      className={`transactions__input ${savedFundsError ? 'transactions__input--error' : ''}`} 
                      value={savedFundsAmount} 
                      onChange={(e) => { setSavedFundsAmount(e.target.value); setSavedFundsError(''); }} 
                      placeholder="0" 
                      step="100"
                      max={balance}
                    />
                    {savedFundsError && (
                      <div className="transactions__error-message">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                        </svg>
                        {savedFundsError}
                      </div>
                    )}
                  </div>
                  <button className="transactions__save-btn" onClick={handleSaveFunds} style={{ width: '100%' }}>
                    {t('saved_funds_save_btn')}
                  </button>
                </div>

                <div className="transactions__add-limit-form">
                  <h4 className="transactions__add-limit-title">
                    <i className="fas fa-arrow-up" style={{ color: '#da373f' }}></i> {t('saved_funds_withdraw')}
                  </h4>
                  <p className="transactions__limits-description">{t('saved_funds_withdraw_desc', { saved: formatAmount(savedFunds) })}</p>
                  <div className="transactions__form-group">
                    <label>{t('transactions_amount')} ({currencySymbol})</label>
                    <input 
                      type="number" 
                      className={`transactions__input ${withdrawError ? 'transactions__input--error' : ''}`} 
                      value={withdrawAmount} 
                      onChange={(e) => { setWithdrawAmount(e.target.value); setWithdrawError(''); }} 
                      placeholder="0" 
                      step="100"
                      max={savedFunds}
                    />
                    {withdrawError && (
                      <div className="transactions__error-message">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                        </svg>
                        {withdrawError}
                      </div>
                    )}
                  </div>
                  <button 
                    className="transactions__save-btn" 
                    onClick={handleWithdrawFunds} 
                    style={{ width: '100%', background: '#da373f' }}
                    disabled={savedFunds <= 0}
                  >
                    {t('saved_funds_withdraw_btn')}
                  </button>
                </div>
              </div>

              {savedFundsHistory.length > 0 && (
                <div className="transactions__saved-funds-history">
                  <h4 className="transactions__add-limit-title">{t('saved_funds_history')}</h4>
                  <div className="transactions__limits-list">
                    {savedFundsHistory.slice(0, 10).map(op => (
                      <div key={op.id} className="transactions__saved-funds-history-item">
                        <div className="transactions__saved-funds-history-info">
                          <i className={`fas ${op.type === 'save' ? 'fa-arrow-down' : 'fa-arrow-up'}`} 
                             style={{ color: op.type === 'save' ? '#87c278' : '#da373f' }}></i>
                          <span>{op.description}</span>
                        </div>
                        <div className="transactions__saved-funds-history-right">
                          <span className={`transactions__saved-funds-history-amount ${op.type === 'save' ? 'income' : 'expense'}`}>
                            {op.type === 'save' ? '+' : '-'}{formatAmount(op.amount)}
                          </span>
                          <span className="transactions__saved-funds-history-date">
                            {new Date(op.date).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="transactions__popup-footer">
              <button className="transactions__cancel-btn" onClick={() => setShowSavedFundsPopup(false)}>{t('close')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Попап добавления/редактирования транзакции */}
      {showAddPopup && (
        <div className="transactions__popup-overlay" onClick={() => { setShowAddPopup(false); setEditingTransaction(null); resetTransactionForm(); }}>
          <div className="transactions__popup" onClick={(e) => e.stopPropagation()}>
            <div className="transactions__popup-header">
              <h2 className="transactions__popup-title">{editingTransaction ? t('transactions_edit') : t('transactions_new')}</h2>
              <button className="transactions__popup-close" onClick={() => { setShowAddPopup(false); setEditingTransaction(null); resetTransactionForm(); }}>✕</button>
            </div>
            <div className="transactions__popup-body">
              <div className="transactions__form-group">
                <label>{t('transactions_type')}</label>
                <div className="transactions__type-buttons">
                  <button className={`transactions__type-btn ${newTransaction.type === 'expense' ? 'active-expense' : ''}`} onClick={() => { setNewTransaction({...newTransaction, type: 'expense', category: ''}); setErrors({...errors, category: ''}); }}>{t('transactions_type_expense')}</button>
                  <button className={`transactions__type-btn ${newTransaction.type === 'income' ? 'active-income' : ''}`} onClick={() => { setNewTransaction({...newTransaction, type: 'income', category: ''}); setErrors({...errors, category: ''}); }}>{t('transactions_type_income')}</button>
                </div>
              </div>
              <div className="transactions__form-group">
                <label>{t('transactions_description')}</label>
                <input type="text" className="transactions__input" value={newTransaction.description} onChange={(e) => setNewTransaction({...newTransaction, description: e.target.value})} placeholder={t('transactions_description_placeholder')} />
              </div>
              <div className="transactions__form-group">
                <label>{t('transactions_amount')} ({currencySymbol})</label>
                <input type="number" className={`transactions__input ${errors.amount ? 'transactions__input--error' : ''}`} value={newTransaction.amount} onChange={(e) => handleAmountChange(e.target.value)} placeholder="0" step="0.01" />
                {errors.amount && <div className="transactions__error-message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{errors.amount}</div>}
              </div>
              <div className="transactions__form-group">
                <label>{t('transactions_category')}</label>
                <div className={`transactions__categories-list ${errors.category ? 'transactions__categories-list--error' : ''}`}>
                  {(newTransaction.type === 'expense' ? expenseCategories : incomeCategories).map(cat => (
                    <button key={cat.id} className={`transactions__category-btn ${newTransaction.category === cat.id ? 'active' : ''}`} onClick={() => handleCategoryChange(cat.id)} style={{ backgroundColor: newTransaction.category === cat.id ? cat.color : 'transparent', color: newTransaction.category === cat.id ? 'white' : cat.color, borderColor: cat.color }}>
                      {getCategoryName(cat.id)}
                      {isCustomCategory(cat.id) && (
                        <span className="transactions__category-edit-icon" onClick={(e) => { e.stopPropagation(); setEditingCategory(cat); setNewCategory({ name: cat.name, type: cat.type, color: cat.color, limit: cat.limit ? cat.limit.toString() : '' }); setShowAddPopup(false); setShowEditCategoryPopup(true); }} title={t('transactions_edit_hint')}>
                          <i className="fas fa-pencil-alt"></i>
                        </span>
                      )}
                    </button>
                  ))}
                  <div className="transactions__category-actions-row">
                    <button className="transactions__add-category-btn" onClick={() => { setNewCategory({ name: '', type: newTransaction.type, color: '#4F46E5', limit: '' }); setShowAddPopup(false); setShowCategoryPopup(true); }}>
                      <i className="fas fa-plus"></i> {t('transactions_create_category')}
                    </button>
                    <button className="transactions__manage-categories-btn" onClick={() => { setShowAddPopup(false); setShowEditCategoryPopup(true); }}>
                      <i className="fas fa-cog"></i> {t('transactions_manage')}
                    </button>
                  </div>
                </div>
                {errors.category && <div className="transactions__error-message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{errors.category}</div>}
              </div>
              <div className="transactions__form-group">
                <label>{t('transactions_date')}</label>
                <input type="date" className="transactions__input" value={newTransaction.date} onChange={(e) => setNewTransaction({...newTransaction, date: e.target.value})} />
              </div>
            </div>
            <div className="transactions__popup-footer">
              <button className="transactions__cancel-btn" onClick={() => { setShowAddPopup(false); setEditingTransaction(null); resetTransactionForm(); }}>{t('cancel')}</button>
              <button className="transactions__save-btn" onClick={handleSaveTransaction}>{editingTransaction ? t('save') : t('add')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Попап добавления категории */}
      {showCategoryPopup && (
        <div className="transactions__popup-overlay" onClick={() => { setShowCategoryPopup(false); setShowAddPopup(true); setCategoryErrors({ name: '', limit: '' }); }}>
          <div className="transactions__popup transactions__popup--small" onClick={(e) => e.stopPropagation()}>
            <div className="transactions__popup-header">
              <h2 className="transactions__popup-title">{t('transactions_new_category')}</h2>
              <button className="transactions__popup-close" onClick={() => { setShowCategoryPopup(false); setShowAddPopup(true); setCategoryErrors({ name: '', limit: '' }); }}>✕</button>
            </div>
            <div className="transactions__popup-body">
              <div className="transactions__form-group">
                <label>{t('transactions_category_name')}</label>
                <input type="text" className={`transactions__input ${categoryErrors.name ? 'transactions__input--error' : ''}`} value={newCategory.name} onChange={(e) => { setNewCategory({...newCategory, name: e.target.value}); if (categoryErrors.name) setCategoryErrors({...categoryErrors, name: ''}); }} placeholder={t('transactions_name_placeholder')} />
                {categoryErrors.name && <div className="transactions__error-message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{categoryErrors.name}</div>}
              </div>
              <div className="transactions__form-group">
                <label>{t('transactions_category_type')}</label>
                <div className="transactions__type-buttons">
                  <button className={`transactions__type-btn ${newCategory.type === 'expense' ? 'active-expense' : ''}`} onClick={() => setNewCategory({...newCategory, type: 'expense'})}>{t('transactions_type_expense')}</button>
                  <button className={`transactions__type-btn ${newCategory.type === 'income' ? 'active-income' : ''}`} onClick={() => setNewCategory({...newCategory, type: 'income'})}>{t('transactions_type_income')}</button>
                </div>
              </div>
              <div className="transactions__form-group">
                <label>{t('transactions_category_color')}</label>
                <input type="color" className="transactions__color-input" value={newCategory.color} onChange={(e) => setNewCategory({...newCategory, color: e.target.value})} />
              </div>
              {newCategory.type === 'expense' && (
                <div className="transactions__form-group">
                  <label>{t('limit_label')} ({currencySymbol})</label>
                  <input 
                    type="number" 
                    className={`transactions__input ${categoryErrors.limit ? 'transactions__input--error' : ''}`} 
                    value={newCategory.limit} 
                    onChange={(e) => { setNewCategory({...newCategory, limit: e.target.value}); if (categoryErrors.limit) setCategoryErrors({...categoryErrors, limit: ''}); }} 
                    placeholder={t('limit_placeholder')} 
                    step="100" 
                    min="0"
                  />
                  {categoryErrors.limit && <div className="transactions__error-message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{categoryErrors.limit}</div>}
                </div>
              )}
            </div>
            <div className="transactions__popup-footer">
              <button className="transactions__cancel-btn" onClick={() => { setShowCategoryPopup(false); setShowAddPopup(true); setCategoryErrors({ name: '', limit: '' }); }}>{t('cancel')}</button>
              <button className="transactions__save-btn" onClick={handleAddCategory}>{t('create')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Попап управления категориями */}
      {showEditCategoryPopup && (
        <div className="transactions__popup-overlay" onClick={() => { setShowEditCategoryPopup(false); setEditingCategory(null); setCategoryErrors({ name: '', limit: '' }); }}>
          <div className="transactions__popup transactions__popup--medium" onClick={(e) => e.stopPropagation()}>
            <div className="transactions__popup-header">
              <h2 className="transactions__popup-title">{editingCategory ? t('transactions_edit_category') : t('transactions_manage_categories')}</h2>
              <button className="transactions__popup-close" onClick={() => { setShowEditCategoryPopup(false); setEditingCategory(null); setCategoryErrors({ name: '', limit: '' }); }}>✕</button>
            </div>
            <div className="transactions__popup-body">
              {editingCategory ? (
                <>
                  <div className="transactions__form-group">
                    <label>{t('transactions_category_name')}</label>
                    <input type="text" className={`transactions__input ${categoryErrors.name ? 'transactions__input--error' : ''}`} value={newCategory.name} onChange={(e) => { setNewCategory({...newCategory, name: e.target.value}); if (categoryErrors.name) setCategoryErrors({...categoryErrors, name: ''}); }} />
                    {categoryErrors.name && <div className="transactions__error-message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{categoryErrors.name}</div>}
                  </div>
                  <div className="transactions__form-group">
                    <label>{t('transactions_category_type')}</label>
                    <div className="transactions__type-buttons">
                      <button className={`transactions__type-btn ${newCategory.type === 'expense' ? 'active-expense' : ''}`} onClick={() => setNewCategory({...newCategory, type: 'expense'})}>{t('transactions_type_expense')}</button>
                      <button className={`transactions__type-btn ${newCategory.type === 'income' ? 'active-income' : ''}`} onClick={() => setNewCategory({...newCategory, type: 'income'})}>{t('transactions_type_income')}</button>
                    </div>
                  </div>
                  <div className="transactions__form-group">
                    <label>{t('transactions_category_color')}</label>
                    <input type="color" className="transactions__color-input" value={newCategory.color} onChange={(e) => setNewCategory({...newCategory, color: e.target.value})} />
                  </div>
                  {newCategory.type === 'expense' && (
                    <div className="transactions__form-group">
                      <label>{t('limit_label')} ({currencySymbol})</label>
                      <input 
                        type="number" 
                        className={`transactions__input ${categoryErrors.limit ? 'transactions__input--error' : ''}`} 
                        value={newCategory.limit} 
                        onChange={(e) => { setNewCategory({...newCategory, limit: e.target.value}); if (categoryErrors.limit) setCategoryErrors({...categoryErrors, limit: ''}); }} 
                        placeholder={t('limit_placeholder')} 
                        step="100" 
                        min="0"
                      />
                      {categoryErrors.limit && <div className="transactions__error-message"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>{categoryErrors.limit}</div>}
                    </div>
                  )}
                  <div className="transactions__category-actions">
                    {isCustomCategory(editingCategory.id) && (
                      <button className="transactions__delete-category-btn" onClick={() => handleDeleteCategory(editingCategory.id)}>
                        <i className="fas fa-trash"></i> {t('transactions_delete_category')}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="transactions__all-categories">
                  <div className="transactions__category-section">
                    <h4>{t('transactions_expenses')}</h4>
                    {expenseCategories.map(cat => (
                      <div key={cat.id} className="transactions__category-item-edit">
                        <div className="transactions__category-info">
                          <span className="transactions__category-dot" style={{ backgroundColor: cat.color }}></span>
                          <span className="transactions__category-name-edit">{getCategoryName(cat.id)}</span>
                        </div>
                        <button className="transactions__category-edit-btn" onClick={() => handleEditCategory(cat)}><i className="fas fa-edit"></i></button>
                      </div>
                    ))}
                  </div>
                  <div className="transactions__category-section">
                    <h4>{t('transactions_incomes')}</h4>
                    {incomeCategories.map(cat => (
                      <div key={cat.id} className="transactions__category-item-edit">
                        <div className="transactions__category-info">
                          <span className="transactions__category-dot" style={{ backgroundColor: cat.color }}></span>
                          <span className="transactions__category-name-edit">{getCategoryName(cat.id)}</span>
                        </div>
                        <button className="transactions__category-edit-btn" onClick={() => handleEditCategory(cat)}><i className="fas fa-edit"></i></button>
                      </div>
                    ))}
                  </div>
                  <button className="transactions__create-category-btn" onClick={() => { setNewCategory({ name: '', type: 'expense', color: '#4F46E5', limit: '' }); setShowEditCategoryPopup(false); setShowCategoryPopup(true); }}>
                    <i className="fas fa-plus"></i> {t('transactions_create_new_category')}
                  </button>
                </div>
              )}
            </div>
            {editingCategory && (
              <div className="transactions__popup-footer">
                <button className="transactions__cancel-btn" onClick={() => { setEditingCategory(null); setCategoryErrors({ name: '', limit: '' }); }}>{t('cancel')}</button>
                <button className="transactions__save-btn" onClick={handleSaveEditedCategory}>{t('save')}</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Попап управления лимитами */}
      {showLimitsPopup && (
        <div className="transactions__popup-overlay" onClick={() => setShowLimitsPopup(false)}>
          <div className="transactions__popup transactions__popup--wide" onClick={(e) => e.stopPropagation()}>
            <div className="transactions__popup-header">
              <h2 className="transactions__popup-title">{t('limits_title')}</h2>
              <button className="transactions__popup-close" onClick={() => setShowLimitsPopup(false)}>✕</button>
            </div>
            <div className="transactions__popup-body">
              <p className="transactions__limits-description">{t('limits_description')}</p>
              
              <div className="transactions__limits-list">
                {Object.keys(limitsData).length === 0 && !showAddLimitForm && (
                  <div className="transactions__limits-empty">
                    <div className="transactions__limits-empty-icon">
                      <i className="fas fa-tachometer-alt"></i>
                    </div>
                    <p>{t('limits_no_limits')}</p>
                  </div>
                )}

                {expenseCategories
                  .filter(cat => limitsData[cat.id])
                  .map(cat => {
                    const spent = getCurrentMonthSpentByCategory(cat.id);
                    const limit = limitsData[cat.id];
                    return (
                      <div key={cat.id} className="transactions__limit-card-full">
                        <div className="transactions__limit-card-header">
                          <div className="transactions__limit-card-category">
                            <span className="transactions__category-dot" style={{ backgroundColor: cat.color }}></span>
                            <span className="transactions__limit-card-name">{getCategoryName(cat.id)}</span>
                          </div>
                          <div className="transactions__limit-card-actions">
                            <button 
                              className="transactions__limit-card-delete" 
                              onClick={() => handleDeleteLimit(cat.id)}
                              title={t('limit_delete')}
                            >
                              <i className="fas fa-trash"></i>
                            </button>
                          </div>
                        </div>
                        <div className="transactions__limit-card-edit-row">
                          <input 
                            type="number" 
                            className="transactions__limit-input" 
                            value={limit} 
                            onChange={(e) => handleEditLimit(cat.id, e.target.value)} 
                            step="100" 
                            min="0"
                          />
                          <span className="transactions__limit-currency">{currencySymbol}</span>
                        </div>
                        <CategoryLimitBar 
                          spent={spent} 
                          limit={limit} 
                          formatAmount={formatAmount} 
                          t={t} 
                        />
                      </div>
                    );
                  })}
              </div>

              {showAddLimitForm ? (
                <div className="transactions__add-limit-form">
                  <h4 className="transactions__add-limit-title">{t('limit_add_new')}</h4>
                  
                  {categoriesWithoutLimits.length === 0 ? (
                    <p className="transactions__add-limit-all-set">{t('limit_all_set')}</p>
                  ) : (
                    <>
                      <div className="transactions__form-group">
                        <label>{t('limit_select_category_label')}</label>
                        <select 
                          className="transactions__input" 
                          value={newLimitCategory} 
                          onChange={(e) => { setNewLimitCategory(e.target.value); setNewLimitError(''); }}
                        >
                          <option value="">{t('limit_select_category_placeholder')}</option>
                          {categoriesWithoutLimits.map(cat => (
                            <option key={cat.id} value={cat.id}>{getCategoryName(cat.id)}</option>
                          ))}
                        </select>
                      </div>
                      <div className="transactions__form-group">
                        <label>{t('limit_amount_label')} ({currencySymbol})</label>
                        <input 
                          type="number" 
                          className={`transactions__input ${newLimitError ? 'transactions__input--error' : ''}`} 
                          value={newLimitAmount} 
                          onChange={(e) => { setNewLimitAmount(e.target.value); setNewLimitError(''); }} 
                          placeholder="10000" 
                          step="100" 
                          min="0"
                        />
                        {newLimitError && (
                          <div className="transactions__error-message">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                            </svg>
                            {newLimitError}
                          </div>
                        )}
                      </div>
                      <div className="transactions__add-limit-actions">
                        <button className="transactions__cancel-btn" onClick={() => { setShowAddLimitForm(false); setNewLimitCategory(''); setNewLimitAmount(''); setNewLimitError(''); }}>
                          {t('cancel')}
                        </button>
                        <button className="transactions__save-btn" onClick={handleAddNewLimit}>
                          {t('add')}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <button 
                  className="transactions__add-limit-btn" 
                  onClick={() => setShowAddLimitForm(true)}
                  disabled={categoriesWithoutLimits.length === 0}
                >
                  <i className="fas fa-plus"></i> {t('limit_add_new')}
                </button>
              )}
            </div>
            <div className="transactions__popup-footer">
              <button className="transactions__cancel-btn" onClick={() => setShowLimitsPopup(false)}>{t('close')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Попап подтверждения */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm}
        onCancel={closeConfirmDialog}
        confirmText={confirmDialog.confirmText}
        cancelText={confirmDialog.cancelText}
      />
    </div>
  );
};

export default Transactions;