
import getpass
import sys

from app.database import Base, engine, SessionLocal
from app.models import User
from app.security import hash_password

def main():
    print("\n================================")
    print("      BEAUTYFLOW CRM")
    print("   ADMINISTRATOR CREATION")
    print("================================\n")

    Base.metadata.create_all(bind=engine)

    username = input("Enter username: ").strip()

    if len(username) < 3:
        print("Username must contain at least 3 characters.")
        return

    password = getpass.getpass("Enter password: ")

    if len(password) < 12:
        print("Password must contain at least 12 characters.")
        return

    confirm = getpass.getpass("Confirm password: ")

    if password != confirm:
        print("Passwords do not match.")
        return

    db = SessionLocal()

    try:
        existing = db.query(User).filter(
            User.username == username
        ).first()

        if existing:
            print("This username already exists.")
            return

        user = User(
            username=username,
            password_hash=hash_password(password),
            role="admin",
            active=True
        )

        db.add(user)
        db.commit()

        print("\nSUCCESS!")
        print("Administrator created.")
        print("Username:", username)
        print("You can now log in to BeautyFlow CRM.")

    except Exception as error:
        db.rollback()
        print("ERROR:", error)

    finally:
        db.close()


if __name__ == "__main__":
    main()
