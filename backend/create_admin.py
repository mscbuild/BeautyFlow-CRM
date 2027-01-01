
import getpass

from app.database import Base, engine, SessionLocal
from app.models import User
from app.security import hash_password

Base.metadata.create_all(bind=engine)

username = input("Admin username: ").strip()
password = getpass.getpass("Admin password: ")

if len(password) < 12:
    raise SystemExit("Password must contain at least 12 characters")

db = SessionLocal()

try:
    if db.query(User).filter(
        User.username == username
    ).first():
        raise SystemExit("User already exists")

    admin = User(
        username=username,
        password_hash=hash_password(password),
        role="admin"
    )

    db.add(admin)
    db.commit()
    print("Administrator created successfully")
finally:
    db.close()
