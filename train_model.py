import os
import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier

# Map food categories to numeric codes for ML model compatibility
CATEGORY_MAP = {
    'Veg Meal': 0,
    'Non-Veg Meal': 1,
    'Bakery': 2,
    'Dry Groceries': 3,
    'Fruits & Vegetables': 4,
    'Other': 5
}

def generate_synthetic_data(num_samples=1000):
    np.random.seed(42)
    
    # Generate random features
    hours_to_expiry = np.random.uniform(0.5, 48.0, num_samples)
    quantity_meals = np.random.randint(10, 501, num_samples)
    category_encoded = np.random.choice(list(CATEGORY_MAP.values()), num_samples)
    distance_to_nearest_ngo = np.random.uniform(0.1, 15.0, num_samples)
    
    # Define targets based on synthetic rules + noise
    targets = []
    for i in range(num_samples):
        hrs = hours_to_expiry[i]
        qty = quantity_meals[i]
        cat = category_encoded[i]
        dist = distance_to_nearest_ngo[i]
        
        # High waste risk criteria
        if hrs <= 2.0:
            if dist > 3.0:
                risk = 2 # High
            else:
                risk = 1 # Medium
        elif hrs <= 6.0:
            if dist > 8.0 or qty > 200:
                risk = 2 # High
            else:
                risk = 1 # Medium
        elif hrs <= 12.0:
            if dist > 10.0:
                risk = 1 # Medium
            else:
                risk = 0 # Low
        else:
            if dist > 12.0 and qty > 300:
                risk = 1 # Medium
            else:
                risk = 0 # Low
                
        # Inject small random noise (5% chance of class change)
        if np.random.rand() < 0.05:
            risk = np.random.choice([0, 1, 2])
            
        targets.append(risk)
        
    X = np.column_stack((hours_to_expiry, quantity_meals, category_encoded, distance_to_nearest_ngo))
    y = np.array(targets)
    
    return X, y

def train_and_save():
    print("Generating synthetic historical donation data...")
    X, y = generate_synthetic_data(1200)
    
    print("Training RandomForest model for waste risk prediction...")
    model = RandomForestClassifier(n_estimators=100, max_depth=6, random_state=42)
    model.fit(X, y)
    
    # Get details for verification
    classes = model.classes_
    print(f"Model trained successfully. Classes: {classes}")
    
    # Ensure ml directory exists
    os.makedirs(os.path.dirname(__file__), exist_ok=True)
    
    # Save the model and mappings together
    model_data = {
        'model': model,
        'category_map': CATEGORY_MAP,
        'feature_names': ['hours_to_expiry', 'quantity_meals', 'category_encoded', 'distance_to_nearest_ngo']
    }
    
    model_path = os.path.join(os.path.dirname(__file__), 'waste_risk_model.joblib')
    joblib.dump(model_data, model_path)
    print(f"Model and metadata serialized to: {model_path}")

if __name__ == '__main__':
    train_and_save()
