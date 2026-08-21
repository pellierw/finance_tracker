import React, { useState, useEffect } from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Pie } from 'react-chartjs-2';
import {
  getCurrentUser,
  getUserTransactions,
  getUserCategories,
  getUserSettings,
  saveUserSettings
} from '../../utils/userHelpers';
import { useCurrency } from '../../context/CurrencyContext';
import { useLanguage } from '../../context/LanguageContext';
import './Dashboard.css';
import { categoryTranslations } from '../../utils/translations';

ChartJS.register(ArcElement, Tooltip, Legend);

const Dashboard = () => {
  const { formatAmount, currencySymbol } = useCurrency();
  const { t, language } = useLanguage();
  
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [balance, setBalance] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [greeting, setGreeting] = useState('');
  
  // Настройки виджетов
  const [widgets, setWidgets] = useState({
    stats: true,
    pieChart: true,
    recentTransactions: true,
    quickActions: true,
    monthlyOverview: true
  });
  const [showWidgetSettings, setShowWidgetSettings] = useState(false);
  const [monthlyStats, setMonthlyStats] = useState({ income: 0, expense: 0, balance: 0 });

  const getGreetingByTime = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return t('greeting_morning');
    else if (hour >= 12 && hour < 17) return t('greeting_day');
    else if (hour >= 17 && hour < 22) return t('greeting_evening');
    else return t('greeting_night');
  };


  useEffect(() => {
    loadData();
    setGreeting(getGreetingByTime());
    loadWidgetSettings();
    
    const handleTransactionsUpdate = () => {
      loadData();
    };
    
    window.addEventListener('transactionsUpdated', handleTransactionsUpdate);
    return () => window.removeEventListener('transactionsUpdated', handleTransactionsUpdate);
  }, [t]);

  useEffect(() => {
    setGreeting(getGreetingByTime());
  }, [language]);

  const loadWidgetSettings = () => {
    const settings = getUserSettings();
    if (settings.widgets) {
      setWidgets(settings.widgets);
    }
  };

  const saveWidgetSettings = (newWidgets) => {
    setWidgets(newWidgets);
    const settings = getUserSettings();
    settings.widgets = newWidgets;
    saveUserSettings(settings);
  };

  const loadData = () => {
    const currentUser = getCurrentUser();
    if (!currentUser) {
      setIsLoading(false);
      return;
    }

    const userTransactions = getUserTransactions();
    const userCategories = getUserCategories();
    
    setTransactions(userTransactions);
    setCategories(userCategories);
    calculateStats(userTransactions);
    getRecentTransactions(userTransactions);
    calculateMonthlyStats(userTransactions);
    setIsLoading(false);
  };

  const calculateStats = (transactionsList) => {
    let income = 0;
    let expense = 0;
    
    transactionsList.forEach(t => {
      if (t.type === 'income') {
        income += t.amount;
      } else {
        expense += t.amount;
      }
    });
    
    setTotalIncome(income);
    setTotalExpense(expense);
    setBalance(income - expense);
  };

  const calculateMonthlyStats = (transactionsList) => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    let income = 0;
    let expense = 0;
    
    transactionsList.forEach(t => {
      const tDate = new Date(t.date);
      if (tDate.getMonth() === currentMonth && tDate.getFullYear() === currentYear) {
        if (t.type === 'income') {
          income += t.amount;
        } else {
          expense += t.amount;
        }
      }
    });
    
    setMonthlyStats({
      income,
      expense,
      balance: income - expense
    });
  };

  const getRecentTransactions = (transactionsList) => {
    const recent = [...transactionsList]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);
    setRecentTransactions(recent);
  };

  const getCategoryName = (categoryId) => {
  const category = categories.find(c => c.id === categoryId);
  if (!category) return categoryTranslations['Без категории']?.[language] || 'No category';
  
  if (categoryTranslations[category.name]) {
    return categoryTranslations[category.name]?.[language] || category.name;
  }
  
  return category.name;
};

  const getCategoryColor = (categoryId) => {
    const category = categories.find(c => c.id === categoryId);
    return category ? category.color : '#6B7280';
  };

  const expenseTransactions = transactions.filter(t => t.type === 'expense');
  const categoryExpenses = {};
  
  expenseTransactions.forEach(t => {
    const catName = getCategoryName(t.category);
    if (categoryExpenses[catName]) {
      categoryExpenses[catName] += t.amount;
    } else {
      categoryExpenses[catName] = t.amount;
    }
  });

  const pieData = {
    labels: Object.keys(categoryExpenses),
    datasets: [
      {
        data: Object.values(categoryExpenses),
        backgroundColor: Object.keys(categoryExpenses).map((name) => {
          const category = categories.find(c => getCategoryName(c.id) === name);
          return category ? category.color : '#6B7280';
        }),
        borderWidth: 0,
        hoverOffset: 15,
      },
    ],
  };

  const pieOptions = {
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => {
            const label = context.label || '';
            const value = context.raw || 0;
            const total = context.dataset.data.reduce((a, b) => a + b, 0);
            const percentage = ((value / total) * 100).toFixed(1);
            return `${label}: ${formatAmount(value)} (${percentage}%)`;
          },
        },
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: '#fff',
        bodyColor: '#fff',
        padding: 12,
        cornerRadius: 8,
      },
    },
    maintainAspectRatio: false,
    cutout: '0%',
    animation: {
      animateRotate: true,
      animateScale: true,
    },
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (date.toDateString() === today.toDateString()) {
      return t('today');
    } else if (date.toDateString() === yesterday.toDateString()) {
      return t('yesterday');
    } else {
      return date.toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'short' });
    }
  };

  const currentUser = getCurrentUser();
  const userName = currentUser?.name || '';
  const currentMonth = new Date().toLocaleString(language === 'ru' ? 'ru' : 'en', { month: 'long' });

  if (isLoading) {
    return (
      <div className="dashboard__loading">
        <div className="dashboard__spinner"></div>
        <p>{t('loading')}</p>
      </div>
    );
  }

  return (
    <div className="dashboard">
      {/* Приветствие и настройки */}
      <div className="dashboard__welcome">
        <div className="dashboard__welcome-header">
          <h1 className="dashboard__welcome-title">
            {greeting}, {userName}!
          </h1>
          <div className="dashboard__header-actions">
            <button 
              className="dashboard__widget-settings-btn"
              onClick={() => setShowWidgetSettings(true)}
              title={t('dashboard_widget_settings')}
            >
              <i className="fas fa-cog"></i>
            </button>
          </div>
        </div>
        <p className="dashboard__welcome-subtitle">
          {t('dashboard_subtitle')}
        </p>
      </div>

      {/* Обзор за месяц */}
      {widgets.monthlyOverview && (
        <div className="dashboard__monthly-overview">
          <div className="dashboard__monthly-card">
            <div className="dashboard__monthly-header">
              <div className="dashboard__monthly-title-wrap">
                <i className="fas fa-calendar-alt"></i>
                <span className="dashboard__monthly-title">{t('dashboard_monthly_overview')} {currentMonth}</span>
              </div>
              <span className="dashboard__monthly-badge">{t('dashboard_current_month')}</span>
            </div>
            <div className="dashboard__monthly-stats">
              <div className="dashboard__monthly-stat dashboard__monthly-stat--balance">
                <div className="dashboard__monthly-stat-icon">
                  <i className="fas fa-wallet"></i>
                </div>
                <div className="dashboard__monthly-stat-info">
                  <span className="dashboard__monthly-label">{t('dashboard_balance_month')}</span>
                  <span className={`dashboard__monthly-value ${monthlyStats.balance >= 0 ? 'positive' : 'negative'}`}>
                    {monthlyStats.balance >= 0 ? '+' : ''}{formatAmount(monthlyStats.balance)}
                  </span>
                </div>
              </div>
              <div className="dashboard__monthly-stat dashboard__monthly-stat--income">
                <div className="dashboard__monthly-stat-icon">
                  <i className="fas fa-arrow-down"></i>
                </div>
                <div className="dashboard__monthly-stat-info">
                  <span className="dashboard__monthly-label">{t('dashboard_income')}</span>
                  <span className="dashboard__monthly-value income">+{formatAmount(monthlyStats.income)}</span>
                </div>
              </div>
              <div className="dashboard__monthly-stat dashboard__monthly-stat--expense">
                <div className="dashboard__monthly-stat-icon">
                  <i className="fas fa-arrow-up"></i>
                </div>
                <div className="dashboard__monthly-stat-info">
                  <span className="dashboard__monthly-label">{t('dashboard_expense')}</span>
                  <span className="dashboard__monthly-value expense">-{formatAmount(monthlyStats.expense)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Статистические карточки */}
      {widgets.stats && (
        <div className="dashboard__stats">
          <div className="dashboard__card dashboard__card--balance">
            <div className="dashboard__card-icon">
              <i className="fas fa-wallet"></i>
            </div>
            <div className="dashboard__card-info">
              <span className="dashboard__card-label">{t('dashboard_total_balance')}</span>
              <span className="dashboard__card-value dashboard__card-value--balance">
                {formatAmount(balance)}
              </span>
            </div>
          </div>

          <div className="dashboard__card dashboard__card--income">
            <div className="dashboard__card-icon">
              <i className="fas fa-arrow-down"></i>
            </div>
            <div className="dashboard__card-info">
              <span className="dashboard__card-label">{t('dashboard_total_income')}</span>
              <span className="dashboard__card-value dashboard__card-value--income">
                +{formatAmount(totalIncome)}
              </span>
            </div>
          </div>

          <div className="dashboard__card dashboard__card--expense">
            <div className="dashboard__card-icon">
              <i className="fas fa-arrow-up"></i>
            </div>
            <div className="dashboard__card-info">
              <span className="dashboard__card-label">{t('dashboard_total_expense')}</span>
              <span className="dashboard__card-value dashboard__card-value--expense">
                -{formatAmount(totalExpense)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Быстрые действия */}
      {widgets.quickActions && (
        <div className="dashboard__quick-actions">
          <button className="dashboard__quick-btn" onClick={() => window.location.href = '/transactions'}>
            <i className="fas fa-plus-circle"></i>
            <span>{t('dashboard_quick_add')}</span>
          </button>
          <button className="dashboard__quick-btn" onClick={() => window.location.href = '/analytics'}>
            <i className="fas fa-chart-bar"></i>
            <span>{t('dashboard_quick_analytics')}</span>
          </button>
          <button className="dashboard__quick-btn" onClick={() => window.location.href = '/forecast'}>
            <i className="fas fa-chart-line"></i>
            <span>{t('dashboard_quick_forecast')}</span>
          </button>
        </div>
      )}

      {/* Основной контент */}
      <div className="dashboard__grid">
        {/* Круговая диаграмма */}
        {widgets.pieChart && (
          <div className="dashboard__chart-card">
            <div className="dashboard__chart-header">
              <h3 className="dashboard__chart-title">{t('dashboard_expenses_categories')}</h3>
              <span className="dashboard__chart-badge">
                {Object.keys(categoryExpenses).length} {t('dashboard_categories_count')}
              </span>
            </div>
            
            {Object.keys(categoryExpenses).length > 0 ? (
              <>
                <div className="dashboard__pie-container">
                  <Pie data={pieData} options={pieOptions} />
                </div>
                <div className="dashboard__custom-legend">
                  {Object.entries(categoryExpenses)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 5)
                    .map(([name, amount]) => {
                      const total = Object.values(categoryExpenses).reduce((a, b) => a + b, 0);
                      const percentage = ((amount / total) * 100).toFixed(1);
                      const category = categories.find(c => getCategoryName(c.id) === name);
                      return (
                        <div key={name} className="dashboard__legend-item">
                          <div className="dashboard__legend-color" style={{ backgroundColor: category?.color }}></div>
                          <div className="dashboard__legend-name">{name}</div>
                          <div className="dashboard__legend-value">{formatAmount(amount)}</div>
                          <div className="dashboard__legend-percent">{percentage}%</div>
                        </div>
                      );
                    })}
                </div>
              </>
            ) : (
              <div className="dashboard__empty-state">
                <i className="fas fa-chart-pie"></i>
                <p>{t('dashboard_no_expenses')}</p>
                <span>{t('dashboard_no_expenses_hint')}</span>
              </div>
            )}
          </div>
        )}

        {/* Последние операции */}
        {widgets.recentTransactions && (
          <div className="dashboard__recent-card">
            <div className="dashboard__chart-header">
              <h3 className="dashboard__chart-title">{t('dashboard_recent_operations')}</h3>
              <span className="dashboard__chart-badge">
                {recentTransactions.length} {t('dashboard_operations_count')}
              </span>
            </div>
            
            {recentTransactions.length > 0 ? (
              <div className="dashboard__recent-list">
                {recentTransactions.map((transaction, index) => (
                  <div key={transaction.id} className="dashboard__recent-item" style={{ animationDelay: `${index * 0.05}s` }}>
                    <div className="dashboard__recent-icon">
                      <i 
                        className={`fas fa-${transaction.type === 'income' ? 'arrow-down' : 'arrow-up'}`}
                        style={{
                          color: transaction.type === 'income' ? '#10b981' : '#ef4444'
                        }}
                      ></i>
                    </div>
                    <div className="dashboard__recent-info">
                      <div className="dashboard__recent-category" style={{ color: getCategoryColor(transaction.category) }}>
                        {getCategoryName(transaction.category)}
                      </div>
                      <div className="dashboard__recent-description">{transaction.description || t('transactions_no_description')}</div>
                    </div>
                    <div className="dashboard__recent-right">
                      <div className={`dashboard__recent-amount ${transaction.type === 'income' ? 'income' : 'expense'}`}>
                        {transaction.type === 'income' ? '+' : '-'}{formatAmount(transaction.amount)}
                      </div>
                      <div className="dashboard__recent-date">{formatDate(transaction.date)}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="dashboard__empty-state">
                <i className="fas fa-receipt"></i>
                <p>{t('dashboard_no_operations')}</p>
                <span>{t('dashboard_no_operations_hint')}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Попап настроек виджетов */}
      {showWidgetSettings && (
        <div className="dashboard__popup-overlay" onClick={() => setShowWidgetSettings(false)}>
          <div className="dashboard__popup" onClick={(e) => e.stopPropagation()}>
            <div className="dashboard__popup-header">
              <h3 className="dashboard__popup-title">
                <i className="fas fa-sliders-h"></i>
                {t('dashboard_widget_settings')}
              </h3>
              <button className="dashboard__popup-close" onClick={() => setShowWidgetSettings(false)}>
                <i className="fas fa-times"></i>
              </button>
            </div>
            <div className="dashboard__popup-body">
              <p className="dashboard__popup-desc">{t('dashboard_widget_desc')}</p>
              <div className="dashboard__widget-list">
                <label className="dashboard__widget-checkbox">
                  <input 
                    type="checkbox" 
                    checked={widgets.monthlyOverview}
                    onChange={(e) => saveWidgetSettings({...widgets, monthlyOverview: e.target.checked})}
                  />
                  <span className="dashboard__checkbox-custom"></span>
                  <span className="dashboard__checkbox-label">
                    <i className="fas fa-calendar-alt"></i>
                    {t('dashboard_widget_monthly')}
                  </span>
                </label>
                <label className="dashboard__widget-checkbox">
                  <input 
                    type="checkbox" 
                    checked={widgets.stats}
                    onChange={(e) => saveWidgetSettings({...widgets, stats: e.target.checked})}
                  />
                  <span className="dashboard__checkbox-custom"></span>
                  <span className="dashboard__checkbox-label">
                    <i className="fas fa-chart-bar"></i>
                    {t('dashboard_widget_stats')}
                  </span>
                </label>
                <label className="dashboard__widget-checkbox">
                  <input 
                    type="checkbox" 
                    checked={widgets.quickActions}
                    onChange={(e) => saveWidgetSettings({...widgets, quickActions: e.target.checked})}
                  />
                  <span className="dashboard__checkbox-custom"></span>
                  <span className="dashboard__checkbox-label">
                    <i className="fas fa-bolt"></i>
                    {t('dashboard_widget_actions')}
                  </span>
                </label>
                <label className="dashboard__widget-checkbox">
                  <input 
                    type="checkbox" 
                    checked={widgets.pieChart}
                    onChange={(e) => saveWidgetSettings({...widgets, pieChart: e.target.checked})}
                  />
                  <span className="dashboard__checkbox-custom"></span>
                  <span className="dashboard__checkbox-label">
                    <i className="fas fa-chart-pie"></i>
                    {t('dashboard_widget_pie')}
                  </span>
                </label>
                <label className="dashboard__widget-checkbox">
                  <input 
                    type="checkbox" 
                    checked={widgets.recentTransactions}
                    onChange={(e) => saveWidgetSettings({...widgets, recentTransactions: e.target.checked})}
                  />
                  <span className="dashboard__checkbox-custom"></span>
                  <span className="dashboard__checkbox-label">
                    <i className="fas fa-history"></i>
                    {t('dashboard_widget_recent')}
                  </span>
                </label>
              </div>
            </div>
            <div className="dashboard__popup-footer">
              <button className="dashboard__popup-btn" onClick={() => setShowWidgetSettings(false)}>
                {t('dashboard_done')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};



export default Dashboard;