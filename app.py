from typing import Literal
import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from xgboost import XGBRegressor

model = XGBRegressor()
model.load_model("shelf_life_model.json")

encoders = joblib.load("shelf_life_encoders.pkl")
feature_cols = joblib.load("shelf_life_feature_cols.pkl")
CATEGORICAL = ["food_name", "category", "food_group", "storage_condition", "packaging"]

BASE_HOURS = {
    "Tomato": 96, "Cucumber": 72, "Carrot": 120, "Spinach": 24, "Potato": 240,
    "Onion": 336, "Banana": 72, "Apple": 168, "Mango": 96,
    "Cut Vegetables (Mixed)": 12, "Rice": 3, "Chapati": 10, "Dal": 4,
    "Vegetable Gravy": 4, "Paneer Curry": 3, "Fried Snacks": 8,
    "Biryani": 3, "Dairy Sweet": 6,
}
STORAGE_MULT = {"Room": 1.0, "Fridge": 4.0}
PACK_ADJ = {"Open": 0.85, "Covered": 1.0, "Airtight": 1.15}


class Req(BaseModel):
    food_name: str
    category: Literal["Raw", "Cooked"]
    food_group: Literal["Grain", "Curry", "Dairy", "Fried", "Vegetable", "Fruit"]
    hours_since_prep: float = Field(ge=0, le=72)
    storage_condition: Literal["Room", "Fridge"]
    weather_temp_c: float = Field(ge=18, le=42)
    humidity_pct: float = Field(ge=30, le=90)
    packaging: Literal["Open", "Covered", "Airtight"]
    quantity_kg: float = Field(ge=0.5, le=25)


def stars(s):
    return 5 if s >= 80 else 4 if s >= 60 else 3 if s >= 35 else 2 if s >= 15 else 1


def recommendation(hours, score):
    if hours <= 0:
        return "Discard - not safe to consume or donate."
    if score < 20:
        return "Consume immediately or discard if left at room temperature."
    if score < 50:
        return "Donate soon - pickup should happen within a few hours."
    if score < 80:
        return "Good to donate - reasonable pickup window remaining."
    return "Fresh - safe to consume or donate with no urgency."


app = FastAPI()

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # tighten to your Vercel URL later
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/predict-shelf-life")
def predict(r: Req):
    if r.food_name not in BASE_HOURS:
        raise HTTPException(400, f"Unsupported food_name: {r.food_name}")
    row = pd.DataFrame([r.model_dump()])
    for c in CATEGORICAL:
        row[c] = encoders[c].transform(row[c])
    hours = max(0.0, float(model.predict(row[feature_cols])[0]))
    total = BASE_HOURS[r.food_name] * STORAGE_MULT[r.storage_condition] * PACK_ADJ[r.packaging]
    score = min(100.0, round(hours / total * 100, 1))
    s = stars(score)
    return {
        "food_name": r.food_name,
        "remaining_shelf_life_hours": round(hours, 1),
        "freshness_score_pct": score,
        "star_rating": s,
        "star_rating_display": "★" * s + "☆" * (5 - s),
        "recommendation": recommendation(hours, score),
    }
