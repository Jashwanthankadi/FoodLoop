import os
import math
import uuid
import joblib
from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, EmailStr
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend import auth, database, config

# Initialize FastAPI app
app = FastAPI(title="FoodLoop API", version="1.0.0")

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load ML Model with a rule-based fallback
ml_model_data = None
ML_MODEL_PATH = os.path.join(os.path.dirname(__file__), "ml", "waste_risk_model.joblib")

def load_ml_model():
    global ml_model_data
    if os.path.exists(ML_MODEL_PATH):
        try:
            ml_model_data = joblib.load(ML_MODEL_PATH)
            print("Scikit-learn model loaded successfully.")
        except Exception as e:
            print(f"Error loading Scikit-learn model: {e}")
    else:
        print("ML model file not found yet. Using rule-based fallback predictions.")

@app.on_event("startup")
def startup_event():
    load_ml_model()

# --- Pydantic Request/Response Models ---
class UserSignup(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str # donor, ngo, volunteer, admin
    phone: str
    address: str
    latitude: float
    longitude: float
    capacity: Optional[int] = None
    preferred_categories: Optional[str] = None
    vehicle_type: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class SafetyChecklist(BaseModel):
    isHygieneMaintained: bool
    isProperlyStored: bool
    isFresh: bool
    isCookedSafely: bool

class DonationCreate(BaseModel):
    food_name: str
    category: str
    quantity: str
    estimated_meals: int
    food_type: str # veg, non-veg
    prepared_time: str # ISO String
    expiry_time: str # ISO String
    pickup_address: str
    latitude: float
    longitude: float
    contact_phone: str
    safety_checklist: SafetyChecklist

class VerificationRequest(BaseModel):
    code: str

class RedirectionRequest(BaseModel):
    redirection_type: str # animal_feeding, composting, biogas

class MLPredictRequest(BaseModel):
    hours_to_expiry: float
    quantity_meals: int
    category: str
    distance_to_nearest_ngo: float

# --- Haversine Distance Helper ---
def calculate_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    # Radius of the earth in km
    R = 6371.0
    
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    
    a = math.sin(dlat / 2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    
    return R * c

# --- Smart Recommendations & Match Score ---
def get_match_score(donation: dict, ngo: dict) -> float:
    # 1. Distance score (40%)
    lat1, lon1 = donation["latitude"], donation["longitude"]
    lat2, lon2 = ngo.get("latitude", 0), ngo.get("longitude", 0)
    dist = calculate_distance(lat1, lon1, lat2, lon2)
    dist_score = max(0.0, 100.0 - (dist * 8.0)) # 100% at 0km, drops to 0% at 12.5km
    
    # 2. Capacity match score (20%)
    ngo_details = ngo.get("ngoDetails") or {}
    capacity = int(ngo_details.get("capacity", 100))
    meals = int(donation.get("estimated_meals", 10))
    if capacity >= meals:
        capacity_score = 100.0
    else:
        # Penalize if donation exceeds NGO capacity
        capacity_score = max(0.0, 100.0 - ((meals - capacity) / 2.0))
        
    # 3. Preferred category match (20%)
    preferred_raw = ngo_details.get("preferredCategories", "")
    preferred = [c.strip().lower() for c in preferred_raw.split(",") if c.strip()]
    cat = donation.get("category", "").lower()
    cat_score = 100.0 if any(p in cat or cat in p for p in preferred) else 30.0
    
    # 4. Urgency score (20%)
    try:
        expiry = datetime.fromisoformat(donation["expiry_time"].replace("Z", "+00:00"))
        remaining_hours = (expiry - datetime.now(expiry.tzinfo)).total_seconds() / 3600.0
    except Exception:
        remaining_hours = 6.0
        
    if remaining_hours <= 2.0:
        urgency_score = 100.0
    elif remaining_hours <= 6.0:
        urgency_score = 75.0
    else:
        urgency_score = 50.0
        
    # Weighted average
    total_score = (0.4 * dist_score) + (0.2 * capacity_score) + (0.2 * cat_score) + (0.2 * urgency_score)
    return round(total_score, 1)

# --- Authentication Endpoints ---
@app.post("/api/auth/signup")
def signup(data: UserSignup):
    if database.get_user_by_email(data.email):
        raise HTTPException(status_code=400, detail="Email is already registered")
        
    user_dict = {
        "name": data.name,
        "email": data.email,
        "password_hash": auth.hash_password(data.password),
        "role": data.role,
        "phone": data.phone,
        "address": data.address,
        "latitude": data.latitude,
        "longitude": data.longitude
    }
    
    if data.role == "ngo":
        user_dict["ngoDetails"] = {
            "capacity": data.capacity or 100,
            "preferredCategories": data.preferred_categories or "Veg Meal,Dry Groceries"
        }
    elif data.role == "volunteer":
        user_dict["volunteerDetails"] = {
            "vehicleType": data.vehicle_type or "motorcycle",
            "status": "idle"
        }
        
    new_user = database.create_user(user_dict)
    
    # Generate token immediately
    token = auth.create_access_token(
        user_id=new_user["id"],
        email=new_user["email"],
        role=new_user["role"],
        name=new_user["name"]
    )
    
    return {"token": token, "user": {
        "id": new_user["id"],
        "name": new_user["name"],
        "email": new_user["email"],
        "role": new_user["role"]
    }}

@app.post("/api/auth/login")
def login(data: UserLogin):
    user = database.get_user_by_email(data.email)
    if not user or not auth.verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
        
    token = auth.create_access_token(
        user_id=user["id"],
        email=user["email"],
        role=user["role"],
        name=user["name"]
    )
    
    return {"token": token, "user": {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"]
    }}

@app.get("/api/auth/me")
def get_me(current_user: dict = Depends(auth.get_current_user)):
    return {
        "id": current_user["id"],
        "name": current_user["name"],
        "email": current_user["email"],
        "role": current_user["role"],
        "phone": current_user["phone"],
        "address": current_user["address"],
        "latitude": current_user["latitude"],
        "longitude": current_user["longitude"],
        "ngoDetails": current_user.get("ngoDetails"),
        "volunteerDetails": current_user.get("volunteerDetails")
    }

# --- Donation Endpoints ---
@app.post("/api/donations")
def create_new_donation(data: DonationCreate, current_user: dict = Depends(auth.RoleChecker(["donor"]))):
    # Ensure checklist passes
    if not (data.safety_checklist.isHygieneMaintained and 
            data.safety_checklist.isProperlyStored and 
            data.safety_checklist.isFresh and 
            data.safety_checklist.isCookedSafely):
        raise HTTPException(status_code=400, detail="Food safety checklist requirements not met.")
        
    # Generate unique codes for QR/verification
    pickup_code = f"PL-{str(uuid.uuid4().int)[:4]}"
    delivery_code = f"DL-{str(uuid.uuid4().int)[:4]}"
    
    donation_dict = {
        "food_name": data.food_name,
        "category": data.category,
        "quantity": data.quantity,
        "estimated_meals": data.estimated_meals,
        "food_type": data.food_type,
        "prepared_time": data.prepared_time,
        "expiry_time": data.expiry_time,
        "pickup_address": data.pickup_address,
        "latitude": data.latitude,
        "longitude": data.longitude,
        "contact_phone": data.contact_phone,
        "safety_checklist": data.safety_checklist.dict(),
        "status": "posted",
        "redirection_type": "none",
        "donor_id": current_user["id"],
        "ngo_id": None,
        "volunteer_id": None,
        "pickup_code": pickup_code,
        "delivery_code": delivery_code,
        "timeline": [
            {
                "status": "posted",
                "timestamp": datetime.utcnow().isoformat() + "Z",
                "updated_by": current_user["id"]
            }
        ]
    }
    
    new_donation = database.create_donation(donation_dict)
    
    # Notify nearby NGOs
    ngos = [u for u in database.get_users() if u["role"] == "ngo"]
    for ngo in ngos:
        dist = calculate_distance(data.latitude, data.longitude, ngo["latitude"], ngo["longitude"])
        if dist <= 10.0: # within 10 km
            database.create_notification({
                "recipient_id": ngo["id"],
                "title": "New Surplus Food Nearby",
                "message": f"'{data.food_name}' is available {round(dist, 1)} km from your location. Match score: {get_match_score(new_donation, ngo)}%",
                "type": "info"
            })
            
    return new_donation

@app.get("/api/donations")
def list_donations(current_user: dict = Depends(auth.get_current_user)):
    donations = database.get_donations()
    
    # Automatically handle expiry check
    now = datetime.now()
    modified = False
    for d in donations:
        if d["status"] not in ["delivered", "expired", "redirected"]:
            try:
                # Support standard UTC Z representation
                expiry = datetime.fromisoformat(d["expiry_time"].replace("Z", "+00:00"))
                # Remove timezone details for simple comparison
                expiry_naive = expiry.replace(tzinfo=None)
                if expiry_naive < now:
                    d["status"] = "expired"
                    d["timeline"].append({
                        "status": "expired",
                        "timestamp": now.isoformat() + "Z",
                        "updated_by": "system"
                    })
                    database.update_donation(d["id"], {"status": "expired", "timeline": d["timeline"]})
                    modified = True
            except Exception as e:
                print(f"Error checking expiry: {e}")
                
    if modified:
        donations = database.get_donations()
        
    # User-specific query modifications
    user_role = current_user["role"]
    user_id = current_user["id"]
    
    enriched_donations = []
    
    for d in donations:
        d_copy = dict(d)
        
        # Calculate distances & recommendation scores for NGOs
        if user_role == "ngo":
            d_copy["distance"] = round(calculate_distance(
                d["latitude"], d["longitude"], 
                current_user["latitude"], current_user["longitude"]
            ), 2)
            d_copy["match_score"] = get_match_score(d, current_user)
            
            # Predict Waste Risk using ML
            try:
                expiry = datetime.fromisoformat(d["expiry_time"].replace("Z", "+00:00"))
                expiry_naive = expiry.replace(tzinfo=None)
                hrs = max(0.1, (expiry_naive - now).total_seconds() / 3600.0)
            except Exception:
                hrs = 6.0
                
            d_copy["ml_waste_risk"] = predict_waste_risk_raw(
                hrs, d["estimated_meals"], d["category"], d_copy["distance"]
            )
            
        elif user_role == "volunteer":
            d_copy["distance"] = round(calculate_distance(
                d["latitude"], d["longitude"], 
                current_user["latitude"], current_user["longitude"]
            ), 2)
            
        enriched_donations.append(d_copy)
        
    # Return filtered dashboard results depending on authorization
    if user_role == "donor":
        return [d for d in enriched_donations if d["donor_id"] == user_id]
    elif user_role == "ngo":
        # NGOs see posted items OR items they accepted
        return [d for d in enriched_donations if d["status"] == "posted" or d["ngo_id"] == user_id]
    elif user_role == "volunteer":
        # Volunteers see available claimed/unclaimed volunteer tasks
        return [d for d in enriched_donations if d["status"] in ["ngo_accepted", "volunteer_assigned", "picked_up", "delivered"] and (d["volunteer_id"] is None or d["volunteer_id"] == user_id)]
    elif user_role == "admin":
        return enriched_donations
        
    return []

@app.put("/api/donations/{id}/accept")
def accept_donation(id: str, current_user: dict = Depends(auth.RoleChecker(["ngo"]))):
    donation = database.get_donation_by_id(id)
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    if donation["status"] != "posted":
        raise HTTPException(status_code=400, detail="Donation cannot be accepted in its current state")
        
    timeline = donation["timeline"]
    timeline.append({
        "status": "ngo_accepted",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "updated_by": current_user["id"]
    })
    
    update_data = {
        "status": "ngo_accepted",
        "ngo_id": current_user["id"],
        "timeline": timeline
    }
    
    updated = database.update_donation(id, update_data)
    
    # Notify donor
    database.create_notification({
        "recipient_id": donation["donor_id"],
        "title": "Donation Accepted by NGO",
        "message": f"Your food donation '{donation['food_name']}' has been accepted by {current_user['name']}.",
        "type": "success"
    })
    
    # Notify volunteers of new task
    volunteers = [u for u in database.get_users() if u["role"] == "volunteer"]
    for vol in volunteers:
        dist = calculate_distance(donation["latitude"], donation["longitude"], vol["latitude"], vol["longitude"])
        if dist <= 10.0:
            database.create_notification({
                "recipient_id": vol["id"],
                "title": "New Pickup Task Available",
                "message": f"A pickup is ready {round(dist, 1)} km from you at '{donation['pickup_address']}'.",
                "type": "info"
            })
            
    return updated

@app.put("/api/donations/{id}/assign-volunteer")
def assign_volunteer(id: str, current_user: dict = Depends(auth.RoleChecker(["volunteer"]))):
    donation = database.get_donation_by_id(id)
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    if donation["status"] != "ngo_accepted":
        raise HTTPException(status_code=400, detail="Donation is not ready for pickup assignment")
        
    timeline = donation["timeline"]
    timeline.append({
        "status": "volunteer_assigned",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "updated_by": current_user["id"]
    })
    
    update_data = {
        "status": "volunteer_assigned",
        "volunteer_id": current_user["id"],
        "timeline": timeline
    }
    
    updated = database.update_donation(id, update_data)
    
    # Notify donor & NGO
    database.create_notification({
        "recipient_id": donation["donor_id"],
        "title": "Volunteer Assigned",
        "message": f"Volunteer {current_user['name']} has been assigned to pick up your donation.",
        "type": "info"
    })
    
    if donation.get("ngo_id"):
        database.create_notification({
            "recipient_id": donation["ngo_id"],
            "title": "Volunteer Dispatched",
            "message": f"Volunteer {current_user['name']} is picking up food '{donation['food_name']}'.",
            "type": "info"
        })
        
    return updated

@app.put("/api/donations/{id}/pickup")
def verify_and_pickup(id: str, req: VerificationRequest, current_user: dict = Depends(auth.RoleChecker(["volunteer"]))):
    donation = database.get_donation_by_id(id)
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    if donation["status"] != "volunteer_assigned":
        raise HTTPException(status_code=400, detail="Donation is not in volunteer_assigned state")
    if donation["volunteer_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="You are not the assigned volunteer")
        
    # Verify code
    if donation["pickup_code"].strip().upper() != req.code.strip().upper():
        raise HTTPException(status_code=400, detail="Invalid pickup verification code")
        
    timeline = donation["timeline"]
    timeline.append({
        "status": "picked_up",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "updated_by": current_user["id"]
    })
    
    update_data = {
        "status": "picked_up",
        "timeline": timeline
    }
    
    updated = database.update_donation(id, update_data)
    
    # Notify donor & NGO
    database.create_notification({
        "recipient_id": donation["donor_id"],
        "title": "Donation Picked Up",
        "message": f"Your food donation '{donation['food_name']}' has been picked up by volunteer {current_user['name']}.",
        "type": "success"
    })
    
    if donation.get("ngo_id"):
        database.create_notification({
            "recipient_id": donation["ngo_id"],
            "title": "Food in Transit",
            "message": f"Volunteer {current_user['name']} has picked up the food. Expect delivery shortly.",
            "type": "info"
        })
        
    return updated

@app.put("/api/donations/{id}/deliver")
def verify_and_deliver(id: str, req: VerificationRequest, current_user: dict = Depends(auth.RoleChecker(["volunteer"]))):
    donation = database.get_donation_by_id(id)
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    if donation["status"] != "picked_up":
        raise HTTPException(status_code=400, detail="Donation is not in transit (picked_up state)")
    if donation["volunteer_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="You are not the assigned volunteer")
        
    # Verify code
    if donation["delivery_code"].strip().upper() != req.code.strip().upper():
        raise HTTPException(status_code=400, detail="Invalid delivery verification code")
        
    timeline = donation["timeline"]
    timeline.append({
        "status": "delivered",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "updated_by": current_user["id"]
    })
    
    update_data = {
        "status": "delivered",
        "timeline": timeline
    }
    
    updated = database.update_donation(id, update_data)
    
    # Notify donor & NGO
    database.create_notification({
        "recipient_id": donation["donor_id"],
        "title": "Delivery Complete!",
        "message": f"Your food donation '{donation['food_name']}' has been successfully delivered to the NGO.",
        "type": "success"
    })
    
    if donation.get("ngo_id"):
        database.create_notification({
            "recipient_id": donation["ngo_id"],
            "title": "Donation Delivered",
            "message": f"Food donation '{donation['food_name']}' has been delivered to your location. Check inventory.",
            "type": "success"
        })
        
    return updated

@app.put("/api/donations/{id}/redirect")
def redirect_donation(id: str, req: RedirectionRequest, current_user: dict = Depends(auth.RoleChecker(["ngo", "donor", "admin"]))):
    donation = database.get_donation_by_id(id)
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
        
    timeline = donation["timeline"]
    timeline.append({
        "status": "redirected",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "updated_by": current_user["id"]
    })
    
    update_data = {
        "status": "redirected",
        "redirection_type": req.redirection_type,
        "timeline": timeline
    }
    
    updated = database.update_donation(id, update_data)
    
    # Notify donor
    database.create_notification({
        "recipient_id": donation["donor_id"],
        "title": "Donation Redirected",
        "message": f"Your donation '{donation['food_name']}' has been redirected to {req.redirection_type.replace('_', ' ')}.",
        "type": "info"
    })
    
    return updated

@app.delete("/api/donations/{id}")
def delete_donation(id: str, current_user: dict = Depends(auth.RoleChecker(["admin"]))):
    if database.delete_donation(id):
        return {"detail": "Donation successfully deleted"}
    raise HTTPException(status_code=404, detail="Donation not found")

# --- Notification Endpoints ---
@app.get("/api/notifications")
def list_notifications(current_user: dict = Depends(auth.get_current_user)):
    return database.get_notifications(current_user["id"])

@app.put("/api/notifications/{id}/read")
def read_notification(id: str, current_user: dict = Depends(auth.get_current_user)):
    updated = database.mark_notification_read(id)
    if not updated:
        raise HTTPException(status_code=404, detail="Notification not found")
    return updated

# --- Machine Learning Predictions Endpoint ---
@app.post("/api/ml/predict")
def predict_waste_risk(req: MLPredictRequest):
    risk_label = predict_waste_risk_raw(
        req.hours_to_expiry,
        req.quantity_meals,
        req.category,
        req.distance_to_nearest_ngo
    )
    return {"waste_risk": risk_label}

def predict_waste_risk_raw(hours_to_expiry: float, quantity_meals: int, category: str, distance_to_nearest_ngo: float) -> str:
    # Rule-based fallback if ML model is not loaded yet
    if ml_model_data is None:
        if hours_to_expiry <= 2.0:
            return "High Risk" if distance_to_nearest_ngo > 3.0 else "Medium Risk"
        elif hours_to_expiry <= 6.0:
            return "High Risk" if distance_to_nearest_ngo > 8.0 or quantity_meals > 200 else "Medium Risk"
        elif hours_to_expiry <= 12.0:
            return "Medium Risk" if distance_to_nearest_ngo > 10.0 else "Low Risk"
        else:
            return "Low Risk"
            
    try:
        # Get encoders and model from payload
        model = ml_model_data['model']
        cat_map = ml_model_data['category_map']
        
        # Safe map category
        cat_code = cat_map.get(category, 5) # Default to 'Other' if category is unknown
        
        # Prepare feature array
        features = [[hours_to_expiry, quantity_meals, cat_code, distance_to_nearest_ngo]]
        prediction = model.predict(features)[0]
        
        # Map class indices back to strings
        risk_map = {0: "Low Risk", 1: "Medium Risk", 2: "High Risk"}
        return risk_map.get(int(prediction), "Low Risk")
    except Exception as e:
        print(f"Prediction logic error: {e}")
        # Rule-based fallback as backup
        if hours_to_expiry <= 2.0:
            return "High Risk"
        return "Medium Risk" if hours_to_expiry <= 6.0 else "Low Risk"

# --- Impact Dashboard & System Analytics ---
@app.get("/api/analytics")
def get_system_analytics():
    donations = database.get_donations()
    users = database.get_users()
    
    total_donations = len(donations)
    completed_deliveries = len([d for d in donations if d["status"] == "delivered"])
    
    # Calculate meals saved & waste reduced (converting strings like "25 kg" or "100 meals" to numbers)
    meals_saved = 0
    total_kg_saved = 0.0
    
    for d in donations:
        if d["status"] == "delivered":
            meals_saved += d.get("estimated_meals", 0)
            
            # Simple parser for quantity string (extract number)
            qty_str = d.get("quantity", "0").lower()
            try:
                num_part = ''.join(c for c in qty_str if c.isdigit() or c == '.')
                val = float(num_part) if num_part else 0.0
                if "kg" in qty_str:
                    total_kg_saved += val
                elif "g" in qty_str:
                    total_kg_saved += val / 1000.0
                elif "lb" in qty_str or "pound" in qty_str:
                    total_kg_saved += val * 0.453592
                else:
                    # assume 1 meal = 0.4 kg
                    total_kg_saved += val * 0.4
            except Exception:
                pass
                
    # CO2 offset formula: 1 kg of waste reduced = 2.5 kg CO2 offset
    co2_offset = round(total_kg_saved * 2.5, 2)
    total_kg_saved = round(total_kg_saved, 1)
    
    # User counts
    donors_count = len([u for u in users if u["role"] == "donor"])
    ngos_count = len([u for u in users if u["role"] == "ngo"])
    volunteers_count = len([u for u in users if u["role"] == "volunteer"])
    active_users = len(users)
    
    # Monthly donation trends (last 6 months)
    # Generate keys
    monthly_data = {}
    now = datetime.now()
    for i in range(5, -1, -1):
        m = (now - timedelta(days=i*30))
        key = m.strftime("%B")
        monthly_data[key] = {"delivered": 0, "meals": 0}
        
    for d in donations:
        if d["status"] == "delivered":
            try:
                dt = datetime.fromisoformat(d["created_at"].replace("Z", "+00:00"))
                m_key = dt.strftime("%B")
                if m_key in monthly_data:
                    monthly_data[m_key]["delivered"] += 1
                    monthly_data[m_key]["meals"] += d.get("estimated_meals", 0)
            except Exception:
                pass
                
    charts = []
    for k, v in monthly_data.items():
        charts.append({
            "month": k,
            "deliveries": v["delivered"],
            "meals": v["meals"]
        })
        
    return {
        "totalDonations": total_donations,
        "mealsSaved": meals_saved,
        "completedDeliveries": completed_deliveries,
        "foodWasteReducedKg": total_kg_saved,
        "co2ImpactKg": co2_offset,
        "activeUsers": active_users,
        "userStats": {
            "donors": donors_count,
            "ngos": ngos_count,
            "volunteers": volunteers_count
        },
        "monthlyTrends": charts
    }

# --- Admin Manage Users & Actions ---
@app.get("/api/admin/users", dependencies=[Depends(auth.RoleChecker(["admin"]))])
def admin_list_users():
    users = database.get_users()
    # Remove sensitive password hashes from output
    cleaned_users = []
    for u in users:
        cleaned = dict(u)
        cleaned.pop("password_hash", None)
        cleaned_users.append(cleaned)
    return cleaned_users

@app.delete("/api/admin/users/{id}", dependencies=[Depends(auth.RoleChecker(["admin"]))])
def admin_delete_user(id: str, current_user: dict = Depends(auth.get_current_user)):
    if id == current_user["id"]:
        raise HTTPException(status_code=400, detail="Admin cannot self-delete")
    database.delete_user(id)
    return {"detail": "User deleted successfully"}

# --- Serve Frontend SPA ---
FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))

if os.path.exists(FRONTEND_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
else:
    print(f"Warning: Frontend directory not found at: {FRONTEND_DIR}. Frontend will not be served.")
