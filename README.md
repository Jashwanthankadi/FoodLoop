# FoodLoop – Surplus Food Redistribution and Donation Platform

FoodLoop is a modern, responsive web application designed to connect surplus food donors (restaurants, hotels, events, households) with local NGOs and volunteer dispatch riders to minimize food waste and feed communities in need.

---

## Technical Stack
- **Frontend**: HTML5, Tailwind CSS (via CDN), Vanilla JavaScript (ES6 Modules), Leaflet/OpenStreetMap (Maps), Chart.js (Interactive Charts), Lucide Icons.
- **Backend**: Python FastAPI, Uvicorn, PyJWT (Authentication), Bcrypt (Password Hashing).
- **Database**: Supabase PostgreSQL client (`supabase-py`).
  - *No-Setup Fallback*: Automatically detects if Supabase credentials are empty and falls back to a pre-populated local JSON database (`local_db.json`), making the system run out-of-the-box!
- **Machine Learning**: Python Scikit-learn. Trains a Random Forest Classifier on historical parameters to calculate a **Waste Risk Index** (Low, Medium, High Risk) based on distance, quantity, and hours to expiry.

---

## Key Features

1. **Role-Based Access Control**:
   - **Donor**: Post surplus food, pass safety checklists, view active counts, and track delivery progress.
   - **NGO**: View nearby donations on an interactive Leaflet map, filter by range/risk, inspect Match Score recommendations, and accept requests.
   - **Volunteer**: View pending dispatches, claim pickup tasks, and execute secure QR verifications.
   - **Admin**: Delete faulty listings, purge users, and inspect ecosystem analytics.
2. **Smart ML Risk Indexing**: Uses Scikit-learn to classify the waste risk of posted meals. High-risk items flash warning badges to prompt fast claims.
3. **Interactive Maps**: Plot donor nodes, NGO nodes, and available food coordinates on Leaflet/OpenStreetMap.
4. **Secondary Redirections**: Route expired or rejected meals instantly to secondary eco-purposes (animal feeding, organic composting, or biogas power plants).
5. **Secure QR Verification**: Simulates QR scanner viewports verifying transactions on pickup and delivery using secure randomized codes.
6. **Carbon Offset Analytics**: Visualizes meals rescued, food weight saved (kg), and graphs monthly trends alongside carbon footprints offset ($1\text{ kg saved} = 2.5\text{ kg CO₂ reduction}$).

---

## Setup & Running Instructions

### 1. Initialize Python Environment
Create a virtual environment and install the required modules:
```powershell
# Create virtual environment
python -m venv venv

# Activate on Windows
.\venv\Scripts\Activate.ps1

# Install requirements
pip install -r backend/requirements.txt
```

### 2. Generate and Serialize the ML Model
Before launching the server, train and save the Scikit-learn RandomForest model:
```powershell
python backend/ml/train_model.py
```
This writes `waste_risk_model.joblib` inside `backend/ml/` containing the model and encoding mappings.

### 3. Start the FastAPI Web Server
Run the FastAPI application using Uvicorn. The backend automatically hosts and serves the static frontend pages:
```powershell
uvicorn backend.main:app --reload --port 5000
```

### 4. Open in Browser
Once running, open:
[http://localhost:5000](http://localhost:5000)

---

## Out-of-the-Box Mock Accounts
To test the platform workflows immediately, log in using any of the following pre-registered roles:

| User Role | Login Email | Password | Details / Profile |
| :--- | :--- | :--- | :--- |
| **Donor** | `donor@foodloop.org` | `donor123` | Hotel Grand Palace, Chennai |
| **NGO** | `ngo@foodloop.org` | `ngo123` | Helping Hands NGO, capacity: 250 meals |
| **Volunteer** | `volunteer@foodloop.org` | `volunteer123` | alex Volunteer Rider (Motorcycle) |
| **Admin** | `admin@foodloop.org` | `admin123` | Global Food Admin HQ |

---

## Folder Architecture
```
webtechnology-p1/
├── backend/
│   ├── ml/
│   │   ├── train_model.py          # ML data generation & training
│   │   └── waste_risk_model.joblib # Trained Random Forest model
│   ├── auth.py                     # Bcrypt & JWT verification guard
│   ├── config.py                   # App variables & DB configurations
│   ├── database.py                 # Supabase query handler / local JSON wrapper
│   ├── main.py                     # FastAPI routes, matching score & static server
│   └── requirements.txt            # Python dependencies
├── frontend/
│   ├── assets/
│   │   └── js/
│   │       └── app.js              # State controls, QR scans & charts script
│   ├── dashboard.html              # Unified User Dashboard SPA
│   ├── index.html                  # Landing page
│   └── login.html                  # Log in & Sign up page
├── README.md
└── .gitignore
```
