import React, { useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ReferenceLine, ReferenceDot, Legend } from "recharts";
import MonthlyTracker from "./MonthlyTracker";

// Simple native range slider component (no external dependencies)
function RangeSlider({ min, max, step, value, onChange }) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-green-600"
      style={{
        width: '100%',
      }}
    />
  );
}

// --- New State for Projected Monthly Expense ---
export default function CapitalGrowthSimulator() {
  const [projectedMonthlyExpense, setProjectedMonthlyExpense] = useState(null);
  
  const [params, setParams] = useState({
    monthlyExpenses: 8000,
    returnRate: 5,
    taxRate: 25,
    inflation: 3,
    startingCapital: 2000000,
    monthlyIncome: 0,
    years: 30,
  });

  const handleSliderChange = (key, value) => {
    setParams({ ...params, [key]: Math.max(0, value) });
  };

  const computeData = (currentMonthlyExpenses) => {
    const { returnRate, taxRate, inflation, startingCapital, monthlyIncome, years } = params;
    const r = returnRate / 100;
    const t = taxRate / 100;
    const pi = inflation / 100;
    let capital = startingCapital;
    const annualExpenses = currentMonthlyExpenses * 12;
    const annualIncome = monthlyIncome * 12;
    const data = [];

    for (let year = 0; year <= years; year++) {
      // Compute real capital (purchasing power in today's shekels)
      const realCapital = capital / Math.pow(1 + pi, year);
      data.push({
        year,
        capital: Math.max(realCapital, 0),
      });

      // Inflate income and expenses nominally each year
      const nominalExpenses = annualExpenses * Math.pow(1 + pi, year);
      const nominalIncome = annualIncome * Math.pow(1 + pi, year);

      // Apply nominal gains and taxes
      const nominalGain = capital * r * (1 - t) + nominalIncome - nominalExpenses;
      capital = Math.max(0, capital + nominalGain);
    }

    // Calculate the self-sustaining capital (in real terms)
    const sustainingCapital = (currentMonthlyExpenses * 12) / ((r - pi) * (1 - t));

    // Find first year where real capital crosses the self-sustaining line
    let crossPoint = null;
    for (let i = 0; i < data.length; i++) {
      if (data[i].capital >= sustainingCapital) {
        crossPoint = { x: data[i].year, y: sustainingCapital };
        break;
      }
    }

    return { data, sustainingCapital, crossPoint };
  };

  const { data, sustainingCapital, crossPoint } = computeData(params.monthlyExpenses);
  const { data: actualData } = projectedMonthlyExpense ? computeData(projectedMonthlyExpense) : { data: null };

  // Merge data for chart - combine target and actual data by year
  const chartData = data.map(item => {
    const actualItem = actualData ? actualData.find(a => a.year === item.year) : null;
    return {
      year: item.year,
      capital: item.capital,
      actualCapital: actualItem ? actualItem.capital : null
    };
  });


  const sliders = [
    { key: "monthlyExpenses", label: "Average Monthly Expenses (₪, today)", min: 0, max: 50000, step: 500 },
    { key: "returnRate", label: "Return Rate (%)", min: 0, max: 35, step: 0.1 },
    { key: "taxRate", label: "Tax Rate (%)", min: 0, max: 50, step: 1 },
    { key: "inflation", label: "Inflation (%)", min: 0, max: 10, step: 0.1 },
    { key: "startingCapital", label: "Starting Capital (₪)", min: 0, max: 20000000, step: 50000 },
    { key: "monthlyIncome", label: "Monthly Income (₪, today)", min: 0, max: 50000, step: 500 },
    { key: "years", label: "Years to Simulate", min: 5, max: 60, step: 1 },
  ];

  return (
    <div className="p-4 max-w-xl mx-auto bg-white text-black">
      <h1 className="text-2xl font-bold mb-4 text-center text-gray-900">💰 Capital Growth Simulator (Real Purchasing Power)</h1>
      
      <div className="space-y-4 mb-4">
        {sliders.map(({ key, label, min, max, step }) => (
          <div key={key} className="flex flex-col space-y-2">
            <div className="flex justify-between text-sm text-gray-800">
              <span>{label}</span>
              <span className="font-semibold">{params[key].toLocaleString()}</span>
            </div>
            <RangeSlider
              min={min}
              max={max}
              step={step}
              value={params[key]}
              onChange={(value) => handleSliderChange(key, value)}
            />
          </div>
        ))}
      </div>

      <div className="h-64 w-full">
        <h3 className="text-lg font-semibold text-center text-gray-800 mb-2">Target vs. Actual Projection</h3>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#ccc" />
            <XAxis dataKey="year" label={{ value: "Year", position: "insideBottom", offset: -5, fill: '#333' }} />
            <YAxis tickFormatter={(v) => `₪${(v / 1000).toFixed(0)}k`} tick={{ fill: '#333' }} />
            <Tooltip formatter={(v) => `₪${parseFloat(v).toLocaleString()}`} contentStyle={{ backgroundColor: '#fff', borderColor: '#333', color: '#000' }} />
            <Legend />
            <Line type="monotone" dataKey="capital" name="Target Growth" stroke="#800080" strokeWidth={2} dot={false} />
            {actualData && (
              <Line type="monotone" dataKey="actualCapital" name="Actual Growth" stroke="#006400" strokeWidth={2} dot={false} />
            )}
            <ReferenceLine y={sustainingCapital} stroke="#800080" strokeWidth={2} strokeDasharray="5 5" label={{ value: `Self-sustaining Capital`, position: 'insideTop', fill:'#800080' }} />
            {crossPoint && <ReferenceDot x={crossPoint.x} y={crossPoint.y} r={6} fill="#800080" stroke="#800080" />}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <p className="text-center mt-3 text-sm text-gray-900">
        The chart above shows your long-term capital growth. The purple "Target" line uses the slider value, while the green "Actual" line uses the projected outcome from the monthly tracker below.
      </p>

      {/* Monthly Tracker Section */}
      <MonthlyTracker monthlyExpenses={params.monthlyExpenses} onProjectionUpdate={setProjectedMonthlyExpense} />
    </div>
  );
}

