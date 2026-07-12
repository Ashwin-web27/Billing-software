"""
HTML email templates.

Uses Python ``string.Template`` for simple placeholder substitution.
Templates are kept as plain strings to avoid external template-engine
dependencies.
"""

from string import Template


# --------------------------------------------------------------------------
# Base layout wrapper
# --------------------------------------------------------------------------

_BASE_LAYOUT = Template("""\
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{margin:0;padding:0;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;background:#f4f5f7;color:#333}
.container{max-width:600px;margin:30px auto;background:#fff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.08);overflow:hidden}
.header{background:linear-gradient(135deg,#1e3a5f,#2d6a9f);padding:24px 30px;color:#fff}
.header h1{margin:0;font-size:22px}
.body{padding:30px}
.body p{line-height:1.7;margin:0 0 14px}
.footer{padding:16px 30px;background:#f9fafb;font-size:12px;color:#888;text-align:center;border-top:1px solid #eee}
.btn{display:inline-block;padding:12px 28px;background:#2d6a9f;color:#fff;text-decoration:none;border-radius:6px;font-weight:600;margin:16px 0}
table.details{width:100%;border-collapse:collapse;margin:16px 0}
table.details td{padding:8px 12px;border-bottom:1px solid #eee}
table.details td:first-child{font-weight:600;color:#555;width:40%}
</style>
</head>
<body>
<div class="container">
  <div class="header"><h1>$header_title</h1></div>
  <div class="body">$body_content</div>
  <div class="footer">$footer_text</div>
</div>
</body>
</html>
""")

_DEFAULT_FOOTER = "This is an automated message from Billing & Inventory Software. Please do not reply."


def _render(header: str, body: str, footer: str = _DEFAULT_FOOTER) -> str:
    return _BASE_LAYOUT.substitute(
        header_title=header,
        body_content=body,
        footer_text=footer,
    )


# --------------------------------------------------------------------------
# Invoice Email
# --------------------------------------------------------------------------

def invoice_email(
    customer_name: str,
    invoice_number: str,
    total_amount: str,
    due_date: str,
    company_name: str,
) -> tuple[str, str]:
    """Return (subject, html_body) for an invoice email."""
    subject = f"Invoice {invoice_number} from {company_name}"
    body = f"""\
<p>Dear {customer_name},</p>
<p>Please find your invoice details below:</p>
<table class="details">
  <tr><td>Invoice No.</td><td>{invoice_number}</td></tr>
  <tr><td>Total Amount</td><td>₹{total_amount}</td></tr>
  <tr><td>Due Date</td><td>{due_date}</td></tr>
</table>
<p>Please arrange payment at your earliest convenience.</p>
<p>Regards,<br>{company_name}</p>
"""
    return subject, _render(f"Invoice {invoice_number}", body)


# --------------------------------------------------------------------------
# Quotation Email
# --------------------------------------------------------------------------

def quotation_email(
    customer_name: str,
    quotation_number: str,
    total_amount: str,
    valid_until: str,
    company_name: str,
) -> tuple[str, str]:
    """Return (subject, html_body) for a quotation email."""
    subject = f"Quotation {quotation_number} from {company_name}"
    body = f"""\
<p>Dear {customer_name},</p>
<p>Thank you for your interest. Here is your quotation:</p>
<table class="details">
  <tr><td>Quotation No.</td><td>{quotation_number}</td></tr>
  <tr><td>Total Amount</td><td>₹{total_amount}</td></tr>
  <tr><td>Valid Until</td><td>{valid_until}</td></tr>
</table>
<p>Please let us know if you would like to proceed.</p>
<p>Regards,<br>{company_name}</p>
"""
    return subject, _render(f"Quotation {quotation_number}", body)


# --------------------------------------------------------------------------
# Payment Receipt Email
# --------------------------------------------------------------------------

def payment_receipt_email(
    customer_name: str,
    invoice_number: str,
    amount_paid: str,
    payment_date: str,
    payment_method: str,
    company_name: str,
) -> tuple[str, str]:
    """Return (subject, html_body) for a payment receipt email."""
    subject = f"Payment Receipt — {invoice_number}"
    body = f"""\
<p>Dear {customer_name},</p>
<p>We have received your payment. Details below:</p>
<table class="details">
  <tr><td>Invoice No.</td><td>{invoice_number}</td></tr>
  <tr><td>Amount Paid</td><td>₹{amount_paid}</td></tr>
  <tr><td>Date</td><td>{payment_date}</td></tr>
  <tr><td>Method</td><td>{payment_method}</td></tr>
</table>
<p>Thank you for your payment.</p>
<p>Regards,<br>{company_name}</p>
"""
    return subject, _render("Payment Receipt", body)


# --------------------------------------------------------------------------
# Password Reset Email
# --------------------------------------------------------------------------

def password_reset_email(
    user_name: str,
    reset_link: str,
) -> tuple[str, str]:
    """Return (subject, html_body) for a password reset email."""
    subject = "Password Reset Request"
    body = f"""\
<p>Hello {user_name},</p>
<p>We received a request to reset your password. Click the button below to proceed:</p>
<p style="text-align:center"><a class="btn" href="{reset_link}">Reset Password</a></p>
<p>If you did not request this, please ignore this email. The link expires in 30 minutes.</p>
"""
    return subject, _render("Password Reset", body)


# --------------------------------------------------------------------------
# Welcome Email
# --------------------------------------------------------------------------

def welcome_email(
    user_name: str,
    company_name: str,
    login_url: str,
) -> tuple[str, str]:
    """Return (subject, html_body) for a welcome / onboarding email."""
    subject = f"Welcome to {company_name}!"
    body = f"""\
<p>Hello {user_name},</p>
<p>Your account has been created on the {company_name} Billing & Inventory platform.</p>
<p style="text-align:center"><a class="btn" href="{login_url}">Log In Now</a></p>
<p>If you have any questions, please contact your administrator.</p>
"""
    return subject, _render(f"Welcome to {company_name}", body)
