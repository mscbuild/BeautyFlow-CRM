
from datetime import datetime, timezone
from apscheduler.schedulers.background import BackgroundScheduler

from .database import SessionLocal
from .models import Reminder, Appointment, Client


def check_reminders():
    db = SessionLocal()
    try:
        now = datetime.now()

        reminders = db.query(Reminder).filter(
            Reminder.sent == False,
            Reminder.scheduled_at <= now
        ).all()

        for reminder in reminders:
            appointment = db.get(
                Appointment, reminder.appointment_id
            )

            if not appointment or appointment.status != "scheduled":
                reminder.sent = True
                continue

            client = db.get(Client, appointment.client_id)

            # Local notification queue.
            # Connect email/SMS provider here when configured.
            print(
                "BEAUTYFLOW REMINDER:",
                client.name,
                appointment.appointment_date
            )

            reminder.sent = True

        db.commit()
    finally:
        db.close()


scheduler = BackgroundScheduler()

def start_reminders():
    scheduler.add_job(
        check_reminders,
        "interval",
        minutes=5,
        id="beautyflow_reminders",
        replace_existing=True
    )
    if not scheduler.running:
        scheduler.start()
