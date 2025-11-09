import { format } from 'date-fns';

/**
 * Safely formats a date string or Date object
 * @param {string|Date} dateValue - The date to format
 * @param {string} formatString - The format string (default: 'MMM d, yyyy')
 * @returns {string} Formatted date string or 'N/A' if invalid
 */
export const safeFormatDate = (dateValue, formatString = 'MMM d, yyyy') => {
  if (!dateValue) return 'N/A';
  
  try {
    const date = new Date(dateValue);
    if (isNaN(date.getTime())) {
      return 'N/A';
    }
    return format(date, formatString);
  } catch (error) {
    console.warn('Date formatting error:', error);
    return 'N/A';
  }
};

/**
 * Formats currency amount
 * @param {number} amount - The amount to format
 * @returns {string} Formatted currency string
 */
export const formatCurrency = (amount) => {
  return `₹${amount ? amount.toFixed(2) : '0.00'}`;
};

/**
 * Safely gets a nested property with fallback
 * @param {object} obj - The object to get property from
 * @param {string} path - The property path (e.g., 'user.profile.name')
 * @param {any} fallback - The fallback value
 * @returns {any} The property value or fallback
 */
export const safeGet = (obj, path, fallback = 'N/A') => {
  try {
    return path.split('.').reduce((current, key) => current?.[key], obj) || fallback;
  } catch {
    return fallback;
  }
};
