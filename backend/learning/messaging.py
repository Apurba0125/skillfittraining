"""One-time codes, SMS (Fast2SMS) and the emails the platform sends."""
import hashlib
import hmac
import json
import logging
import secrets
import urllib.error
import urllib.parse
import urllib.request
from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from .models import OtpCode

log = logging.getLogger(__name__)


class SendError(Exception):
    pass


def _hash(channel, destination, code):
    msg = f'{channel}:{destination}:{code}'.encode()
    return hmac.new(settings.SECRET_KEY.encode(), msg, hashlib.sha256).hexdigest()


def _fast2sms_request(mobile, code, text):
    """The request for the chosen Fast2SMS route (docs.fast2sms.com). Fast2SMS takes 10-digit Indian numbers, without +91."""
    base, headers = 'https://www.fast2sms.com/dev', {'Authorization': settings.FAST2SMS_API_KEY, 'User-Agent': 'Mozilla/5.0'}
    if settings.FAST2SMS_ROUTE == 'dlt':  # the approved template has one variable: the code
        query = {'route': 'dlt', 'sender_id': settings.FAST2SMS_SENDER_ID, 'message': settings.FAST2SMS_MESSAGE_ID,
                 'variables_values': code, 'numbers': mobile}
        return urllib.request.Request(f'{base}/bulkV2?{urllib.parse.urlencode(query)}', headers=headers)
    if settings.FAST2SMS_ROUTE == 'otp':
        url, body = f'{base}/otp/send', {'mobile': mobile, 'otp_id': settings.FAST2SMS_OTP_ID, 'otp': code,
                                         'otp_length': len(code), 'otp_expiry': settings.OTP_MINUTES}
    else:
        url, body = f'{base}/bulkV2', {'route': 'q', 'message': text, 'numbers': mobile}
    return urllib.request.Request(url, data=json.dumps(body).encode(), method='POST', headers={**headers, 'Content-Type': 'application/json'})


def send_sms_code(mobile, code, text):
    """Send a code through Fast2SMS. Without an API key, print it (development only)."""
    if not settings.SMS_SENDS:
        print(f'\n[SMS to {mobile}] {text}\n', flush=True)
        return
    try:
        with urllib.request.urlopen(_fast2sms_request(mobile, code, text), timeout=15) as r:
            reply = json.load(r)
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors='replace')[:300]
        log.error('Fast2SMS refused the SMS to %s: %s %s', mobile, e.code, detail)
        raise SendError('The text message could not be sent. Check the number, or try again in a minute.')
    except (OSError, ValueError) as e:  # no connection, a timeout, or a reply that is not JSON
        log.error('Fast2SMS could not be reached: %s', e)
        raise SendError('The text message could not be sent right now. Try again in a minute.')
    if not isinstance(reply, dict) or reply.get('return') is not True:
        log.error('Fast2SMS refused the SMS to %s: %s', mobile, str(reply)[:300])
        raise SendError('The text message could not be sent. Check the number, or try again in a minute.')


def send_email(to, subject, body):
    try:
        send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [to], fail_silently=False)
    except Exception as e:  # SMTP errors come in many types
        log.error('Email to %s failed: %s', to, e)
        raise SendError('The email could not be sent right now. Try again in a minute.')


def send_code(channel, destination):
    """Create and send a new code. Returns the code only when it may be shown on screen (development without a real sender)."""
    now = timezone.now()
    recent = OtpCode.objects.filter(channel=channel, destination=destination)
    last = recent.first()
    if last and (now - last.created_at).total_seconds() < settings.OTP_RESEND_SECONDS:
        wait = settings.OTP_RESEND_SECONDS - int((now - last.created_at).total_seconds())
        raise SendError(f'A code was just sent. You can ask for a new one in {wait} seconds.')
    if recent.filter(created_at__gte=now - timedelta(hours=1)).count() >= 5:
        raise SendError('Too many codes were sent to this address in the last hour. Try again later.')

    code = f'{secrets.randbelow(10 ** 6):06d}'
    text = f'{code} is your SkillFit Training verification code. It expires in {settings.OTP_MINUTES} minutes. Do not share it with anyone.'
    if channel == 'email':
        send_email(destination, 'Your SkillFit Training verification code', text)
        real = settings.EMAIL_SENDS
    else:
        send_sms_code(destination, code, text)
        real = settings.SMS_SENDS
    recent.filter(used=False).update(used=True)  # only the newest code works
    OtpCode.objects.create(channel=channel, destination=destination, code_hash=_hash(channel, destination, code),
                           expires_at=now + timedelta(minutes=settings.OTP_MINUTES))
    return code if (settings.OTP_SHOW_ON_SCREEN and not real) else None


def check_code(channel, destination, code):
    """Returns None when the code is right, otherwise the reason it was refused."""
    otp = OtpCode.objects.filter(channel=channel, destination=destination, used=False).first()
    if not otp or otp.expires_at < timezone.now():
        return 'This code has expired. Send a new one.'
    if otp.tries >= settings.OTP_TRIES:
        return 'Too many wrong tries. Send a new code.'
    otp.tries += 1
    good = hmac.compare_digest(otp.code_hash, _hash(channel, destination, str(code or '').strip()))
    otp.used = good
    otp.save(update_fields=['tries', 'used'])
    if good:
        return None
    left = settings.OTP_TRIES - otp.tries
    return f'That code is not right. {left} {"try" if left == 1 else "tries"} left.' if left else 'Too many wrong tries. Send a new code.'


# ---------------------------------------------------------------- Emails

def money(v):
    return f'₹{v:,.2f}'.replace('.00', '')


def welcome_email(user, password, order=None):
    """Login details for a new account, created by a payment or by an administrator."""
    lines = [f'Hello {user.name},', '']
    if order:
        lines += [f'Thank you. We received your payment of {money(order.amount)} (order {order.number}).',
                  'You now have full access to:'] + [f'  • {c.title}' for c in order.courses.all()] + ['']
    else:
        lines += [f'An account was created for you on SkillFit Training as a {user.get_role_display().lower()}.', '']
    lines += ['Your login details', f'  User ID:        {user.user_code}', f'  Email:          {user.email}']
    if user.mobile:
        lines.append(f'  Mobile number:  {user.mobile}')
    lines += [f'  Password:       {password}', '',
              'You can log in with your user ID, email or mobile number.',
              'The first time you log in you will be asked to choose your own password.', '',
              f'Log in: {settings.SITE_URL}/login', '', 'SkillFit Training Academy', 'Learn • Develop • Excel']
    send_email(user.email, 'Welcome to SkillFit Training: your login details', '\n'.join(lines))


def purchase_email(user, order):
    """Confirmation for a student who already had an account."""
    lines = [f'Hello {user.name},', '', f'Thank you. We received your payment of {money(order.amount)} (order {order.number}).',
             'These courses are now open in your account:'] + [f'  • {c.title}' for c in order.courses.all()] + [
             '', f'Log in with your user ID ({user.user_code}), email or mobile number: {settings.SITE_URL}/login', '',
             'SkillFit Training Academy']
    send_email(user.email, f'Payment received: order {order.number}', '\n'.join(lines))


def password_reset_email(user, password):
    lines = [f'Hello {user.name},', '', 'An administrator reset your SkillFit Training password.', '',
             f'  User ID:   {user.user_code}', f'  Password:  {password}', '',
             'You will be asked to choose your own password when you log in.', f'Log in: {settings.SITE_URL}/login', '', 'SkillFit Training Academy']
    send_email(user.email, 'Your SkillFit Training password was reset', '\n'.join(lines))
