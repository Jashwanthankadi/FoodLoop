# 🌱 FoodLoop – Smart Surplus Food Redistribution Platform

**Connecting Food Donors, NGOs, and Volunteers to Reduce Food Waste and Feed Communities.**

FoodLoop is a smart surplus food redistribution platform designed to connect restaurants, hotels, event organisers, households, NGOs, and volunteers.

The platform helps redirect surplus food to people in need while reducing food waste through intelligent matching, machine learning-based waste risk prediction, location-based recommendations, and delivery tracking.

---

## 🌟 About the Project

A large amount of edible food is wasted every day while many communities struggle with food shortages.

FoodLoop aims to reduce this gap by providing a digital platform where food donors can publish surplus food donations, NGOs can discover and accept available food, and volunteers can manage pickup and delivery activities.

The platform also supports alternative redirection of expired or rejected food for purposes such as animal feeding, composting, and biogas production.

## ✨ Key Features

### 1. Role-Based User Management

FoodLoop supports four different user roles:

- **Donor:** Posts surplus food and tracks donation progress.
- **NGO:** Finds nearby food donations and accepts suitable requests.
- **Volunteer:** Claims pickup tasks and manages food delivery.
- **Admin:** Manages users, donations, and platform activities.

### 2. Food Donation Management

- Post available surplus food.
- Enter food name, type, quantity, and expiry information.
- Complete food safety checklists.
- Track donation status.
- Manage active food donations.

### 3. Smart Food Matching

- Display nearby food donations to NGOs.
- Calculate distance between donors and NGOs.
- Generate matching scores.
- Consider NGO capacity and preferred food categories.
- Help NGOs identify suitable food donations.

### 4. Machine Learning-Based Waste Risk Prediction

FoodLoop uses a Random Forest Classifier built with Scikit-learn.

The model considers:

- Hours remaining before food expiry.
- Quantity of meals.
- Food category.
- Distance to the nearest NGO.

Based on these parameters, the system classifies food waste risk into:

- Low Risk
- Medium Risk
- High Risk

A rule-based fallback is also available when the trained model is not loaded.

### 5. Interactive Maps

- Display donor and NGO locations.
- Visualise available food donations.
- Identify nearby donation opportunities.
- Use Leaflet and OpenStreetMap for map visualisation.

### 6. Volunteer Pickup and Delivery

- Volunteers can view available dispatch tasks.
- Claim food pickup assignments.
- Verify food pickup using QR-based verification workflows.
- Confirm successful delivery.
- Track donation progress.

### 7. QR-Based Verification

- Generate verification codes for donation transactions.
- Support pickup and delivery verification.
- Help confirm food handover activities.

### 8. Alternative Food Redirection

FoodLoop supports alternative uses for food that cannot be distributed through the normal donation process.

Possible redirection options include:

- Animal feeding.
- Organic composting.
- Biogas production.

### 9. Carbon Offset Analytics

The platform provides analytics related to:

- Meals rescued.
- Food weight saved.
- Monthly donation trends.
- Estimated carbon emissions reduced.

The project uses the estimation:

**1 kg of food saved = 2.5 kg of CO₂ reduction.**

### 10. Admin Dashboard

- View platform analytics.
- Monitor registered users.
- Manage user accounts.
- Remove faulty donation listings.
- Monitor donation activities.

---

## 🛠 Technology Stack

### Frontend

- HTML5
- Tailwind CSS
- Vanilla JavaScript (ES6)
- Leaflet
- OpenStreetMap
- Chart.js
- Lucide Icons

### Backend

- Python
- FastAPI
- Uvicorn
- Pydantic
- PyJWT
- Bcrypt

### Database

- Supabase
- PostgreSQL
- Local JSON database fallback

### Machine Learning

- Scikit-learn
- Random Forest Classifier
- NumPy
- Joblib

### Tools and Services

- Git and GitHub
- MongoDB is not required by the documented application architecture.
- Supabase for database integration.
- OpenStreetMap for map services.

---

## 🏗 System Architecture

FoodLoop follows a client-server architecture.

```text
                 FOODLOOP PLATFORM
                         |
          +--------------+--------------+
          |                             |
          v                             v
     FRONTEND                       BACKEND
 HTML, CSS, JavaScript             Python FastAPI
          |                             |
          |                             |
          | REST API Requests           |
          +---------------------------->|
                                        |
                    +-------------------+----------------+
                    |                   |                |
                    v                   v                v
              AUTHENTICATION      FOOD MATCHING     ML PREDICTION
                JWT/Bcrypt        Distance & Score   Random Forest
                    |                   |                |
                    +-------------------+----------------+
                                        |
                                        v
                                  DATABASE LAYER
                                  Supabase / JSON
                                        |
                                        v
                                DONATION MANAGEMENT
                                        |
                                        v
                              NGO AND VOLUNTEER WORKFLOW
```

---

## 🧠 Machine Learning Model

FoodLoop uses a Random Forest Classifier to estimate the risk of food waste.

### Input Features

| Feature | Description |
|---|---|
| Hours to Expiry | Remaining time before food expires. |
| Quantity of Meals | Number of available meals. |
| Food Category | Category of the donated food. |
| Distance to NGO | Distance to the nearest NGO. |

### Output

The model predicts one of three risk categories:

| Risk Level | Meaning |
|---|---|
| Low Risk | Lower urgency for redistribution. |
| Medium Risk | Requires attention for timely distribution. |
| High Risk | Requires faster redistribution. |

### Model Training

The training script uses synthetic data and Scikit-learn's Random Forest Classifier.

The trained model is saved using Joblib.

Run the training script:

```bash
python train_model.py
```

The generated model file is:

`waste_risk_model.joblib`

---

## 📂 Project Structure

The uploaded project currently contains the following files:

```text
FoodLoop/
│
├── .gitignore
├── README.md
├── requirements.txt
│
├── main.py
├── auth.py
├── database.py
├── train_model.py
│
├── index.html
├── login.html
├── dashboard.html
│
└── app.js
```

### Important File Descriptions

| File | Purpose |
|---|---|
| `main.py` | FastAPI application and API endpoints. |
| `auth.py` | Authentication and JWT verification. |
| `database.py` | Database operations and local JSON fallback. |
| `train_model.py` | Machine learning model training. |
| `requirements.txt` | Python dependencies. |
| `index.html` | Main landing page. |
| `login.html` | Login and registration interface. |
| `dashboard.html` | User dashboard interface. |
| `app.js` | Frontend interactions and application logic. |

---

## 🚀 Getting Started

### Prerequisites

Install the following:

- Python 3.10 or higher.
- pip package manager.
- Git.
- A code editor such as Visual Studio Code.
- A Supabase account if using the hosted database.

### Step 1: Clone the Repository

```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/FoodLoop.git
cd FoodLoop
```

Replace `YOUR_GITHUB_USERNAME` with your GitHub username.

### Step 2: Create a Virtual Environment

```bash
python -m venv venv
```

Activate it on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

### Step 3: Install Dependencies

```bash
pip install -r requirements.txt
```

### Step 4: Configure the Application

Configure the database and application settings using the configuration module expected by the backend.

The uploaded archive does not currently include `config.py` or the `backend/` package structure referenced by its Python imports. These need to be corrected before the application can be started successfully.

Do not commit real database credentials or secret keys to GitHub.

### Step 5: Train the Machine Learning Model

```bash
python train_model.py
```

This generates the serialized Random Forest model when the training script completes successfully.

### Step 6: Start the Backend

Once the backend package structure and configuration have been corrected, start the FastAPI application using Uvicorn:

```bash
uvicorn backend.main:app --reload --port 5000
```

The application is intended to run at:

`http://localhost:5000`

API documentation:

`http://localhost:5000/docs`

---

## 🔐 Authentication and Security

FoodLoop includes:

- Role-based access control.
- JWT-based authentication.
- Password hashing using Bcrypt.
- Protected API endpoints.
- User-specific donation management.
- Role-based access to donation operations.

---

## 📊 Database Management

The application supports Supabase PostgreSQL integration.

It also contains a local JSON database fallback with pre-populated sample users and donation records.

The local fallback helps demonstrate the platform workflows without requiring an external database service.

---

## 🌍 Environmental Impact

FoodLoop aims to create a positive environmental and social impact by:

- Reducing edible food waste.
- Connecting surplus food donors with NGOs.
- Improving food redistribution.
- Supporting volunteer-based delivery.
- Encouraging alternative uses for unsuitable food.
- Estimating carbon emissions avoided through food recovery.

---

## 🔮 Future Enhancements

Potential improvements include:

- Real-time food availability notifications.
- Advanced NGO recommendation algorithms.
- Improved food demand forecasting.
- Mobile application support.
- Integration with additional food donation organisations.
- Advanced geographical route optimisation.
- More detailed environmental impact analytics.

---

## 🤝 Contributing

Contributions and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.

```bash
git checkout -b feature/NewFeature
```

3. Commit your changes.

```bash
git commit -m "Add NewFeature"
```

4. Push your branch.

```bash
git push origin feature/NewFeature
```

5. Open a Pull Request.

---

## 👨‍💻 Author

**Jashwanth Ankadi**

GitHub: https://github.com/Jashwanthankadi

LinkedIn: https://www.linkedin.com/in/jashwanth-ankadi-496a0832b/

---

<div align="center">

# 🌱 FoodLoop

**Rescue Food. Reduce Waste. Share Hope.**

Built to support sustainable communities and smarter food redistribution.

</div>
