import React, { useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ReferenceLine, Legend } from "recharts";

export default function MonthlyTracker({ monthlyExpenses }) {
  const [transactions, setTransactions] = useState([]);
  const [startingBalance, setStartingBalance] = useState(100000);
  const [manualInput, setManualInput] = useState({ date: "", amount: "", description: "" });

  // Parse CSV file
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      const lines = text.split('\n').filter(line => line.trim());
      
      // Skip header if present
      const dataLines = lines[0].toLowerCase().includes('date') ? lines.slice(1) : lines;
      
      const parsedTransactions = dataLines.map(line => {
        const [date, amount, description = ''] = line.split(',').map(s => s.trim());
        return {
          date: date,
          amount: parseFloat(amount),
          description: description || 'Transaction',
          id: Date.now() + Math.random()
        };
      }).filter(t => t.date && !isNaN(t.amount));

      setTransactions(parsedTransactions.sort((a, b) => new Date(a.date) - new Date(b.date)));
    };
    reader.readAsText(file);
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

  // Calculate monthly trajectory
  const computeMonthlyData = () => {
    if (transactions.length === 0) {
      return { data: [], prediction: null, currentDay: 0, daysInMonth: 0 };
    }

    // Get month info from first transaction
    const firstDate = new Date(transactions[0].date);
    const year = firstDate.getFullYear();
    const month = firstDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const currentDay = today.getFullYear() === year && today.getMonth() === month 
      ? today.getDate() 
      : daysInMonth;

    // Calculate cumulative balance by day
    const dailyBalances = {};
    let balance = startingBalance;

    // Initialize all days
    for (let day = 1; day <= daysInMonth; day++) {
      dailyBalances[day] = balance;
    }

    // Apply transactions
    transactions.forEach(t => {
      const txDate = new Date(t.date);
      if (txDate.getMonth() === month && txDate.getFullYear() === year) {
        const day = txDate.getDate();
        // Add transaction to this day and all subsequent days
        for (let d = day; d <= daysInMonth; d++) {
          dailyBalances[d] += t.amount;
        }
      }
    });

    // Calculate daily target (linear spending)
    const targetSpending = monthlyExpenses;
    const dailyTargetSpend = targetSpending / daysInMonth;

    // Build chart data
    const data = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const targetBalance = startingBalance - (dailyTargetSpend * day);
      data.push({
        day,
        actual: dailyBalances[day],
        target: targetBalance,
        isActual: day <= currentDay
      });
    }

    // Predict end of month
    const actualBalance = dailyBalances[currentDay];
    const netFlow = actualBalance - startingBalance;
    const dailyAverage = netFlow / currentDay;
    const predictedEndBalance = startingBalance + (dailyAverage * daysInMonth);
    const targetEndBalance = startingBalance - targetSpending;

    return { 
      data, 
      prediction: {
        actual: actualBalance,
        predicted: predictedEndBalance,
        target: targetEndBalance,
        onTrack: predictedEndBalance >= targetEndBalance
      },
      currentDay,
      daysInMonth,
      dailyAverage
    };
  };

  const { data, prediction, currentDay, daysInMonth, dailyAverage } = computeMonthlyData();

  return (
    <div className="p-4 max-w-4xl mx-auto bg-white text-black rounded-lg shadow-lg mt-6">
      <h2 className="text-xl font-bold mb-4 text-center text-gray-900">
        📊 Monthly Cash Flow Tracker
      </h2>

      {/* Starting Balance Input */}
      <div className="mb-4 p-3 bg-gray-50 rounded">
        <label className="block text-sm font-semibold text-gray-800 mb-2">
          Starting Balance (₪)
        </label>
        <input
          type="number"
          value={startingBalance}
          onChange={(e) => setStartingBalance(Number(e.target.value))}
          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
        />
      </div>

      {/* File Upload */}
      <div className="mb-4 p-3 bg-gray-50 rounded">
        <label className="block text-sm font-semibold text-gray-800 mb-2">
          Upload Transactions (CSV: date, amount, description)
        </label>
        <input
          type="file"
          accept=".csv"
          onChange={handleFileUpload}
          className="w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
        />
        <p className="text-xs text-gray-600 mt-1">
          Format: date (YYYY-MM-DD), amount (positive for income, negative for expense), description
        </p>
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
                  tickFormatter={(v) => `₪${(v / 1000).toFixed(0)}k`} 
                  tick={{ fill: '#333' }} 
                />
                <Tooltip 
                  formatter={(v) => `₪${parseFloat(v).toLocaleString(undefined, {maximumFractionDigits: 0})}`}
                  contentStyle={{ backgroundColor: '#fff', borderColor: '#333', color: '#000' }} 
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
                  strokeWidth={2} 
                  dot={false}
                  name="Actual Balance"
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
    </div>
  );
}

