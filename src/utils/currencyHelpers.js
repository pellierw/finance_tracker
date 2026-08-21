// Курсы валют относительно RUB (будут обновляться)
let exchangeRates = {
  RUB: 1,
  USD: 0.011,
  EUR: 0.010,
  GBP: 0.0087,
  JPY: 1.62,
  CNY: 0.079
};

let lastUpdate = null;

// Символы валют
export const currencySymbols = {
  RUB: '₽',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  CNY: '¥'
};

// Названия валют
export const currencyNames = {
  RUB: 'Рубль',
  USD: 'Доллар',
  EUR: 'Евро',
  GBP: 'Фунт',
  JPY: 'Йена',
  CNY: 'Юань'
};

// Получение курсов валют с API ЦБ РФ
export const fetchExchangeRates = async () => {
  try {
    // Используем бесплатный API
    const response = await fetch('https://www.cbr-xml-daily.ru/daily_json.js');
    const data = await response.json();
    
    // Курсы из ЦБ РФ (сколько рублей за единицу валюты)
    const rubToUsd = data.Valute.USD.Value / data.Valute.USD.Nominal;
    const rubToEur = data.Valute.EUR.Value / data.Valute.EUR.Nominal;
    const rubToGbp = data.Valute.GBP.Value / data.Valute.GBP.Nominal;
    const rubToJpy = data.Valute.JPY.Value / data.Valute.JPY.Nominal;
    const rubToCny = data.Valute.CNY.Value / data.Valute.CNY.Nominal;
    
    // Конвертируем в курсы относительно 1 RUB
    exchangeRates = {
      RUB: 1,
      USD: 1 / rubToUsd,
      EUR: 1 / rubToEur,
      GBP: 1 / rubToGbp,
      JPY: 1 / rubToJpy,
      CNY: 1 / rubToCny
    };
    
    lastUpdate = new Date();
    console.log('Курсы валют обновлены:', exchangeRates);
    return exchangeRates;
  } catch (error) {
    console.error('Ошибка получения курсов валют:', error);
    return exchangeRates; // Возвращаем старые курсы
  }
};

// Конвертация суммы из одной валюты в другую
export const convertAmount = (amount, fromCurrency, toCurrency) => {
  if (fromCurrency === toCurrency) return amount;
  if (!exchangeRates[fromCurrency] || !exchangeRates[toCurrency]) return amount;
  
  // Сначала в RUB, потом в нужную валюту
  const amountInRub = amount / exchangeRates[fromCurrency];
  const converted = amountInRub * exchangeRates[toCurrency];
  
  // Округляем до 2 знаков
  return Math.round(converted * 100) / 100;
};

// Форматирование суммы с валютой
export const formatCurrency = (amount, currency = 'RUB') => {
  const symbol = currencySymbols[currency] || '₽';
  const formatted = Math.abs(amount).toLocaleString('ru-RU', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
  
  return amount >= 0 ? `${formatted} ${symbol}` : `-${formatted} ${symbol}`;
};

// Конвертация всех транзакций в новую валюту
export const convertTransactionsToCurrency = (transactions, fromCurrency, toCurrency) => {
  return transactions.map(t => ({
    ...t,
    amount: convertAmount(t.amount, fromCurrency, toCurrency)
  }));
};