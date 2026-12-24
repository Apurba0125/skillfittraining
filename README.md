# SkillFit Training Academy: e-learning platform

An e-learning platform where students register with their email and mobile number, buy courses through HDFC Bank SmartGateway and learn from video lessons, notes, live classes and weekly tests. Teachers are added by the administrator. Administrators manage everything from the website's admin pages (`/admin`); super administrators can also use the Django admin panel (`/manage/`).

| Part | Technology | Folder |
| --- | --- | --- |
| Website | React 19, Vite | `src/` |
| API and admin panel | Django 5.2, Django REST framework | `backend/` |
| Database | MySQL 8 | |
| Payments | HDFC Bank SmartGateway (a local test page stands in until keys are set) | `backend/learning/payments.py` |
| Codes and emails | Fast2SMS and SMTP email (printed in the server window until keys are set) | `backend/learning/messaging.py` |

The GitHub Pages address (https://apurba0125.github.io/skillfittraining/) can only host the website, not the Django server, so the full platform runs on your computer or on a server.

## How a student joins

1. Browses the courses on the home page and catalogue.
2. Registers: a code is sent to their email and another to their mobile number to verify both.
3. Adds courses to the cart and pays on the HDFC payment page.
4. The server asks HDFC for the payment status (it never trusts the browser), creates the account, opens the courses and emails the **user ID**, mobile number and password `skill@2026`.
5. At first log in (with user ID, email or mobile) the student must choose their own password.

## Run it on your computer (Windows)

Needs Node.js 22+, Python 3.12+ and MySQL 8.

**1. Start MySQL.** This project's MySQL listens on port 3307:

```
"%LOCALAPPDATA%\SkillFitMySQL\mysql-8.4.9-winx64\bin\mysqld" --defaults-file="%LOCALAPPDATA%\SkillFitMySQL\my.ini"
```

**2. Set up the backend** (once):

```
cd backend
py -3.12 -m venv .venv
.venv\Scripts\pip install -r requirements.txt
copy .env.example .env          (then fill in SECRET_KEY and the DB_ settings)
.venv\Scripts\python manage.py migrate
.venv\Scripts\python manage.py seed_demo      (sample departments, courses, people)
```

**3. Run both servers** in two windows, from the project folder:

```
npm run api      (Django on http://127.0.0.1:8000)
npm run dev      (the website on http://localhost:5173)
```

Open **http://localhost:5173**. Administrators manage the platform from the website's admin pages at **http://localhost:5173/admin**. Only super administrators can also open the Django admin panel at **http://localhost:5173/manage/**; other administrators who open it are sent back to `/admin`. Create the first super administrator with `python manage.py createsuperuser` in `backend/`.

Demo accounts (password `skillfit-demo`): `admin@skillfittraining.test` (an administrator, not a super administrator), `teacher@skillfittraining.test`, `student@skillfittraining.test`. On the log in page, the Student, Teacher and Admin buttons open them in one click while `DEBUG=1`.

| Command | Does |
| --- | --- |
| `npm run dev` | Starts the website while you work on it |
| `npm run api` | Starts the Django API and admin panel |
| `npm run build` | Creates the website files to host, in `dist` |
| `npm run manual` | Retakes the manual's screenshots and rebuilds `docs/User manual.pdf` (needs the API running and Edge or Chrome) |
| `npm run export-demo` | Rewrites `backend/learning/fixtures/demo.json` from `src/data` |
| `python manage.py test learning` | Runs the backend tests (in `backend/`, with MySQL running) |
| `python manage.py seed_demo --reset` | Deletes all data and reloads the demo |

## Connect the real services

All keys go in `backend/.env` (see `backend/.env.example`). Restart `npm run api` after changing it.

| Service | Settings | Until it is set |
| --- | --- | --- |
| HDFC Bank SmartGateway | `HDFC_API_KEY`, `HDFC_MERCHANT_ID`, `HDFC_CLIENT_ID`, `HDFC_BASE_URL` | A test payment page with Pay and Fail buttons (development only) |
| Fast2SMS | `FAST2SMS_API_KEY`, `FAST2SMS_ROUTE`, and the IDs for that route | Mobile codes print in the server window and show on screen |
| Email (SMTP) | `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | Emails print in the server window |

- **HDFC:** start with the sandbox (`https://smartgateway.hdfcuat.bank.in`, client ID `hdfcmaster`). In the HDFC dashboard set the webhook to `<SITE_URL>/api/payments/webhook`. The return address is `<SITE_URL>/api/payments/return`; HDFC requires `https://` on the live site. Confirm the request details with HDFC's integration team during onboarding, then switch `HDFC_BASE_URL` to the live address.
- **Fast2SMS:** set `FAST2SMS_ROUTE` to `otp` (OTP API, with `FAST2SMS_OTP_ID`), `dlt` (with `FAST2SMS_SENDER_ID` and `FAST2SMS_MESSAGE_ID`; the approved template must have one variable, the code) or `q` (Quick SMS, only the API key). Fast2SMS needs one recharge of ₹100 or more before the API works. If a message is refused, the reason is in the server window.

## Where things are

| Path | Contents |
| --- | --- |
| `src/App.jsx` | Every page address and who may open it |
| `src/pages/` | Public, account and registration, shop (cart, payment result, purchases), learning, student and staff pages |
| `src/store.jsx`, `src/api.js` | Loads data from the API and sends every change to it |
| `src/components/BrandMark.jsx` | The SkillFit logo mark |
| `src/manual.md` | The user manual. Each role sees its own sections in its panel (`/student/help`, `/teach/help`, `/admin/help`); visitors see the student part at `/help`; `/help?for=all` has all of it, for the PDF |
| `backend/learning/models.py` | Everything stored: departments, users, courses, lessons, tests, enrolments, orders, codes |
| `backend/learning/api/` | The API the website uses, and the bank's return and webhook addresses |
| `backend/learning/admin.py` | The admin panel |
| `backend/learning/payments.py` | HDFC SmartGateway: start a payment, check its status, open the courses |
| `backend/learning/messaging.py` | One-time codes, Fast2SMS and the emails |

## Before going live

- Set `DEBUG=0`, a new `SECRET_KEY`, the real `ALLOWED_HOSTS`, `SITE_URL` and `FRONTEND_ORIGIN`, and serve everything over HTTPS.
- Change every demo password, or start with an empty database and create the first administrator with `python manage.py createsuperuser`.
- Connect HDFC, Fast2SMS and email as above, and test a real payment in the HDFC sandbox.
- Replace the sample content and the terms page (add your refund policy).
- Back up the MySQL database and the `backend/media` folder (uploaded videos and notes).





