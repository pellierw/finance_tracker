import React, { useState, useEffect } from 'react';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title
} from 'chart.js';
import { Pie, Bar, Line } from 'react-chartjs-2';
import {
  getCurrentUser,
  getUserTransactions,
  getUserCategories,
  getSavedFunds
} from '../../utils/userHelpers';
import { useCurrency } from '../../context/CurrencyContext';
import { useLanguage } from '../../context/LanguageContext';
import './Analytics.css';
import { categoryTranslations } from '../../utils/translations';

// Регистрируем компоненты Chart.js
ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title
);

// Функция форматирования даты (день.месяц)
const formatDateToDM = (dateStr) => {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  return `${day}.${month}`;
};

// Получение предыдущего периода
const getPreviousPeriod = (currentPeriod) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  
  switch(currentPeriod) {
    case 'week': {
      const twoWeeksAgo = new Date(now);
      twoWeeksAgo.setDate(now.getDate() - 14);
      const oneWeekAgo = new Date(now);
      oneWeekAgo.setDate(now.getDate() - 7);
      return { start: twoWeeksAgo, end: oneWeekAgo };
    }
    case 'month': {
      const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
      const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
      return { month: prevMonth, year: prevYear };
    }
    case 'quarter': {
      const currentQuarter = Math.floor(currentMonth / 3);
      const prevQuarter = currentQuarter === 0 ? 3 : currentQuarter - 1;
      const prevYear = currentQuarter === 0 ? currentYear - 1 : currentYear;
      return { quarter: prevQuarter, year: prevYear };
    }
    case 'year': {
      return { year: currentYear - 1 };
    }
    default:
      return null;
  }
};

// Фильтрация по предыдущему периоду
const filterByPreviousPeriod = (transactionsList, periodType) => {
  const prevPeriod = getPreviousPeriod(periodType);
  if (!prevPeriod) return [];
  
  return transactionsList.filter(t => {
    const tDate = new Date(t.date);
    
    switch(periodType) {
      case 'week':
        return tDate >= prevPeriod.start && tDate < prevPeriod.end;
      case 'month':
        return tDate.getMonth() === prevPeriod.month && tDate.getFullYear() === prevPeriod.year;
      case 'quarter': {
        const tQuarter = Math.floor(tDate.getMonth() / 3);
        return tQuarter === prevPeriod.quarter && tDate.getFullYear() === prevPeriod.year;
      }
      case 'year':
        return tDate.getFullYear() === prevPeriod.year;
      default:
        return false;
    }
  });
};

const Analytics = () => {
  const { formatAmount, currencySymbol } = useCurrency();
  const { t, language } = useLanguage();
  
  const [period, setPeriod] = useState('month');
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [savedFunds, setSavedFunds] = useState(0);
  const [chartData, setChartData] = useState({
    pie: null,
    bar: null,
    line: null
  });

  // Загрузка данных пользователя
  useEffect(() => {
    loadUserData();
    
    // Слушаем обновление транзакций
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
    if (!currentUser) {
      console.log('Пользователь не авторизован');
      return;
    }
    
    const userTransactions = getUserTransactions();
    const userCategories = getUserCategories();
    
    setTransactions(userTransactions);
    setCategories(userCategories);
    setSavedFunds(getSavedFunds());
  };

  // Получить название категории по ID
  const getCategoryName = (categoryId) => {
    const category = categories.find(c => c.id === categoryId);
    if (!category) return categoryTranslations['Без категории']?.[language] || 'No category';
    
    if (categoryTranslations[category.name]) {
      return categoryTranslations[category.name]?.[language] || category.name;
    }
    
    return category.name;
  };

  // Фильтрация транзакций по периоду
  const filterByPeriod = (transactionsList, periodType) => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    
    return transactionsList.filter(t => {
      const tDate = new Date(t.date);
      
      switch(periodType) {
        case 'week':
          const weekAgo = new Date(now);
          weekAgo.setDate(now.getDate() - 7);
          return tDate >= weekAgo;
        case 'month':
          return tDate.getMonth() === currentMonth && tDate.getFullYear() === currentYear;
        case 'quarter':
          const currentQuarter = Math.floor(currentMonth / 3);
          return Math.floor(tDate.getMonth() / 3) === currentQuarter && tDate.getFullYear() === currentYear;
        case 'year':
          return tDate.getFullYear() === currentYear;
        default:
          return true;
      }
    });
  };

  // ============================================
  // 1. СРАВНЕНИЕ С ПРЕДЫДУЩИМ ПЕРИОДОМ
  // ============================================
  const getComparisonData = () => {
    const currentFiltered = filterByPeriod(transactions, period);
    const prevFiltered = filterByPreviousPeriod(transactions, period);
    
    const currentIncome = currentFiltered.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const currentExpense = currentFiltered.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const currentBalance = currentIncome - currentExpense;
    
    const prevIncome = prevFiltered.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const prevExpense = prevFiltered.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const prevBalance = prevIncome - prevExpense;
    
    const calcChange = (current, previous) => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return Math.round(((current - previous) / previous) * 100);
    };
    
    return {
      income: { current: currentIncome, previous: prevIncome, change: calcChange(currentIncome, prevIncome) },
      expense: { current: currentExpense, previous: prevExpense, change: calcChange(currentExpense, prevExpense) },
      balance: { current: currentBalance, previous: prevBalance, change: calcChange(currentBalance, prevBalance) }
    };
  };

  const getPeriodName = (periodType) => {
    switch(periodType) {
      case 'week': return t('analytics_prev_week');
      case 'month': return t('analytics_prev_month');
      case 'quarter': return t('analytics_prev_quarter');
      case 'year': return t('analytics_prev_year');
      default: return '';
    }
  };

  // ============================================
  // 2. ТОП-3 КАТЕГОРИЙ РОСТА/ПАДЕНИЯ
  // ============================================
  const getCategoryTrends = () => {
    const currentExpenses = filterByPeriod(transactions.filter(t => t.type === 'expense'), period);
    const prevExpenses = filterByPreviousPeriod(transactions.filter(t => t.type === 'expense'), period);
    
    const currentTotals = {};
    currentExpenses.forEach(t => {
      const catName = getCategoryName(t.category);
      currentTotals[catName] = (currentTotals[catName] || 0) + t.amount;
    });
    
    const prevTotals = {};
    prevExpenses.forEach(t => {
      const catName = getCategoryName(t.category);
      prevTotals[catName] = (prevTotals[catName] || 0) + t.amount;
    });
    
    const allCategories = [...new Set([...Object.keys(currentTotals), ...Object.keys(prevTotals)])];
    
    const trends = allCategories.map(cat => {
      const current = currentTotals[cat] || 0;
      const previous = prevTotals[cat] || 0;
      const change = previous === 0 ? (current > 0 ? 100 : 0) : Math.round(((current - previous) / previous) * 100);
      return { category: cat, current, previous, change };
    });
    
    const growing = trends.filter(t => t.change > 0).sort((a, b) => b.change - a.change).slice(0, 3);
    const declining = trends.filter(t => t.change < 0).sort((a, b) => a.change - b.change).slice(0, 3);
    
    return { growing, declining };
  };

  // ============================================
  // 3. ТЕПЛОВАЯ КАРТА ПО ДНЯМ НЕДЕЛИ
  // ============================================
  const getHeatmapData = () => {
    const filtered = filterByPeriod(transactions.filter(t => t.type === 'expense'), period);
    
    const dayNames = language === 'ru' 
      ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    
    const dayTotals = Array(7).fill(0);
    const dayCounts = Array(7).fill(0);
    
    filtered.forEach(t => {
      const date = new Date(t.date);
      const dayIndex = date.getDay() === 0 ? 6 : date.getDay() - 1;
      dayTotals[dayIndex] += t.amount;
      dayCounts[dayIndex]++;
    });
    
    const maxTotal = Math.max(...dayTotals, 1);
    const maxCount = Math.max(...dayCounts, 1);
    
    const getColor = (value, max) => {
      if (value === 0) return '#e2e8f0';
      const ratio = value / max;
      let r, g, b;
      if (ratio < 0.5) {
        const t = ratio * 2;
        r = Math.round(113 + (255 - 113) * t);
        g = Math.round(180 + (215 - 180) * t);
        b = Math.round(96 + (0 - 96) * t);
      } else {
        const t = (ratio - 0.5) * 2;
        r = Math.round(255 + (241 - 255) * t);
        g = Math.round(215 + (63 - 215) * t);
        b = Math.round(0 + (71 - 0) * t);
      }
      return `rgba(${r}, ${g}, ${b}, 0.85)`;
    };
    
    const getTextColor = (value, max) => {
      if (value === 0) return '#94a3b8';
      const ratio = value / max;
      return ratio > 0.4 ? '#ffffff' : '#1e293b';
    };
    
    return {
      days: dayNames.map((name, i) => ({
        name,
        total: dayTotals[i],
        count: dayCounts[i],
        color: getColor(dayTotals[i], maxTotal),
        countColor: getColor(dayCounts[i], maxCount),
        textColor: getTextColor(dayTotals[i], maxTotal),
        countTextColor: getTextColor(dayCounts[i], maxCount)
      }))
    };
  };

  // ============================================
  // ЭКСПОРТ В CSV — ПОЛНЫЙ АНАЛИТИЧЕСКИЙ ОТЧЁТ
  // ============================================
  const escapeCSV = (value) => {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const exportToCSV = () => {
    const filtered = filterByPeriod(transactions, period);
    
    if (filtered.length === 0) {
      alert(t('analytics_no_data'));
      return;
    }

    const rows = [];
    const sep = () => rows.push([]);
    
    // ===== ЗАГОЛОВОК =====
    const periodNames = {
      week: t('analytics_week'),
      month: t('analytics_month'),
      quarter: t('analytics_quarter'),
      year: t('analytics_year')
    };
    
    rows.push([`📊 ${t('analytics_title')}: ${periodNames[period]}`]);
    rows.push([`📅 ${t('analytics_period_label')}: ${new Date().toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US')}`]);
    sep();

    // ===== 1. ОБЩАЯ СТАТИСТИКА =====
    const stats = getStatistics();
    const comparison = getComparisonData();
    
    rows.push([`💰 ${t('analytics_summary')}`]);
    rows.push([t('analytics_balance'), `${stats.balance >= 0 ? '+' : ''}${formatAmount(stats.balance)}`, `${comparison.balance.change >= 0 ? '↑' : '↓'} ${Math.abs(comparison.balance.change)}% ${getPeriodName(period)}`]);
    rows.push([t('analytics_income'), `+${formatAmount(stats.totalIncome)}`, `${comparison.income.change >= 0 ? '↑' : '↓'} ${Math.abs(comparison.income.change)}% ${getPeriodName(period)}`]);
    rows.push([t('analytics_expense'), `-${formatAmount(stats.totalExpense)}`, `${comparison.expense.change <= 0 ? '↓' : '↑'} ${Math.abs(comparison.expense.change)}% ${getPeriodName(period)}`]);
    sep();

    // ===== 2. РАСПРЕДЕЛЕНИЕ РАСХОДОВ ПО ДНЯМ НЕДЕЛИ =====
    const heatmapReportData = getHeatmapData();
    
    rows.push([`📆 ${t('analytics_heatmap_title')}`]);
    rows.push([t('analytics_heatmap_day'), t('analytics_heatmap_amount'), t('analytics_heatmap_count')]);
    heatmapReportData.days.forEach(day => {
      rows.push([
        day.name,
        day.total > 0 ? formatAmount(day.total) : '—',
        day.count > 0 ? `${day.count} ${t('analytics_heatmap_transactions')}` : '—'
      ]);
    });
    sep();

    // ===== 3. ТРАТЫ ПО КАТЕГОРИЯМ =====
    const pieLegendReportData = getPieLegendData();
    
    rows.push([`📊 ${t('analytics_expenses_categories')}`]);
    rows.push([t('transactions_category'), t('transactions_amount'), t('analytics_percentage')]);
    pieLegendReportData.forEach(item => {
      rows.push([item.category, formatAmount(item.amount), `${item.percentage}%`]);
    });
    sep();

    // ===== 4. ТОП-3 РОСТА КАТЕГОРИЙ =====
    const categoryTrendsReport = getCategoryTrends();
    
    if (categoryTrendsReport.growing.length > 0) {
      rows.push([`🔺 ${t('analytics_top_growing')}`]);
      rows.push([t('transactions_category'), t('analytics_change'), t('analytics_detail')]);
      categoryTrendsReport.growing.forEach(item => {
        rows.push([item.category, `+${item.change}%`, `${formatAmount(item.previous)} → ${formatAmount(item.current)}`]);
      });
      sep();
    }

    // ===== 5. ТОП-3 ПАДЕНИЯ КАТЕГОРИЙ =====
    if (categoryTrendsReport.declining.length > 0) {
      rows.push([`🔻 ${t('analytics_top_declining')}`]);
      rows.push([t('transactions_category'), t('analytics_change'), t('analytics_detail')]);
      categoryTrendsReport.declining.forEach(item => {
        rows.push([item.category, `${item.change}%`, `${formatAmount(item.previous)} → ${formatAmount(item.current)}`]);
      });
      sep();
    }

    // ===== 6. ДОХОДЫ И РАСХОДЫ ПО ДАТАМ =====
    const dailyTotals = {};
    filtered.forEach(t => {
      if (!dailyTotals[t.date]) dailyTotals[t.date] = { income: 0, expense: 0 };
      if (t.type === 'income') dailyTotals[t.date].income += t.amount;
      else dailyTotals[t.date].expense += t.amount;
    });
    
    const sortedDates = Object.keys(dailyTotals).sort();
    
    rows.push([`📋 ${t('analytics_income_expense_dynamics')}`]);
    rows.push([t('transactions_date'), t('analytics_income'), t('analytics_expense'), t('analytics_balance')]);
    
    let runningBalance = 0;
    sortedDates.forEach(date => {
      const day = dailyTotals[date];
      runningBalance += day.income - day.expense;
      rows.push([
        date,
        day.income > 0 ? `+${formatAmount(day.income)}` : formatAmount(0),
        day.expense > 0 ? `-${formatAmount(day.expense)}` : formatAmount(0),
        `${runningBalance >= 0 ? '+' : ''}${formatAmount(runningBalance)}`
      ]);
    });
    sep();

    // ===== 7. ИТОГО =====
   
    // Собираем CSV
    const csvContent = rows.map(row => row.map(cell => escapeCSV(cell)).join(',')).join('\n');

    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    
    const fileName = `finance_analytics_report_${periodNames[period]}_${new Date().toISOString().split('T')[0]}.csv`;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // ============================================
  // ГРАФИКИ
  // ============================================
  
  const preparePieChartData = () => {
    const expenseTransactions = transactions.filter(t => t.type === 'expense');
    const filtered = filterByPeriod(expenseTransactions, period);
    
    const categoryTotals = {};
    filtered.forEach(t => {
      const catName = getCategoryName(t.category);
      categoryTotals[catName] = (categoryTotals[catName] || 0) + t.amount;
    });
    
    const categories_list = Object.keys(categoryTotals);
    const amounts = Object.values(categoryTotals);
    
    return {
      labels: categories_list,
      datasets: [
        {
          data: amounts,
          backgroundColor: categories_list.map(catName => {
            const category = categories.find(c => getCategoryName(c.id) === catName);
            return category ? category.color : '#6B7280';
          }),
          borderWidth: 2,
          borderColor: '#fff',
        },
      ],
    };
  };

  const prepareBarChartData = () => {
    const expenseTransactions = transactions.filter(t => t.type === 'expense');
    const filtered = filterByPeriod(expenseTransactions, period);
    
    const dailyTotals = {};
    filtered.forEach(t => {
      dailyTotals[t.date] = (dailyTotals[t.date] || 0) + t.amount;
    });
    
    const dates = Object.keys(dailyTotals).sort();
    const amounts = dates.map(date => dailyTotals[date]);
    
    return {
      labels: dates.map(date => formatDateToDM(date)),
      datasets: [
        {
          label: t('analytics_expense'),
          data: amounts,
          backgroundColor: '#FF6B6B',
          borderRadius: 8,
          borderWidth: 0,
        },
      ],
    };
  };

  const prepareLineChartData = () => {
    const filteredTransactions = filterByPeriod(transactions, period);
    
    const dailyIncome = {};
    const dailyExpense = {};
    
    filteredTransactions.forEach(t => {
      if (t.type === 'income') {
        dailyIncome[t.date] = (dailyIncome[t.date] || 0) + t.amount;
      } else {
        dailyExpense[t.date] = (dailyExpense[t.date] || 0) + t.amount;
      }
    });
    
    const allDates = [...new Set([...Object.keys(dailyIncome), ...Object.keys(dailyExpense)])].sort();
    
    return {
      labels: allDates.map(date => formatDateToDM(date)),
      datasets: [
        {
          label: t('analytics_income'),
          data: allDates.map(date => dailyIncome[date] || 0),
          borderColor: '#27ae60',
          backgroundColor: 'rgba(39, 174, 96, 0.1)',
          tension: 0.4,
          fill: true,
          pointBackgroundColor: '#27ae60',
          pointBorderColor: '#fff',
          pointRadius: 4,
          pointHoverRadius: 6,
        },
        {
          label: t('analytics_expense'),
          data: allDates.map(date => dailyExpense[date] || 0),
          borderColor: '#e74c3c',
          backgroundColor: 'rgba(231, 76, 60, 0.1)',
          tension: 0.4,
          fill: true,
          pointBackgroundColor: '#e74c3c',
          pointBorderColor: '#fff',
          pointRadius: 4,
          pointHoverRadius: 6,
        },
      ],
    };
  };

  const getPieLegendData = () => {
    const expenseTransactions = transactions.filter(t => t.type === 'expense');
    const filtered = filterByPeriod(expenseTransactions, period);
    
    const categoryTotals = {};
    filtered.forEach(t => {
      const catName = getCategoryName(t.category);
      categoryTotals[catName] = (categoryTotals[catName] || 0) + t.amount;
    });
    
    const total = Object.values(categoryTotals).reduce((sum, amount) => sum + amount, 0);
    
    return Object.entries(categoryTotals)
      .map(([category, amount]) => ({
        category,
        amount,
        percentage: total > 0 ? Math.round((amount / total) * 100) : 0,
        color: (() => {
          const categoryObj = categories.find(c => getCategoryName(c.id) === category);
          return categoryObj ? categoryObj.color : '#6B7280';
        })()
      }))
      .sort((a, b) => b.amount - a.amount);
  };

  useEffect(() => {
    if (transactions.length > 0 || chartData.pie !== null) {
      setChartData({
        pie: preparePieChartData(),
        bar: prepareBarChartData(),
        line: prepareLineChartData()
      });
    }
  }, [period, transactions, t]);

  const pieLegendData = getPieLegendData();
  const midPoint = Math.ceil(pieLegendData.length / 2);
  const leftColumn = pieLegendData.slice(0, midPoint);
  const rightColumn = pieLegendData.slice(midPoint);

  const getStatistics = () => {
    const filtered = filterByPeriod(transactions, period);
    const totalIncome = filtered.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = filtered.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const balance = totalIncome - totalExpense - savedFunds;
    
    return { totalIncome, totalExpense, balance };
  };

  const stats = getStatistics();

  const pieOptions = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => {
            const label = context.label || '';
            const value = context.parsed || 0;
            const total = context.dataset.data.reduce((a, b) => a + b, 0);
            const percentage = Math.round((value / total) * 100);
            return `${label}: ${formatAmount(value)} (${percentage}%)`;
          }
        }
      }
    }
  };

  const hasExpenses = transactions.some(t => t.type === 'expense');
  const hasData = transactions.length > 0;

  const comparison = getComparisonData();
  const heatmapData = getHeatmapData();
  const categoryTrends = getCategoryTrends();

  return (
    <div className="analytics">
      <div className="analytics__header">
        <div className="analytics__period">
          <button 
            className={`analytics__period-btn ${period === 'week' ? 'analytics__period-btn--active' : ''}`}
            onClick={() => setPeriod('week')}
          >
            {t('analytics_week')}
          </button>
          <button 
            className={`analytics__period-btn ${period === 'month' ? 'analytics__period-btn--active' : ''}`}
            onClick={() => setPeriod('month')}
          >
            {t('analytics_month')}
          </button>
          <button 
            className={`analytics__period-btn ${period === 'quarter' ? 'analytics__period-btn--active' : ''}`}
            onClick={() => setPeriod('quarter')}
          >
            {t('analytics_quarter')}
          </button>
          <button 
            className={`analytics__period-btn ${period === 'year' ? 'analytics__period-btn--active' : ''}`}
            onClick={() => setPeriod('year')}
          >
            {t('analytics_year')}
          </button>
        </div>

        <button 
          className="analytics__export-btn" 
          onClick={exportToCSV}
          disabled={!hasData}
          title={t('analytics_export_csv')}
        >
          <i className="fas fa-file-csv"></i>
          <span>{t('analytics_export_csv')}</span>
        </button>
      </div>

      <div className="analytics__stats">
        <div className="analytics__stat-card analytics__stat-card--balance">
          <div className="analytics__stat-icon">
            <i className="fas fa-wallet"></i>
          </div>
          <div className="analytics__stat-info">
            <span className="analytics__stat-label">{t('analytics_balance')}</span>
            <span className={`analytics__stat-value ${stats.balance >= 0 ? 'analytics__stat-value--positive' : 'analytics__stat-value--negative'}`}>
              {stats.balance >= 0 ? '+' : ''}{formatAmount(stats.balance)}
            </span>
            <span className={`analytics__stat-change ${comparison.balance.change >= 0 ? 'analytics__stat-change--positive' : 'analytics__stat-change--negative'}`}>
              {comparison.balance.change >= 0 ? '↑' : '↓'} {Math.abs(comparison.balance.change)}% {getPeriodName(period)}
            </span>
          </div>
        </div>
        
        <div className="analytics__stat-card analytics__stat-card--income">
          <div className="analytics__stat-icon">
            <i className="fas fa-arrow-down"></i>
          </div>
          <div className="analytics__stat-info">
            <span className="analytics__stat-label">{t('analytics_income')}</span>
            <span className="analytics__stat-value">+{formatAmount(stats.totalIncome)}</span>
            <span className={`analytics__stat-change ${comparison.income.change >= 0 ? 'analytics__stat-change--positive' : 'analytics__stat-change--negative'}`}>
              {comparison.income.change >= 0 ? '↑' : '↓'} {Math.abs(comparison.income.change)}% {getPeriodName(period)}
            </span>
          </div>
        </div>
        
        <div className="analytics__stat-card analytics__stat-card--expense">
          <div className="analytics__stat-icon">
            <i className="fas fa-arrow-up"></i>
          </div>
          <div className="analytics__stat-info">
            <span className="analytics__stat-label">{t('analytics_expense')}</span>
            <span className="analytics__stat-value">-{formatAmount(stats.totalExpense)}</span>
            <span className={`analytics__stat-change ${comparison.expense.change <= 0 ? 'analytics__stat-change--positive' : 'analytics__stat-change--negative'}`}>
              {comparison.expense.change <= 0 ? '↓' : '↑'} {Math.abs(comparison.expense.change)}% {getPeriodName(period)}
            </span>
          </div>
        </div>
      </div>

      {/* Тепловая карта по дням недели */}
      {hasData && hasExpenses && (
        <div className="analytics__heatmap">
          <div className="analytics__heatmap-card">
            <h3 className="analytics__heatmap-title">
              <i className="fas fa-calendar-week"></i>
              {t('analytics_heatmap_title')}
            </h3>
            <div className="analytics__heatmap-grid">
              {heatmapData.days.map((day, index) => (
                <div key={index} className="analytics__heatmap-day">
                  <span className="analytics__heatmap-day-name">{day.name}</span>
                  <div className="analytics__heatmap-bars">
                    <div className="analytics__heatmap-bar-wrapper">
                      <div className="analytics__heatmap-bar-label">{t('analytics_heatmap_amount')}</div>
                      <div className="analytics__heatmap-bar" style={{ backgroundColor: day.color }}>
                        <span className="analytics__heatmap-bar-value" style={{ color: day.textColor }}>
                          {day.total > 0 ? formatAmount(day.total) : '—'}
                        </span>
                      </div>
                    </div>
                    <div className="analytics__heatmap-bar-wrapper">
                      <div className="analytics__heatmap-bar-label">{t('analytics_heatmap_count')}</div>
                      <div className="analytics__heatmap-bar" style={{ backgroundColor: day.countColor }}>
                        <span className="analytics__heatmap-bar-value" style={{ color: day.countTextColor }}>
                          {day.count > 0 ? `${day.count} ${t('analytics_heatmap_transactions')}` : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Топ-3 роста и падения */}
      {hasData && hasExpenses && (categoryTrends.growing.length > 0 || categoryTrends.declining.length > 0) && (
        <div className="analytics__trends">
          {categoryTrends.growing.length > 0 && (
            <div className="analytics__trends-card analytics__trends-card--growing">
              <h3 className="analytics__trends-title">
                <i className="fas fa-arrow-up" style={{ color: '#ef4444' }}></i>
                {t('analytics_top_growing')}
              </h3>
              <div className="analytics__trends-list">
                {categoryTrends.growing.map((item, index) => (
                  <div key={index} className="analytics__trends-item">
                    <span className="analytics__trends-name">{item.category}</span>
                    <span className="analytics__trends-change analytics__trends-change--up">
                      +{item.change}%
                    </span>
                    <span className="analytics__trends-detail">
                      {formatAmount(item.previous)} → {formatAmount(item.current)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {categoryTrends.declining.length > 0 && (
            <div className="analytics__trends-card analytics__trends-card--declining">
              <h3 className="analytics__trends-title">
                <i className="fas fa-arrow-down" style={{ color: '#10b981' }}></i>
                {t('analytics_top_declining')}
              </h3>
              <div className="analytics__trends-list">
                {categoryTrends.declining.map((item, index) => (
                  <div key={index} className="analytics__trends-item">
                    <span className="analytics__trends-name">{item.category}</span>
                    <span className="analytics__trends-change analytics__trends-change--down">
                      {item.change}%
                    </span>
                    <span className="analytics__trends-detail">
                      {formatAmount(item.previous)} → {formatAmount(item.current)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="analytics__charts">
        <div className="analytics__chart-card">
          <h3 className="analytics__chart-title">
            <i className="fas fa-chart-pie"></i>
            {t('analytics_expenses_categories')}
          </h3>
          <div className="analytics__pie-container">
            {!hasData ? (
              <div className="analytics__no-data">{t('analytics_no_data')}</div>
            ) : !hasExpenses ? (
              <div className="analytics__no-data">{t('analytics_no_expenses')}</div>
            ) : (
              chartData.pie && <Pie data={chartData.pie} options={pieOptions} />
            )}
          </div>
          
          {pieLegendData.length > 0 && (
            <div className="analytics__custom-legend">
              <div className="analytics__legend-column">
                {leftColumn.map((item) => (
                  <div key={item.category} className="analytics__legend-item">
                    <span 
                      className="analytics__legend-color" 
                      style={{ backgroundColor: item.color }}
                    ></span>
                    <span className="analytics__legend-label">{item.category}</span>
                    <span className="analytics__legend-value">{formatAmount(item.amount)}</span>
                    <span className="analytics__legend-percent">{item.percentage}%</span>
                  </div>
                ))}
              </div>
              <div className="analytics__legend-column">
                {rightColumn.map((item) => (
                  <div key={item.category} className="analytics__legend-item">
                    <span 
                      className="analytics__legend-color" 
                      style={{ backgroundColor: item.color }}
                    ></span>
                    <span className="analytics__legend-label">{item.category}</span>
                    <span className="analytics__legend-value">{formatAmount(item.amount)}</span>
                    <span className="analytics__legend-percent">{item.percentage}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="analytics__chart-card">
          <h3 className="analytics__chart-title">
            <i className="fas fa-chart-bar"></i>
            {t('analytics_expenses_days')}
          </h3>
          <div className="analytics__bar-container">
            {!hasData || !hasExpenses ? (
              <div className="analytics__no-data">{t('analytics_no_data')}</div>
            ) : (
              chartData.bar && (
                <Bar 
                  data={chartData.bar} 
                  options={{
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        callbacks: {
                          label: (context) => `${t('analytics_expense')}: ${formatAmount(context.parsed.y)}`
                        }
                      }
                    },
                    scales: {
                      y: { ticks: { callback: (value) => formatAmount(value) } }
                    }
                  }} 
                />
              )
            )}
          </div>
        </div>

        <div className="analytics__chart-card analytics__chart-card--full">
          <h3 className="analytics__chart-title">
            <i className="fas fa-chart-line"></i>
            {t('analytics_income_expense_dynamics')}
          </h3>
          <div className="analytics__line-container">
            {!hasData ? (
              <div className="analytics__no-data">{t('analytics_no_data')}</div>
            ) : (
              chartData.line && (
                <Line 
                  data={chartData.line} 
                  options={{
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                      tooltip: {
                        callbacks: {
                          label: (context) => {
                            let label = context.dataset.label || '';
                            if (label) label += ': ';
                            label += formatAmount(context.parsed.y);
                            return label;
                          }
                        }
                      }
                    },
                    scales: {
                      y: { ticks: { callback: (value) => formatAmount(value) } }
                    }
                  }} 
                />
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;