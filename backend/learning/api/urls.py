from django.urls import path

from . import bank
from . import manage as m
from . import views as v

urlpatterns = [
    path('state', v.state),
    path('auth/login', v.login_view),
    path('auth/demo', v.demo_login),
    path('auth/logout', v.logout_view),
    path('auth/password', v.set_password),
    path('auth/otp/send', v.otp_send),
    path('auth/otp/verify', v.otp_verify),
    path('auth/register', v.register),
    path('auth/register/reset', v.register_reset),
    path('me', v.profile),
    path('inbox/read', v.read_inbox),
    path('contact', v.contact),
    path('certificates/<str:cert>', v.verify),

    path('cart/<slug:slug>/add', v.cart_add),
    path('cart/<slug:slug>/remove', v.cart_remove),
    path('checkout', v.checkout),
    path('orders/<str:number>', v.order_status),
    path('payments/return', bank.payment_return),
    path('payments/webhook', bank.payment_webhook),
    path('payments/test/<str:number>', bank.test_payment_page),

    path('courses/<slug:slug>/enrol', v.enrol),
    path('courses/<slug:slug>/save', v.toggle_saved),
    path('courses/<slug:slug>/progress', v.lesson_progress),
    path('courses/<slug:slug>/doubts', v.ask_doubt),
    path('courses/<slug:slug>/review', v.review),
    path('live/<int:pk>/remind', v.toggle_reminder),
    path('tests/<int:pk>/start', v.start_test),
    path('tests/<int:pk>/submit', v.submit_test),

    path('uploads', v.upload),
    path('courses', v.save_course),
    path('courses/<slug:slug>', v.save_course),
    path('courses/<slug:slug>/delete', v.delete_course),
    path('tests', v.save_test),
    path('tests/<int:pk>', v.save_test),
    path('tests/<int:pk>/delete', v.delete_test),
    path('doubts/<int:pk>/answer', v.answer_doubt),
    path('live', v.add_live),
    path('live/<int:pk>/cancel', v.cancel_live),

    # The website's admin pages
    path('admin/departments', m.department_add),
    path('admin/departments/<slug:slug>', m.department_save),
    path('admin/departments/<slug:slug>/delete', m.department_delete),
    path('admin/courses/<slug:slug>/status', m.course_status),
    path('admin/courses/<slug:slug>/price', m.course_price),
    path('admin/tests/<int:pk>/publish', m.test_publish),
    path('admin/attempts/<int:pk>/delete', m.attempt_delete),
    path('admin/reviews/<int:pk>/delete', m.review_delete),
    path('admin/enrolments', m.enrolment_add),
    path('admin/enrolments/<int:pk>/delete', m.enrolment_delete),
    path('admin/orders/<str:number>/check', m.order_check),
    path('admin/orders/<str:number>/resend', m.order_resend),
    path('admin/orders/<str:number>/open', m.order_open),
    path('admin/users', m.user_add),
    path('admin/users/<int:pk>', m.user_save),
    path('admin/users/<int:pk>/active', m.user_active),
    path('admin/users/<int:pk>/reset-password', m.user_reset_password),
    path('admin/messages/<int:pk>/done', m.message_done),
]
