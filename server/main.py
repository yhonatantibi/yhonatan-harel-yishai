import os
import hashlib
import secrets
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from fastapi import Depends, Request, Response
from fastapi.responses import JSONResponse
from pydantic import Field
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
client_origins = {origin.strip() for origin in os.getenv("CLIENT_ORIGINS", "http://localhost:3000").split(",")}


@app.middleware("http")
async def check_browser_origin(request: Request, call_next):
    origin = request.headers.get("origin")
    if request.method not in {"GET", "HEAD", "OPTIONS"} and origin and origin not in client_origins:
        return JSONResponse({"detail": "מקור הבקשה אינו מורשה"}, status_code=403)
    return await call_next(request)

# הרשאת הלקוח (React) לדבר עם השרת — CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(client_origins),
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

    if not password or len(password.encode("utf-8")) > 72:
        raise HTTPException(422, "אורך הסיסמה אינו תקין")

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
def authenticate(credentials: UserCredentials):
    email = credentials.email
    password = credentials.password

    # חיפוש המשתמש בבסיס הנתונים
    result = supabase.table("users").select("*").eq("email", email).execute()

    if not result.data or len(password.encode("utf-8")) > 72:
        raise HTTPException(status_code=401, detail="מייל או סיסמה שגויים")

    user = result.data[0]

    # אימות הסיסמה מול הגרסה המוצפנת
    password_matches = bcrypt.checkpw(
        password.encode("utf-8"),
        user["password_hash"].encode("utf-8")
    )

    if not password_matches:
        raise HTTPException(status_code=401, detail="מייל או סיסמה שגויים")

    if user.get("staff_role") not in {"gabbai", "rabbi"}:
        raise HTTPException(403, "נדרש שיוך תפקיד על ידי מנהל המערכת")
    return {"email": email, "role": user["staff_role"], "user_id": user["id"]}


# נקודת קצה לבדיקה שהשרת עובד
@app.get("/api/health")
def health_check():
    return {"status": "ok"}

SESSION_COOKIE = "gabay_session"
SESSION_HOURS = 8


def token_hash(token: str):
    return hashlib.sha256(token.encode()).hexdigest()


@app.post("/api/login")
def login(credentials: UserCredentials, response: Response):
    user = authenticate(credentials)
    now = datetime.now(timezone.utc)
    token = secrets.token_urlsafe(32)
    sessions = supabase.table("staff_sessions")
    sessions.delete().lt("expires_at", now.isoformat()).execute()
    sessions.insert({"user_id": user["user_id"], "token_hash": token_hash(token),
                     "expires_at": (now + timedelta(hours=SESSION_HOURS)).isoformat()}).execute()
    response.set_cookie(SESSION_COOKIE, token, httponly=True, secure=os.getenv("COOKIE_SECURE", "1") == "1",
                        samesite="strict", max_age=SESSION_HOURS * 3600, path="/api")
    return user


def require_staff(request: Request):
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(401, "נדרשת כניסה")
    rows = (supabase.table("staff_sessions").select("users(id,email,staff_role)")
            .eq("token_hash", token_hash(token)).gt("expires_at", datetime.now(timezone.utc).isoformat()).execute().data)
    if not rows or not rows[0].get("users"):
        raise HTTPException(401, "פג תוקף החיבור")
    user = rows[0]["users"]
    if user["staff_role"] not in {"gabbai", "rabbi"}:
        raise HTTPException(403, "אין הרשאה")
    return {"user_id": user["id"], "email": user["email"], "role": user["staff_role"]}


def require_gabbai(user=Depends(require_staff)):
    if user["role"] != "gabbai":
        raise HTTPException(403, "נדרשת הרשאת גבאי")
    return user


@app.get("/api/session")
def session(user=Depends(require_staff)):
    return user


@app.post("/api/logout")
def logout(request: Request, response: Response):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        supabase.table("staff_sessions").delete().eq("token_hash", token_hash(token)).execute()
    response.delete_cookie(SESSION_COOKIE, path="/api")
    return {"ok": True}


class PrayerInput(BaseModel):
    name: str
    starts_at: time
    weekdays: list[int]
    location: str | None = None


@app.get("/api/prayers", dependencies=[Depends(require_gabbai)])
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


@app.get("/api/events", dependencies=[Depends(require_gabbai)])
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
    defaults = {"name": os.getenv("SYNAGOGUE_NAME") or "גבאי בקליק", "logo": os.getenv("SYNAGOGUE_LOGO_URL"),
            "timezone": os.getenv("SYNAGOGUE_TZ") or "Asia/Jerusalem",
            "latitude": float(os.getenv("SYNAGOGUE_LAT") or 31.778), "longitude": float(os.getenv("SYNAGOGUE_LON") or 35.235),
            "rite": os.getenv("SYNAGOGUE_RITE") or "ashkenazi",
            "omer_boundary": os.getenv("OMER_BOUNDARY") or "nightfall"}


    rows = supabase.table("board_settings").select("name,logo,latitude,longitude,timezone,ticker,urgent").eq("id", 1).execute().data
    if rows:
        defaults.update({key: value for key, value in rows[0].items() if value is not None})
    return defaults


class SiteSettings(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    logo: str = Field(default="", max_length=2048)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    timezone: str = Field(max_length=100)


@app.put("/api/admin/settings", dependencies=[Depends(require_gabbai)])
def update_site(settings: SiteSettings):
    if not settings.name.strip() or (settings.logo and not settings.logo.startswith("https://")):
        raise HTTPException(422, "שם בית הכנסת או כתובת הלוגו אינם תקינים")
    try:
        ZoneInfo(settings.timezone)
    except (ValueError, ZoneInfoNotFoundError):
        raise HTTPException(422, "אזור הזמן אינו תקין")
    return changed_row(supabase.table("board_settings").update(settings.model_dump()).eq("id", 1).execute())


class Notices(BaseModel):
    ticker: str = Field(max_length=600)
    urgent: str = Field(max_length=300)


@app.put("/api/admin/notices", dependencies=[Depends(require_staff)])
def update_notices(notices: Notices):
    return changed_row(supabase.table("board_settings").update(notices.model_dump()).eq("id", 1).execute())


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





