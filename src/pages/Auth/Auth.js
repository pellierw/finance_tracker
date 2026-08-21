import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser, getDefaultCategories } from '../../utils/userHelpers';
import { useLanguage } from '../../context/LanguageContext';
import './Auth.css';

const Auth = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [isLogin, setIsLogin] = useState(true);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showNotification, setShowNotification] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState('');
  const [notificationType, setNotificationType] = useState('success');

  // Форма входа
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Форма регистрации
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  // Форма восстановления пароля
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState(1);
  const [generatedCode, setGeneratedCode] = useState('');

  // Проверяем, авторизован ли уже пользователь
  useEffect(() => {
    const currentUser = getCurrentUser();
    if (currentUser) {
      navigate('/dashboard');
    }
  }, [navigate]);

  const showMessage = (message, type = 'success') => {
    setNotificationMessage(message);
    setNotificationType(type);
    setShowNotification(true);
    setTimeout(() => setShowNotification(false), 3000);
  };

  // РЕГИСТРАЦИЯ
  const handleRegister = () => {
    if (!regName || !regEmail || !regPassword || !regConfirmPassword) {
      showMessage(t('error_fill_all_fields'), 'error');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      showMessage(t('error_passwords_not_match'), 'error');
      return;
    }

    if (regPassword.length < 6) {
      showMessage(t('error_new_password_short'), 'error');
      return;
    }

    const users = JSON.parse(localStorage.getItem('users') || '[]');

    if (users.find(u => u.email === regEmail)) {
      showMessage(t('error_email_exists'), 'error');
      return;
    }

    const newUser = {
      id: Date.now().toString(),
      name: regName,
      email: regEmail,
      password: regPassword,
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(regName)}&background=4F46E5&color=fff`,
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    localStorage.setItem('users', JSON.stringify(users));

    localStorage.setItem(`transactions_${newUser.id}`, JSON.stringify([]));
    localStorage.setItem(`categories_${newUser.id}`, JSON.stringify(getDefaultCategories()));

    localStorage.setItem('current_user', JSON.stringify(newUser));

    showMessage(t('auth_register_success'), 'success');
    
    setTimeout(() => {
      navigate('/dashboard');
    }, 1500);
  };

  // ВХОД
  const handleLogin = () => {
    if (!loginEmail || !loginPassword) {
      showMessage(t('error_enter_email_password'), 'error');
      return;
    }

    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const user = users.find(u => u.email === loginEmail && u.password === loginPassword);

    if (!user) {
      showMessage(t('error_invalid_credentials'), 'error');
      return;
    }

    localStorage.setItem('current_user', JSON.stringify(user));
    showMessage(`${t('auth_welcome_back')}, ${user.name}!`, 'success');
    
    setTimeout(() => {
      navigate('/dashboard');
    }, 1500);
  };

  // ВОССТАНОВЛЕНИЕ ПАРОЛЯ — Шаг 1: Отправка кода
  const handleSendResetCode = () => {
    if (!resetEmail) {
      showMessage(t('error_enter_email'), 'error');
      return;
    }

    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const user = users.find(u => u.email === resetEmail);

    if (!user) {
      showMessage(t('error_email_not_found'), 'error');
      return;
    }

    // Генерируем 6-значный код
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedCode(code);
    
    // Показываем код в уведомлении (демонстрация)
    showMessage(`${t('auth_reset_code_sent')}: ${code}`, 'success');
    
    // Сохраняем код временно
    localStorage.setItem(`reset_code_${resetEmail}`, code);
    
    setResetStep(2);
  };

  // ВОССТАНОВЛЕНИЕ ПАРОЛЯ — Шаг 2: Проверка кода и установка нового пароля
  const handleResetPassword = () => {
    if (!resetCode || !newPassword) {
      showMessage(t('error_fill_all_fields'), 'error');
      return;
    }

    if (newPassword.length < 6) {
      showMessage(t('error_new_password_short'), 'error');
      return;
    }

    const savedCode = localStorage.getItem(`reset_code_${resetEmail}`);

    if (resetCode !== savedCode) {
      showMessage(t('auth_invalid_code'), 'error');
      return;
    }

    // Обновляем пароль
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const userIndex = users.findIndex(u => u.email === resetEmail);

    if (userIndex === -1) {
      showMessage(t('error_email_not_found'), 'error');
      return;
    }

    users[userIndex].password = newPassword;
    localStorage.setItem('users', JSON.stringify(users));

    // Удаляем использованный код
    localStorage.removeItem(`reset_code_${resetEmail}`);

    showMessage(t('auth_password_reset_success'), 'success');
    
    // Возвращаемся на форму входа
    setTimeout(() => {
      setIsForgotPassword(false);
      setIsLogin(true);
      setResetStep(1);
      setResetEmail('');
      setResetCode('');
      setNewPassword('');
      setLoginEmail(resetEmail);
    }, 1500);
  };

  // Повторная отправка кода
  const handleResendCode = () => {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedCode(code);
    localStorage.setItem(`reset_code_${resetEmail}`, code);
    showMessage(`${t('auth_reset_code_resent')}: ${code}`, 'success');
  };

  const clearForms = () => {
    setLoginEmail('');
    setLoginPassword('');
    setRegName('');
    setRegEmail('');
    setRegPassword('');
    setRegConfirmPassword('');
    setResetEmail('');
    setResetCode('');
    setNewPassword('');
    setResetStep(1);
  };

  const switchToForgotPassword = () => {
    setIsForgotPassword(true);
    setIsLogin(false);
    clearForms();
  };

  const switchToLogin = () => {
    setIsForgotPassword(false);
    setIsLogin(true);
    clearForms();
  };

  const switchToRegister = () => {
    setIsForgotPassword(false);
    setIsLogin(false);
    clearForms();
  };

  // Форма восстановления пароля
  if (isForgotPassword) {
    return (
      <div className="auth-page">
        <div className="auth-page__container">
          <div className="auth-page__brand">
            <h1 className="auth-page__title">Finance Tracker</h1>
            <p className="auth-page__subtitle">{t('auth_reset_password_title')}</p>
          </div>

          <div className="auth-page__card">
            {resetStep === 1 ? (
              <div className="auth-page__form">
                <p className="auth-page__reset-info">{t('auth_reset_step1_info')}</p>
                
                <div className="auth-page__input-group">
                  <i className="fas fa-envelope"></i>
                  <input
                    type="email"
                    className="auth-page__input"
                    placeholder={t('settings_email_placeholder')}
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSendResetCode()}
                  />
                </div>

                <button 
                  className="auth-page__button auth-page__button--primary" 
                  onClick={handleSendResetCode}
                  disabled={loading}
                >
                  {t('auth_send_code')}
                </button>

                <button 
                  className="auth-page__link-btn"
                  onClick={switchToLogin}
                >
                  ← {t('auth_back_to_login')}
                </button>
              </div>
            ) : (
              <div className="auth-page__form">
                <p className="auth-page__reset-info">
                  {t('auth_reset_step2_info', { email: resetEmail })}
                </p>

                <div className="auth-page__input-group">
                  <i className="fas fa-key"></i>
                  <input
                    type="text"
                    className="auth-page__input"
                    placeholder={t('auth_enter_code')}
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    maxLength={6}
                    onKeyPress={(e) => e.key === 'Enter' && handleResetPassword()}
                  />
                </div>

                <div className="auth-page__input-group">
                  <i className="fas fa-lock"></i>
                  <input
                    type="password"
                    className="auth-page__input"
                    placeholder={t('auth_new_password')}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleResetPassword()}
                  />
                </div>

                <button 
                  className="auth-page__button auth-page__button--primary" 
                  onClick={handleResetPassword}
                >
                  {t('auth_reset_password_btn')}
                </button>

                <button 
                  className="auth-page__link-btn"
                  onClick={handleResendCode}
                >
                  {t('auth_resend_code')}
                </button>

                <button 
                  className="auth-page__link-btn"
                  onClick={switchToLogin}
                >
                  ← {t('auth_back_to_login')}
                </button>
              </div>
            )}
          </div>

          {showNotification && (
            <div className={`auth-page__notification auth-page__notification--${notificationType}`}>
              {notificationMessage}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Форма входа / регистрации
  return (
    <div className="auth-page">
      <div className="auth-page__container">
        <div className="auth-page__brand">
          <h1 className="auth-page__title">Finance Tracker</h1>
          <p className="auth-page__subtitle">{t('auth_subtitle')}</p>
        </div>

        <div className="auth-page__card">
          <div className="auth-page__tabs">
            <button
              className={`auth-page__tab ${isLogin ? 'auth-page__tab--active' : ''}`}
              onClick={() => {
                setIsLogin(true);
                clearForms();
              }}
            >
              {t('auth_login')}
            </button>
            <button
              className={`auth-page__tab ${!isLogin ? 'auth-page__tab--active' : ''}`}
              onClick={() => {
                setIsLogin(false);
                clearForms();
              }}
            >
              {t('auth_register')}
            </button>
          </div>

          {isLogin ? (
            <div className="auth-page__form">
              <div className="auth-page__input-group">
                <i className="fas fa-envelope"></i>
                <input
                  type="email"
                  className="auth-page__input"
                  placeholder={t('settings_email_placeholder')}
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
                />
              </div>

              <div className="auth-page__input-group">
                <i className="fas fa-lock"></i>
                <input
                  type="password"
                  className="auth-page__input"
                  placeholder={t('auth_password')}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
                />
              </div>

              <button 
                className="auth-page__button auth-page__button--primary" 
                onClick={handleLogin}
                disabled={loading}
              >
                {loading ? `${t('auth_logging_in')}...` : t('auth_login_btn')}
              </button>

              <button 
                className="auth-page__forgot-btn"
                onClick={switchToForgotPassword}
              >
                {t('auth_forgot_password')}
              </button>
            </div>
          ) : (
            <div className="auth-page__form">
              <div className="auth-page__input-group">
                <i className="fas fa-user"></i>
                <input
                  type="text"
                  className="auth-page__input"
                  placeholder={t('settings_name_placeholder')}
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                />
              </div>

              <div className="auth-page__input-group">
                <i className="fas fa-envelope"></i>
                <input
                  type="email"
                  className="auth-page__input"
                  placeholder={t('settings_email_placeholder')}
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                />
              </div>

              <div className="auth-page__input-group">
                <i className="fas fa-lock"></i>
                <input
                  type="password"
                  className="auth-page__input"
                  placeholder={t('auth_password_hint')}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                />
              </div>

              <div className="auth-page__input-group">
                <i className="fas fa-check-circle"></i>
                <input
                  type="password"
                  className="auth-page__input"
                  placeholder={t('auth_confirm_password')}
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                />
              </div>

              <button 
                className="auth-page__button auth-page__button--primary" 
                onClick={handleRegister}
              >
                {t('auth_register_btn')}
              </button>
            </div>
          )}
        </div>

        {showNotification && (
          <div className={`auth-page__notification auth-page__notification--${notificationType}`}>
            {notificationMessage}
          </div>
        )}
      </div>
    </div>
  );
};

export default Auth;