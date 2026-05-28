# FlowX 💸

I built FlowX as part of my internship assignment — but somewhere along the way it turned into something I actually want to use. It's a full-stack expense tracker that doesn't feel like a spreadsheet.

---

## What it does

You add your income and expenses, and FlowX keeps track of everything — monthly charts, category breakdowns, budget limits, and a running balance.

The part I'm most proud of: every time something financially significant happens (you blow your budget, hit a savings goal, or keep a streak going), a Duolingo-style celebration pops up with a custom animation. Finance apps are boring. This one isn't.

---

## Features

- 💰 Add, edit and delete income & expense transactions
- 🔁 Mark transactions as recurring — auto-creates them on the 1st of each month
- 📊 Monthly bar charts, area trends, and category pie charts
- 💡 Spending Insights — month-over-month % comparisons per category
- 🎯 Budget management page with per-category limits, progress bars, and inline editing
- 🔥 Saving streak detection with milestone celebrations
- 🎬 7 custom event animations (Budget Blown, Goal Achieved, Broke, and more)
- 📥 Import transactions from your bank's CSV (HDFC, SBI, ICICI, Axis)
- 📤 Export filtered transactions as CSV
- 🌙 Dark / Light mode that remembers your preference
- 🔒 Password protected — teammates only

---

## Tech Stack

| Layer    | Technology |
|----------|------------|
| Frontend | React.js, Vite, Recharts, Axios, PapaParse |
| Backend  | Node.js, Express.js |
| Database | MongoDB (local) |

---

## Running it locally

You'll need Node.js and MongoDB installed on your machine.

**Start MongoDB (Windows — run as Administrator):**
```bash
net start MongoDB
```

**Backend:**
```bash
cd flowx-server
npm install
# Create .env with the values below
npm run dev
```

**Frontend:**
```bash
cd flowx-client
npm install
npm run dev
```

Open `http://localhost:5173` and enter the password: `flowx2026`

---

## Environment Variables

**flowx-server/.env**
```
MONGO_URI=mongodb://localhost:27017/flowx
PORT=5000
CLIENT_URL=http://localhost:5173
APP_PASSWORD=flowx2026
```

**flowx-client/.env**
```
VITE_API_URL=http://localhost:5000/api
```

---

## API Reference

| Method | Endpoint | What it does |
|--------|----------|--------------|
| GET | `/api/transactions` | Fetch all transactions |
| POST | `/api/transactions` | Add a new transaction |
| PUT | `/api/transactions/:id` | Edit a transaction |
| DELETE | `/api/transactions/:id` | Delete a transaction |
| GET | `/api/transactions/analytics` | Monthly breakdown data |
| GET | `/api/transactions/export` | Download as CSV |
| POST | `/api/auth/login` | Verify app password |

---

## Notes

- MongoDB needs to be running locally before starting the backend
- The celebration animations are drop-in — add your own by updating the `ANIMATIONS` object at the top of `ExpenseTracker.jsx`
- Budget limits and savings goals are configurable at the top of `ExpenseTracker.jsx`
- Recurring transactions are checked on every login — if a recurring transaction hasn't been created for the current month yet, it auto-creates on the 1st