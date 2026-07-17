import smtplib
from email.message import EmailMessage
import threading
from app.config import settings

def send_email_sync(to_email: str, subject: str, html_content: str, text_content: str) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.email_from
    msg["To"] = to_email
    msg.set_content(text_content)
    msg.add_alternative(html_content, subtype="html")

    host = settings.smtp_host
    port = settings.smtp_port
    user = settings.smtp_user
    password = settings.smtp_password
    secure = settings.smtp_secure

    try:
        if secure:
            server = smtplib.SMTP_SSL(host, port, timeout=10)
        else:
            server = smtplib.SMTP(host, port, timeout=10)
            try:
                server.starttls()
            except Exception:
                # STARTTLS is optional and may fail on local/unencrypted servers like Mailpit
                pass

        if user and password:
            server.login(user, password)

        server.send_message(msg)
        server.quit()
    except Exception as e:
        print(f"[EMAIL ERROR] Failed to send email to {to_email}: {e}")

def send_otp_email_async(email: str, otp: str, context: str = "Verification") -> None:
    subject = f"{otp} is your Ledgerly {context} Code"

    html_content = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{subject}</title>
  <style>
    body {{
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: #F8FAFC;
      color: #1E293B;
      margin: 0;
      padding: 0;
      -webkit-font-smoothing: antialiased;
    }}
    .container {{
      max-width: 580px;
      margin: 40px auto;
      background: #ffffff;
      border-radius: 12px;
      border: 1px solid #E2E8F0;
      overflow: hidden;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
    }}
    .header {{
      background-color: #2563EB;
      padding: 32px;
      text-align: center;
    }}
    .logo {{
      font-size: 24px;
      font-weight: 800;
      color: #ffffff;
      letter-spacing: -0.5px;
      margin: 0;
    }}
    .content {{
      padding: 40px 32px;
      line-height: 1.6;
    }}
    .title {{
      font-size: 20px;
      font-weight: 700;
      color: #0F172A;
      margin-top: 0;
      margin-bottom: 16px;
    }}
    .instructions {{
      color: #475569;
      font-size: 15px;
      margin-bottom: 24px;
    }}
    .otp-container {{
      background-color: #EFF6FF;
      border: 1px dashed #BFDBFE;
      border-radius: 8px;
      padding: 20px;
      text-align: center;
      margin-bottom: 24px;
    }}
    .otp-code {{
      font-size: 32px;
      font-weight: 800;
      color: #2563EB;
      letter-spacing: 6px;
      margin: 0;
      padding-left: 6px;
    }}
    .expiry {{
      font-size: 13px;
      color: #94A3B8;
      text-align: center;
      margin: 0;
    }}
    .footer {{
      background-color: #F8FAFC;
      padding: 24px 32px;
      border-top: 1px solid #E2E8F0;
      text-align: center;
      font-size: 12px;
      color: #64748B;
    }}
    .footer p {{
      margin: 4px 0;
    }}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 class="logo">Ledgerly</h1>
    </div>
    <div class="content">
      <h2 class="title">Verify Your Email Address</h2>
      <p class="instructions">Thank you for choosing Ledgerly. Please use the following one-time password (OTP) to complete your {context.lower()} and access your account.</p>
      <div class="otp-container">
        <h3 class="otp-code">{otp}</h3>
      </div>
      <p class="expiry">This verification code is valid for <strong>10 minutes</strong>. If you did not request this code, please ignore this email.</p>
    </div>
    <div class="footer">
      <p>&copy; 2026 Ledgerly. All rights reserved.</p>
      <p>Ledgerly Billing & Inventory Software</p>
    </div>
  </div>
</body>
</html>
"""
    text_content = f"Your Ledgerly {context.lower()} verification code is: {otp}. This code is valid for 10 minutes."

    # Dispatch in a background thread to keep the HTTP response non-blocking
    thread = threading.Thread(
        target=send_email_sync,
        args=(email, subject, html_content, text_content),
        daemon=True
    )
    thread.start()


def send_low_stock_email_async(
    email: str,
    company_name: str,
    product_name: str,
    sku: str,
    current_stock: float,
    reorder_level: int
) -> None:
    subject = f"⚠️ Low Stock Alert: {product_name} ({sku}) is below reorder level"

    html_content = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{subject}</title>
  <style>
    body {{
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: #F8FAFC;
      color: #1E293B;
      margin: 0;
      padding: 0;
      -webkit-font-smoothing: antialiased;
    }}
    .container {{
      max-width: 580px;
      margin: 40px auto;
      background: #ffffff;
      border-radius: 12px;
      border: 1px solid #E2E8F0;
      overflow: hidden;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
    }}
    .header {{
      background-color: #EF4444;
      padding: 32px;
      text-align: center;
    }}
    .logo {{
      font-size: 24px;
      font-weight: 800;
      color: #ffffff;
      letter-spacing: -0.5px;
      margin: 0;
    }}
    .content {{
      padding: 40px 32px;
      line-height: 1.6;
    }}
    .title {{
      font-size: 20px;
      font-weight: 700;
      color: #0F172A;
      margin-top: 0;
      margin-bottom: 16px;
    }}
    .instructions {{
      color: #475569;
      font-size: 15px;
      margin-bottom: 24px;
    }}
    .details-table {{
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 24px;
    }}
    .details-table th, .details-table td {{
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid #E2E8F0;
    }}
    .details-table th {{
      background-color: #F8FAFC;
      color: #475569;
      font-weight: 600;
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }}
    .details-table td {{
      color: #1E293B;
      font-size: 14px;
    }}
    .badge {{
      display: inline-block;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 600;
      background-color: #FEF2F2;
      color: #EF4444;
    }}
    .footer {{
      background-color: #F8FAFC;
      padding: 24px 32px;
      border-top: 1px solid #E2E8F0;
      text-align: center;
      font-size: 12px;
      color: #64748B;
    }}
    .footer p {{
      margin: 4px 0;
    }}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 class="logo">Ledgerly Alerts</h1>
    </div>
    <div class="content">
      <h2 class="title" style="color: #EF4444;">Low Stock Warning</h2>
      <p class="instructions">This is to inform you that the inventory level for <strong>{product_name}</strong> in company <strong>{company_name}</strong> has fallen below its configured reorder level. Please replenish stock soon.</p>
      <table class="details-table">
        <thead>
          <tr>
            <th>Item Details</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Product Name</strong></td>
            <td>{product_name}</td>
          </tr>
          <tr>
            <td><strong>SKU</strong></td>
            <td><code>{sku}</code></td>
          </tr>
          <tr>
            <td><strong>Current Stock</strong></td>
            <td><span class="badge">{current_stock}</span></td>
          </tr>
          <tr>
            <td><strong>Reorder Level</strong></td>
            <td>{reorder_level}</td>
          </tr>
        </tbody>
      </table>
      <p class="expiry" style="text-align: center;">You are receiving this because you are an Administrator for {company_name}.</p>
    </div>
    <div class="footer">
      <p>&copy; 2026 Ledgerly. All rights reserved.</p>
      <p>Ledgerly Billing & Inventory Software</p>
    </div>
  </div>
</body>
</html>
"""
    text_content = f"Low Stock Warning: The product '{product_name}' (SKU: {sku}) in '{company_name}' has fallen to {current_stock} units, which is below the reorder level of {reorder_level} units. Please replenish stock soon."

    # Dispatch in a background thread to keep the HTTP response non-blocking
    thread = threading.Thread(
        target=send_email_sync,
        args=(email, subject, html_content, text_content),
        daemon=True
    )
    thread.start()

