from dotenv import load_dotenv
load_dotenv()


import os, json
from google import genai
from google.genai import types


import httpx
from datetime import datetime, timedelta, timezone
from fastapi import Header
from pydantic import ValidationError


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


GEMINI_KEY = os.getenv("GEMINI_API_KEY")
gemini = genai.Client(api_key=GEMINI_KEY) if GEMINI_KEY else None
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")  # use a current Flash model listed in AI Studio


def gemini_review(inputs: dict, result: dict) -> dict:
    """Sanity-check the prediction and rewrite the message. Never raises."""
    fallback = {
        "plausible": None,
        "concern": None,
        "ai_message": result["recommendation"],
        "ai_used": False,
    }
    if gemini is None or result["remaining_shelf_life_hours"] <= 0:
        return fallback
    prompt = f"""You review shelf-life predictions for a food donation app in India.

Donor input: {json.dumps(inputs)}
Model output: {json.dumps(result)}

Return ONLY JSON with these keys:
- "plausible": true or false. Is the predicted remaining shelf life realistic for this food
  and these conditions (food-safety common sense, temperature, humidity, storage, time since cooking)?
- "concern": one short sentence if plausible is false, otherwise "".
- "ai_message": 1-2 friendly sentences telling the donor how long the food stays safe and
  when the NGO should pick it up. Use ONLY the numbers given above. Do not invent numbers or
  change the recommendation."""
    try:
        resp = gemini.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json", temperature=0.2
            ),
        )
        data = json.loads(resp.text)
        return {
            "plausible": bool(data.get("plausible")),
            "concern": data.get("concern", ""),
            "ai_message": data.get("ai_message") or result["recommendation"],
            "ai_used": True,
        }
    except Exception as e:
        print(f"[gemini_review] failed: {type(e).__name__}: {e}", flush=True)
        return fallback


@app.get("/health")
def health():
    return {"ok": True, "gemini_configured": gemini is not None, "gemini_model": GEMINI_MODEL}


def run_prediction(r: Req) -> dict:
    if r.food_name not in BASE_HOURS:
        raise HTTPException(400, f"Unsupported food_name: {r.food_name}")
    row = pd.DataFrame([r.model_dump()])
    for c in CATEGORICAL:
        row[c] = encoders[c].transform(row[c])
    hours = max(0.0, float(model.predict(row[feature_cols])[0]))
    total = BASE_HOURS[r.food_name] * STORAGE_MULT[r.storage_condition] * PACK_ADJ[r.packaging]
    score = min(100.0, round(hours / total * 100, 1))
    s = stars(score)
    result = {
        "food_name": r.food_name,
        "remaining_shelf_life_hours": round(hours, 1),
        "freshness_score_pct": score,
        "star_rating": s,
        "star_rating_display": "★" * s + "☆" * (5 - s),
        "recommendation": recommendation(hours, score),
    }
    review = gemini_review(r.model_dump(), result)
    result.update(review)
    result["needs_manual_check"] = review["plausible"] is False
    return result


@app.post("/predict-shelf-life")
def predict(r: Req):
    return run_prediction(r)


# ---------- Supabase write-back ----------
SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_PUBLISHABLE_KEY = os.getenv("SUPABASE_PUBLISHABLE_KEY")
SUPABASE_SECRET_KEY = os.getenv("SUPABASE_SECRET_KEY")


def get_user_id(authorization):
    """Ask Supabase who owns this login token."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Missing login token")
    token = authorization.split(" ", 1)[1].strip()
    resp = httpx.get(
        f"{SUPABASE_URL}/auth/v1/user",
        headers={"apikey": SUPABASE_PUBLISHABLE_KEY, "Authorization": f"Bearer {token}"},
        timeout=10,
    )
    if resp.status_code != 200:
        raise HTTPException(401, "Invalid or expired login token")
    return resp.json()["id"]


@app.post("/listings/{listing_id}/predict")
def predict_listing(listing_id: str, authorization: str | None = Header(default=None)):
    if not (SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY):
        raise HTTPException(500, "Server is missing Supabase settings")

    user_id = get_user_id(authorization)
    sb = {"apikey": SUPABASE_SECRET_KEY, "Content-Type": "application/json"}

    # 1. read the listing
    resp = httpx.get(
        f"{SUPABASE_URL}/rest/v1/listings",
        params={"id": f"eq.{listing_id}", "select": "*"},
        headers=sb, timeout=10,
    )
    if resp.status_code != 200:
        raise HTTPException(502, "Could not read listing")
    rows = resp.json()
    if not rows:
        raise HTTPException(404, "Listing not found")
    row = rows[0]

    # 2. checks
    if row["donor_id"] != user_id:
        raise HTTPException(403, "This is not your listing")
    if row["status"] != "pending":
        raise HTTPException(409, "Listing was already processed")

    now = datetime.now(timezone.utc)
    prepared_at = datetime.fromisoformat(row["prepared_at"])
    hours_since = (now - prepared_at).total_seconds() / 3600
    if hours_since < -0.1 or hours_since > 72:
        raise HTTPException(422, "prepared_at must be within the last 72 hours")
    hours_since = round(max(0.0, hours_since), 2)

    try:
        req = Req(
            food_name=row["food_name"], category=row["category"], food_group=row["food_group"],
            hours_since_prep=hours_since, storage_condition=row["storage_condition"],
            weather_temp_c=row["weather_temp_c"], humidity_pct=row["humidity_pct"],
            packaging=row["packaging"], quantity_kg=row["quantity_kg"],
        )
    except ValidationError as e:
        raise HTTPException(422, f"Listing values out of range: {e.errors()[0]['loc']}")

    # 3. predict
    result = run_prediction(req)
    expires_at = now + timedelta(hours=result["remaining_shelf_life_hours"])
    new_status = "available" if result["remaining_shelf_life_hours"] > 0 else "expired"

    # 4. write back
    patch = httpx.patch(
        f"{SUPABASE_URL}/rest/v1/listings",
        params={"id": f"eq.{listing_id}"},
        headers={**sb, "Prefer": "return=minimal"},
        json={
            "remaining_shelf_life_hours": result["remaining_shelf_life_hours"],
            "freshness_score_pct": result["freshness_score_pct"],
            "star_rating": result["star_rating"],
            "recommendation": result["recommendation"],
            "ai_message": result["ai_message"],
            "needs_manual_check": result["needs_manual_check"],
            "predicted_at": now.isoformat(),
            "expires_at": expires_at.isoformat(),
            "status": new_status,
        },
        timeout=10,
    )
    if patch.status_code not in (200, 204):
        raise HTTPException(502, "Could not save prediction")

    return {**result, "listing_id": listing_id, "status": new_status,
            "predicted_at": now.isoformat(), "expires_at": expires_at.isoformat()}
