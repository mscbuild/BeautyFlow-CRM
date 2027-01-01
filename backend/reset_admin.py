
import getpass

from app.database import Base, engine, SessionLocal
from app.models import User
from app.security import hash_password, verify_password

Base.metadata.create_all(bind=engine)

db = SessionLocal()

try:
    username = input("Admin username: ").strip()

    user = db.query(User).filter(
        User.username == username
    ).first()

    if not user:
        print("Administrator not found!")
        print("Available users:")
        for item in db.query(User).all():
            print("-", item.username)
        raise SystemExit(1)

    password = getpass.getpass("New password: ")

    if len(password) < 12:
        print("Password must contain at least 12 characters.")
        raise SystemExit(1)

    confirm = getpass.getpass("Confirm password: ")

    if password != confirm:
        print("Passwords do not match!")
        raise SystemExit(1)

    user.password_hash = hash_password(password)
    user.active = True

    db.commit()

    print("\nPASSWORD UPDATED SUCCESSFULLY!")
    print("Username:", username)
    print("Password verification:",
          verify_password(password, user.password_hash))

except Exception as error:
    db.rollback()
    print("ERROR:", error)

finally:
    db.close()
