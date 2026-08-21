import React from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import './Header.css';

const Header = () => {
  const location = useLocation();
  const { t, language } = useLanguage();
  
  const getPageTitle = () => {
    switch(location.pathname) {
      case '/dashboard':
        return t('sidebar_home');
      case '/transactions':
        return t('sidebar_transactions');
      case '/analytics':
        return t('sidebar_analytics');
      case '/forecast':
        return t('sidebar_forecast');
      default:
        return t('sidebar_home');
    }
  };

  // Получение полной даты со строкой
  const getCurrentDate = () => {
    const now = new Date();
    const day = now.getDate();
    const year = now.getFullYear();
    
    if (language === 'ru') {
      const days = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
      const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 
                      'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
      const dayOfWeek = days[now.getDay()];
      const month = months[now.getMonth()];
      return `${dayOfWeek}, ${day} ${month}, ${year}`;
    } else {
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const months = ['January', 'February', 'March', 'April', 'May', 'June',
                      'July', 'August', 'September', 'October', 'November', 'December'];
      const dayOfWeek = days[now.getDay()];
      const month = months[now.getMonth()];
      return `${dayOfWeek}, ${month} ${day}, ${year}`;
    }
  };

  return (
    <header className="header">
      <div className="header__left">
        <div className="header__logo">
          <i className="header__logo-icon fas fa-chart-line"></i>
          <span className="header__logo-text">FinanceTrack</span>
        </div>
        <h1 className="header__title">{getPageTitle()}</h1>
      </div>
      <div className="header__right">
        <div className="header__date">
          <i className="header__date-icon fas fa-calendar"></i>
          <span>{getCurrentDate()}</span>
        </div>
      </div>
    </header>
  );
};

export default Header;