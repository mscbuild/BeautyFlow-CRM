[demo]: https://mscbuild.github.io/BeautyFlow-CRM/
# BeautyFlow CRM 2.0
 

# Date analysis
![](https://komarev.com/ghpvc/?username=mscbuild) 
 ![](https://img.shields.io/github/license/mscbuild/BeautyFlow-CRM/) 
 ![](https://img.shields.io/github/repo-size/mscbuild/BeautyFlow-CRM/)
![](https://img.shields.io/badge/PRs-Welcome-green)
![](https://img.shields.io/badge/code%20style-python-green)
![](https://img.shields.io/github/stars/mscbuild)
![](https://img.shields.io/badge/Topic-Github-lighred)
![](https://img.shields.io/website?url=https%3A%2F%2Fgithub.com%2Fmscbuild)

Local-first business management system built with
Python, FastAPI, React and SQLite.

## Features

- Multi-user authentication and roles
- Client database
- Employee management
- Appointment scheduling
- Service catalogue
- Revenue and expense tracking
- Loyalty points
- Excel import and export
- PDF financial reports
- Local appointment reminders
- SQLite backups
- Light and dark themes

## Requirements

- Windows 10/11
- Python 3.11+
- Node.js 20+
- npm

## Installation

1. Clone the repository:

   git clone https://github.com/mscbuild/BeautyFlow-CRM.git

2. Open the project folder.

3. Configure the BEAUTYFLOW_SECRET environment variable.

4. Run start.bat.

5. Open http://127.0.0.1:5173

## Create administrator

Open a terminal:

    cd backend
    venv\Scripts\activate
    python create_admin.py

Create your admin username and password.

## API documentation

http://127.0.0.1:8000/docs

## Database

SQLite database:

backend/data/beautyflow.db

## Backups

Database backups are stored in:

backend/backups/

## Reports

Excel and PDF reports are downloaded through
the application.

## Security

Never commit:
- Database files
- Backups
- JWT secrets
- Passwords
- Customer personal information

## License

MIT License
