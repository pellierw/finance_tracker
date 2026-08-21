import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getUserSettings, saveUserSettings } from '../utils/userHelpers';
import translations from '../utils/translations';

const LanguageContext = createContext();

export const useLanguage = () => useContext(LanguageContext);

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState('ru');

  useEffect(() => {
    const settings = getUserSettings();
    if (settings.language) {
      setLanguage(settings.language);
    }
    
    // Слушаем событие смены языка
    const handleLanguageChange = (e) => {
      if (e.detail) {
        setLanguage(e.detail);
      }
    };
    window.addEventListener('languageChanged', handleLanguageChange);
    return () => window.removeEventListener('languageChanged', handleLanguageChange);
  }, []);

  const changeLanguage = useCallback((lang) => {
    setLanguage(lang);
    const settings = getUserSettings();
    settings.language = lang;
    saveUserSettings(settings);
  }, []);

  // Функция перевода
  const t = useCallback((key, params = {}) => {
    const translation = translations[language]?.[key] || translations['ru']?.[key] || key;
    
    // Подставляем параметры, если есть
    if (typeof translation === 'string' && Object.keys(params).length > 0) {
      return translation.replace(/\{(\w+)\}/g, (match, param) => {
        return params[param] !== undefined ? params[param] : match;
      });
    }
    
    return translation;
  }, [language]);

  const value = {
    language,
    setLanguage: changeLanguage,
    t
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};