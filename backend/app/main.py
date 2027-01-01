from datetime import datetime, date, timedelta
from pathlib import Path
from io import BytesIO
import sqlite3
import pandas as pd

from fastapi import (
    FastAPI, Depends, HTTPException, UploadFile,
    File, Header
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func

from reportlab.pdfgen import canvas

from .database import (
    Base, engine, get_db, BACKUP_DIR, EXPORT_DIR
)
from .models import (
    User, Client, Employee, Service, Appointment,
    Expense, LoyaltyTransaction, Reminder
)
from .security import (
    hash_password, verify_password,
    create_token, decode_token
)

app = FastAPI(title="BeautyFlow CRM 2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://localhost:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)


def serialize(obj):
    result = {}
    for column in obj.__table__.columns:
        value = getattr(obj, column.name)
        result[column.name] = (
            value.isoformat() if hasattr(value, "isoformat")
            else value
        )
    return result


def current_user(
    authorization: str = Header(None),
    db: Session = Depends(get_db)
):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Authentication required")

    payload = decode_token(authorization[7:])
    if not payload:
        raise HTTPException(401, "Invalid or expired token")

    user = db.get(User, int(payload["sub"]))
    if not user or not user.active:
        raise HTTPException(401, "Inactive user")

    return user


def require_roles(*roles):
    def dependency(user=Depends(current_user)):
        if user.role not in roles:
            raise HTTPException(403, "Permission denied")
        return user
    return dependency


@app.get("/")
def home():
    return {"name": "BeautyFlow CRM", "version": "2.0"}


# AUTHENTICATION

@app.post("/api/auth/login")
def login(data: dict, db: Session = Depends(get_db)):
    user = db.query(User).filter(
        User.username == data.get("username")
    ).first()

    if not user or not user.active or not verify_password(
        data.get("password", ""), user.password_hash
    ):
        raise HTTPException(401, "Incorrect credentials")

    return {
        "access_token": create_token(user.id, user.role),
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "role": user.role
        }
    }


@app.post("/api/auth/users")
def create_user(
    data: dict,
    db: Session = Depends(get_db),
    admin=Depends(require_roles("admin"))
):
    if data.get("role") not in ("admin", "manager", "employee"):
        raise HTTPException(400, "Invalid role")

    if db.query(User).filter(
        User.username == data["username"]
    ).first():
        raise HTTPException(409, "Username already exists")

    user = User(
        username=data["username"],
        password_hash=hash_password(data["password"]),
        role=data["role"]
    )
    db.add(user)
    db.commit()
    return {"success": True, "id": user.id}


# CLIENTS

@app.get("/api/clients")
def clients(
    q: str = "",
    db: Session = Depends(get_db),
    user=Depends(current_user)
):
    query = db.query(Client)

    if q:
        query = query.filter(Client.name.ilike(f"%{q}%"))

    return [serialize(x) for x in query.order_by(
        Client.name
    ).all()]


@app.post("/api/clients")
def add_client(
    data: dict,
    db: Session = Depends(get_db),
    user=Depends(current_user)
):
    client = Client(
        name=data["name"],
        phone=data.get("phone") or None,
        email=data.get("email") or None,
        notes=data.get("notes"),
    )
    db.add(client)
    try:
        db.commit()
        db.refresh(client)
    except Exception:
        db.rollback()
        raise HTTPException(409, "Duplicate or invalid client data")

    return serialize(client)


@app.put("/api/clients/{client_id}")
def edit_client(
    client_id: int,
    data: dict,
    db: Session = Depends(get_db),
    user=Depends(current_user)
):
    client = db.get(Client, client_id)
    if not client:
        raise HTTPException(404, "Client not found")

    for key in ("name", "phone", "email", "notes"):
        if key in data:
            setattr(client, key, data[key] or None)

    db.commit()
    return serialize(client)


# EMPLOYEES

@app.get("/api/employees")
def employees(
    db: Session = Depends(get_db),
    user=Depends(current_user)
):
    return [serialize(x) for x in db.query(Employee).all()]


@app.post("/api/employees")
def add_employee(
    data: dict,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "manager"))
):
    item = Employee(
        name=data["name"],
        position=data.get("position", "Specialist")
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return serialize(item)


# SERVICES

@app.get("/api/services")
def services(
    db: Session = Depends(get_db),
    user=Depends(current_user)
):
    return [serialize(x) for x in db.query(Service).all()]


@app.post("/api/services")
def add_service(
    data: dict,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "manager"))
):
    item = Service(
        name=data["name"],
        price=float(data["price"]),
        duration=int(data.get("duration", 60))
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return serialize(item)


# APPOINTMENTS

@app.get("/api/appointments")
def appointments(
    db: Session = Depends(get_db),
    user=Depends(current_user)
):
    return [serialize(x) for x in db.query(
        Appointment
    ).order_by(Appointment.appointment_date).all()]


@app.post("/api/appointments")
def add_appointment(
    data: dict,
    db: Session = Depends(get_db),
    user=Depends(current_user)
):
    client = db.get(Client, data["client_id"])
    employee = db.get(Employee, data["employee_id"])
    service = db.get(Service, data["service_id"])

    if not client or not employee or not service:
        raise HTTPException(400, "Invalid client, employee or service")

    start = datetime.fromisoformat(data["appointment_date"])
    if start <= datetime.now():
        raise HTTPException(400, "Appointment must be in the future")

    end = start + timedelta(minutes=service.duration)

    existing = db.query(Appointment).filter(
        Appointment.employee_id == employee.id,
        Appointment.status == "scheduled"
    ).all()

    for item in existing:
        other_end = item.appointment_date + timedelta(
            minutes=db.get(Service, item.service_id).duration
        )
        if start < other_end and item.appointment_date < end:
            raise HTTPException(409, "Employee already booked")

    item = Appointment(
        client_id=client.id,
        employee_id=employee.id,
        service_id=service.id,
        appointment_date=start,
        price=float(data.get("price", service.price))
    )

    db.add(item)
    db.flush()

    db.add(Reminder(
        appointment_id=item.id,
        scheduled_at=start - timedelta(hours=24),
        channel="local"
    ))

    db.commit()
    db.refresh(item)
    return serialize(item)


@app.patch("/api/appointments/{item_id}")
def update_appointment(
    item_id: int,
    data: dict,
    db: Session = Depends(get_db),
    user=Depends(current_user)
):
    item = db.get(Appointment, item_id)
    if not item:
        raise HTTPException(404, "Appointment not found")

    if "status" in data:
        if data["status"] not in (
            "scheduled", "completed", "cancelled", "no_show"
        ):
            raise HTTPException(400, "Invalid status")
        item.status = data["status"]

        if item.status == "completed":
            points = int(item.price // 10)
            client = db.get(Client, item.client_id)
            client.points += points
            db.add(LoyaltyTransaction(
                client_id=client.id,
                points=points,
                description=f"Appointment #{item.id}"
            ))

    db.commit()
    return serialize(item)


# FINANCE

@app.get("/api/finance")
def finance(
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "manager"))
):
    start = date.today().replace(day=1)

    revenue = db.query(
        func.coalesce(func.sum(Appointment.price), 0)
    ).filter(
        Appointment.status == "completed",
        func.date(Appointment.appointment_date) >= start.isoformat()
    ).scalar()

    expenses = db.query(
        func.coalesce(func.sum(Expense.amount), 0)
    ).filter(Expense.expense_date >= start).scalar()

    return {
        "revenue": float(revenue),
        "expenses": float(expenses),
        "profit": float(revenue) - float(expenses)
    }


@app.post("/api/expenses")
def add_expense(
    data: dict,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "manager"))
):
    item = Expense(
        description=data["description"],
        category=data.get("category", "Other"),
        amount=float(data["amount"]),
        expense_date=date.fromisoformat(
            data.get("expense_date", date.today().isoformat())
        )
    )
    db.add(item)
    db.commit()
    return serialize(item)


# LOYALTY

@app.post("/api/loyalty/redeem")
def redeem_points(
    data: dict,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "manager"))
):
    client = db.get(Client, data["client_id"])
    points = int(data["points"])

    if not client or points <= 0 or client.points < points:
        raise HTTPException(400, "Insufficient loyalty points")

    client.points -= points
    db.add(LoyaltyTransaction(
        client_id=client.id,
        points=-points,
        description="Points redeemed"
    ))
    db.commit()

    return {"balance": client.points}


# DASHBOARD

@app.get("/api/dashboard")
def dashboard(
    db: Session = Depends(get_db),
    user=Depends(current_user)
):
    today = date.today()
    month_start = today.replace(day=1)

    revenue = db.query(
        func.coalesce(func.sum(Appointment.price), 0)
    ).filter(
        Appointment.status == "completed",
        func.date(Appointment.appointment_date) >= month_start.isoformat()
    ).scalar()

    today_count = db.query(Appointment).filter(
        func.date(Appointment.appointment_date) == today.isoformat(),
        Appointment.status == "scheduled"
    ).count()

    return {
        "clients": db.query(Client).count(),
        "appointments_today": today_count,
        "revenue": float(revenue),
        "top_services": [
            {"name": row[0], "count": row[1]}
            for row in db.query(
                Service.name,
                func.count(Appointment.id)
            ).join(
                Appointment,
                Appointment.service_id == Service.id
            ).group_by(Service.name).all()
        ]
    }


# EXCEL EXPORT

@app.get("/api/excel/export")
def excel_export(
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "manager"))
):
    output = BytesIO()

    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        for model, sheet in (
            (Client, "Clients"),
            (Employee, "Employees"),
            (Service, "Services"),
            (Appointment, "Appointments"),
            (Expense, "Expenses")
        ):
            rows = [
                serialize(x)
                for x in db.query(model).all()
            ]
            pd.DataFrame(rows).to_excel(
                writer, sheet_name=sheet,
                index=False
            )

    output.seek(0)
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=beautyflow.xlsx"}
    )


@app.post("/api/excel/import-clients")
async def excel_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "manager"))
):
    if not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(400, "XLSX only")

    df = pd.read_excel(BytesIO(await file.read()))

    if "name" not in [str(c).lower() for c in df.columns]:
        raise HTTPException(400, "Required column: name")

    df.columns = [str(c).lower() for c in df.columns]
    imported = 0

    for _, row in df.iterrows():
        name = row.get("name")
        if pd.isna(name) or not str(name).strip():
            continue

        phone = row.get("phone")
        phone = None if pd.isna(phone) else str(phone)

        if phone and db.query(Client).filter(
            Client.phone == phone
        ).first():
            continue

        db.add(Client(
            name=str(name).strip(),
            phone=phone,
            email=None if pd.isna(row.get("email")) else str(row.get("email"))
        ))
        imported += 1

    db.commit()
    return {"imported": imported}


# PDF REPORT

@app.get("/api/reports/monthly.pdf")
def monthly_pdf(
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "manager"))
):
    revenue = db.query(
        func.coalesce(func.sum(Appointment.price), 0)
    ).filter(
        Appointment.status == "completed",
        func.strftime("%Y-%m", Appointment.appointment_date)
        == date.today().strftime("%Y-%m")
    ).scalar()

    expenses = db.query(
        func.coalesce(func.sum(Expense.amount), 0)
    ).filter(
        func.strftime("%Y-%m", Expense.expense_date)
        == date.today().strftime("%Y-%m")
    ).scalar()

    output = BytesIO()
    pdf = canvas.Canvas(output)
    pdf.setTitle("BeautyFlow Monthly Report")

    pdf.setFont("Helvetica-Bold", 20)
    pdf.drawString(50, 790, "BeautyFlow CRM")
    pdf.setFont("Helvetica", 12)
    pdf.drawString(50, 755, "Monthly Financial Report")
    pdf.drawString(50, 715, f"Revenue: EUR {revenue:.2f}")
    pdf.drawString(50, 690, f"Expenses: EUR {expenses:.2f}")
    pdf.drawString(50, 665, f"Profit: EUR {revenue-expenses:.2f}")
    pdf.save()

    output.seek(0)
    return StreamingResponse(
        output,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=monthly-report.pdf"}
    )


# BACKUP

@app.post("/api/backup")
def backup(
    user=Depends(require_roles("admin"))
):
    source = engine.url.database
    if not source or not Path(source).exists():
        raise HTTPException(500, "Database file unavailable")

    destination = BACKUP_DIR / (
        "beautyflow-" + datetime.now().strftime("%Y%m%d-%H%M%S")
        + ".db"
    )
from .reminders import start_reminders

@app.on_event("startup")
def startup():
    start_reminders()

@app.on_event("shutdown")
def shutdown():
    from .reminders import scheduler

    if scheduler.running:
        scheduler.shutdown(wait=False)

    print("BeautyFlow CRM stopped successfully.")


@app.get("/api/backups")
def list_backups(
    user=Depends(require_roles("admin"))
):
    return [
        {"filename": p.name, "size": p.stat().st_size}
        for p in sorted(BACKUP_DIR.glob("*.db"))
    ]
