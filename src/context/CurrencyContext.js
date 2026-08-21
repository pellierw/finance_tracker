import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { 
  fetchExchangeRates, 
  currencySymbols, 
  convertAmount 
} from '../utils/currencyHelpers';
import { 
  getUserSettings, 
  saveUserSettings, 
  getCurrentUser,
  getUserTransactions,
  saveUserTransactions
} from '../utils/userHelpers';

const CurrencyContext = createContext();

export const useCurrency = () => useContext(CurrencyContext);

export const CurrencyProvider = ({ children }) => {
  const [currency, setCurrency] = useState('RUB');
  const [rates, setRates] = useState(null);
  const [previousCurrency, setPreviousCurrency] = useState('RUB');

  // Загрузка настроек
  useEffect(() => {
    const initializeCurrency = async () => {
      const settings = getUserSettings();
      
      let detectedCurrency = 'RUB';
      
      if (settings.currency) {
        detectedCurrency = settings.currency;
      } else {
        detectedCurrency = await detectUserCurrency();
        settings.currency = detectedCurrency;
        saveUserSettings(settings);
      }
      
      setCurrency(detectedCurrency);
      setPreviousCurrency(detectedCurrency);
      
      // Загружаем курсы
      const ratesData = await fetchExchangeRates();
      setRates(ratesData);
    };
    
    initializeCurrency();
    
    // Обновляем курсы каждый час
    const interval = setInterval(() => {
      fetchExchangeRates().then(setRates);
    }, 3600000);
    
    return () => clearInterval(interval);
  }, []);

  // Слушаем событие смены валюты из Settings
  useEffect(() => {
    const handleCurrencyChange = (e) => {
      if (e.detail && e.detail !== currency) {
        changeCurrency(e.detail);
      }
    };
    
    window.addEventListener('currencyChanged', handleCurrencyChange);
    return () => window.removeEventListener('currencyChanged', handleCurrencyChange);
  }, [currency, previousCurrency]);

  // Функция определения валюты по IP
  const detectUserCurrency = async () => {
    return 'RUB';
  };

  // Смена валюты с конвертацией транзакций
  const changeCurrency = useCallback((newCurrency) => {
    const currentUser = getCurrentUser();
    if (!currentUser) {
      setCurrency(newCurrency);
      setPreviousCurrency(newCurrency);
      return;
    }

    // Получаем текущие транзакции
    const transactions = getUserTransactions();
    
    // Конвертируем все транзакции из старой валюты в новую
    if (previousCurrency !== newCurrency && transactions.length > 0) {
      const convertedTransactions = transactions.map(t => ({
        ...t,
        amount: convertAmount(t.amount, previousCurrency, newCurrency)
      }));
      
      // Сохраняем конвертированные транзакции
      saveUserTransactions(convertedTransactions);
      
      // Диспатчим событие обновления транзакций
      window.dispatchEvent(new Event('transactionsUpdated'));
    }
    
    // Обновляем состояние валюты
    setCurrency(newCurrency);
    setPreviousCurrency(newCurrency);
    
    // Сохраняем в настройки
    const settings = getUserSettings();
    settings.currency = newCurrency;
    saveUserSettings(settings);
  }, [previousCurrency]);

  // Форматирование суммы в текущей валюте
  const formatAmount = useCallback((amount) => {
    const symbol = currencySymbols[currency] || '₽';
    const absAmount = Math.abs(amount);
    const formatted = absAmount.toLocaleString('ru-RU', {
      minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2
    });
    return amount >= 0 ? `${formatted} ${symbol}` : `-${formatted} ${symbol}`;
  }, [currency]);

  const value = {
    currency,
    setCurrency: changeCurrency,
    formatAmount,
    currencySymbol: currencySymbols[currency] || '₽',
    rates
  };

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
};