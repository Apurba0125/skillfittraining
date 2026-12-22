"""Course payments through HDFC Bank SmartGateway.

The flow:
1. checkout creates an Order and asks the bank for a payment page (start)
2. the student pays on the bank's page and is sent back to /api/payments/return
3. we never trust what arrives there: we ask the bank for the order's status, server to server (refresh)
4. when the bank says CHARGED for the right amount, the account is created if needed, the courses open and the email goes out (fulfil)

Without HDFC keys (development only) a local test page stands in for the bank.
"""
import base64
import json
import logging
import urllib.error
import urllib.request
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from . import messaging, services
from .models import Order, User

log = logging.getLogger(__name__)

PAID = {'CHARGED'}
FAILED = {'AUTHENTICATION_FAILED', 'AUTHORIZATION_FAILED', 'JUSPAY_DECLINED', 'DECLINED', 'FAILED', 'AUTO_REFUNDED', 'VOID', 'CAPTURE_FAILED'}


class PaymentError(Exception):
    pass


# ---------------------------------------------------------------- HDFC SmartGateway

def _headers(order):
    key = base64.b64encode(f'{settings.HDFC_API_KEY}:'.encode()).decode()
    return {'Authorization': f'Basic {key}', 'x-merchantid': settings.HDFC_MERCHANT_ID, 'x-customerid': customer_id(order),
            'x-resellerid': settings.HDFC_RESELLER_ID, 'version': '2023-06-30', 'Content-Type': 'application/json', 'Accept': 'application/json'}


def _call(method, path, order, body=None):
    req = urllib.request.Request(settings.HDFC_BASE_URL + path, method=method, headers=_headers(order),
                                 data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        log.error('HDFC %s %s failed: %s %s', method, path, e.code, e.read().decode(errors='replace')[:500])
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as e:
        log.error('HDFC %s %s could not be reached: %s', method, path, e)
    raise PaymentError('The bank could not be reached. Please try again in a minute.')


def customer_id(order):
    return order.user.user_code if order.user_id else 'guest-' + order.number.lower()


def start(order):
    """Returns the address of the page where the student pays."""
    if settings.PAYMENT_GATEWAY == 'off':
        raise PaymentError('Payments are not set up yet. Please contact us.')
    if settings.PAYMENT_GATEWAY == 'test':
        url = f'{settings.SITE_URL}/api/payments/test/{order.number}'
    else:
        first, _, last = order.name.partition(' ')
        r = _call('POST', '/session', order, {
            'order_id': order.number, 'amount': f'{order.amount:.2f}', 'currency': 'INR',
            'customer_id': customer_id(order), 'customer_email': order.email, 'customer_phone': order.mobile,
            'first_name': first[:255], 'last_name': last[:255], 'description': f'SkillFit Training courses ({order.courses.count()})',
            'payment_page_client_id': settings.HDFC_CLIENT_ID, 'action': 'paymentPage',
            'return_url': f'{settings.SITE_URL}/api/payments/return',
        })
        url = ((r.get('payment_links') or {}).get('web') or '').strip()
        if not url.startswith('https://'):
            log.error('HDFC session for %s had no payment link: %s', order.number, r)
            raise PaymentError('The bank did not open a payment page. Please try again.')
    order.gateway, order.status, order.payment_url = settings.PAYMENT_GATEWAY, Order.Status.PENDING, url
    order.save(update_fields=['gateway', 'status', 'payment_url'])
    return url


def bank_status(order):
    """Ask the bank what happened to this order."""
    if order.gateway == 'test':
        return order.raw or {'status': 'NEW'}
    return _call('GET', f'/orders/{order.number}', order)


def refresh(order):
    """Bring the order up to date with the bank, and open the courses once it is paid. Safe to call any number of times."""
    if order.gateway not in ('hdfc', 'test') or order.status in (Order.Status.PAID, Order.Status.REVIEW):
        return order
    r = bank_status(order)
    status = str(r.get('status') or '').upper()
    try:
        amount = Decimal(str(r.get('amount'))) if r.get('amount') is not None else None
    except InvalidOperation:
        amount = None
    with transaction.atomic():
        o = Order.objects.select_for_update().get(pk=order.pk)
        if o.status in (Order.Status.PAID, Order.Status.REVIEW):
            return o
        o.bank_status, o.raw = status[:40], r
        o.txn_id = str(r.get('txn_id') or o.txn_id)[:80]
        o.payment_method = str(r.get('payment_method') or r.get('payment_method_type') or o.payment_method)[:40]
        if status in PAID:
            if str(r.get('order_id', o.number)) != o.number or amount is None or amount != o.amount:
                o.status = Order.Status.REVIEW  # paid, but not what we asked for: a person must look
                services.notify(services.admins(), f'Order {o.number} was paid but the amount or order did not match. Check it before opening the courses.',
                                f'/admin/payments?order={o.number}')
            else:
                o.status, o.paid_at = Order.Status.PAID, o.paid_at or timezone.now()
        elif status in FAILED:
            o.status = Order.Status.FAILED
        else:
            o.status = Order.Status.PENDING
        o.save()
    if o.status == Order.Status.PAID:
        fulfil(o)
    return o


# ---------------------------------------------------------------- After payment

def fulfil(order):
    """Create the account if needed, open the courses and email the student. Runs once per order."""
    with transaction.atomic():
        o = Order.objects.select_for_update().get(pk=order.pk)
        if o.fulfilled_at or o.status != Order.Status.PAID:
            return o
        user = o.user or User.objects.filter(email=o.email).first() or User.objects.filter(mobile=o.mobile).first()
        made = False
        if not user:
            user = User.objects.create_user(email=o.email, password=settings.DEFAULT_STUDENT_PASSWORD, name=o.name,
                                            mobile=o.mobile, must_change_password=True)
            made = True
        for c in o.courses.all():
            e, new = services.enrol(user, c)
            if new or not e.order_id:
                e.order = o
                e.save(update_fields=['order'])
        o.user, o.fulfilled_at, o.account_created = user, timezone.now(), made
        o.save(update_fields=['user', 'fulfilled_at', 'account_created'])
        if made:  # earlier tries before the account existed (such as a failed payment) now show in their purchases
            Order.objects.filter(user=None, email=o.email).update(user=user)
        services.notify(services.admins(), f'{o.name} paid {messaging.money(o.amount)} for {o.courses.count()} course(s).', f'/admin/payments?order={o.number}')
    send_receipt(o)
    return o


def send_receipt(order):
    """Email the login details (new account) or the purchase confirmation. Returns True when sent."""
    user = order.user
    try:
        if order.account_created and user.must_change_password:
            messaging.welcome_email(user, settings.DEFAULT_STUDENT_PASSWORD, order)
        else:
            messaging.purchase_email(user, order)
    except messaging.SendError:
        services.notify(services.admins(), f'The email for order {order.number} could not be sent. Open the order and use “Send the email again”.',
                        f'/admin/payments?order={order.number}')
        return False
    order.email_sent_at = timezone.now()
    order.save(update_fields=['email_sent_at'])
    return True
