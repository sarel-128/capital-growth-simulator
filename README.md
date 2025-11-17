# 💰 Capital Growth Simulator

A React-based financial planning tool that simulates capital growth over time, accounting for inflation, taxes, returns, and expenses. This tool helps you visualize your financial trajectory in **real purchasing power** (today's currency value).

## Features

### Long-Term Trajectory (Years)
- **Interactive Sliders**: Adjust all parameters in real-time with intuitive range sliders
- **Inflation-Adjusted**: All projections show real purchasing power, not nominal values
- **Self-Sustaining Capital Line**: Visual indicator of the capital level needed to maintain your lifestyle indefinitely
- **Responsive Charts**: Beautiful, interactive charts powered by Recharts
- **No External UI Dependencies**: Uses native HTML5 range inputs for maximum portability

### Monthly Cash Flow Tracker (NEW!)
- **Transaction Upload**: Upload CSV files with your actual income and expenses
- **Manual Entry**: Add transactions one by one with date, amount, and description
- **Real-time Tracking**: See your actual balance trajectory throughout the month
- **Target Comparison**: Compare your spending against your monthly budget target
- **End-of-Month Prediction**: AI-powered prediction based on your spending patterns
- **Visual Alerts**: Get visual feedback if you're on track or over budget

## Parameters

- **Monthly Expenses** (₪): Your average monthly spending in today's currency
- **Return Rate** (%): Expected annual return on your investments
- **Tax Rate** (%): Tax rate on investment gains
- **Inflation** (%): Expected annual inflation rate
- **Starting Capital** (₪): Your current total capital
- **Monthly Income** (₪): Additional monthly income (salary, pension, etc.) in today's currency
- **Years to Simulate**: Time horizon for the projection (5-60 years)

## Getting Started

### Prerequisites

- Node.js (v16 or higher recommended)
- npm or yarn

### Installation

1. Clone or download this project
2. Navigate to the project directory:
   ```bash
   cd capital-sim
   ```

3. Install dependencies:
   ```bash
   npm install
   ```

### Running the App

Start the development server:

```bash
npm run dev
```

The app will open at `http://localhost:5173` (or another port if 5173 is taken).

### Building for Production

Build the app for deployment:

```bash
npm run build
```

The optimized production files will be in the `dist/` directory.

Preview the production build locally:

```bash
npm run preview
```

## How It Works

The simulator uses the following financial model:

1. **Nominal Growth**: Each year, your capital grows based on the return rate minus taxes
2. **Income & Expenses**: Monthly income and expenses are inflated each year to match inflation
3. **Real Value Calculation**: The chart shows capital in today's purchasing power by deflating future values
4. **Self-Sustaining Capital**: Calculated as: `(Annual Expenses) / ((Return Rate - Inflation) × (1 - Tax Rate))`

This gives you a realistic view of whether your capital can sustain your lifestyle over time.

### Monthly Tracker

The monthly tracker uses your actual transactions to:

1. **Calculate Daily Balance**: Shows your cumulative balance as transactions occur
2. **Compare to Target**: The target assumes linear spending of your monthly budget
3. **Predict Month-End**: Uses your average daily flow to predict where you'll end up
4. **Alert Status**: Green = on track, Red = over budget

Upload format (CSV):
```
date,amount,description
2025-11-01,50000,Salary
2025-11-05,-1200,Groceries
2025-11-10,-450,Restaurant
```

**Note**: Positive amounts = income, Negative amounts = expenses

## Technology Stack

- **React** 18+ - UI framework
- **Vite** - Build tool and dev server
- **Recharts** - Chart library
- **Native HTML5 range inputs** - Sliders (no external UI dependencies)

## Project Structure

```
capital-sim/
├── src/
│   ├── components/
│   │   └── CapitalGrowthSimulator.jsx  # Main component
│   ├── App.jsx                          # App root
│   ├── main.jsx                         # React entry point
│   └── style.css                        # Global styles
├── public/                               # Static assets
├── index.html                           # HTML entry point
├── package.json                         # Dependencies and scripts
└── README.md                            # This file
```

## Customization

### Changing Default Values

Edit the initial state in `src/components/CapitalGrowthSimulator.jsx`:

```javascript
const [params, setParams] = useState({
  monthlyExpenses: 8000,    // Your default values here
  returnRate: 5,
  taxRate: 25,
  inflation: 3,
  startingCapital: 2000000,
  monthlyIncome: 0,
  years: 30,
});
```

### Changing Slider Ranges

Modify the `sliders` array in the same component:

```javascript
const sliders = [
  { key: "monthlyExpenses", label: "...", min: 0, max: 50000, step: 500 },
  // Adjust min, max, step as needed
];
```

### Styling

The app uses a gradient purple background and a clean white card design. Modify `src/style.css` to change colors, fonts, or layout.

## License

MIT License - feel free to use this project for personal or commercial purposes.

## Contributing

Pull requests and suggestions are welcome! Feel free to fork this project and adapt it to your needs.

## Disclaimer

This tool is for educational and planning purposes only. It does not constitute financial advice. Always consult with a qualified financial advisor for investment decisions.

