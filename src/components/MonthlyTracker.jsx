import React, { useState, useEffect, useMemo } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ReferenceLine, Legend } from "recharts";
import * as XLSX from 'xlsx';

// --- Custom Tooltip Component ---
const CustomTooltip = ({ active, payload, label, dailyTransactions }) => {
  if (active && payload && payload.length) {
    const day = label;
    const dayTxs = dailyTransactions[day] || [];
    const totalForDay = dayTxs.reduce((sum, tx) => sum + tx.amount, 0);
    
    const balanceData = payload.find(p => p.dataKey === 'actual' || p.dataKey === 'projected');
    const targetData = payload.find(p => p.dataKey === 'target');

    return (
      <div className="p-3 bg-white border border-gray-300 rounded shadow-lg text-sm w-64">
        <p className="font-bold mb-2">Day: {day}</p>
        
        {balanceData && (
          <p className="mb-1 flex justify-between">
            <span>
              <span style={{ color: balanceData.color }}>■</span> Balance:
            </span>
            <strong style={{ color: balanceData.color }}>₪{balanceData.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong>
          </p>
        )}
        
        {targetData && (
           <p className="mb-2 flex justify-between">
            <span>
              <span style={{ color: targetData.color }}>■</span> Target:
            </span>
            <strong style={{ color: targetData.color }}>₪{targetData.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong>
          </p>
        )}
        
        {dayTxs.length > 0 && (
          <div>
            <p className="font-semibold border-t pt-2 mt-2 flex justify-between">
              <span>Transactions ({dayTxs.length}):</span>
              <span className={totalForDay >= 0 ? 'text-green-600' : 'text-red-500'}>
                Total: ₪{totalForDay.toLocaleString()}
              </span>
            </p>
            <div className="space-y-1 mt-1 max-h-40 overflow-y-auto">
              {dayTxs.map((tx, index) => (
                <div key={index} className="flex justify-between items-center">
                  <span className="text-gray-600 mr-2 truncate">{tx.description}</span>
                  <span className={`font-medium whitespace-nowrap ${tx.amount < 0 ? 'text-red-500' : 'text-green-600'}`}>
                    {tx.amount < 0 ? '-' : '+'}₪{Math.abs(tx.amount).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
};


// --- Helper functions moved outside component for performance ---

// Convert Excel date serial number or DD.MM.YYYY to YYYY-MM-DD
const parseHebrewDate = (dateValue) => {
  if (!dateValue) return null;
  
  // Handle Excel serial number (number of days since 1900-01-01)
  if (typeof dateValue === 'number') {
    // Excel dates start from 1900-01-01 (with a known bug for 1900 leap year)
    const excelEpoch = new Date(1899, 11, 30); // Dec 30, 1899 (Excel's epoch adjusted for the bug)
    const date = new Date(excelEpoch.getTime() + dateValue * 86400000); // 86400000 ms in a day
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  const dateStr = dateValue.toString();
  
  // Handle DD.MM.YYYY format
  const parts = dateStr.split('.');
  if (parts.length === 3) {
    const [day, month, year] = parts;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  
  // Handle YYYY-MM-DD format
  if (dateStr.includes('-')) {
    return dateStr;
  }
  
  return null;
};

// Parses a single file (XLSX or CSV) and returns a promise
const parseFile = (file) => {
  return new Promise((resolve, reject) => {
    console.log('Parsing file:', file.name);
    const reader = new FileReader();
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

    reader.onerror = (error) => {
      console.error('File read error:', error);
      reject(new Error(`Error reading file: ${file.name}`));
    };

    reader.onload = (event) => {
      try {
        let parsedTransactions = [];

        if (isExcel) {
          const data = new Uint8Array(event.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          let jsonData = null;
          let sheetName = null;

          for (const name of workbook.SheetNames) {
            const sheet = workbook.Sheets[name];
            const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });
            const hasTransactionHeaders = data.some(row => 
              Array.isArray(row) && row.some(cell => 
                cell && typeof cell === 'string' && 
                (cell === 'תאריך' || cell.includes('תאריך') && cell.includes('עסקה'))
              )
            );
            if (hasTransactionHeaders || !jsonData) {
              jsonData = data;
              sheetName = name;
              if (hasTransactionHeaders) break;
            }
          }

          if (!jsonData) {
             jsonData = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { header: 1 });
          }

          let headerRowIdx = 0;
          let headers = [];
          for (let i = 0; i < Math.min(40, jsonData.length); i++) {
            const row = jsonData[i] || [];
            if (row.length < 2) continue;
            const rowStr = row.join(' ');
            const rowLower = rowStr.toLowerCase();
            if (rowLower.includes('קרובים') || rowLower.includes('חודשיים') || rowStr.includes('סה"כ') || rowStr.includes('סהכ') || rowStr.includes('CashBack') || rowStr.includes('נצבר')) {
              continue;
            }
            const hasDateHeader = row.some(cell => cell && typeof cell === 'string' && cell === 'תאריך');
            const hasDebitOrCredit = row.some(cell => cell && typeof cell === 'string' && (cell.includes('חובה') || cell.includes('זכות')));
            const hasAmount = row.some(cell => cell && typeof cell === 'string' && (cell.includes('סכום') || cell.includes('חיוב')));
            if (hasDateHeader && (hasDebitOrCredit || hasAmount)) {
              headerRowIdx = i;
              headers = row;
              break;
            }
          }

          if (headers.length === 0) {
             for (let i = 0; i < Math.min(40, jsonData.length); i++) {
              const row = jsonData[i] || [];
              if (row.length >= 3) {
                const hasDateCol = row.some(cell => cell && typeof cell === 'string' && (cell === 'תאריך' || (cell.includes('תאריך') && !cell.includes('חיוב'))));
                if (hasDateCol) {
                  headerRowIdx = i;
                  headers = row;
                  break;
                }
              }
            }
          }

          const safeIncludes = (cell, searchStr) => {
            if (!cell) return false;
            const str = typeof cell === 'string' ? cell : cell.toString();
            return str.includes(searchStr);
          };

          const dateCol = headers.findIndex(h => safeIncludes(h, 'תאריך') && !safeIncludes(h, 'חיוב') && !safeIncludes(h, 'ערך'));
          const debitCol = headers.findIndex(h => safeIncludes(h, 'חובה'));
          const creditCol = headers.findIndex(h => safeIncludes(h, 'זכות'));
          const amountCol = headers.findIndex(h => safeIncludes(h, 'סכום') && !safeIncludes(h, 'מקורי') && !safeIncludes(h, 'תאריך'));
          const descCol = headers.findIndex(h => safeIncludes(h, 'פרטים') || safeIncludes(h, 'הפעולה') || safeIncludes(h, 'תיאור') || safeIncludes(h, 'שם בית'));
          const isCreditCard = amountCol !== -1 && debitCol === -1 && creditCol === -1;

          if (dateCol === -1) {
            console.error('Date column not found in', file.name, 'Headers:', headers);
            resolve([]); // Resolve with empty array on failure for this file
            return;
          }

          parsedTransactions = jsonData.slice(headerRowIdx + 1).map((row, idx) => {
            if (!row || row.length === 0) return null;
            const isHeaderRow = row.some(cell => cell && typeof cell === 'string' && (cell === 'תאריך' || cell.includes('סכום חיוב')));
            if (isHeaderRow) return null;

            const date = parseHebrewDate(row[dateCol]);
            if (!date) return null;

            let amount = 0;
            if (isCreditCard) {
              if (amountCol !== -1) {
                const amountVal = row[amountCol];
                if (amountVal) {
                  const parsed = parseFloat(amountVal.toString().replace(/,/g, ''));
                  amount = parsed ? -Math.abs(parsed) : 0;
                }
              }
            } else {
              let debit = debitCol !== -1 ? parseFloat((row[debitCol] || '0').toString().replace(/,/g, '')) || 0 : 0;
              let credit = creditCol !== -1 ? parseFloat((row[creditCol] || '0').toString().replace(/,/g, '')) || 0 : 0;
              amount = credit - debit;
            }
            if (amount === 0) return null;

            let description = 'תנועה';
            if (descCol !== -1 && row[descCol]) {
              description = row[descCol];
            } else {
              for (let i = 1; i < Math.min(row.length, 8); i++) {
                if (i !== dateCol && row[i] && typeof row[i] === 'string' && row[i].length > 2) {
                  description = row[i];
                  break;
                }
              }
            }
            return { date, amount, description, id: Date.now() + idx + Math.random() };
          }).filter(t => t !== null);

        } else { // CSV parsing
          const text = event.target.result;
          const lines = text.split('\n').filter(line => line.trim());
          const dataLines = lines[0].toLowerCase().includes('date') ? lines.slice(1) : lines;
          parsedTransactions = dataLines.map(line => {
            const [date, amount, description = ''] = line.split(',').map(s => s.trim());
            return { date: parseHebrewDate(date) || date, amount: parseFloat(amount), description: description || 'Transaction', id: Date.now() + Math.random() };
          }).filter(t => t.date && !isNaN(t.amount));
        }
        
        console.log(`Parsed ${parsedTransactions.length} transactions from ${file.name}`);
        resolve(parsedTransactions);

      } catch (error) {
        console.error(`Error parsing file ${file.name}:`, error);
        reject(new Error(`Error parsing file ${file.name}: ${error.message}`));
      }
    };

    if (isExcel) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file);
    }
  });
};


export default function MonthlyTracker({ monthlyExpenses, onProjectionUpdate }) {
  const [transactions, setTransactions] = useState([]);
  const startingBalance = 0; // Starting balance is now always 0
  const [manualInput, setManualInput] = useState({ date: "", amount: "", description: "" });
  const [fixedExpenses, setFixedExpenses] = useState([]);
  const [newFixedExpense, setNewFixedExpense] = useState({ description: '', amount: '' });
  const [debugInfo, setDebugInfo] = useState(null);
  
  // --- Moved computeMonthlyData definition here, BEFORE it is used ---
  const computeMonthlyData = () => {
    if (transactions.length === 0) {
      return { data: [], prediction: null, currentDay: 0, daysInMonth: 0, dailyTransactions: {} };
    }

    // Get the month of the LATEST transaction to focus on
    const latestDate = new Date(Math.max(...transactions.map(t => new Date(t.date))));
    const year = latestDate.getFullYear();
    const month = latestDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    // Filter transactions for the target month only
    const thisMonthTx = transactions.filter(t => {
      const txDate = new Date(t.date);
      return txDate.getFullYear() === year && txDate.getMonth() === month;
    });

    // --- New logic for fixed expenses ---
    const totalFixedExpenses = fixedExpenses.reduce((sum, exp) => sum + exp.amount, 0);

    // Find the latest transaction date in this month
    let maxDay = 1;
    thisMonthTx.forEach(t => {
      maxDay = Math.max(maxDay, new Date(t.date).getDate());
    });
    const currentDay = maxDay;

    // Calculate cumulative balance by day (actual progression)
    const dailyBalances = {};
    
    // Group this month's VARIABLE transactions by day
    const txByDay = {};
    thisMonthTx.forEach(t => {
      const day = new Date(t.date).getDate();
      if (!txByDay[day]) txByDay[day] = [];
      txByDay[day].push(t);
    });

    // Calculate balance day by day (cumulative)
    let balance = startingBalance;
    // Apply fixed expenses immediately on day 1
    balance -= totalFixedExpenses;
    
    for (let day = 1; day <= daysInMonth; day++) {
      // Apply any variable transactions on this day
      if (txByDay[day]) {
        balance += txByDay[day].reduce((sum, tx) => sum + tx.amount, 0);
      }
      dailyBalances[day] = balance;
    }

    // Calculate daily target (linear spending)
    const targetSpending = monthlyExpenses;
    const dailyTargetSpend = targetSpending / daysInMonth;

    // Calculate prediction metrics first
    const actualBalance = dailyBalances[currentDay];
    
    // --- Corrected logic for projection ---
    // The "starting balance" for projection purposes is *after* fixed expenses are paid.
    const adjustedStartingBalance = startingBalance - totalFixedExpenses;
    // Net flow should only consider variable spending for an accurate daily average.
    const variableNetFlow = actualBalance - adjustedStartingBalance;
    const dailyAverage = currentDay > 0 ? variableNetFlow / currentDay : 0;
    
    // The final projected balance starts from the adjusted balance and adds the cumulative variable spend.
    const predictedEndBalance = adjustedStartingBalance + (dailyAverage * daysInMonth);
    
    // Define targetEndBalance here, *before* it's used
    const totalTargetEnd = startingBalance - targetSpending;
    
    // --- New: Define variable spending budget ---
    const variableTargetSpend = targetSpending - totalFixedExpenses;
    const dailyVariableTargetSpend = variableTargetSpend / daysInMonth;


    // Build chart data
    const data = [];
    for (let day = 1; day <= daysInMonth; day++) {
      // --- Corrected Target Trajectory ---
      // The target should also start from the adjusted balance and track variable spend.
      const targetBalance = adjustedStartingBalance - (dailyVariableTargetSpend * day);
      
      // For days beyond current, show projected balance
      let displayBalance;
      if (day <= currentDay) {
        // Actual balance (from transactions)
        displayBalance = dailyBalances[day];
      } else {
        // Projected balance (linear projection from current)
        const daysFromCurrent = day - currentDay;
        // The projection should also start from the last *actual* balance point.
        displayBalance = dailyBalances[currentDay] + (dailyAverage * daysFromCurrent);
      }
      
      data.push({
        day,
        actual: day <= currentDay ? displayBalance : null,
        projected: day > currentDay ? displayBalance : null,
        target: targetBalance,
        isActual: day <= currentDay
      });
    }
    
    console.log('Prediction calc:', {
      currentDay,
      startingBalance,
      totalFixedExpenses,
      adjustedStartingBalance,
      actualBalance,
      netFlow: variableNetFlow,
      dailyAverage,
      daysInMonth,
      predictedEndBalance,
      dailyBalancesDay1: dailyBalances[1],
      dailyBalancesDay10: dailyBalances[10],
      dailyBalancesCurrentDay: dailyBalances[currentDay],
      txByDay
    });
    
    // Calculate min/max for chart domain
    const allBalances = Object.values(dailyBalances);
    const minBalance = Math.min(...allBalances, totalTargetEnd);
    const maxBalance = Math.max(...allBalances, startingBalance);
    const padding = (maxBalance - minBalance) * 0.1; // 10% padding

    return { 
      data, 
      prediction: {
        actual: actualBalance,
        predicted: predictedEndBalance,
        target: totalTargetEnd,
        onTrack: predictedEndBalance >= totalTargetEnd
      },
      currentDay,
      daysInMonth,
      dailyAverage,
      chartDomain: [minBalance - padding, maxBalance + padding],
      dailyTransactions: txByDay
    };
  };
  
  const { data, prediction, currentDay, daysInMonth, dailyAverage, chartDomain, dailyTransactions } = useMemo(() => computeMonthlyData(), [transactions, fixedExpenses, monthlyExpenses]);

  useEffect(() => {
    if (prediction && prediction.predicted) {
      const netChange = prediction.predicted - startingBalance;
      onProjectionUpdate(Math.abs(netChange));
    } else {
      onProjectionUpdate(null);
    }
  }, [prediction, onProjectionUpdate, startingBalance]);


  // Parse XLSX or CSV file
  const handleFileUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    console.log(`Processing ${files.length} files...`);

    const promises = Array.from(files).map(parseFile);

    try {
      const results = await Promise.all(promises);
      const newTransactions = results.flat();

      if (newTransactions.length === 0) {
        alert('No new valid transactions found in the uploaded files.');
        return;
      }

      setTransactions(prevTransactions => {
        const combined = [...prevTransactions, ...newTransactions];

        // Deduplicate based on a unique key
        const uniqueTransactions = [];
        const seen = new Set();
        for (const tx of combined.reverse()) { // Process in reverse to keep latest on duplicates
          const key = `${tx.date}|${tx.amount}|${tx.description.trim()}`;
          if (!seen.has(key)) {
            seen.add(key);
            uniqueTransactions.push(tx);
          }
        }

        // Sort by date
        return uniqueTransactions.reverse().sort((a, b) => new Date(a.date) - new Date(b.date));
      });

    } catch (error) {
      console.error('Error processing files:', error);
      alert('An error occurred while processing one or more files: ' + error.message);
    }
  };

  // --- Fixed Expenses ---
  const addFixedExpense = () => {
    if (newFixedExpense.description && newFixedExpense.amount) {
      setFixedExpenses([...fixedExpenses, { ...newFixedExpense, amount: parseFloat(newFixedExpense.amount), id: Date.now() }]);
      setNewFixedExpense({ description: '', amount: '' });
    }
  };

  const deleteFixedExpense = (id) => {
    setFixedExpenses(fixedExpenses.filter(exp => exp.id !== id));
  };


  // Add manual transaction
  const addTransaction = () => {
    if (!manualInput.date || !manualInput.amount) return;

    const newTransaction = {
      date: manualInput.date,
      amount: parseFloat(manualInput.amount),
      description: manualInput.description || 'Transaction',
      id: Date.now()
    };

    setTransactions([...transactions, newTransaction].sort((a, b) => new Date(a.date) - new Date(b.date)));
    setManualInput({ date: "", amount: "", description: "" });
  };

  // Delete transaction
  const deleteTransaction = (id) => {
    setTransactions(transactions.filter(t => t.id !== id));
  };

  // Clear all transactions
  const clearTransactions = () => {
    setTransactions([]);
  };

  
  return (
    <div className="p-4 max-w-4xl mx-auto bg-white text-black rounded-lg shadow-lg mt-6">
      <h2 className="text-xl font-bold mb-4 text-center text-gray-900">
        📊 Monthly Cash Flow Tracker
      </h2>

      {/* File Upload */}
      <div className="mb-4 p-3 bg-gray-50 rounded">
        <label className="block text-sm font-semibold text-gray-800 mb-2">
          📤 Upload Files (Excel/CSV from your bank)
        </label>
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          multiple
          onChange={handleFileUpload}
          className="w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
        />
        <p className="text-xs text-gray-600 mt-1">
          ✅ Bank statements: תאריך, חובה, זכות, פרטים<br/>
          ✅ Credit card statements: תאריך, סכום חיוב, תיאור<br/>
          ✅ CSV format: date, amount, description (+ = income, - = expense)
        </p>
      </div>

      {/* --- New Fixed Expenses Section --- */}
      <div className="mb-4 p-3 bg-gray-50 rounded">
        <label className="block text-sm font-semibold text-gray-800 mb-2">
          📅 Monthly Fixed Expenses (Rent, Loans, etc.)
        </label>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            type="text"
            placeholder="Description (e.g., Rent)"
            value={newFixedExpense.description}
            onChange={(e) => setNewFixedExpense({ ...newFixedExpense, description: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
          />
          <input
            type="number"
            placeholder="Amount (₪)"
            value={newFixedExpense.amount}
            onChange={(e) => setNewFixedExpense({ ...newFixedExpense, amount: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
          />
          <button
            onClick={addFixedExpense}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 font-semibold"
          >
            Add Fixed Expense
          </button>
        </div>
        {fixedExpenses.length > 0 && (
          <div className="mt-3 space-y-1">
            {fixedExpenses.map(exp => (
              <div key={exp.id} className="flex justify-between items-center text-sm bg-white p-2 rounded border">
                <span className="text-gray-700 flex-1">{exp.description}</span>
                <span className="font-semibold text-red-600">-₪{exp.amount.toLocaleString()}</span>
                <button
                  onClick={() => deleteFixedExpense(exp.id)}
                  className="text-red-500 hover:text-red-700 text-xs ml-4"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>


      {/* Manual Input */}
      <div className="mb-4 p-3 bg-gray-50 rounded">
        <label className="block text-sm font-semibold text-gray-800 mb-2">
          Add Transaction Manually
        </label>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input
            type="date"
            value={manualInput.date}
            onChange={(e) => setManualInput({ ...manualInput, date: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
          />
          <input
            type="number"
            placeholder="Amount (₪)"
            value={manualInput.amount}
            onChange={(e) => setManualInput({ ...manualInput, amount: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
          />
          <input
            type="text"
            placeholder="Description"
            value={manualInput.description}
            onChange={(e) => setManualInput({ ...manualInput, description: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
          />
          <button
            onClick={addTransaction}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 font-semibold"
          >
            Add
          </button>
        </div>
      </div>

      {/* Transactions List */}
      {transactions.length > 0 && (
        <div className="mb-4 p-3 bg-gray-50 rounded max-h-48 overflow-y-auto">
          <div className="flex justify-between items-center mb-2">
            <label className="block text-sm font-semibold text-gray-800">
              Transactions ({transactions.length})
            </label>
            <button
              onClick={clearTransactions}
              className="text-xs px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600"
            >
              Clear All
            </button>
          </div>
          <div className="space-y-1">
            {transactions.map(t => (
              <div key={t.id} className="flex justify-between items-center text-sm bg-white p-2 rounded border">
                <span className="text-gray-600">{t.date}</span>
                <span className={`font-semibold ${t.amount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {t.amount >= 0 ? '+' : ''}₪{t.amount.toLocaleString()}
                </span>
                <span className="text-gray-700 flex-1 mx-2">{t.description}</span>
                <button
                  onClick={() => deleteTransaction(t.id)}
                  className="text-red-500 hover:text-red-700 text-xs"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Chart */}
      {data.length > 0 && (
        <>
          {/* Prediction Summary */}
          {prediction && (
            <div className={`mb-4 p-4 rounded ${prediction.onTrack ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
              <h3 className="font-bold text-gray-900 mb-2">
                {prediction.onTrack ? '✅ On Track!' : '⚠️ Over Budget'}
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div>
                  <span className="text-gray-600">Current (Day {currentDay}):</span>
                  <div className="font-bold text-gray-900">₪{prediction.actual.toLocaleString(undefined, {maximumFractionDigits: 0})}</div>
                </div>
                <div>
                  <span className="text-gray-600">Daily Avg:</span>
                  <div className={`font-bold ${dailyAverage >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {dailyAverage >= 0 ? '+' : ''}₪{dailyAverage.toLocaleString(undefined, {maximumFractionDigits: 0})}
                  </div>
                </div>
                <div>
                  <span className="text-gray-600">Projected End:</span>
                  <div className="font-bold text-gray-900">₪{prediction.predicted.toLocaleString(undefined, {maximumFractionDigits: 0})}</div>
                </div>
                <div>
                  <span className="text-gray-600">Target End:</span>
                  <div className="font-bold text-purple-600">₪{prediction.target.toLocaleString(undefined, {maximumFractionDigits: 0})}</div>
                </div>
              </div>
            </div>
          )}

          {/* Chart */}
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ccc" />
                <XAxis 
                  dataKey="day" 
                  label={{ value: `Day of Month (${daysInMonth} days)`, position: "insideBottom", offset: -5, fill: '#333' }} 
                />
                <YAxis 
                  domain={chartDomain || ['auto', 'auto']}
                  tickFormatter={(v) => `₪${v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(0)}`} 
                  tick={{ fill: '#333' }} 
                />
                <Tooltip 
                  content={<CustomTooltip dailyTransactions={dailyTransactions} />}
                />
                <Legend />
                <ReferenceLine 
                  x={currentDay} 
                  stroke="#666" 
                  strokeDasharray="3 3"
                  label={{ value: "Today", position: 'top', fill: '#666' }}
                />
                <Line 
                  type="monotone" 
                  dataKey="actual" 
                  stroke="#059669" 
                  strokeWidth={3} 
                  dot={false}
                  name="Actual Balance"
                  connectNulls={false}
                />
                <Line 
                  type="monotone" 
                  dataKey="projected" 
                  stroke="#059669" 
                  strokeWidth={2} 
                  strokeDasharray="5 5"
                  dot={false}
                  name="Projected Balance"
                  connectNulls={false}
                />
                <Line 
                  type="monotone" 
                  dataKey="target" 
                  stroke="#800080" 
                  strokeWidth={2} 
                  strokeDasharray="5 5"
                  dot={false}
                  name="Target Trajectory"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <p className="text-center mt-3 text-xs text-gray-600">
            Green line shows your actual balance based on transactions. Purple dashed line shows the target spending trajectory (₪{monthlyExpenses.toLocaleString()} monthly budget).
          </p>
        </>
      )}

      {data.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          <p className="text-lg mb-2">📁 No transactions yet</p>
          <p className="text-sm">Upload a CSV file or add transactions manually to see your monthly trajectory</p>
        </div>
      )}

      {/* Debug Info */}
      {debugInfo && (
        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded text-xs">
          <details>
            <summary className="cursor-pointer font-semibold text-gray-800">🐛 Debug Info (Click to expand)</summary>
            <div className="mt-2 space-y-1 text-gray-700">
              <div><strong>Statement Type:</strong> {debugInfo.isCreditCard ? '💳 Credit Card' : '🏦 Bank Account'}</div>
              <div><strong>Header Row:</strong> {debugInfo.headerRowIdx}</div>
              <div><strong>Total Rows:</strong> {debugInfo.totalRows}</div>
              <div><strong>Headers:</strong> {JSON.stringify(debugInfo.headers)}</div>
              <div><strong>Date Column:</strong> {debugInfo.dateCol} {debugInfo.dateCol === -1 && '❌ NOT FOUND'}</div>
              {debugInfo.isCreditCard ? (
                <div><strong>Amount Column:</strong> {debugInfo.amountCol} {debugInfo.amountCol === -1 && '❌ NOT FOUND'}</div>
              ) : (
                <>
                  <div><strong>Debit Column:</strong> {debugInfo.debitCol} {debugInfo.debitCol === -1 && '⚠️ NOT FOUND'}</div>
                  <div><strong>Credit Column:</strong> {debugInfo.creditCol} {debugInfo.creditCol === -1 && '⚠️ NOT FOUND'}</div>
                </>
              )}
              <div><strong>Description Column:</strong> {debugInfo.descCol} {debugInfo.descCol === -1 && '⚠️ NOT FOUND'}</div>
              <div><strong>Sample Row:</strong> {JSON.stringify(debugInfo.sampleRow)}</div>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}

