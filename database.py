import os
import json
import uuid
from datetime import datetime, timedelta
import bcrypt
from supabase import create_client, Client
from backend import config

# Initialize Supabase client if enabled
supabase_client = None
if not config.USE_LOCAL_FALLBACK:
    try:
        supabase_client = create_client(config.SUPABASE_URL, config.SUPABASE_KEY)
        print("Connected to Supabase database successfully.")
    except Exception as e:
        print(f"Supabase connection failed, switching to local fallback. Error: {e}")
        config.USE_LOCAL_FALLBACK = True

# Helper to hash passwords during seed
def hash_pwd(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

# Mock data generation for local database
def get_mock_db():
    users = [
        {
            "id": "u-admin-1",
            "name": "Global Food Admin",
            "email": "admin@foodloop.org",
            "password_hash": hash_pwd("admin123"),
            "role": "admin",
            "phone": "+15550100",
            "address": "100 Admin HQ Way, City Center",
            "latitude": 13.0827,
            "longitude": 80.2707,
            "created_at": datetime.now().isoformat()
        },
        {
            "id": "u-donor-1",
            "name": "Hotel Grand Palace",
            "email": "donor@foodloop.org",
            "password_hash": hash_pwd("donor123"),
            "role": "donor",
            "phone": "+15550200",
            "address": "45 Luxury Boulevard, Chennai",
            "latitude": 13.0600,
            "longitude": 80.2500,
            "created_at": datetime.now().isoformat()
        },
        {
            "id": "u-donor-2",
            "name": "Annapoorna Caterers",
            "email": "caterer@foodloop.org",
            "password_hash": hash_pwd("donor123"),
            "role": "donor",
            "phone": "+15550201",
            "address": "12 Catering Lane, Mylapore",
            "latitude": 13.0330,
            "longitude": 80.2680,
            "created_at": datetime.now().isoformat()
        },
        {
            "id": "u-ngo-1",
            "name": "Helping Hands NGO",
            "email": "ngo@foodloop.org",
            "password_hash": hash_pwd("ngo123"),
            "role": "ngo",
            "phone": "+15550300",
            "address": "12 Community Care St, Chennai",
            "latitude": 13.0700,
            "longitude": 80.2600,
            "ngoDetails": {
                "capacity": 250,
                "preferredCategories": "Veg Meal,Dry Groceries,Fruits & Vegetables"
            },
            "created_at": datetime.now().isoformat()
        },
        {
            "id": "u-ngo-2",
            "name": "Feed the Hungry Foundation",
            "email": "feed@foodloop.org",
            "password_hash": hash_pwd("ngo123"),
            "role": "ngo",
            "phone": "+15550301",
            "address": "88 Hope Colony, Adyar",
            "latitude": 13.0060,
            "longitude": 80.2570,
            "ngoDetails": {
                "capacity": 150,
                "preferredCategories": "Veg Meal,Non-Veg Meal,Bakery"
            },
            "created_at": datetime.now().isoformat()
        },
        {
            "id": "u-volunteer-1",
            "name": "Alex Volunteer Rider",
            "email": "volunteer@foodloop.org",
            "password_hash": hash_pwd("volunteer123"),
            "role": "volunteer",
            "phone": "+15550400",
            "address": "56 Transit Colony, Chennai",
            "latitude": 13.0500,
            "longitude": 80.2300,
            "volunteerDetails": {
                "vehicleType": "motorcycle",
                "status": "idle"
            },
            "created_at": datetime.now().isoformat()
        }
    ]
    
    donations = [
        {
            "id": "d-don-1",
            "food_name": "Surplus Rice & Paneer Butter Masala",
            "category": "Veg Meal",
            "quantity": "25 kg",
            "estimated_meals": 60,
            "food_type": "veg",
            "prepared_time": (datetime.now() - timedelta(hours=2)).isoformat(),
            "expiry_time": (datetime.now() + timedelta(hours=4)).isoformat(),
            "pickup_address": "45 Luxury Boulevard, Hotel Grand Palace",
            "latitude": 13.0600,
            "longitude": 80.2500,
            "contact_phone": "+15550200",
            "image_url": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500",
            "safety_checklist": {
                "isHygieneMaintained": True,
                "isProperlyStored": True,
                "isFresh": True,
                "isCookedSafely": True
            },
            "status": "posted",
            "redirection_type": "none",
            "donor_id": "u-donor-1",
            "ngo_id": None,
            "volunteer_id": None,
            "pickup_code": "PL-3921",
            "delivery_code": "DL-8840",
            "timeline": [
                {
                    "status": "posted",
                    "timestamp": (datetime.now() - timedelta(hours=2)).isoformat(),
                    "updated_by": "u-donor-1"
                }
            ],
            "created_at": (datetime.now() - timedelta(hours=2)).isoformat()
        },
        {
            "id": "d-don-2",
            "food_name": "Chicken Biryani (Unserved Banquet Surplus)",
            "category": "Non-Veg Meal",
            "quantity": "40 kg",
            "estimated_meals": 100,
            "food_type": "non-veg",
            "prepared_time": (datetime.now() - timedelta(hours=1)).isoformat(),
            "expiry_time": (datetime.now() + timedelta(hours=1, minutes=30)).isoformat(), # urgent countdown
            "pickup_address": "45 Luxury Boulevard, Hotel Grand Palace",
            "latitude": 13.0600,
            "longitude": 80.2500,
            "contact_phone": "+15550200",
            "image_url": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500",
            "safety_checklist": {
                "isHygieneMaintained": True,
                "isProperlyStored": True,
                "isFresh": True,
                "isCookedSafely": True
            },
            "status": "posted",
            "redirection_type": "none",
            "donor_id": "u-donor-1",
            "ngo_id": None,
            "volunteer_id": None,
            "pickup_code": "PL-8032",
            "delivery_code": "DL-1192",
            "timeline": [
                {
                    "status": "posted",
                    "timestamp": (datetime.now() - timedelta(hours=1)).isoformat(),
                    "updated_by": "u-donor-1"
                }
            ],
            "created_at": (datetime.now() - timedelta(hours=1)).isoformat()
        },
        {
            "id": "d-don-3",
            "food_name": "Fresh Bakery Bread & Croissants",
            "category": "Bakery",
            "quantity": "15 packages",
            "estimated_meals": 30,
            "food_type": "veg",
            "prepared_time": (datetime.now() - timedelta(hours=5)).isoformat(),
            "expiry_time": (datetime.now() + timedelta(hours=18)).isoformat(),
            "pickup_address": "12 Catering Lane, Mylapore",
            "latitude": 13.0330,
            "longitude": 80.2680,
            "contact_phone": "+15550201",
            "image_url": "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=500",
            "safety_checklist": {
                "isHygieneMaintained": True,
                "isProperlyStored": True,
                "isFresh": True,
                "isCookedSafely": True
            },
            "status": "ngo_accepted",
            "redirection_type": "none",
            "donor_id": "u-donor-2",
            "ngo_id": "u-ngo-1",
            "volunteer_id": None,
            "pickup_code": "PL-4509",
            "delivery_code": "DL-7341",
            "timeline": [
                {
                    "status": "posted",
                    "timestamp": (datetime.now() - timedelta(hours=5)).isoformat(),
                    "updated_by": "u-donor-2"
                },
                {
                    "status": "ngo_accepted",
                    "timestamp": (datetime.now() - timedelta(hours=4)).isoformat(),
                    "updated_by": "u-ngo-1"
                }
            ],
            "created_at": (datetime.now() - timedelta(hours=5)).isoformat()
        }
    ]
    
    notifications = [
        {
            "id": "n-not-1",
            "recipient_id": "u-ngo-1",
            "title": "New Surplus Food Posted",
            "message": "Surplus Rice & Paneer Butter Masala (25 kg) is available nearby at Hotel Grand Palace.",
            "read": False,
            "type": "info",
            "created_at": datetime.now().isoformat()
        }
    ]
    
    return {"users": users, "donations": donations, "notifications": notifications}

# JSON database helper methods
def load_local_db():
    if not os.path.exists(config.LOCAL_DB_FILE):
        db = get_mock_db()
        save_local_db(db)
        return db
    try:
        with open(config.LOCAL_DB_FILE, 'r') as f:
            return json.load(f)
    except Exception:
        db = get_mock_db()
        save_local_db(db)
        return db

def save_local_db(data):
    with open(config.LOCAL_DB_FILE, 'w') as f:
        json.dump(data, f, indent=2)

# Global DB client functions
def get_users():
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        return db["users"]
    else:
        res = supabase_client.table("users").select("*").execute()
        return res.data

def get_user_by_id(user_id: str):
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        for u in db["users"]:
            if u["id"] == user_id:
                return u
        return None
    else:
        res = supabase_client.table("users").select("*").eq("id", user_id).execute()
        return res.data[0] if res.data else None

def get_user_by_email(email: str):
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        for u in db["users"]:
            if u["email"].lower() == email.lower():
                return u
        return None
    else:
        res = supabase_client.table("users").select("*").eq("email", email).execute()
        return res.data[0] if res.data else None

def create_user(user_data: dict):
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        user_data["id"] = f"u-{str(uuid.uuid4())[:8]}"
        user_data["created_at"] = datetime.now().isoformat()
        db["users"].append(user_data)
        save_local_db(db)
        return user_data
    else:
        # Create matching Supabase row
        user_data["id"] = str(uuid.uuid4())
        user_data["created_at"] = datetime.now().isoformat()
        res = supabase_client.table("users").insert(user_data).execute()
        return res.data[0] if res.data else None

def delete_user(user_id: str):
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        db["users"] = [u for u in db["users"] if u["id"] != user_id]
        # Also clean up their associated active donations
        db["donations"] = [d for d in db["donations"] if d["donor_id"] != user_id and d["ngo_id"] != user_id]
        save_local_db(db)
        return True
    else:
        supabase_client.table("users").delete().eq("id", user_id).execute()
        return True

def get_donations():
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        return db["donations"]
    else:
        res = supabase_client.table("donations").select("*").execute()
        return res.data

def get_donation_by_id(donation_id: str):
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        for d in db["donations"]:
            if d["id"] == donation_id:
                return d
        return None
    else:
        res = supabase_client.table("donations").select("*").eq("id", donation_id).execute()
        return res.data[0] if res.data else None

def create_donation(donation_data: dict):
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        donation_data["id"] = f"d-{str(uuid.uuid4())[:8]}"
        donation_data["created_at"] = datetime.now().isoformat()
        db["donations"].append(donation_data)
        save_local_db(db)
        return donation_data
    else:
        donation_data["id"] = str(uuid.uuid4())
        donation_data["created_at"] = datetime.now().isoformat()
        res = supabase_client.table("donations").insert(donation_data).execute()
        return res.data[0] if res.data else None

def update_donation(donation_id: str, donation_data: dict):
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        for idx, d in enumerate(db["donations"]):
            if d["id"] == donation_id:
                # Keep critical immutable properties unless specifically overridden
                for key, val in donation_data.items():
                    d[key] = val
                db["donations"][idx] = d
                save_local_db(db)
                return d
        return None
    else:
        res = supabase_client.table("donations").update(donation_data).eq("id", donation_id).execute()
        return res.data[0] if res.data else None

def delete_donation(donation_id: str):
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        db["donations"] = [d for d in db["donations"] if d["id"] != donation_id]
        save_local_db(db)
        return True
    else:
        supabase_client.table("donations").delete().eq("id", donation_id).execute()
        return True

def get_notifications(user_id: str):
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        return [n for n in db["notifications"] if n["recipient_id"] == user_id]
    else:
        res = supabase_client.table("notifications").select("*").eq("recipient_id", user_id).execute()
        return res.data

def create_notification(notification_data: dict):
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        notification_data["id"] = f"n-{str(uuid.uuid4())[:8]}"
        notification_data["created_at"] = datetime.now().isoformat()
        db["notifications"].append(notification_data)
        save_local_db(db)
        return notification_data
    else:
        notification_data["id"] = str(uuid.uuid4())
        notification_data["created_at"] = datetime.now().isoformat()
        res = supabase_client.table("notifications").insert(notification_data).execute()
        return res.data[0] if res.data else None

def mark_notification_read(notification_id: str):
    if config.USE_LOCAL_FALLBACK:
        db = load_local_db()
        for n in db["notifications"]:
            if n["id"] == notification_id:
                n["read"] = True
                save_local_db(db)
                return n
        return None
    else:
        res = supabase_client.table("notifications").update({"read": True}).eq("id", notification_id).execute()
        return res.data[0] if res.data else None
