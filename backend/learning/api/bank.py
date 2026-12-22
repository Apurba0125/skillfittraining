"""Addresses the bank calls: the return address after paying, and the webhook. Neither trusts what it is sent:
both ask the bank for the order's status, server to server, before anything changes."""
import base64
import binascii
import hmac
import json
import logging

from django.conf import settings
from django.http import Http404, HttpResponseRedirect, JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods, require_POST

from .. import payments
from ..models import Order

log = logging.getLogger(__name__)


def _order_id(data):
    return str(data.get('order_id') or data.get('orderId') or '').strip()[:21]


@csrf_exempt
@require_http_methods(['GET', 'POST'])
def payment_return(request):
    number = _order_id(request.POST) or _order_id(request.GET)
    o = Order.objects.filter(number=number).first() if number else None
    if not o:
        return HttpResponseRedirect(f'{settings.SITE_URL}/checkout/done')
    if o.gateway == 'test' and settings.PAYMENT_GATEWAY == 'test' and o.status in (Order.Status.CREATED, Order.Status.PENDING):
        # The local test page says what happened, as the bank would
        good = request.POST.get('test_result') == 'success'
        o.raw = {'order_id': o.number, 'amount': f'{o.amount:.2f}', 'status': 'CHARGED' if good else 'AUTHORIZATION_FAILED',
                 'txn_id': f'TEST-{o.number}-1', 'payment_method': 'TEST', 'date_created': timezone.now().isoformat()}
        o.save(update_fields=['raw'])
    try:
        payments.refresh(o)
    except payments.PaymentError:
        pass  # the result page asks the bank again
    return HttpResponseRedirect(f'{settings.SITE_URL}/checkout/done?order={o.number}')


def _webhook_allowed(request):
    if not settings.HDFC_WEBHOOK_USER:
        return True
    try:
        kind, _, token = request.headers.get('Authorization', '').partition(' ')
        user, _, password = base64.b64decode(token).decode().partition(':')
    except (binascii.Error, UnicodeDecodeError):
        return False
    return kind.lower() == 'basic' and hmac.compare_digest(user, settings.HDFC_WEBHOOK_USER) and hmac.compare_digest(password, settings.HDFC_WEBHOOK_PASSWORD)


@csrf_exempt
@require_POST
def payment_webhook(request):
    if not _webhook_allowed(request):
        return JsonResponse({'error': 'not allowed'}, status=401)
    try:
        body = json.loads(request.body or b'{}')
    except ValueError:
        return JsonResponse({'error': 'not json'}, status=400)
    content = body.get('content') if isinstance(body.get('content'), dict) else {}
    order = content.get('order') if isinstance(content.get('order'), dict) else {}
    number = _order_id(order) or _order_id(body)
    o = Order.objects.filter(number=number).first() if number else None
    if o:
        try:
            payments.refresh(o)
        except payments.PaymentError:
            return JsonResponse({'error': 'bank not reachable'}, status=503)  # the bank sends it again later
    return JsonResponse({'ok': True})


def test_payment_page(request, number):
    """Stands in for the bank's payment page on a development machine without HDFC keys."""
    if settings.PAYMENT_GATEWAY != 'test':
        raise Http404
    o = Order.objects.filter(number=number, gateway='test').first()
    if not o:
        raise Http404
    return render(request, 'payments/test.html', {'order': o, 'courses': o.courses.all(), 'done': o.status not in (Order.Status.CREATED, Order.Status.PENDING)})
