'use client';

import React from 'react';
import { 
  DollarSign, 
  CreditCard, 
  TrendingUp, 
  TrendingDown, 
  Minus,
  Wallet
} from 'lucide-react';
import styles from './CashSummaryCards.module.css';

interface CashSummaryCardsProps {
  openingAmount: number;
  salesCash: number;
  salesCard: number;
  incomes: number;
  withdrawals: number;
  expenses: number;
  currentBalance: number;
}

const CashSummaryCards: React.FC<CashSummaryCardsProps> = ({
  openingAmount,
  salesCash,
  salesCard,
  incomes,
  withdrawals,
  expenses,
  currentBalance
}) => {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  const cards = [
    {
      title: 'Apertura',
      value: openingAmount,
      icon: <Wallet size={24} />,
      variant: 'default',
      color: '#6366f1'
    },
    {
      title: 'Ventas Efectivo',
      value: salesCash,
      icon: <DollarSign size={24} />,
      variant: 'success',
      color: '#10b981'
    },
    {
      title: 'Ventas Tarjeta',
      value: salesCard,
      icon: <CreditCard size={24} />,
      variant: 'info',
      color: '#3b82f6'
    },
    {
      title: 'Ingresos',
      value: incomes,
      icon: <TrendingUp size={24} />,
      variant: 'success',
      color: '#10b981'
    },
    {
      title: 'Retiros',
      value: withdrawals,
      icon: <TrendingDown size={24} />,
      variant: 'warning',
      color: '#f59e0b'
    },
    {
      title: 'Gastos',
      value: expenses,
      icon: <Minus size={24} />,
      variant: 'danger',
      color: '#ef4444'
    },
    {
      title: 'Balance Actual',
      value: currentBalance,
      icon: <Wallet size={24} />,
      variant: 'primary',
      color: '#8b5cf6',
      highlight: true
    }
  ];

  return (
    <div className={styles.cardsGrid}>
      {cards.map((card, index) => (
        <div 
          key={index} 
          className={`${styles.card} ${card.highlight ? styles.highlight : ''}`}
          style={{ borderTopColor: card.color }}
        >
          <div className={styles.cardHeader}>
            <div 
              className={styles.iconContainer}
              style={{ backgroundColor: `${card.color}15`, color: card.color }}
            >
              {card.icon}
            </div>
          </div>
          <div className={styles.cardBody}>
            <p className={styles.cardTitle}>{card.title}</p>
            <p className={styles.cardValue}>{formatCurrency(card.value)}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default CashSummaryCards;

