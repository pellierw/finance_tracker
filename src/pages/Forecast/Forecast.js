import React, { useState, useEffect } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import {
  getCurrentUser,
  getUserTransactions,
  getUserCategories,
  getUserSettings,
  saveUserSettings
} from '../../utils/userHelpers';
import { useCurrency } from '../../context/CurrencyContext';
import { useLanguage } from '../../context/LanguageContext';
import { convertAmount } from '../../utils/currencyHelpers';
import './Forecast.css';
import { categoryTranslations } from '../../utils/translations';
import { getSavedFunds } from '../../utils/userHelpers';

// Регистрируем компоненты Chart.js
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// База советов
const ADVICE_DATABASE = {
  balance: {
    negative: [
      {
        id: 'b1',
        title_key: 'advice_reduce_expenses',
        desc_key: 'advice_reduce_expenses_desc',
        icon: 'wallet',
        color: '#e74c3c',
        condition: (data) => data.balanceTrend < 0 && data.monthlyExpense > data.monthlyIncome * 0.7
      },
      {
        id: 'b2',
        title_key: 'advice_extra_income',
        desc_key: 'advice_extra_income_desc',
        icon: 'plus-circle',
        color: '#3498db',
        condition: (data) => data.balanceTrend < 0 && data.incomeGrowth < 0.05
      },
      {
        id: 'b3',
        title_key: 'advice_safety_cushion',
        desc_key: 'advice_safety_cushion_desc',
        icon: 'shield-alt',
        color: '#9b59b6',
        condition: (data) => data.savingsRatio < 0.1 && data.currentBalance > 0
      }
    ],
    positive: [
      {
        id: 'b4',
        title_key: 'advice_invest',
        desc_key: 'advice_invest_desc',
        icon: 'chart-line',
        color: '#27ae60',
        condition: (data) => data.balanceTrend > 0 && data.savingsRatio > 0.2
      },
      {
        id: 'b5',
        title_key: 'advice_increase_savings',
        desc_key: 'advice_increase_savings_desc',
        icon: 'piggy-bank',
        color: '#27ae60',
        condition: (data) => data.balanceTrend > 0 && data.savingsRatio >= 0.1 && data.savingsRatio < 0.2
      },
      {
        id: 'b6',
        title_key: 'advice_new_goal',
        desc_key: 'advice_new_goal_desc',
        icon: 'bullseye',
        color: '#f39c12',
        condition: (data) => data.balanceTrend > 0 && data.savingsRatio > 0.15
      }
    ],
    stable: [
      {
        id: 'b7',
        title_key: 'advice_optimize',
        desc_key: 'advice_optimize_desc',
        icon: 'search',
        color: '#3498db',
        condition: (data) => Math.abs(data.balanceTrend) < 0.05
      },
      {
        id: 'b8',
        title_key: 'advice_start_budget',
        desc_key: 'advice_start_budget_desc',
        icon: 'calculator',
        color: '#3498db',
        condition: (data) => data.transactionsCount < 20
      }
    ]
  },
  categories: {
    highConcentration: [
      {
        id: 'c1',
        title_key: 'advice_diversify',
        desc_key: 'advice_diversify_desc',
        icon: 'chart-pie',
        color: '#e67e22',
        condition: (data) => data.topCategoryPercentage > 50
      },
      {
        id: 'c2',
        title_key: 'advice_review_priorities',
        desc_key: 'advice_review_priorities_desc',
        icon: 'exclamation-triangle',
        color: '#e74c3c',
        condition: (data) => data.topCategoryPercentage > 40 && data.topCategoryPercentage <= 50,
        getDescription: (data) => data.topCategoryName
      }
    ],
    unnecessary: [
      {
        id: 'c3',
        title_key: 'advice_cancel_subscriptions',
        desc_key: 'advice_cancel_subscriptions_desc',
        icon: 'times-circle',
        color: '#e74c3c',
        condition: (data) => data.hasSubscriptionCategory
      },
      {
        id: 'c4',
        title_key: 'advice_cook_home',
        desc_key: 'advice_cook_home_desc',
        icon: 'utensils',
        color: '#e67e22',
        condition: (data) => data.foodExpenseRatio > 0.3
      }
    ]
  },
  savings: {
    low: [
      {
        id: 's1',
        title_key: 'advice_50_30_20',
        desc_key: 'advice_50_30_20_desc',
        icon: 'balance-scale',
        color: '#3498db',
        condition: (data) => data.savingsRatio < 0.2
      },
      {
        id: 's2',
        title_key: 'advice_auto_savings',
        desc_key: 'advice_auto_savings_desc',
        icon: 'robot',
        color: '#9b59b6',
        condition: (data) => data.savingsRatio < 0.15
      }
    ],
    emergency: [
      {
        id: 's3',
        title_key: 'advice_savings_account',
        desc_key: 'advice_savings_account_desc',
        icon: 'piggy-bank',
        color: '#27ae60',
        condition: (data) => data.currentBalance < 100000
      },
      {
        id: 's4',
        title_key: 'advice_deposit',
        desc_key: 'advice_deposit_desc',
        icon: 'university',
        color: '#f39c12',
        condition: (data) => data.currentBalance >= 100000
      }
    ]
  },
  seasonal: [
    {
      id: 'se1',
      title_key: 'advice_vacation',
      desc_key: 'advice_vacation_desc',
      icon: 'plane',
      color: '#3498db',
      condition: () => {
        const month = new Date().getMonth();
        return month >= 2 && month <= 4;
      }
    },
    {
      id: 'se2',
      title_key: 'advice_holidays',
      desc_key: 'advice_holidays_desc',
      icon: 'gift',
      color: '#e74c3c',
      condition: () => {
        const month = new Date().getMonth();
        return month >= 8 && month <= 10;
      }
    },
    {
      id: 'se3',
      title_key: 'advice_tax_deduction',
      desc_key: 'advice_tax_deduction_desc',
      icon: 'file-invoice',
      color: '#27ae60',
      condition: () => {
        const month = new Date().getMonth();
        return month === 0 || month === 1;
      }
    }
  ],
  general: [
    {
      id: 'g1',
      title_key: 'advice_envelopes',
      desc_key: 'advice_envelopes_desc',
      icon: 'envelope',
      color: '#667eea'
    },
    {
      id: 'g2',
      title_key: 'advice_24h_rule',
      desc_key: 'advice_24h_rule_desc',
      icon: 'clock',
      color: '#764ba2'
    },
    {
      id: 'g3',
      title_key: 'advice_cashback',
      desc_key: 'advice_cashback_desc',
      icon: 'credit-card',
      color: '#f59e0b'
    },
    {
      id: 'g4',
      title_key: 'advice_compare_prices',
      desc_key: 'advice_compare_prices_desc',
      icon: 'search-dollar',
      color: '#10b981'
    },
    {
      id: 'g5',
      title_key: 'advice_track_expenses',
      desc_key: 'advice_track_expenses_desc',
      icon: 'pen',
      color: '#ef4444'
    }
  ]
};

const Forecast = () => {
  const { formatAmount, currencySymbol, currency, rates } = useCurrency();
  const { t, language } = useLanguage();
  
  const [forecastMonths, setForecastMonths] = useState(3);
  const [selectedMonth, setSelectedMonth] = useState(1);
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [chartData, setChartData] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [selectedAdvice, setSelectedAdvice] = useState(null);
  const [analysisData, setAnalysisData] = useState({});
  
  const [userGoal, setUserGoal] = useState(null);
  const [showGoalPopup, setShowGoalPopup] = useState(false);
  const [savedFunds, setSavedFunds] = useState(0);
  const [goalForm, setGoalForm] = useState({
    name: '',
    amount: '',
    targetDate: ''
  });

  // Калькулятор "Что если?"
  const [whatIfCategory, setWhatIfCategory] = useState('');
  const [whatIfPercent, setWhatIfPercent] = useState(20);
  const [whatIfMonths, setWhatIfMonths] = useState(6);
  const [whatIfResult, setWhatIfResult] = useState(null);
  const [whatIfAvgExpense, setWhatIfAvgExpense] = useState(0);

  useEffect(() => {
    loadUserData();
    
    const handleTransactionsUpdate = () => {
      loadUserData();
    };
    const handleSavedFundsUpdate = () => {
      setSavedFunds(getSavedFunds());
    };
    
    window.addEventListener('transactionsUpdated', handleTransactionsUpdate);
    window.addEventListener('savedFundsUpdated', handleSavedFundsUpdate);
    
    return () => {
      window.removeEventListener('transactionsUpdated', handleTransactionsUpdate);
      window.removeEventListener('savedFundsUpdated', handleSavedFundsUpdate);
    };
  }, []);

  const loadUserData = () => {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    const userTransactions = getUserTransactions();
    const userCategories = getUserCategories();
    const userSettings = getUserSettings();
    
    setTransactions(userTransactions);
    setCategories(userCategories);
    
    if (userSettings.goal) {
      setUserGoal(userSettings.goal);
    }

    setSavedFunds(getSavedFunds());
  };

  // Расчёт калькулятора "Что если?"
  const calculateWhatIf = () => {
    if (!whatIfCategory) return;

    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
    
    const categoryTransactions = transactions.filter(t => {
      const tDate = new Date(t.date);
      return (
        t.category === whatIfCategory &&
        t.type === 'expense' &&
        tDate >= threeMonthsAgo
      );
    });

    if (categoryTransactions.length === 0) {
      setWhatIfResult(0);
      setWhatIfAvgExpense(0);
      return;
    }

    const totalExpense = categoryTransactions.reduce((sum, t) => sum + t.amount, 0);
    const monthsCovered = Math.max(1, Math.ceil((now - threeMonthsAgo) / (1000 * 60 * 60 * 24 * 30)));
    const avgMonthlyExpense = totalExpense / monthsCovered;
    
    setWhatIfAvgExpense(avgMonthlyExpense);
    
    const monthlySavings = avgMonthlyExpense * (whatIfPercent / 100);
    const totalSavings = monthlySavings * whatIfMonths;
    
    setWhatIfResult(Math.round(totalSavings));
  };

  useEffect(() => {
    if (whatIfCategory) {
      calculateWhatIf();
    } else {
      setWhatIfResult(null);
      setWhatIfAvgExpense(0);
    }
  }, [whatIfCategory, whatIfPercent, whatIfMonths, transactions]);

  const getWhatIfAdvice = () => {
    if (!whatIfResult || !whatIfCategory) return null;
    const categoryName = getCategoryName(whatIfCategory);
    
    if (goalProgress && whatIfResult >= goalProgress.target - goalProgress.current) {
      return t('whatif_advice_goal_reached', { 
        category: categoryName, 
        percent: whatIfPercent,
        months: whatIfMonths 
      });
    } else if (whatIfResult > avgMonthlyExpense * 3) {
      return t('whatif_advice_good_savings', { 
        category: categoryName,
        amount: formatAmount(whatIfResult)
      });
    } else {
      return t('whatif_advice_modest', {
        category: categoryName
      });
    }
  };

  const getRecommendedGoal = () => {
    const currentYear = new Date().getFullYear();
    const targetDate = `${currentYear}-12`;
    const baseAmount = 200000;
    
    let convertedAmount = baseAmount;
    if (currency !== 'RUB' && rates) {
      convertedAmount = convertAmount(baseAmount, 'RUB', currency);
      convertedAmount = Math.round(convertedAmount / 1000) * 1000;
    }
    
    return {
      amount: convertedAmount,
      targetDate: targetDate,
      isRecommended: true
    };
  };

  const saveGoal = () => {
    const amount = parseFloat(goalForm.amount);
    if (!amount || amount <= 0) {
      alert(t('error_goal_amount'));
      return;
    }
    
    if (!goalForm.targetDate) {
      alert(t('error_goal_date'));
      return;
    }
    
    const targetDate = new Date(goalForm.targetDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    if (targetDate < today) {
      alert(t('error_goal_date_past'));
      return;
    }
    
    const newGoal = {
      name: goalForm.name.trim() || t('forecast_my_goal'),
      amount: amount,
      targetDate: goalForm.targetDate,
      createdAt: new Date().toISOString(),
      isRecommended: false
    };
    
    setUserGoal(newGoal);
    
    const currentUser = getCurrentUser();
    if (currentUser) {
      const settings = getUserSettings();
      settings.goal = newGoal;
      saveUserSettings(settings);
    }
    
    setShowGoalPopup(false);
    setGoalForm({ name: '', amount: '', targetDate: '' });
};

  const deleteGoal = () => {
    setUserGoal(null);
    const currentUser = getCurrentUser();
    if (currentUser) {
      const settings = getUserSettings();
      delete settings.goal;
      saveUserSettings(settings);
    }
  };

  const getActiveGoal = () => {
    if (userGoal) return userGoal;
    return getRecommendedGoal();
  };

  const getCategoryName = (categoryId) => {
    const category = categories.find(c => c.id === categoryId);
    if (!category) return categoryTranslations['Без категории']?.[language] || 'No category';
    
    if (categoryTranslations[category.name]) {
      return categoryTranslations[category.name]?.[language] || category.name;
    }
    
    return category.name;
  };

  const aggregateMonthlyData = () => {
    if (transactions.length === 0) return [];
    
    const monthlyMap = new Map();
    
    transactions.forEach(t => {
      const date = new Date(t.date);
      const monthKey = `${date.getFullYear()}-${date.getMonth() + 1}`;
      const monthName = date.toLocaleString(language === 'ru' ? 'ru' : 'en', { month: 'short', year: 'numeric' });
      
      if (!monthlyMap.has(monthKey)) {
        monthlyMap.set(monthKey, {
          monthKey,
          monthName,
          income: 0,
          expense: 0,
          balance: 0,
          date: date
        });
      }
      
      const monthData = monthlyMap.get(monthKey);
      if (t.type === 'income') {
        monthData.income += t.amount;
      } else {
        monthData.expense += t.amount;
      }
      monthData.balance = monthData.income - monthData.expense;
    });
    
    const sortedMonths = Array.from(monthlyMap.values())
      .sort((a, b) => a.date - b.date)
      .slice(-6);
    
    return sortedMonths.map(m => ({
      month: m.monthName,
      income: m.income,
      expense: m.expense,
      balance: m.balance
    }));
  };

  // Общий баланс за всё время
  const totalBalance = transactions.reduce(
    (sum, t) => t.type === 'income' ? sum + t.amount : sum - t.amount,
    0
  );

  const avgMonthlyExpense = transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0) / Math.max(1, monthlyData.length);

  const calculateForecast = (historicalData, startBalance) => {
    if (historicalData.length === 0) {
      return { historical: [], forecast: [] };
    }
    
    const monthsToUse = Math.min(3, historicalData.length);
    const lastMonths = historicalData.slice(-monthsToUse);
    
    const avgIncome = lastMonths.reduce((sum, m) => sum + m.income, 0) / monthsToUse;
    const avgExpense = lastMonths.reduce((sum, m) => sum + m.expense, 0) / monthsToUse;
    
    let incomeTrend = 0;
    let expenseTrend = 0;
    
    if (lastMonths.length >= 2) {
      const n = lastMonths.length;
      let sumX = 0, sumYIncome = 0, sumYExpense = 0, sumXYIncome = 0, sumXYExpense = 0, sumX2 = 0;
      
      lastMonths.forEach((month, index) => {
        sumX += index;
        sumYIncome += month.income;
        sumYExpense += month.expense;
        sumXYIncome += index * month.income;
        sumXYExpense += index * month.expense;
        sumX2 += index * index;
      });
      
      const slopeIncome = (n * sumXYIncome - sumX * sumYIncome) / (n * sumX2 - sumX * sumX);
      const slopeExpense = (n * sumXYExpense - sumX * sumYExpense) / (n * sumX2 - sumX * sumX);
      
      const avgIncomeValue = sumYIncome / n;
      const avgExpenseValue = sumYExpense / n;
      
      incomeTrend = avgIncomeValue > 0 ? slopeIncome / avgIncomeValue : 0;
      expenseTrend = avgExpenseValue > 0 ? slopeExpense / avgExpenseValue : 0;
      
      incomeTrend = Math.max(-0.3, Math.min(0.3, incomeTrend));
      expenseTrend = Math.max(-0.3, Math.min(0.3, expenseTrend));
    }
    
    let projectedIncome = avgIncome;
    let projectedExpense = avgExpense;
    let projectedBalance = startBalance;
    
    const forecast = [];
    
    for (let i = 1; i <= forecastMonths; i++) {
      const trendFactor = Math.max(0, 1 - (i - 1) * 0.15);
      
      projectedIncome = projectedIncome * (1 + incomeTrend * trendFactor);
      projectedExpense = projectedExpense * (1 + expenseTrend * trendFactor);
      
      projectedIncome = Math.max(0, projectedIncome);
      projectedExpense = Math.max(0, projectedExpense);
      
      projectedBalance = projectedBalance + (projectedIncome - projectedExpense);
      
      const date = new Date();
      date.setMonth(date.getMonth() + i);
      const monthName = date.toLocaleString(language === 'ru' ? 'ru' : 'en', { month: 'long', year: 'numeric' });
      
      forecast.push({
        month: monthName,
        date: date,
        income: Math.round(projectedIncome),
        expense: Math.round(projectedExpense),
        balance: Math.round(projectedBalance)
      });
    }
    
    return { historical: historicalData, forecast };
  };

  const prepareChartData = (historical, forecast) => {
    if (historical.length === 0 && forecast.length === 0) return null;
    
    const allMonths = [...historical.map(h => h.month), ...forecast.map(f => f.month)];
    const historicalBalance = historical.map(h => h.balance);
    const forecastBalance = forecast.map(f => f.balance);
    
    const fullHistoricalBalance = [...historicalBalance, ...Array(forecast.length).fill(null)];
    const fullForecastBalance = [...Array(historical.length).fill(null), ...forecastBalance];
    
    return {
      labels: allMonths,
      datasets: [
        {
          label: t('forecast_historical_data'),
          data: fullHistoricalBalance,
          borderColor: '#3498db',
          backgroundColor: 'rgba(52, 152, 219, 0.1)',
          borderWidth: 3,
          pointBackgroundColor: '#3498db',
          pointBorderColor: '#fff',
          pointRadius: 5,
          pointHoverRadius: 7,
          tension: 0.3,
          fill: false,
        },
        {
          label: t('forecast_forecast'),
          data: fullForecastBalance,
          borderColor: '#e74c3c',
          backgroundColor: 'rgba(231, 76, 60, 0.1)',
          borderWidth: 3,
          borderDash: [8, 6],
          pointBackgroundColor: '#e74c3c',
          pointBorderColor: '#fff',
          pointRadius: 5,
          pointHoverRadius: 7,
          tension: 0.3,
          fill: false,
        },
      ],
    };
  };

  const analyzeFinancialData = (historicalData, forecast, categoryAnalysis, totalBal) => {
    if (historicalData.length === 0) return {};
    
    const currentMonth = historicalData[historicalData.length - 1];
    const previousMonth = historicalData.length > 1 ? historicalData[historicalData.length - 2] : null;
    
    const balanceTrend = forecast.length > 0 
      ? (forecast[forecast.length - 1].balance - totalBal) / (Math.abs(totalBal) || 1)
      : 0;
    
    const incomeGrowth = previousMonth 
      ? (currentMonth.income - previousMonth.income) / (previousMonth.income || 1)
      : 0;
    
    const monthlyIncome = currentMonth.income || 1;
    const monthlyExpense = currentMonth.expense || 0;
    const savingsRatio = monthlyIncome > 0 ? (monthlyIncome - monthlyExpense) / monthlyIncome : 0;
    
    const topCategory = categoryAnalysis[0];
    const topCategoryPercentage = topCategory?.percentage || 0;
    const topCategoryName = topCategory?.category || '';
    
    const hasSubscriptionCategory = categoryAnalysis.some(c => 
      ['подписки', 'subscriptions', 'подписка'].includes(c.category.toLowerCase())
    );
    
    const foodCategory = categoryAnalysis.find(c => 
      ['еда', 'продукты', 'food', 'рестораны', 'кафе'].includes(c.category.toLowerCase())
    );
    const foodExpenseRatio = foodCategory ? foodCategory.percentage / 100 : 0;
    
    const emergencyFundMonths = monthlyExpense > 0 
      ? Math.floor(totalBal / monthlyExpense) 
      : 0;
    
    const transactionsCount = transactions.length;
    
    return {
      balanceTrend,
      incomeGrowth,
      savingsRatio,
      monthlyIncome,
      monthlyExpense,
      topCategoryPercentage,
      topCategoryName,
      hasSubscriptionCategory,
      foodExpenseRatio,
      emergencyFundMonths,
      transactionsCount,
      currentBalance: totalBal
    };
  };

  const selectAdvice = (analysisData) => {
    const priorityCategories = [
      ...ADVICE_DATABASE.balance.negative,
      ...ADVICE_DATABASE.categories.highConcentration,
      ...ADVICE_DATABASE.savings.emergency,
      ...ADVICE_DATABASE.balance.positive,
      ...ADVICE_DATABASE.savings.low,
      ...ADVICE_DATABASE.categories.unnecessary,
      ...ADVICE_DATABASE.balance.stable,
      ADVICE_DATABASE.seasonal,
      ADVICE_DATABASE.general
    ];
    
    const matchingAdvice = priorityCategories.flat().find(advice => {
      if (!advice) return false;
      return advice.condition ? advice.condition(analysisData) : true;
    });
    
    if (matchingAdvice) {
      if (matchingAdvice.getDescription) {
        const categoryName = matchingAdvice.getDescription(analysisData);
        return { 
          ...matchingAdvice, 
          title: t(matchingAdvice.title_key, { category: categoryName }),
          description: t(matchingAdvice.desc_key, { category: categoryName })
        };
      }
      return { 
        ...matchingAdvice, 
        title: t(matchingAdvice.title_key),
        description: t(matchingAdvice.desc_key)
      };
    }
    
    const randomAdvice = ADVICE_DATABASE.general[Math.floor(Math.random() * ADVICE_DATABASE.general.length)];
    return { 
      ...randomAdvice, 
      title: t(randomAdvice.title_key),
      description: t(randomAdvice.desc_key)
    };
  };

  const generateRecommendations = (forecast, historicalData, categoryAnalysis) => {
    if (forecast.length === 0) {
      return [{
        icon: 'info-circle',
        color: '#3498db',
        text: t('forecast_no_recommendations')
      }];
    }
    
    const analysis = analyzeFinancialData(historicalData, forecast, categoryAnalysis, totalBalance);
    const tips = [];
    
    if (analysis.balanceTrend < -0.1) {
      tips.push({
        icon: 'exclamation-triangle',
        color: '#e74c3c',
        text: t('forecast_balance_negative')
      });
    } else if (analysis.balanceTrend < 0) {
      tips.push({
        icon: 'arrow-down',
        color: '#f39c12',
        text: t('forecast_balance_slight_decline')
      });
    } else if (analysis.balanceTrend > 0.1) {
      tips.push({
        icon: 'check-circle',
        color: '#27ae60',
        text: t('forecast_balance_growing')
      });
    }
    
    if (analysis.currentBalance < 100000) {
      tips.push({
        icon: 'piggy-bank',
        color: '#27ae60',
        text: t('advice_savings_account_desc')
      });
    } else {
      tips.push({
        icon: 'university',
        color: '#f39c12',
        text: t('advice_deposit_desc')
      });
    }
    
    if (analysis.topCategoryPercentage > 40) {
      tips.push({
        icon: 'chart-pie',
        color: '#e67e22',
        text: t('forecast_high_category', { category: analysis.topCategoryName, percentage: analysis.topCategoryPercentage })
      });
    }
    
    return tips;
  };

  const getCategoryAnalysis = () => {
    const expenseTransactions = transactions.filter(t => t.type === 'expense');
    const totalExpense = expenseTransactions.reduce((sum, t) => sum + t.amount, 0);
    
    const categoryTotals = {};
    expenseTransactions.forEach(t => {
      const catName = getCategoryName(t.category);
      categoryTotals[catName] = (categoryTotals[catName] || 0) + t.amount;
    });
    
    return Object.entries(categoryTotals)
      .map(([category, amount]) => ({
        category,
        amount,
        percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  };

  const calculateGoalProgress = (startBalance) => {
    const activeGoal = getActiveGoal();
    if (!activeGoal) return null;
    
    const targetAmount = activeGoal.amount;
    
    const progress = targetAmount > 0 ? (startBalance / targetAmount) * 100 : 0;
    const clampedProgress = Math.max(0, Math.min(100, Math.round(progress)));
    
    const targetDate = new Date(activeGoal.targetDate);
    const today = new Date();
    const daysLeft = Math.ceil((targetDate - today) / (1000 * 60 * 60 * 24));
    
    const monthlyTarget = daysLeft > 0 ? (targetAmount - startBalance) / (daysLeft / 30) : 0;
    
    return {
      current: startBalance,
      target: targetAmount,
      progress: clampedProgress,
      daysLeft: daysLeft,
      monthlyTarget: monthlyTarget > 0 ? Math.round(monthlyTarget) : 0,
      targetDate: targetDate.toLocaleDateString(language === 'ru' ? 'ru' : 'en', { month: 'long', year: 'numeric' })
    };
  };

  useEffect(() => {
    setSelectedMonth(1);
  }, [forecastMonths]);

  useEffect(() => {
    if (transactions.length > 0) {
      const historicalData = aggregateMonthlyData();
      setMonthlyData(historicalData);
      
      const { historical, forecast } = calculateForecast(historicalData, totalBalance);
      const categoryAnalysis = getCategoryAnalysis();
      
      setChartData(prepareChartData(historical, forecast));
      setRecommendations(generateRecommendations(forecast, historical, categoryAnalysis));
      
      const analysis = analyzeFinancialData(historical, forecast, categoryAnalysis, totalBalance);
      setAnalysisData(analysis);
      const advice = selectAdvice(analysis);
      setSelectedAdvice(advice);
    } else {
      setMonthlyData([]);
      setChartData(null);
      setRecommendations([{
        icon: 'info-circle',
        color: '#3498db',
        text: t('forecast_no_recommendations')
      }]);
      const randomAdvice = ADVICE_DATABASE.general[0];
      setSelectedAdvice({ 
        ...randomAdvice, 
        title: t(randomAdvice.title_key),
        description: t(randomAdvice.desc_key)
      });
    }
  }, [transactions, forecastMonths, t, totalBalance]);

  const historicalData = aggregateMonthlyData();
  const { forecast } = calculateForecast(historicalData, totalBalance);
  const categoryAnalysis = getCategoryAnalysis();
  const goalProgress = calculateGoalProgress(savedFunds);
  const activeGoal = getActiveGoal();
  
  const selectedMonthData = forecast[selectedMonth - 1];

  const hasData = transactions.length > 0;
  const expenseCategories = categories.filter(c => c.type === 'expense');
  const whatIfAdvice = getWhatIfAdvice();
  const whatIfGoalProgress = whatIfResult && goalProgress 
    ? Math.min(100, Math.round(((goalProgress.current + whatIfResult) / goalProgress.target) * 100))
    : 0;

  const handlePrevMonth = () => {
    if (selectedMonth > 1) setSelectedMonth(selectedMonth - 1);
  };

  const handleNextMonth = () => {
    if (selectedMonth < forecastMonths) setSelectedMonth(selectedMonth + 1);
  };

  return (
    <div className="forecast">
      <div className="forecast__header">
        <div className="forecast__controls">
          <label className="forecast__label">
            {t('forecast_period')}:
            <select 
              className="forecast__select"
              value={forecastMonths}
              onChange={(e) => setForecastMonths(Number(e.target.value))}
              disabled={!hasData}
            >
              <option value="3">{t('forecast_months_3')}</option>
              <option value="6">{t('forecast_months_6')}</option>
              <option value="12">{t('forecast_months_12')}</option>
            </select>
          </label>
        </div>
      </div>

      <div className="forecast__cards">
        <div className="forecast__card forecast__card--balance">
          <div className="forecast__card-icon">
            <i className="fas fa-chart-line"></i>
          </div>
          <div className="forecast__card-info">
            <div className="forecast__balance-header">
              <span className="forecast__card-label">{t('forecast_balance_card')}</span>
              {hasData && forecast.length > 0 && (
                <div className="forecast__month-selector">
                  <button className="forecast__month-btn" onClick={handlePrevMonth} disabled={selectedMonth === 1}>
                    <i className="fas fa-chevron-left"></i>
                  </button>
                  <span className="forecast__month-display">{selectedMonthData?.month || ''}</span>
                  <button className="forecast__month-btn" onClick={handleNextMonth} disabled={selectedMonth === forecastMonths}>
                    <i className="fas fa-chevron-right"></i>
                  </button>
                </div>
              )}
            </div>
            <span className="forecast__card-value forecast__card-value--large">
              {selectedMonthData ? formatAmount(selectedMonthData.balance) : formatAmount(0)}
            </span>
            {hasData && selectedMonthData && (
              <span className={`forecast__card-trend ${selectedMonthData.balance - totalBalance >= 0 ? 'forecast__card-trend--positive' : 'forecast__card-trend--negative'}`}>
                {selectedMonthData.balance - totalBalance >= 0 ? '↑ ' : '↓ '} 
                {formatAmount(Math.abs(selectedMonthData.balance - totalBalance))} {t('forecast_from_current')}
              </span>
            )}
          </div>
        </div>

        <div className="forecast__card forecast__card--goal">
          <div className="forecast__card-icon">
            <i className="fas fa-bullseye"></i>
          </div>
          <div className="forecast__card-info">
            {userGoal ? (
              <>
                <div className="forecast__goal-header">
      <span className="forecast__card-label">{userGoal.name || t('forecast_my_goal')}</span>
      <button className="forecast__delete-goal" onClick={deleteGoal} title={t('forecast_delete_goal')}>
        <i className="fas fa-times"></i>
      </button>
    </div>
                <span className="forecast__card-value">{formatAmount(userGoal.amount)}</span>
                <span className="forecast__goal-date">
                  <i className="far fa-calendar-alt"></i>
                  {t('forecast_until')} {goalProgress?.targetDate}
                </span>
                {hasData && goalProgress && (
                  <>
                    <div className="forecast__goal-stats">
                      <span>{t('forecast_current_balance')}: {formatAmount(goalProgress.current)}</span>
                      <span>{t('forecast_remaining')}: {formatAmount(goalProgress.target - goalProgress.current)}</span>
                    </div>
                    <span className="forecast__card-progress">{t('forecast_progress')}: {goalProgress.progress}%</span>
                    <div className="forecast__progress-bar">
                      <div className="forecast__progress-fill" style={{ width: `${goalProgress.progress}%` }}></div>
                    </div>
                    {goalProgress.monthlyTarget > 0 && (
                      <span className="forecast__monthly-target">
                        {t('forecast_monthly_save')}{formatAmount(goalProgress.monthlyTarget)}{t('forecast_per_month')}
                      </span>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                <span className="forecast__card-label">
                  {t('forecast_recommended_goal')}
                  <span className="forecast__recommended-badge">{t('forecast_recommended_badge')}</span>
                </span>
                <span className="forecast__card-value">{formatAmount(activeGoal.amount)}</span>
                <span className="forecast__goal-date">
                  <i className="far fa-calendar-alt"></i>
                  {t('forecast_until_year_end', { year: new Date().getFullYear() })}
                </span>
                {hasData && goalProgress && (
                  <>
                    <div className="forecast__goal-stats">
                      <span>{t('forecast_current_balance')}: {formatAmount(goalProgress.current)}</span>
                      <span>{t('forecast_remaining')}: {formatAmount(goalProgress.target - goalProgress.current)}</span>
                    </div>
                    <span className="forecast__card-progress">{t('forecast_progress')}: {goalProgress.progress}%</span>
                    <div className="forecast__progress-bar">
                      <div className="forecast__progress-fill" style={{ width: `${goalProgress.progress}%` }}></div>
                    </div>
                    {goalProgress.monthlyTarget > 0 && (
                      <span className="forecast__monthly-target">
                        {t('forecast_monthly_save')}{formatAmount(goalProgress.monthlyTarget)}{t('forecast_per_month')}
                      </span>
                    )}
                  </>
                )}
                <button className="forecast__set-own-goal-btn" onClick={() => setShowGoalPopup(true)}>
                  <i className="fas fa-edit"></i>
                  {t('forecast_set_own_goal')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="forecast__chart-container">
        <h3 className="forecast__chart-title">
          <i className="fas fa-chart-line"></i>
          {t('forecast_chart_title')}
        </h3>
        <div className="forecast__chart">
          {!hasData ? (
            <div className="forecast__no-data">
              <i className="fas fa-chart-line"></i>
              <p>{t('forecast_no_data')}</p>
              <p className="forecast__no-data-hint">{t('forecast_no_data_hint')}</p>
            </div>
          ) : chartData ? (
            <Line 
              data={chartData} 
              options={{
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                  tooltip: {
                    callbacks: {
                      label: (context) => {
                        let label = context.dataset.label || '';
                        if (label) label += ': ';
                        if (context.parsed.y !== null) {
                          label += formatAmount(context.parsed.y);
                        } else {
                          label += t('forecast_no_data');
                        }
                        return label;
                      }
                    }
                  },
                  legend: { position: 'bottom' }
                },
                scales: {
                  y: {
                    beginAtZero: true,
                    ticks: {
                      callback: (value) => formatAmount(value)
                    }
                  }
                }
              }} 
            />
          ) : (
            <div className="forecast__loading">{t('loading')}</div>
          )}
        </div>
      </div>

      <div className="forecast__recommendations">
        <h3 className="forecast__recommendations-title">
          <i className="fas fa-lightbulb"></i>
          {t('forecast_recommendations')}
        </h3>
        <div className="forecast__recommendations-list">
          {recommendations.map((rec, index) => (
            <div key={index} className="forecast__recommendation">
              <i className={`fas fa-${rec.icon}`} style={{ color: rec.color }}></i>
              <span>{rec.text}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="forecast__analysis">
        <h3 className="forecast__analysis-title">
          <i className="fas fa-chart-pie"></i>
          {t('forecast_category_analysis')}
        </h3>
        <div className="forecast__category-list">
          {!hasData ? (
            <div className="forecast__no-data-categories">{t('forecast_no_expenses')}</div>
          ) : categoryAnalysis.length === 0 ? (
            <div className="forecast__no-data-categories">{t('forecast_no_expenses_analysis')}</div>
          ) : (
            categoryAnalysis.map((cat, index) => (
              <div key={index} className="forecast__category-item">
                <div className="forecast__category-header">
                  <span className="forecast__category-name">{cat.category}</span>
                  <span className="forecast__category-percent">{cat.percentage}% {t('forecast_expenses_label')}</span>
                </div>
                <div className="forecast__category-stats">
                  <span>{t('forecast_sum')}: {formatAmount(cat.amount)}</span>
                </div>
                {cat.percentage > 30 && (
                  <div className="forecast__category-warning">
                    <i className="fas fa-exclamation-circle"></i>
                    {t('forecast_category_warning')}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Калькулятор "Что если?" */}
      <div className="forecast__chart-container forecast__whatif">
        <h3 className="forecast__chart-title">
          <i className="fas fa-calculator"></i>
          {t('whatif_title')}
        </h3>
        
        {!hasData ? (
          <div className="forecast__no-data">
            <i className="fas fa-calculator"></i>
            <p>{t('whatif_no_data')}</p>
          </div>
        ) : (
          <>
            <div className="whatif__controls">
              <div className="whatif__control-group">
                <label className="whatif__label">{t('whatif_category')}</label>
                <select 
                  className="forecast__select"
                  value={whatIfCategory}
                  onChange={(e) => setWhatIfCategory(e.target.value)}
                  style={{ width: '100%' }}
                >
                  <option value="">{t('whatif_select_category')}</option>
                  {expenseCategories.map(cat => (
                    <option key={cat.id} value={cat.id}>{getCategoryName(cat.id)}</option>
                  ))}
                </select>
              </div>

              <div className="whatif__control-group">
                <label className="whatif__label">
                  {t('whatif_percent')}: <strong>{whatIfPercent}%</strong>
                  {whatIfAvgExpense > 0 && whatIfCategory && (
                    <span className="whatif__label-amount"> ({formatAmount(Math.round(whatIfAvgExpense * (whatIfPercent / 100)))})</span>
                  )}
                </label>
                <div className="whatif__range-wrapper">
                  <span className="whatif__range-value">10%</span>
                  <input 
                    type="range" 
                    className="whatif__range" 
                    min="10" 
                    max="90" 
                    step="5"
                    value={whatIfPercent}
                    onChange={(e) => setWhatIfPercent(Number(e.target.value))}
                  />
                  <span className="whatif__range-value">90%</span>
                </div>
              </div>

              <div className="whatif__control-group">
                <label className="whatif__label">{t('whatif_months')}</label>
                <div className="whatif__months-buttons">
                  {[3, 6, 12].map(m => (
                    <button 
                      key={m}
                      className={`whatif__month-btn ${whatIfMonths === m ? 'whatif__month-btn--active' : ''}`}
                      onClick={() => setWhatIfMonths(m)}
                    >
                      {m} {t('forecast_months_short')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {whatIfResult !== null && whatIfCategory && (
              <div className="whatif__result" style={{ animation: 'fadeInUp 0.4s ease' }}>
                <div className="whatif__result-header">
                  <span className="whatif__result-label">{t('whatif_you_will_save')}</span>
                </div>
                <span className="whatif__result-amount">{formatAmount(whatIfResult)}</span>
                <span className="whatif__result-desc">
                  {t('whatif_result_desc', { 
                    category: getCategoryName(whatIfCategory), 
                    percent: whatIfPercent,
                    monthly: formatAmount(whatIfAvgExpense * (whatIfPercent / 100)),
                    months: whatIfMonths 
                  })}
                </span>

                {goalProgress && (
                  <div className="whatif__goal-progress">
                    <span className="whatif__goal-progress-label">
                      {t('whatif_goal_progress')}: {whatIfGoalProgress}%
                    </span>
                    <div className="forecast__progress-bar">
                      <div 
                        className="forecast__progress-fill" 
                        style={{ 
                          width: `${Math.min(100, whatIfGoalProgress)}%`,
                          background: whatIfGoalProgress >= 100 
                            ? 'linear-gradient(90deg, #87c278 0%, #71b460 100%)' 
                            : 'linear-gradient(90deg, #c5a43b 0%, #d4b84c 100%)'
                        }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {whatIfAdvice && (
              <div className="whatif__advice" style={{ animation: 'fadeInUp 0.4s ease', animationDelay: '0.1s' }}>
                <i className="fas fa-lightbulb" style={{ color: '#c5a43b' }}></i>
                <span>{whatIfAdvice}</span>
              </div>
            )}
          </>
        )}
      </div>

      {selectedAdvice && (
        <div className="forecast__tip">
          <i className={`fas fa-${selectedAdvice.icon}`} style={{ color: selectedAdvice.color }}></i>
          <div className="forecast__tip-content">
            <h4>{selectedAdvice.title}</h4>
            <p>{selectedAdvice.description}</p>
          </div>
        </div>
      )}

      {showGoalPopup && (
  <div className="forecast__popup-overlay" onClick={() => setShowGoalPopup(false)}>
    <div className="forecast__popup" onClick={(e) => e.stopPropagation()}>
      <div className="forecast__popup-header">
        <h3 className="forecast__popup-title">{t('forecast_new_goal')}</h3>
        <button className="forecast__popup-close" onClick={() => setShowGoalPopup(false)}>
          <i className="fas fa-times"></i>
        </button>
      </div>
      <div className="forecast__popup-body">
        <div className="forecast__form-group">
          <label>{t('forecast_goal_name')}</label>
          <input
            type="text"
            className="forecast__input"
            placeholder={t('forecast_goal_name_placeholder')}
            value={goalForm.name}
            onChange={(e) => setGoalForm({...goalForm, name: e.target.value})}
          />
        </div>
        <div className="forecast__form-group">
          <label>{t('forecast_goal_amount')} ({currencySymbol})</label>
          <input
            type="number"
            className="forecast__input"
            placeholder={t('forecast_goal_amount_placeholder')}
            value={goalForm.amount}
            onChange={(e) => setGoalForm({...goalForm, amount: e.target.value})}
            min="1"
            step="1000"
          />
        </div>
        <div className="forecast__form-group">
          <label>{t('forecast_goal_date')}</label>
          <input
            type="month"
            className="forecast__input"
            value={goalForm.targetDate}
            onChange={(e) => setGoalForm({...goalForm, targetDate: e.target.value})}
            min={new Date().toISOString().slice(0, 7)}
          />
        </div>
      </div>
      <div className="forecast__popup-footer">
        <button className="forecast__cancel-btn" onClick={() => setShowGoalPopup(false)}>{t('cancel')}</button>
        <button className="forecast__save-btn" onClick={saveGoal}>{t('save')}</button>
      </div>
    </div>
  </div>
)}
    </div>
  );
};

export default Forecast;