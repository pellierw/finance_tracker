// Получить текущего пользователя
export const getCurrentUser = () => {
  const userStr = localStorage.getItem('current_user');
  return userStr ? JSON.parse(userStr) : null;
};

// Получить ID текущего пользователя
export const getCurrentUserId = () => {
  const user = getCurrentUser();
  return user ? user.id : null;
};

// Получить транзакции текущего пользователя
export const getUserTransactions = () => {
  const userId = getCurrentUserId();
  if (!userId) return [];
  const transactions = localStorage.getItem(`transactions_${userId}`);
  return transactions ? JSON.parse(transactions) : [];
};

// Сохранить транзакции текущего пользователя
export const saveUserTransactions = (transactions) => {
  const userId = getCurrentUserId();
  if (!userId) return false;
  localStorage.setItem(`transactions_${userId}`, JSON.stringify(transactions));
  return true;
};

// Получить категории текущего пользователя
export const getUserCategories = () => {
  const userId = getCurrentUserId();
  if (!userId) return [];
  const categories = localStorage.getItem(`categories_${userId}`);
  return categories ? JSON.parse(categories) : [];
};

// Сохранить категории текущего пользователя
export const saveUserCategories = (categories) => {
  const userId = getCurrentUserId();
  if (!userId) return false;
  localStorage.setItem(`categories_${userId}`, JSON.stringify(categories));
  return true;
};

// Получить настройки текущего пользователя
export const getUserSettings = () => {
  const userId = getCurrentUserId();
  if (!userId) return {};
  const settings = localStorage.getItem(`settings_${userId}`);
  return settings ? JSON.parse(settings) : {};
};

// Сохранить настройки текущего пользователя
export const saveUserSettings = (settings) => {
  const userId = getCurrentUserId();
  if (!userId) return false;
  localStorage.setItem(`settings_${userId}`, JSON.stringify(settings));
  return true;
};

// Дефолтные категории для нового пользователя
export const getDefaultCategories = () => {
  return [
    // Расходы
    { id: '1', name: 'Продукты', name_key: 'category_products', type: 'expense', color: '#FF6B6B', icon: '🍎' },
    { id: '2', name: 'Транспорт', name_key: 'category_transport', type: 'expense', color: '#4ECDC4', icon: '🚗' },
    { id: '3', name: 'Развлечения', name_key: 'category_entertainment', type: 'expense', color: '#f0cb14ff', icon: '🎬' },
    { id: '4', name: 'Кафе', name_key: 'category_cafe', type: 'expense', color: '#FF9F43', icon: '🍕' },
    { id: '5', name: 'Здоровье', name_key: 'category_health', type: 'expense', color: '#1cf0a2ff', icon: '🏥' },
    { id: '6', name: 'Покупки', name_key: 'category_shopping', type: 'expense', color: '#FF8A5C', icon: '🛍️' },
    { id: '7', name: 'ЖКХ', name_key: 'category_utilities', type: 'expense', color: '#6C5CE7', icon: '💡' },
    { id: '8', name: 'Связь', name_key: 'category_communication', type: 'expense', color: '#00CEC9', icon: '📱' },
    // Доходы
    { id: '9', name: 'Зарплата', name_key: 'category_salary', type: 'income', color: '#00B894', icon: '💰' },
    { id: '10', name: 'Фриланс', name_key: 'category_freelance', type: 'income', color: '#0984E3', icon: '💻' },
    { id: '11', name: 'Подарки', name_key: 'category_gifts', type: 'income', color: '#FD79A8', icon: '🎁' },
    { id: '12', name: 'Инвестиции', name_key: 'category_investments', type: 'income', color: '#6C5CE7', icon: '📈' },
  ];
};

export const getSavedFunds = () => {
  const userId = getCurrentUserId();
  if (!userId) return 0;
  return parseFloat(localStorage.getItem(`savedFunds_${userId}`) || '0');
};

// Сохранить отложенные средства
export const saveSavedFunds = (amount) => {
  const userId = getCurrentUserId();
  if (!userId) return;
  localStorage.setItem(`savedFunds_${userId}`, amount.toString());
};

// Получить историю операций с отложенными средствами
export const getSavedFundsHistory = () => {
  const userId = getCurrentUserId();
  if (!userId) return [];
  const history = localStorage.getItem(`savedFundsHistory_${userId}`);
  return history ? JSON.parse(history) : [];
};

// Добавить операцию в историю
export const addSavedFundsOperation = (operation) => {
  const userId = getCurrentUserId();
  if (!userId) return;
  const history = getSavedFundsHistory();
  history.unshift(operation);
  localStorage.setItem(`savedFundsHistory_${userId}`, JSON.stringify(history));
};