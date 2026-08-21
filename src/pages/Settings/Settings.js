import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getCurrentUser,
  getUserSettings,
  saveUserSettings,
  getDefaultCategories
} from '../../utils/userHelpers';
import { useLanguage } from '../../context/LanguageContext';
import './Settings.css';

// Маппинг символов к кодам (для обратной совместимости)
const currencyMap = {
  '₽': 'RUB',
  '$': 'USD',
  '€': 'EUR',
  '£': 'GBP',
  '¥': 'JPY',
  'CNY': 'CNY'
};

const Settings = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Состояния для настроек
  const [currency, setCurrency] = useState('RUB');
  const [darkMode, setDarkMode] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [language, setLanguage] = useState('ru');
  
  // Редактирование профиля
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [profileErrors, setProfileErrors] = useState({ name: '', email: '' });
  
  // Смена пароля
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState({ oldPassword: '', newPassword: '', confirmNewPassword: '' });
  
  // Попап удаления аккаунта
  const [showDeletePopup, setShowDeletePopup] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  
  // Попапы очистки данных
  const [showClearTransactionsPopup, setShowClearTransactionsPopup] = useState(false);
  const [showClearCategoriesPopup, setShowClearCategoriesPopup] = useState(false);
  const [showClearSettingsPopup, setShowClearSettingsPopup] = useState(false);
  const [clearDataConfirmText, setClearDataConfirmText] = useState('');
  
  // Уведомления
  const [showNotification, setShowNotification] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState('');
  const [notificationType, setNotificationType] = useState('success');

  // FAQ раскрывающиеся секции
  const [openFaqItems, setOpenFaqItems] = useState({});

  // Расширенные настройки уведомлений
  const [notificationSettings, setNotificationSettings] = useState({
    emailNotifications: true,
    billReminders: true,
    dailyDigest: false,
    limitAlerts: true
  });

  const loadNotificationSettings = () => {
    const settings = getUserSettings();
    setNotificationSettings({
      emailNotifications: settings.emailNotifications !== undefined ? settings.emailNotifications : true,
      billReminders: settings.billReminders !== undefined ? settings.billReminders : true,
      dailyDigest: settings.dailyDigest !== undefined ? settings.dailyDigest : false,
      limitAlerts: settings.limitAlerts !== undefined ? settings.limitAlerts : true,
    });
  };

  // Загрузка данных при монтировании
  useEffect(() => {
    const user = getCurrentUser();
    if (!user) {
      navigate('/auth');
      return;
    }
    setCurrentUser(user);
    setEditName(user.name);
    setEditEmail(user.email);
    setEditAvatar(user.avatar || '');
    loadSettings();
    loadNotificationSettings();
    setIsLoading(false);
  }, [navigate]);

  const showMessage = (message, type = 'success') => {
    setNotificationMessage(message);
    setNotificationType(type);
    setShowNotification(true);
    setTimeout(() => setShowNotification(false), 3000);
  };

  // Применение темы
  const applyTheme = (isDark) => {
    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  };

  const loadSettings = () => {
    const settings = getUserSettings();
    
    const savedCurrency = settings.currency;
    if (savedCurrency && currencyMap[savedCurrency]) {
      setCurrency(currencyMap[savedCurrency]);
    } else if (savedCurrency) {
      setCurrency(savedCurrency);
    } else {
      setCurrency('RUB');
    }
    
    const savedDarkMode = settings.darkMode || false;
    setDarkMode(savedDarkMode);
    setNotifications(settings.notifications !== undefined ? settings.notifications : true);
    setLanguage(settings.language || 'ru');
    
    // Применяем тему при загрузке
    applyTheme(savedDarkMode);
  };

  // Следим за изменением darkMode и применяем тему
  useEffect(() => {
    applyTheme(darkMode);
  }, [darkMode]);

  const saveSettingsToStorage = (newSettings) => {
    saveUserSettings(newSettings);
  };

  const validateProfile = () => {
    const errors = { name: '', email: '' };
    let isValid = true;

    if (!editName.trim()) {
      errors.name = t('error_name_required');
      isValid = false;
    } else if (editName.trim().length < 2) {
      errors.name = t('error_name_short');
      isValid = false;
    }

    if (!editEmail.trim()) {
      errors.email = t('error_email_required');
      isValid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editEmail)) {
      errors.email = t('error_email_invalid');
      isValid = false;
    }

    setProfileErrors(errors);
    return isValid;
  };

  const validatePassword = () => {
    const errors = { oldPassword: '', newPassword: '', confirmNewPassword: '' };
    let isValid = true;

    if (!oldPassword) {
      errors.oldPassword = t('error_password_required');
      isValid = false;
    }

    if (!newPassword) {
      errors.newPassword = t('error_new_password_required');
      isValid = false;
    } else if (newPassword.length < 6) {
      errors.newPassword = t('error_new_password_short');
      isValid = false;
    }

    if (!confirmNewPassword) {
      errors.confirmNewPassword = t('error_confirm_password_required');
      isValid = false;
    } else if (newPassword !== confirmNewPassword) {
      errors.confirmNewPassword = t('error_passwords_not_match');
      isValid = false;
    }

    setPasswordErrors(errors);
    return isValid;
  };

  const handleUpdateProfile = () => {
  if (!validateProfile()) return;
  
  // Проверяем, какой аватар у пользователя сейчас
  const currentAvatar = editAvatar || currentUser.avatar;
  const isDefaultAvatar = !currentAvatar || currentAvatar.includes('ui-avatars.com/api');
  const isCustomAvatar = currentAvatar && !currentAvatar.includes('ui-avatars.com/api');
  
  let avatarToSave;
  
  if (isCustomAvatar) {
    // Пользователь загрузил свою картинку — сохраняем её
    avatarToSave = currentAvatar;
  } else {
    // Стандартный аватар — генерируем заново с новым именем
    avatarToSave = `https://ui-avatars.com/api/?name=${encodeURIComponent(editName)}&background=4F46E5&color=fff&size=200`;
  }
  
  const users = JSON.parse(localStorage.getItem('users') || '[]');
  const userIndex = users.findIndex(u => u.id === currentUser.id);
  users[userIndex].name = editName;
  users[userIndex].email = editEmail;
  users[userIndex].avatar = avatarToSave;
  localStorage.setItem('users', JSON.stringify(users));
  
  const updatedUser = { 
    ...currentUser, 
    name: editName, 
    email: editEmail, 
    avatar: avatarToSave 
  };
  localStorage.setItem('current_user', JSON.stringify(updatedUser));
  setCurrentUser(updatedUser);
  setIsEditingProfile(false);
  setProfileErrors({ name: '', email: '' });
  window.dispatchEvent(new Event('userUpdated'));
  showMessage(t('settings_profile_updated'), 'success');
};

  const handleCancelEditProfile = () => {
    setEditName(currentUser.name);
    setEditEmail(currentUser.email);
    setEditAvatar(currentUser.avatar || '');
    setProfileErrors({ name: '', email: '' });
    setIsEditingProfile(false);
  };

  const handleChangePassword = () => {
    if (!validatePassword()) return;
    
    if (oldPassword !== currentUser.password) {
      setPasswordErrors({ ...passwordErrors, oldPassword: t('error_password_wrong') });
      return;
    }
    
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const userIndex = users.findIndex(u => u.id === currentUser.id);
    users[userIndex].password = newPassword;
    localStorage.setItem('users', JSON.stringify(users));
    
    const updatedUser = { ...currentUser, password: newPassword };
    localStorage.setItem('current_user', JSON.stringify(updatedUser));
    setCurrentUser(updatedUser);
    
    setShowChangePassword(false);
    setOldPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordErrors({ oldPassword: '', newPassword: '', confirmNewPassword: '' });
    showMessage(t('settings_password_changed'), 'success');
  };

  const handleCancelChangePassword = () => {
    setShowChangePassword(false);
    setOldPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordErrors({ oldPassword: '', newPassword: '', confirmNewPassword: '' });
  };

  const handleSaveAllSettings = () => {
    const settings = { 
      currency, 
      darkMode, 
      notifications, 
      language,
      emailNotifications: notificationSettings.emailNotifications,
      billReminders: notificationSettings.billReminders,
      dailyDigest: notificationSettings.dailyDigest,
      limitAlerts: notificationSettings.limitAlerts,
    };
    saveSettingsToStorage(settings);
    
    // Применяем тему сразу при сохранении
    applyTheme(darkMode);
    
    window.dispatchEvent(new CustomEvent('currencyChanged', { detail: currency }));
    window.dispatchEvent(new CustomEvent('languageChanged', { detail: language }));
    window.dispatchEvent(new Event('themeChanged'));

    showMessage(t('settings_saved'), 'success');
  };

  // Очистка транзакций
  const handleClearTransactions = () => {
    if (clearDataConfirmText !== (language === 'ru' ? 'СБРОС' : 'RESET')) {
      showMessage(t('settings_clear_data_confirm_error'), 'error');
      return;
    }
    
    localStorage.setItem(`transactions_${currentUser.id}`, JSON.stringify([]));
    localStorage.setItem(`bills_${currentUser.id}`, JSON.stringify([]));
    localStorage.setItem(`savedFunds_${currentUser.id}`, JSON.stringify(0));
    localStorage.setItem(`savedFundsHistory_${currentUser.id}`, JSON.stringify([]));
    
    const settings = getUserSettings();
    settings.customGoal = null;
    saveUserSettings(settings);
    
    setShowClearTransactionsPopup(false);
    setClearDataConfirmText('');
    
    window.dispatchEvent(new Event('transactionsUpdated'));
    window.dispatchEvent(new Event('savedFundsUpdated'));
    
    showMessage(t('settings_clear_transactions_success'), 'success');
  };

  // Сброс категорий к стандартным
  const handleResetCategories = () => {
    if (clearDataConfirmText !== (language === 'ru' ? 'СБРОС' : 'RESET')) {
      showMessage(t('settings_clear_data_confirm_error'), 'error');
      return;
    }
    
    localStorage.setItem(`categories_${currentUser.id}`, JSON.stringify(getDefaultCategories()));
    
    setShowClearCategoriesPopup(false);
    setClearDataConfirmText('');
    
    window.dispatchEvent(new Event('transactionsUpdated'));
    
    showMessage(t('settings_reset_categories_success'), 'success');
  };

  // Сброс настроек
  const handleResetSettings = () => {
    if (clearDataConfirmText !== (language === 'ru' ? 'СБРОС' : 'RESET')) {
      showMessage(t('settings_clear_data_confirm_error'), 'error');
      return;
    }
    
    // Сбрасываем настройки по умолчанию
    const defaultSettings = {
      currency: 'RUB',
      darkMode: false,
      notifications: true,
      language: language,
      emailNotifications: true,
      billReminders: true,
      dailyDigest: false,
      limitAlerts: true
    };
    
    saveUserSettings(defaultSettings);
    
    // Обновляем состояние компонента
    setCurrency('RUB');
    setDarkMode(false);
    setNotifications(true);
    setNotificationSettings({
      emailNotifications: true,
      billReminders: true,
      dailyDigest: false,
      limitAlerts: true
    });
    
    applyTheme(false);
    
    setShowClearSettingsPopup(false);
    setClearDataConfirmText('');
    
    window.dispatchEvent(new Event('themeChanged'));
    window.dispatchEvent(new Event('currencyChanged'));
    window.dispatchEvent(new Event('languageChanged'));
    
    showMessage(t('settings_reset_settings_success'), 'success');
  };

  const handleDeleteAccount = () => {
    if (deleteConfirmText !== (language === 'ru' ? 'УДАЛИТЬ' : 'DELETE')) {
      showMessage(t('error_delete_confirm'), 'error');
      return;
    }
    
    localStorage.removeItem(`transactions_${currentUser.id}`);
    localStorage.removeItem(`categories_${currentUser.id}`);
    localStorage.removeItem(`settings_${currentUser.id}`);
    localStorage.removeItem(`bills_${currentUser.id}`);
    localStorage.removeItem(`savedFunds_${currentUser.id}`);
    localStorage.removeItem(`savedFundsHistory_${currentUser.id}`);
    
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const filteredUsers = users.filter(u => u.id !== currentUser.id);
    localStorage.setItem('users', JSON.stringify(filteredUsers));
    
    localStorage.removeItem('current_user');
    navigate('/auth');
  };

  // Обработчик написания в поддержку
  const handleContactSupport = () => {
    const subject = encodeURIComponent('Finance Tracker - Вопрос/Проблема');
    const body = encodeURIComponent(`Здравствуйте!\n\nИмя: ${currentUser.name}\nEmail: ${currentUser.email}\n\nВопрос/Проблема:\n`);
    window.location.href = `mailto:support@financetracker.com?subject=${subject}&body=${body}`;
  };

  // Переключение FAQ пункта
  const toggleFaqItem = (index) => {
    setOpenFaqItems(prev => ({ ...prev, [index]: !prev[index] }));
  };

  // Общая функция для открытия попапа с подтверждением
  const openClearPopup = (type) => {
    setClearDataConfirmText('');
    if (type === 'transactions') setShowClearTransactionsPopup(true);
    if (type === 'categories') setShowClearCategoriesPopup(true);
    if (type === 'settings') setShowClearSettingsPopup(true);
  };

  if (isLoading || !currentUser) {
    return (
      <div className="settings">
        <div className="settings__loading">{t('loading')}</div>
      </div>
    );
  }

  return (
    <div className="settings">
      <div className="settings__container">
        <div className="settings__header">
          <h1 className="settings__title">{t('settings_title')}</h1>
        </div>

        {showNotification && (
          <div className={`notification notification--${notificationType}`}>
            {notificationMessage}
          </div>
        )}

        {/* Профиль */}
        <div className="settings__section">
          <h2 className="settings__section-title">{t('settings_profile')}</h2>
          
          <div className="profile">
            <div className="profile__avatar-section">
  <div className="profile__avatar-container">
    <label className={`profile__avatar-wrapper ${isEditingProfile ? 'profile__avatar-wrapper--editable' : ''}`} title={t('settings_avatar_hint')}>
      <img 
        src={isEditingProfile ? (editAvatar || currentUser.avatar) : currentUser.avatar} 
        alt={currentUser.name} 
      />
      {isEditingProfile && (
        <>
          <div className="profile__avatar-overlay">
            <i className="fas fa-camera"></i>
          </div>
          <input
            type="file"
            className="profile__avatar-input"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files[0];
              if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                  setEditAvatar(event.target.result);
                };
                reader.readAsDataURL(file);
              }
            }}
          />
        </>
      )}
    </label>
  </div>
  
  {isEditingProfile && editAvatar && !editAvatar.includes('ui-avatars.com/api') && (
    <button 
      className="profile__avatar-reset"
      onClick={() => {
        const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(editName || currentUser.name || 'User')}&background=4F46E5&color=fff&size=200`;
        setEditAvatar(avatarUrl);
      }}
      title={t('settings_avatar_reset')}
    >
      <i className="fas fa-undo"></i>
    </button>
  )}
</div>
            
            {isEditingProfile ? (
              <div className="profile__edit">
                <div className="profile__field">
                  <label>{t('settings_name')}</label>
                  <input
                    type="text"
                    className={`settings__input ${profileErrors.name ? 'settings__input--error' : ''}`}
                    value={editName}
                    onChange={(e) => {
                      setEditName(e.target.value);
                      if (profileErrors.name) setProfileErrors({...profileErrors, name: ''});
                    }}
                    placeholder={t('settings_name_placeholder')}
                  />
                  {profileErrors.name && (
                    <span className="settings__error">{profileErrors.name}</span>
                  )}
                </div>
                
                <div className="profile__field">
                  <label>{t('settings_email')}</label>
                  <input
                    type="email"
                    className={`settings__input ${profileErrors.email ? 'settings__input--error' : ''}`}
                    value={editEmail}
                    onChange={(e) => {
                      setEditEmail(e.target.value);
                      if (profileErrors.email) setProfileErrors({...profileErrors, email: ''});
                    }}
                    placeholder={t('settings_email_placeholder')}
                  />
                  {profileErrors.email && (
                    <span className="settings__error">{profileErrors.email}</span>
                  )}
                </div>
                
                <div className="profile__edit-buttons">
                  <button className="settings__button settings__button--primary" onClick={handleUpdateProfile}>
                    {t('save')}
                  </button>
                  <button className="settings__button settings__button--secondary" onClick={handleCancelEditProfile}>
                    {t('cancel')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="profile__info">
                <div className="profile__name">{currentUser.name}</div>
                <div className="profile__email">{currentUser.email}</div>
                <button className="settings__button settings__button--secondary" onClick={() => {
                  setEditName(currentUser.name);
                  setEditEmail(currentUser.email);
                  setEditAvatar(currentUser.avatar || '');
                  setIsEditingProfile(true);
                }}>
                  <i className="fas fa-edit"></i> {t('settings_edit_profile')}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Безопасность */}
        <div className="settings__section">
          <h2 className="settings__section-title">{t('settings_security')}</h2>
          
          {!showChangePassword ? (
            <button className="settings__button settings__button--secondary" onClick={() => setShowChangePassword(true)}>
              <i className="fas fa-lock"></i> {t('settings_change_password')}
            </button>
          ) : (
            <div className="security__change-password">
              <div className="security__field">
                <label>{t('settings_current_password')}</label>
                <input
                  type="password"
                  className={`settings__input ${passwordErrors.oldPassword ? 'settings__input--error' : ''}`}
                  placeholder={t('settings_enter_current_password')}
                  value={oldPassword}
                  onChange={(e) => {
                    setOldPassword(e.target.value);
                    if (passwordErrors.oldPassword) setPasswordErrors({...passwordErrors, oldPassword: ''});
                  }}
                />
                {passwordErrors.oldPassword && (
                  <span className="settings__error">{passwordErrors.oldPassword}</span>
                )}
              </div>
              
              <div className="security__field">
                <label>{t('settings_new_password')}</label>
                <input
                  type="password"
                  className={`settings__input ${passwordErrors.newPassword ? 'settings__input--error' : ''}`}
                  placeholder={t('settings_password_hint')}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordErrors.newPassword) setPasswordErrors({...passwordErrors, newPassword: ''});
                  }}
                />
                {passwordErrors.newPassword && (
                  <span className="settings__error">{passwordErrors.newPassword}</span>
                )}
              </div>
              
              <div className="security__field">
                <label>{t('settings_confirm_password')}</label>
                <input
                  type="password"
                  className={`settings__input ${passwordErrors.confirmNewPassword ? 'settings__input--error' : ''}`}
                  placeholder={t('settings_password_confirm_hint')}
                  value={confirmNewPassword}
                  onChange={(e) => {
                    setConfirmNewPassword(e.target.value);
                    if (passwordErrors.confirmNewPassword) setPasswordErrors({...passwordErrors, confirmNewPassword: ''});
                  }}
                />
                {passwordErrors.confirmNewPassword && (
                  <span className="settings__error">{passwordErrors.confirmNewPassword}</span>
                )}
              </div>
              
              <div className="security__buttons">
                <button className="settings__button settings__button--primary" onClick={handleChangePassword}>
                  {t('confirm')}
                </button>
                <button className="settings__button settings__button--secondary" onClick={handleCancelChangePassword}>
                  {t('cancel')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Настройки приложения */}
        <div className="settings__section">
          <h2 className="settings__section-title">{t('settings_app')}</h2>
          
          <div className="settings__option">
            <label className="settings__label">{t('settings_currency')}</label>
            <select className="settings__select" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option value="RUB">{t('currency_rub')} (₽)</option>
              <option value="USD">{t('currency_usd')} ($)</option>
              <option value="EUR">{t('currency_eur')} (€)</option>
              <option value="GBP">{t('currency_gbp')} (£)</option>
              <option value="JPY">{t('currency_jpy')} (¥)</option>
              <option value="CNY">{t('currency_cny')} (¥)</option>
            </select>
          </div>

          <div className="settings__option">
            <label className="settings__label">{t('settings_language')}</label>
            <select className="settings__select" value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="ru">{t('lang_ru')}</option>
              <option value="en">{t('lang_en')}</option>
            </select>
          </div>

          <div className="settings__option">
            <label className="settings__label settings__label--toggle">
              <span>{t('settings_dark_theme')}</span>
              <input 
                type="checkbox" 
                checked={darkMode} 
                onChange={(e) => setDarkMode(e.target.checked)} 
              />
              <span className="settings__toggle-slider"></span>
            </label>
          </div>

          {/* Расширенные настройки уведомлений */}
          {notifications && (
            <div className="settings__notification-details">
              <div className="settings__option">
                <label className="settings__label settings__label--toggle">
                  <span>{t('settings_email_notifications')}</span>
                  <input 
                    type="checkbox" 
                    checked={notificationSettings.emailNotifications} 
                    onChange={(e) => setNotificationSettings(prev => ({ ...prev, emailNotifications: e.target.checked }))} 
                  />
                  <span className="settings__toggle-slider"></span>
                </label>
              </div>

              {notificationSettings.emailNotifications && (
                <>
                  <div className="settings__option settings__option--sub">
                    <label className="settings__label settings__label--toggle">
                      <span>{t('settings_bill_reminders')}</span>
                      <input 
                        type="checkbox" 
                        checked={notificationSettings.billReminders} 
                        onChange={(e) => setNotificationSettings(prev => ({ ...prev, billReminders: e.target.checked }))}
                      />
                      <span className="settings__toggle-slider"></span>
                    </label>
                  </div>

                  <div className="settings__option settings__option--sub">
                    <label className="settings__label settings__label--toggle">
                      <span>{t('settings_daily_digest')}</span>
                      <input 
                        type="checkbox" 
                        checked={notificationSettings.dailyDigest} 
                        onChange={(e) => setNotificationSettings(prev => ({ ...prev, dailyDigest: e.target.checked }))}
                      />
                      <span className="settings__toggle-slider"></span>
                    </label>
                  </div>

                  <div className="settings__option settings__option--sub">
                    <label className="settings__label settings__label--toggle">
                      <span>{t('settings_limit_alerts')}</span>
                      <input 
                        type="checkbox" 
                        checked={notificationSettings.limitAlerts} 
                        onChange={(e) => setNotificationSettings(prev => ({ ...prev, limitAlerts: e.target.checked }))}
                      />
                      <span className="settings__toggle-slider"></span>
                    </label>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Управление данными - внутри блока настроек приложения */}
          <div className="settings__data-management">
            <h3 className="settings__subsection-title">{t('settings_data_management')}</h3>
            <div className="settings__data-buttons">
              <button 
                className="settings__button settings__button--warning" 
                onClick={() => openClearPopup('transactions')}
              >
                <i className="fas fa-trash-alt"></i> {t('settings_clear_transactions')}
              </button>
              <button 
                className="settings__button settings__button--warning" 
                onClick={() => openClearPopup('categories')}
              >
                <i className="fas fa-tags"></i> {t('settings_reset_categories')}
              </button>
              <button 
                className="settings__button settings__button--warning" 
                onClick={() => openClearPopup('settings')}
              >
                <i className="fas fa-sliders-h"></i> {t('settings_reset_settings')}
              </button>
            </div>
          </div>
        </div>

        {/* Техническая поддержка */}
        <div className="settings__section">
          <h2 className="settings__section-title">{t('settings_support')}</h2>
          
          {/* FAQ */}
          <div className="settings__faq">
            <div className="settings__faq-item">
              <button 
                className={`settings__faq-question ${openFaqItems[0] ? 'settings__faq-question--open' : ''}`}
                onClick={() => toggleFaqItem(0)}
              >
                <span>{t('faq_1_question')}</span>
                <i className={`fas fa-chevron-${openFaqItems[0] ? 'up' : 'down'}`}></i>
              </button>
              {openFaqItems[0] && (
                <div className="settings__faq-answer">
                  {t('faq_1_answer')}
                </div>
              )}
            </div>

            <div className="settings__faq-item">
              <button 
                className={`settings__faq-question ${openFaqItems[1] ? 'settings__faq-question--open' : ''}`}
                onClick={() => toggleFaqItem(1)}
              >
                <span>{t('faq_2_question')}</span>
                <i className={`fas fa-chevron-${openFaqItems[1] ? 'up' : 'down'}`}></i>
              </button>
              {openFaqItems[1] && (
                <div className="settings__faq-answer">
                  {t('faq_2_answer')}
                </div>
              )}
            </div>

            <div className="settings__faq-item">
              <button 
                className={`settings__faq-question ${openFaqItems[2] ? 'settings__faq-question--open' : ''}`}
                onClick={() => toggleFaqItem(2)}
              >
                <span>{t('faq_3_question')}</span>
                <i className={`fas fa-chevron-${openFaqItems[2] ? 'up' : 'down'}`}></i>
              </button>
              {openFaqItems[2] && (
                <div className="settings__faq-answer">
                  {t('faq_3_answer')}
                </div>
              )}
            </div>

            <div className="settings__faq-item">
              <button 
                className={`settings__faq-question ${openFaqItems[3] ? 'settings__faq-question--open' : ''}`}
                onClick={() => toggleFaqItem(3)}
              >
                <span>{t('faq_4_question')}</span>
                <i className={`fas fa-chevron-${openFaqItems[3] ? 'up' : 'down'}`}></i>
              </button>
              {openFaqItems[3] && (
                <div className="settings__faq-answer">
                  {t('faq_4_answer')}
                </div>
              )}
            </div>
          </div>

          <button className="settings__button settings__button--primary" onClick={handleContactSupport}>
            <i className="fas fa-envelope"></i> {t('settings_contact_support')}
          </button>
        </div>
        
        {/* Опасная зона */}
        <div className="settings__section settings__section--danger">
          <h2 className="settings__section-title settings__section-title--danger">{t('settings_danger_zone')}</h2>
          <p className="settings__danger-text">
            {t('settings_danger_text')}
          </p>
          <button 
            className="settings__button settings__button--danger" 
            onClick={() => setShowDeletePopup(true)}
          >
            <i className="fas fa-trash"></i> {t('settings_delete_account')}
          </button>
        </div>

        {/* О приложении - маленький блок в самом конце */}
        <div className="settings__about">
          <div className="settings__about-icon">
            <i className="fas fa-chart-line"></i>
          </div>
          <h3 className="settings__about-title">Finance Tracker</h3>
          <p className="settings__about-version">{t('settings_version')} 2.0.0</p>
          <p className="settings__about-description">
            {t('settings_about_description')}
          </p>
          <div className="settings__about-links">
            <a href="#" className="settings__about-link" onClick={(e) => e.preventDefault()}>
              <i className="fab fa-github"></i> GitHub
            </a>
            <a href="#" className="settings__about-link" onClick={(e) => e.preventDefault()}>
              <i className="fab fa-telegram"></i> Telegram
            </a>
            <a href="#" className="settings__about-link" onClick={(e) => e.preventDefault()}>
              <i className="fas fa-globe"></i> Website
            </a>
          </div>
          <p className="settings__about-copyright">
            © 2026 Finance Tracker. {t('settings_all_rights_reserved')}
          </p>
        </div>
      </div>

      {/* Фиксированная кнопка сохранения */}
      <button 
        className="settings__save-all-btn settings__save-all-btn--fixed" 
        onClick={handleSaveAllSettings}
        title={t('settings_save_all')}
      >
        <i className="fas fa-save"></i>
        {t('settings_save_all')}
      </button>

      {/* Попап удаления аккаунта */}
      {showDeletePopup && (
        <div className="settings__popup-overlay" onClick={() => setShowDeletePopup(false)}>
          <div className="settings__popup" onClick={(e) => e.stopPropagation()}>
            <div className="settings__popup-header">
              <div className="settings__popup-icon">⚠️</div>
              <h3 className="settings__popup-title">{t('settings_delete_account_title')}</h3>
            </div>
            <div className="settings__popup-body">
              <p className="settings__popup-text">
                {t('settings_delete_account_text')}
              </p>
              <p className="settings__popup-text">
                {t('settings_delete_confirm')}
              </p>
              <input
                type="text"
                className="settings__input"
                placeholder={t('settings_delete_input')}
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                autoFocus
              />
            </div>
            <div className="settings__popup-footer">
              <button className="settings__button settings__button--secondary" onClick={() => {
                setShowDeletePopup(false);
                setDeleteConfirmText('');
              }}>
                {t('cancel')}
              </button>
              <button 
                className="settings__button settings__button--danger" 
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText !== (language === 'ru' ? 'УДАЛИТЬ' : 'DELETE')}
              >
                {t('settings_delete_forever')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Попап очистки транзакций */}
      {showClearTransactionsPopup && (
        <div className="settings__popup-overlay" onClick={() => setShowClearTransactionsPopup(false)}>
          <div className="settings__popup" onClick={(e) => e.stopPropagation()}>
            <div className="settings__popup-header">
              <div className="settings__popup-icon settings__popup-icon--warning">🗑️</div>
              <h3 className="settings__popup-title">{t('settings_clear_transactions_title')}</h3>
            </div>
            <div className="settings__popup-body">
              <p className="settings__popup-text">
                {t('settings_clear_transactions_warning')}
              </p>
              <p className="settings__popup-text settings__popup-text--bold">
                {t('settings_clear_data_confirm_warning')}
              </p>
              <p className="settings__popup-text">
                {t('settings_clear_confirm')}
              </p>
              <input
                type="text"
                className="settings__input"
                placeholder={t('settings_clear_input')}
                value={clearDataConfirmText}
                onChange={(e) => setClearDataConfirmText(e.target.value)}
                autoFocus
              />
            </div>
            <div className="settings__popup-footer">
              <button className="settings__button settings__button--secondary" onClick={() => {
                setShowClearTransactionsPopup(false);
                setClearDataConfirmText('');
              }}>
                {t('cancel')}
              </button>
              <button 
                className="settings__button settings__button--warning" 
                onClick={handleClearTransactions}
                disabled={clearDataConfirmText !== (language === 'ru' ? 'СБРОС' : 'RESET')}
              >
                {t('settings_clear_data_confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Попап сброса категорий */}
      {showClearCategoriesPopup && (
        <div className="settings__popup-overlay" onClick={() => setShowClearCategoriesPopup(false)}>
          <div className="settings__popup" onClick={(e) => e.stopPropagation()}>
            <div className="settings__popup-header">
              <div className="settings__popup-icon settings__popup-icon--warning">🏷️</div>
              <h3 className="settings__popup-title">{t('settings_reset_categories_title')}</h3>
            </div>
            <div className="settings__popup-body">
              <p className="settings__popup-text">
                {t('settings_reset_categories_warning')}
              </p>
              <p className="settings__popup-text settings__popup-text--bold">
                {t('settings_clear_data_confirm_warning')}
              </p>
              <p className="settings__popup-text">
                {t('settings_clear_confirm')}
              </p>
              <input
                type="text"
                className="settings__input"
                placeholder={t('settings_clear_input')}
                value={clearDataConfirmText}
                onChange={(e) => setClearDataConfirmText(e.target.value)}
                autoFocus
              />
            </div>
            <div className="settings__popup-footer">
              <button className="settings__button settings__button--secondary" onClick={() => {
                setShowClearCategoriesPopup(false);
                setClearDataConfirmText('');
              }}>
                {t('cancel')}
              </button>
              <button 
                className="settings__button settings__button--warning" 
                onClick={handleResetCategories}
                disabled={clearDataConfirmText !== (language === 'ru' ? 'СБРОС' : 'RESET')}
              >
                {t('settings_clear_data_confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Попап сброса настроек */}
      {showClearSettingsPopup && (
        <div className="settings__popup-overlay" onClick={() => setShowClearSettingsPopup(false)}>
          <div className="settings__popup" onClick={(e) => e.stopPropagation()}>
            <div className="settings__popup-header">
              <div className="settings__popup-icon settings__popup-icon--warning">⚙️</div>
              <h3 className="settings__popup-title">{t('settings_reset_settings_title')}</h3>
            </div>
            <div className="settings__popup-body">
              <p className="settings__popup-text">
                {t('settings_reset_settings_warning')}
              </p>
              <p className="settings__popup-text settings__popup-text--bold">
                {t('settings_clear_data_confirm_warning')}
              </p>
              <p className="settings__popup-text">
                {t('settings_clear_confirm')}
              </p>
              <input
                type="text"
                className="settings__input"
                placeholder={t('settings_clear_input')}
                value={clearDataConfirmText}
                onChange={(e) => setClearDataConfirmText(e.target.value)}
                autoFocus
              />
            </div>
            <div className="settings__popup-footer">
              <button className="settings__button settings__button--secondary" onClick={() => {
                setShowClearSettingsPopup(false);
                setClearDataConfirmText('');
              }}>
                {t('cancel')}
              </button>
              <button 
                className="settings__button settings__button--warning" 
                onClick={handleResetSettings}
                disabled={clearDataConfirmText !== (language === 'ru' ? 'СБРОС' : 'RESET')}
              >
                {t('settings_clear_data_confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;