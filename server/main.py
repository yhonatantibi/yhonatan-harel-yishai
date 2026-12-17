import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from postgrest import SyncPostgrestClient
from dotenv import load_dotenv
import bcrypt

# טעינת משתני הסביבה מקובץ .env
load_dotenv()

# יצירת אפליקציית FastAPI
app = FastAPI()

# הרשאת הלקוח (React) לדבר עם השרת — CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.getenv("CLIENT_ORIGINS", "http://localhost:3000").split(",")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# התחברות ל-Supabase
supabase_url = os.getenv("SUPABASE_URL")
supabase_key = os.getenv("SUPABASE_KEY")
if not supabase_url or not supabase_key:
    raise RuntimeError("SUPABASE_URL and SUPABASE_KEY must be configured")
headers = {"apikey": supabase_key}
if not supabase_key.startswith("sb_secret_"):
    headers["Authorization"] = f"Bearer {supabase_key}"
supabase = SyncPostgrestClient(supabase_url.rstrip("/") + "/rest/v1", headers=headers)


# הגדרת מבנה הנתונים שמגיע מהלקוח
class UserCredentials(BaseModel):
    email: str
    password: str


# --- נקודת קצה: הרשמה ---
@app.post("/api/register")
def register(credentials: UserCredentials):
    email = credentials.email
    password = credentials.password

    # בדיקה אם המשתמש כבר קיים
    existing = supabase.table("users").select("id").eq("email", email).execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="המייל כבר רשום במערכת")

    # הצפנת הסיסמה לפני השמירה
    password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    # שמירה בבסיס הנתונים
    supabase.table("users").insert({
        "email": email,
        "password_hash": password_hash
    }).execute()

    return {"message": "ההרשמה הושלמה בהצלחה!"}


# --- נקודת קצה: כניסה ---
@app.post("/api/login")
def login(credentials: UserCredentials):
    email = credentials.email
    password = credentials.password

    # חיפוש המשתמש בבסיס הנתונים
    result = supabase.table("users").select("*").eq("email", email).execute()

    if not result.data:
        raise HTTPException(status_code=401, detail="מייל או סיסמה שגויים")

    user = result.data[0]

    # אימות הסיסמה מול הגרסה המוצפנת
    password_matches = bcrypt.checkpw(
        password.encode("utf-8"),
        user["password_hash"].encode("utf-8")
    )

    if not password_matches:
        raise HTTPException(status_code=401, detail="מייל או סיסמה שגויים")

    return {"message": f"ברוך הבא, {email}!", "user_id": user["id"]}


# נקודת קצה לבדיקה שהשרת עובד
@app.get("/api/health")
def health_check():
    return {"status": "ok"}

# כתיבה מותרת לחשבון הגבאי שהוגדר בשרת.
from datetime import date, datetime, time
from zoneinfo import ZoneInfo
from fastapi import Depends
from fastapi.security import HTTPBasic, HTTPBasicCredentials

basic_auth = HTTPBasic()


def require_gabbai(credentials: HTTPBasicCredentials = Depends(basic_auth)):
    if credentials.username != os.getenv("GABBAI_EMAIL"):
        raise HTTPException(403, "נדרשת הרשאת גבאי")
    login(UserCredentials(email=credentials.username, password=credentials.password))


class PrayerInput(BaseModel):
    name: str
    starts_at: time
    weekdays: list[int]
    location: str | None = None


@app.get("/api/prayers")
def list_prayers():
    return supabase.table("prayers").select("*").order("starts_at").order("id").execute().data


def prayer_values(prayer: PrayerInput):
    name = prayer.name.strip()
    days = sorted(set(prayer.weekdays))
    if not name or not days or min(days) < 1 or max(days) > 7 or prayer.starts_at.tzinfo:
        raise HTTPException(422, "יש לבחור שם, שעה מקומית וימי תפילה תקינים")
    return {"name": name, "starts_at": prayer.starts_at.isoformat(), "weekdays": days, "location": prayer.location}
@app.post("/api/prayers", status_code=201, dependencies=[Depends(require_gabbai)])
def add_prayer(prayer: PrayerInput):
    return supabase.table("prayers").insert(prayer_values(prayer)).execute().data[0]


def changed_row(result):
    if not result.data:
        raise HTTPException(404, "הרשומה לא נמצאה")
    return result.data[0]


@app.put("/api/prayers/{prayer_id}", dependencies=[Depends(require_gabbai)])
def edit_prayer(prayer_id: int, prayer: PrayerInput):
    return changed_row(supabase.table("prayers").update(prayer_values(prayer)).eq("id", prayer_id).execute())


@app.delete("/api/prayers/{prayer_id}", dependencies=[Depends(require_gabbai)])
def delete_prayer(prayer_id: int):
    return changed_row(supabase.table("prayers").delete().eq("id", prayer_id).execute())


class EventInput(BaseModel):
    name: str
    event_date: date
    starts_at: time
    description: str = ""

    def values(self):
        if not self.name.strip() or self.starts_at.tzinfo:
            raise HTTPException(422, "יש להזין שם אירוע ושעה מקומית תקינים")
        return {"name": self.name.strip(), "description": self.description.strip(),
                "event_date": self.event_date.isoformat(), "starts_at": self.starts_at.isoformat()}


@app.get("/api/events")
def institutional_events():
    return supabase.table("events").select("*").eq("kind", "institutional").order("event_date").order("starts_at").execute().data


@app.post("/api/events", status_code=201, dependencies=[Depends(require_gabbai)])
def add_event(event: EventInput):
    return changed_row(supabase.table("events").insert({**event.values(), "kind": "institutional", "status": "approved"}).execute())


@app.put("/api/events/{event_id}", dependencies=[Depends(require_gabbai)])
def edit_event(event_id: int, event: EventInput):
    return changed_row(supabase.table("events").update(event.values()).eq("kind", "institutional").eq("id", event_id).execute())


@app.delete("/api/events/{event_id}", dependencies=[Depends(require_gabbai)])
def delete_event(event_id: int):
    return changed_row(supabase.table("events").delete().eq("kind", "institutional").eq("id", event_id).execute())


@app.get("/api/synagogue")
def synagogue():
    return {"name": os.getenv("SYNAGOGUE_NAME") or "גבאי בקליק", "logo": os.getenv("SYNAGOGUE_LOGO_URL"),
            "timezone": os.getenv("SYNAGOGUE_TZ") or "Asia/Jerusalem",
            "latitude": float(os.getenv("SYNAGOGUE_LAT") or 31.778), "longitude": float(os.getenv("SYNAGOGUE_LON") or 35.235),
            "rite": os.getenv("SYNAGOGUE_RITE") or "ashkenazi",
            "omer_boundary": os.getenv("OMER_BOUNDARY") or "nightfall"}


def local_today():
    return datetime.now(ZoneInfo(synagogue()["timezone"])).date()


@app.get("/api/board/prayers")
def todays_prayers():
    day = local_today()
    rows = supabase.table("prayers").select("*").contains("weekdays", [str(day.isoweekday())]).order("starts_at").execute().data
    return {"date": day.isoformat(), "rows": rows}


@app.get("/api/board/events")
def published_events():
    return supabase.table("events").select("id,name,description,event_date,starts_at,kind").eq("status", "approved").gte("event_date", local_today().isoformat()).order("event_date").order("starts_at").execute().data



