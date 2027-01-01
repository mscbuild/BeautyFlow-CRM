from fastapi import FastAPI, Depends, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import (
    create_engine, Column, Integer, String,
    Float, Date, ForeignKey, func
)
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from datetime import date
from io import BytesIO
import pandas as pd

DATABASE_URL = "sqlite:///./beautyflow.db"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(bind=engine)
Base = declarative_base()

app = FastAPI(title="BeautyFlow CRM API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class Client(Base):
    __tablename__ = "clients"

    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    phone = Column(String, unique=True)
    email = Column(String)
    notes = Column(String)


class Service(Base):
    __tablename__ = "services"

    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    price = Column(Float, nullable=False)
    duration = Column(Integer, default=60)


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True)
    client_id = Column(Integer, ForeignKey("clients.id"))
    service_id = Column(Integer, ForeignKey("services.id"))
    appointment_date = Column(Date, nullable=False)
    status = Column(String, default="scheduled")
    price = Column(Float, nullable=False)


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True)
    description = Column(String)
    amount = Column(Float, nullable=False)
    expense_date = Column(Date, nullable=False)


Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.get("/")
def home():
    return {"app": "BeautyFlow CRM", "status": "running"}


# CLIENTS

@app.get("/api/clients")
def get_clients(db: Session = Depends(get_db)):
    return db.query(Client).order_by(Client.id.desc()).all()


@app.post("/api/clients")
def create_client(data: dict, db: Session = Depends(get_db)):
    client = Client(
        name=data["name"],
        phone=data.get("phone"),
        email=data.get("email"),
        notes=data.get("notes")
    )
    db.add(client)
    db.commit()
    db.refresh(client)
    return client


@app.put("/api/clients/{client_id}")
def update_client(
    client_id: int,
    data: dict,
    db: Session = Depends(get_db)
):
    client = db.query(Client).filter(
        Client.id == client_id
    ).first()

    if not client:
        return {"error": "Client not found"}

    for key in ["name", "phone", "email", "notes"]:
        if key in data:
            setattr(client, key, data[key])

    db.commit()
    db.refresh(client)
    return client


@app.delete("/api/clients/{client_id}")
def delete_client(client_id: int, db: Session = Depends(get_db)):
    client = db.get(Client, client_id)
    if not client:
        return {"error": "Client not found"}

    db.delete(client)
    db.commit()
    return {"success": True}


# SERVICES

@app.get("/api/services")
def get_services(db: Session = Depends(get_db)):
    return db.query(Service).all()


@app.post("/api/services")
def create_service(data: dict, db: Session = Depends(get_db)):
    service = Service(
        name=data["name"],
        price=data["price"],
        duration=data.get("duration", 60)
    )
    db.add(service)
    db.commit()
    db.refresh(service)
    return service


# APPOINTMENTS

@app.get("/api/appointments")
def get_appointments(db: Session = Depends(get_db)):
    return db.query(Appointment).order_by(
        Appointment.appointment_date.desc()
    ).all()


@app.post("/api/appointments")
def create_appointment(data: dict, db: Session = Depends(get_db)):
    appointment = Appointment(
        client_id=data["client_id"],
        service_id=data["service_id"],
        appointment_date=date.fromisoformat(
            data["appointment_date"]
        ),
        price=data["price"],
        status="scheduled"
    )
    db.add(appointment)
    db.commit()
    db.refresh(appointment)
    return appointment


@app.patch("/api/appointments/{appointment_id}")
def update_appointment(
    appointment_id: int,
    data: dict,
    db: Session = Depends(get_db)
):
    appointment = db.get(Appointment, appointment_id)
    if not appointment:
        return {"error": "Appointment not found"}

    if "status" in data:
        appointment.status = data["status"]

    db.commit()
    return {"success": True}


# DASHBOARD

@app.get("/api/dashboard")
def dashboard(db: Session = Depends(get_db)):
    today = date.today()

    revenue = db.query(
        func.coalesce(func.sum(Appointment.price), 0)
    ).filter(
        Appointment.status == "completed",
        func.strftime("%Y-%m", Appointment.appointment_date)
        == today.strftime("%Y-%m")
    ).scalar()

    appointments_today = db.query(Appointment).filter(
        Appointment.appointment_date == today
    ).count()

    clients_total = db.query(Client).count()

    expenses = db.query(
        func.coalesce(func.sum(Expense.amount), 0)
    ).filter(
        func.strftime("%Y-%m", Expense.expense_date)
        == today.strftime("%Y-%m")
    ).scalar()

    return {
        "revenue": float(revenue),
        "expenses": float(expenses),
        "profit": float(revenue) - float(expenses),
        "clients": clients_total,
        "appointments_today": appointments_today
    }


# EXCEL EXPORT

@app.get("/api/excel/export")
def export_clients(db: Session = Depends(get_db)):
    clients = db.query(Client).all()

    df = pd.DataFrame([
        {
            "ID": c.id,
            "Name": c.name,
            "Phone": c.phone,
            "Email": c.email,
            "Notes": c.notes
        }
        for c in clients
    ])

    output = BytesIO()

    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df.to_excel(
            writer, index=False, sheet_name="Clients"
        )

    output.seek(0)

    from fastapi.responses import StreamingResponse

    return StreamingResponse(
        output,
        media_type=(
            "application/vnd.openxmlformats-officedocument."
            "spreadsheetml.sheet"
        ),
        headers={
            "Content-Disposition":
            "attachment; filename=clients.xlsx"
        }
    )


# EXCEL IMPORT

@app.post("/api/excel/import")
async def import_clients(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    if not file.filename.lower().endswith(".xlsx"):
        return {"error": "Only XLSX files are supported"}

    content = await file.read()
    df = pd.read_excel(BytesIO(content))

    required = {"Name"}
    if not required.issubset(df.columns):
        return {"error": "Excel must contain Name column"}

    imported = 0

    for _, row in df.iterrows():
        name = row.get("Name")
        if pd.isna(name) or not str(name).strip():
            continue

        phone = row.get("Phone")
        phone = None if pd.isna(phone) else str(phone)

        if phone and db.query(Client).filter(
            Client.phone == phone
        ).first():
            continue

        client = Client(
            name=str(name).strip(),
            phone=phone,
            email=(
                None if pd.isna(row.get("Email"))
                else str(row.get("Email"))
            )
        )
        db.add(client)
        imported += 1

    db.commit()

    return {"success": True, "imported": imported}
