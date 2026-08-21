import React, { useState, useEffect } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { getCurrentUser, getUserSettings, saveUserSettings } from '../../utils/userHelpers';
import { useLanguage } from '../../context/LanguageContext';
import { useCurrency } from '../../context/CurrencyContext';
import './Sidebar.css';

// База советов дня
const DAILY_TIPS = [
  { id: 1, icon: 'piggy-bank', color: '#87c278', tip_key: 'daily_tip_1' },
  { id: 2, icon: 'chart-line', color: '#557db3', tip_key: 'daily_tip_2' },
  { id: 3, icon: 'wallet', color: '#c5a43b', tip_key: 'daily_tip_3' },
  { id: 4, icon: 'lightbulb', color: '#f39c12', tip_key: 'daily_tip_4' },
  { id: 5, icon: 'calculator', color: '#9b59b6', tip_key: 'daily_tip_5' },
  { id: 6, icon: 'shield-alt', color: '#27ae60', tip_key: 'daily_tip_6' },
  { id: 7, icon: 'bullseye', color: '#e74c3c', tip_key: 'daily_tip_7' },
  { id: 8, icon: 'balance-scale', color: '#3498db', tip_key: 'daily_tip_8' },
  { id: 9, icon: 'hand-holding-usd', color: '#71b460', tip_key: 'daily_tip_9' },
  { id: 10, icon: 'gem', color: '#764ba2', tip_key: 'daily_tip_10' },
];

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, language } = useLanguage();
  const { formatAmount, currencySymbol } = useCurrency();
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [showLogoutPopup, setShowLogoutPopup] = useState(false);
  const [dailyTip, setDailyTip] = useState(null);
  const [upcomingBills, setUpcomingBills] = useState([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  // Определяем, мобильное ли устройство
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (!mobile) {
        setIsMobileMenuOpen(false);
      }
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Закрываем меню при переходе на другую страницу (на мобильных)
  useEffect(() => {
    if (isMobile) {
      setIsMobileMenuOpen(false);
    }
  }, [location, isMobile]);

  // Загружаем пользователя и тему при монтировании
  useEffect(() => {
    loadUser();
    loadTheme();
    loadDailyTip();
    loadUpcomingBills();
    
    window.addEventListener('userUpdated', handleUserUpdate);
    window.addEventListener('themeChanged', handleThemeChange);
    window.addEventListener('transactionsUpdated', loadUpcomingBills);
    
    return () => {
      window.removeEventListener('userUpdated', handleUserUpdate);
      window.removeEventListener('themeChanged', handleThemeChange);
      window.removeEventListener('transactionsUpdated', loadUpcomingBills);
    };
  }, []);

  const handleUserUpdate = () => {
    loadUser();
  };

  const handleThemeChange = () => {
    loadTheme();
  };

  const loadUser = () => {
    const user = getCurrentUser();
    setCurrentUser(user);
  };

  const loadTheme = () => {
    const settings = getUserSettings();
    const darkMode = settings.darkMode || false;
    setIsDarkTheme(darkMode);
    applyTheme(darkMode);
  };

  const applyTheme = (isDark) => {
    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  };

  const loadDailyTip = () => {
    const today = new Date().toDateString();
    const savedTipDate = localStorage.getItem('dailyTipDate');
    const savedTipId = localStorage.getItem('dailyTipId');
    
    if (savedTipDate === today && savedTipId) {
      const tip = DAILY_TIPS.find(t => t.id === parseInt(savedTipId));
      if (tip) {
        setDailyTip(tip);
        return;
      }
    }
    
    const randomIndex = Math.floor(Math.random() * DAILY_TIPS.length);
    const newTip = DAILY_TIPS[randomIndex];
    
    localStorage.setItem('dailyTipDate', today);
    localStorage.setItem('dailyTipId', newTip.id.toString());
    
    setDailyTip(newTip);
  };

  const loadUpcomingBills = () => {
    const user = getCurrentUser();
    if (!user) {
      setUpcomingBills([]);
      return;
    }

    const savedBills = localStorage.getItem(`bills_${user.id}`);
    const bills = savedBills ? JSON.parse(savedBills) : [];
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    
    const userTransactions = localStorage.getItem(`transactions_${user.id}`);
    const transactions = userTransactions ? JSON.parse(userTransactions) : [];
    
    const upcoming = bills.filter(bill => {
      const isPaid = transactions.some(t => {
        const tDate = new Date(t.date);
        return (
          t.type === 'expense' &&
          t.category === bill.category &&
          t.description?.toLowerCase().includes(bill.name.toLowerCase()) &&
          tDate.getMonth() === currentMonth &&
          tDate.getFullYear() === currentYear
        );
      });

      if (isPaid) return false;

      const dueDay = parseInt(bill.dueDate);
      const dueDateThisMonth = new Date(currentYear, currentMonth, dueDay);
      dueDateThisMonth.setHours(23, 59, 59, 999);
      
      const diffDays = Math.ceil((dueDateThisMonth - today) / (1000 * 60 * 60 * 24));
      
      return diffDays <= 3;
    });

    setUpcomingBills(upcoming);
  };

  const toggleTheme = () => {
    const newTheme = !isDarkTheme;
    setIsDarkTheme(newTheme);
    applyTheme(newTheme);
    
    const settings = getUserSettings();
    settings.darkMode = newTheme;
    saveUserSettings(settings);
    
    window.dispatchEvent(new Event('themeChanged'));
  };

  const handleLogout = () => {
    localStorage.removeItem('current_user');
    navigate('/auth');
  };

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  const getBillUrgency = (bill) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    
    const dueDay = parseInt(bill.dueDate);
    const dueDateThisMonth = new Date(currentYear, currentMonth, dueDay);
    dueDateThisMonth.setHours(23, 59, 59, 999);
    
    const diffDays = Math.ceil((dueDateThisMonth - today) / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) return 'overdue';
    if (diffDays <= 1) return 'urgent';
    return 'upcoming';
  };

  return (
    <>
      {/* Кнопка гамбургер (только на мобильных) */}
      {isMobile && (
        <button 
          className="sidebar__hamburger" 
          onClick={toggleMobileMenu}
          aria-label="Меню"
        >
          <i className="fas fa-bars"></i>
        </button>
      )}
      
      {/* Оверлей (затемнение фона при открытом меню на мобильных) */}
      {isMobile && isMobileMenuOpen && (
        <div className="sidebar__overlay" onClick={closeMobileMenu}></div>
      )}
      
      {/* Сайдбар */}
      <nav className={`sidebar ${isMobile && isMobileMenuOpen ? 'sidebar--open' : ''}`}>
        {/* Пользователь сверху */}
        <div className="sidebar__user">
          <div className="sidebar__user-icon">
            {currentUser?.avatar ? (
              <img 
                src={currentUser.avatar} 
                alt={currentUser.name} 
                className="sidebar__user-avatar"
              />
            ) : (
              <i className="fas fa-user-circle"></i>
            )}
          </div>
          <span className="sidebar__user-name">{currentUser?.name || t('sidebar_user')}</span>
        </div>

        {/* Навигация по центру */}
        <ul className="sidebar__nav">
          <li className="sidebar__nav-item">
            <NavLink 
              to="/dashboard" 
              className={({ isActive }) => 
                isActive ? 'sidebar__nav-link sidebar__nav-link--active' : 'sidebar__nav-link'
              }
              onClick={closeMobileMenu}
            >
              <i className="sidebar__nav-icon fas fa-home"></i>
              <span>{t('sidebar_home')}</span>
            </NavLink>
          </li>
          <li className="sidebar__nav-item">
            <NavLink 
              to="/transactions" 
              className={({ isActive }) => 
                isActive ? 'sidebar__nav-link sidebar__nav-link--active' : 'sidebar__nav-link'
              }
              onClick={closeMobileMenu}
            >
              <i className="sidebar__nav-icon fas fa-exchange-alt"></i>
              <span>{t('sidebar_transactions')}</span>
            </NavLink>
          </li>
          <li className="sidebar__nav-item">
            <NavLink 
              to="/analytics" 
              className={({ isActive }) => 
                isActive ? 'sidebar__nav-link sidebar__nav-link--active' : 'sidebar__nav-link'
              }
              onClick={closeMobileMenu}
            >
              <i className="sidebar__nav-icon fas fa-chart-pie"></i>
              <span>{t('sidebar_analytics')}</span>
            </NavLink>
          </li>
          <li className="sidebar__nav-item">
            <NavLink 
              to="/forecast" 
              className={({ isActive }) => 
                isActive ? 'sidebar__nav-link sidebar__nav-link--active' : 'sidebar__nav-link'
              }
              onClick={closeMobileMenu}
            >
              <i className="sidebar__nav-icon fas fa-chart-line"></i>
              <span>{t('sidebar_forecast')}</span>
            </NavLink>
          </li>
        </ul>

        {/* Дополнительная информация под навигацией */}
        <div className="sidebar__info">
          {/* Напоминания об обязательных платежах */}
          {upcomingBills.length > 0 && (
            <div className="sidebar__bills-reminder">
              <div className="sidebar__bills-reminder-header">
                <i className="fas fa-file-invoice-dollar" style={{ color: upcomingBills.some(b => getBillUrgency(b) === 'overdue') ? '#da373f' : '#c5a43b' }}></i>
                <span style={{ color: upcomingBills.some(b => getBillUrgency(b) === 'overdue') ? '#da373f' : '#c5a43b' }}>{t('sidebar_bills_reminder')}</span>
              </div>
              <div className="sidebar__bills-reminder-list">
                {upcomingBills.slice(0, 3).map(bill => {
                  const urgency = getBillUrgency(bill);
                  return (
                    <div key={bill.id} className={`sidebar__bill-reminder-item sidebar__bill-reminder-item--${urgency}`}>
                      <span className="sidebar__bill-reminder-name">{bill.name}</span>
                      <span className="sidebar__bill-reminder-amount">{formatAmount(bill.amount)}</span>
                    </div>
                  );
                })}
                {upcomingBills.length > 3 && (
                  <div className="sidebar__bill-reminder-more">
                    +{t('sidebar_bills_more', { count: upcomingBills.length - 3 })}
                  </div>
                )}
              </div>
            </div>
          )}
          {/* Совет дня */}
          {dailyTip && (
            <div className="sidebar__daily-tip">
              <div className="sidebar__daily-tip-header">
                <i className={`fas fa-${dailyTip.icon}`} style={{ color: dailyTip.color }}></i>
                <span>{t('sidebar_daily_tip')}</span>
              </div>
              <p className="sidebar__daily-tip-text">{t(dailyTip.tip_key)}</p>
            </div>
          )}
        </div>

        {/* Футер с горизонтальными кнопками-иконками */}
        <div className="sidebar__footer">
          <button className="sidebar__footer-btn" onClick={() => setShowLogoutPopup(true)} title={t('sidebar_logout')}>
            <i className="fas fa-sign-out-alt"></i>
          </button>
          <Link to="/settings" className="sidebar__footer-btn" onClick={closeMobileMenu} title={t('sidebar_settings')}>
            <i className="fas fa-cog"></i>
          </Link>
          <button className="sidebar__footer-btn" onClick={toggleTheme} title={isDarkTheme ? t('sidebar_theme_light') : t('sidebar_theme_dark')}>
            <i className={`fas ${isDarkTheme ? 'fa-sun' : 'fa-moon'}`}></i>
          </button>
        </div>
      </nav>

      {/* Попап подтверждения выхода */}
      {showLogoutPopup && (
        <div className="popup-overlay" onClick={() => setShowLogoutPopup(false)}>
          <div className="popup-container popup-container--small" onClick={(e) => e.stopPropagation()}>
            <div className="popup-header popup-header--warning">
              <h3 className="popup-title">{t('sidebar_logout_confirm')}</h3>
            </div>
            <div className="popup-content">
              <p className="popup-text">
                {t('sidebar_logout_text')}
              </p>
              <p className="popup-text popup-text--secondary">
                {t('sidebar_logout_hint')}
              </p>
            </div>
            <div className="popup-buttons">
              <button 
                className="popup-button popup-button--cancel" 
                onClick={() => setShowLogoutPopup(false)}
              >
                {t('cancel')}
              </button>
              <button 
                className="popup-button popup-button--warning" 
                onClick={handleLogout}
              >
                {t('sidebar_logout')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;