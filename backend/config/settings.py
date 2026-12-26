"""SkillFit Training backend settings. Private values come from backend/.env (see .env.example)."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_env(path):
    """Read KEY=value lines from .env into the environment, without overriding real variables."""
    if not path.exists():
        return
    for line in path.read_text(encoding='utf-8').splitlines():
        line = line.strip()
        if line and not line.startswith('#') and '=' in line:
            key, value = line.split('=', 1)
            os.environ.setdefault(key.strip(), value.strip())


_load_env(BASE_DIR / '.env')
env = os.environ.get

DEBUG = env('DEBUG', '0') == '1'
SECRET_KEY = env('SECRET_KEY') or ('dev-only-insecure-key' if DEBUG else None)
if not SECRET_KEY:
    raise RuntimeError('Set SECRET_KEY in backend/.env')
ALLOWED_HOSTS = [h.strip() for h in env('ALLOWED_HOSTS', 'localhost,127.0.0.1').split(',') if h.strip()]
CSRF_TRUSTED_ORIGINS = [o.strip() for o in env('FRONTEND_ORIGIN', 'http://localhost:5173').split(',') if o.strip()]

# The "Try the demo" buttons on the log in page. Never turn this on for a real site.
DEMO_LOGIN = DEBUG and env('DEMO_LOGIN', '1') == '1'
DEMO_PASSWORD = 'skillfit-demo'

INSTALLED_APPS = [
    'learning.admin_apps.SkillFitAdminConfig',  # the Django admin, with the SkillFit dashboard
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'learning',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'learning.middleware.MustChangePassword',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'
WSGI_APPLICATION = 'config.wsgi.application'

TEMPLATES = [{
    'BACKEND': 'django.template.backends.django.DjangoTemplates',
    'DIRS': [BASE_DIR / 'templates'],
    'APP_DIRS': True,
    'OPTIONS': {'context_processors': [
        'django.template.context_processors.request',
        'django.contrib.auth.context_processors.auth',
        'django.contrib.messages.context_processors.messages',
    ]},
}]

if env('DB_ENGINE', 'mysql') == 'mysql':
    DATABASES = {'default': {
        'ENGINE': 'django.db.backends.mysql',
        'NAME': env('DB_NAME', 'skillfit'),
        'USER': env('DB_USER', 'skillfit'),
        'PASSWORD': env('DB_PASSWORD', ''),
        'HOST': env('DB_HOST', '127.0.0.1'),
        'PORT': env('DB_PORT', '3306'),
        'OPTIONS': {'charset': 'utf8mb4', 'init_command': "SET sql_mode='STRICT_TRANS_TABLES'"},
        'TEST': {'NAME': 'test_' + env('DB_NAME', 'skillfit'), 'CHARSET': 'utf8mb4', 'COLLATION': 'utf8mb4_0900_ai_ci'},
    }}
else:
    DATABASES = {'default': {'ENGINE': 'django.db.backends.sqlite3', 'NAME': BASE_DIR / 'db.sqlite3'}}

AUTH_USER_MODEL = 'learning.User'
AUTHENTICATION_BACKENDS = ['learning.auth.LoginBackend']  # email, mobile number or user ID
# The administrator who can also log in by typing just "admin". Empty: nobody can.
ADMIN_LOGIN_EMAIL = env('ADMIN_LOGIN_EMAIL', '').strip().lower()
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 8}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
]

LANGUAGE_CODE = 'en-in'
TIME_ZONE = 'Asia/Kolkata'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/django-static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Lesson uploads
MAX_VIDEO_MB = 500
MAX_NOTES_MB = 50
# A lesson with a video is complete when the student has watched this much of it
WATCH_PERCENT = 80
MAX_COVER_MB = 5
DATA_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024  # JSON bodies; files stream to disk

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': ['rest_framework.authentication.SessionAuthentication'],
    'DEFAULT_PERMISSION_CLASSES': ['rest_framework.permissions.AllowAny'],
    'DEFAULT_RENDERER_CLASSES': ['rest_framework.renderers.JSONRenderer'],
    'DEFAULT_THROTTLE_RATES': {'auth': env('AUTH_RATE', '300/min' if DEBUG else '20/min'), 'contact': env('CONTACT_RATE', '100/hour' if DEBUG else '10/hour'),
                               'otp': env('OTP_RATE', '300/hour' if DEBUG else '15/hour'), 'pay': env('PAY_RATE', '300/hour' if DEBUG else '30/hour'),
                               'verify': env('VERIFY_RATE', '20/min')},
}

SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_SAMESITE = 'Lax'
if not DEBUG:
    SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = env('SECURE_SSL_REDIRECT', '1') == '1'
    SECURE_HSTS_SECONDS = 3600
    SECURE_CONTENT_TYPE_NOSNIFF = True

# The website's address, used in emails and as the payment return address. Must be https:// for the live bank gateway.
SITE_URL = env('SITE_URL', 'http://localhost:5173').rstrip('/')

# Email: without EMAIL_HOST, emails (and email codes) are printed in the server window instead of sent
if env('EMAIL_HOST'):
    EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
    EMAIL_HOST, EMAIL_PORT = env('EMAIL_HOST'), int(env('EMAIL_PORT', '587'))
    EMAIL_HOST_USER, EMAIL_HOST_PASSWORD = env('EMAIL_HOST_USER', ''), env('EMAIL_HOST_PASSWORD', '')
    EMAIL_USE_TLS = env('EMAIL_USE_TLS', '1') == '1'
    EMAIL_USE_SSL = env('EMAIL_USE_SSL', '0') == '1'
    EMAIL_TIMEOUT = 20
else:
    EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
DEFAULT_FROM_EMAIL = env('DEFAULT_FROM_EMAIL', 'SkillFit Training <no-reply@skillfittraining.test>')
EMAIL_SENDS = EMAIL_BACKEND.endswith('smtp.EmailBackend')

# Mobile codes by SMS through Fast2SMS. Without FAST2SMS_API_KEY, codes are printed in the server window.
FAST2SMS_API_KEY = env('FAST2SMS_API_KEY', '')
FAST2SMS_ROUTE = env('FAST2SMS_ROUTE', '') or 'otp'  # otp, dlt or q (Quick SMS)
FAST2SMS_OTP_ID = env('FAST2SMS_OTP_ID', '')  # otp route
FAST2SMS_SENDER_ID = env('FAST2SMS_SENDER_ID', '')  # dlt route
FAST2SMS_MESSAGE_ID = env('FAST2SMS_MESSAGE_ID', '')  # dlt route
SMS_SENDS = bool(FAST2SMS_API_KEY)
if SMS_SENDS:
    _needs = {'otp': ['FAST2SMS_OTP_ID'], 'dlt': ['FAST2SMS_SENDER_ID', 'FAST2SMS_MESSAGE_ID'], 'q': []}
    if FAST2SMS_ROUTE not in _needs:
        raise RuntimeError('FAST2SMS_ROUTE in backend/.env must be otp, dlt or q')
    for _key in _needs[FAST2SMS_ROUTE]:
        if not env(_key):
            raise RuntimeError(f'Set {_key} in backend/.env (FAST2SMS_ROUTE is {FAST2SMS_ROUTE})')

# Codes: 6 digits, valid 10 minutes, 5 tries, a new one at most once a minute
OTP_MINUTES, OTP_TRIES, OTP_RESEND_SECONDS = 10, 5, 60
# Only on a development machine: show the code on screen when it cannot really be sent
OTP_SHOW_ON_SCREEN = DEBUG and env('OTP_SHOW_ON_SCREEN', '1') == '1'

# The password every new student receives by email. They must change it the first time they log in.
DEFAULT_STUDENT_PASSWORD = env('DEFAULT_STUDENT_PASSWORD', 'skill@2026')

# Payments: HDFC Bank SmartGateway. Without HDFC_API_KEY, a test payment page is used (development only).
HDFC_API_KEY = env('HDFC_API_KEY', '')
HDFC_MERCHANT_ID = env('HDFC_MERCHANT_ID', '')
HDFC_CLIENT_ID = env('HDFC_CLIENT_ID', 'hdfcmaster')  # payment_page_client_id; 'hdfcmaster' in the sandbox
HDFC_BASE_URL = env('HDFC_BASE_URL', 'https://smartgateway.hdfcuat.bank.in').rstrip('/')  # live: https://smartgateway.hdfc.bank.in
HDFC_RESELLER_ID = env('HDFC_RESELLER_ID', 'hdfc_reseller')
HDFC_WEBHOOK_USER = env('HDFC_WEBHOOK_USER', '')
HDFC_WEBHOOK_PASSWORD = env('HDFC_WEBHOOK_PASSWORD', '')
PAYMENT_GATEWAY = 'hdfc' if HDFC_API_KEY else 'test'
if PAYMENT_GATEWAY == 'test' and not DEBUG:
    PAYMENT_GATEWAY = 'off'  # never fake payments on a live site
