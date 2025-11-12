'use strict';
const nodemailer = require('nodemailer');

async function createTransporter() {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_PASS,
    },
  });
}

// simple HTML-escape helper to avoid injection
function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clientReplyHtml({ name, companyName, message }) {
  const escName = escapeHtml(name || 'Customer');
  const escCompany = escapeHtml(companyName || '');
  const escMessage = escapeHtml(message || '');

  return `
  <!doctype html>
  <html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>
      /* basic safe inline styles for many email clients */
      body{font-family:Arial,Helvetica,sans-serif;background:#f4f6f8;padding:20px;margin:0}
      .container{max-width:600px;margin:0 auto;border:1px solid #e6e9ee;border-radius:8px;overflow:hidden;background:#fff}
      .header{background:#0b5fa5;color:#fff;text-align:center;padding:22px}
      .header h2{margin:0;font-size:20px}
      .header p{margin:4px 0 0;font-size:14px;opacity:0.95}
      .content{padding:20px;color:#333}
      .muted{color:#666;font-size:14px}
      .message-box{margin:16px 0;padding:12px;background:#f9fafb;border-left:4px solid #e0e6ea;white-space:pre-wrap;color:#444}
      .footer{padding:16px 20px 28px;color:#333}
    </style>
  </head>
  <body>
    <div class="container" role="article" aria-label="Thank you message">
      <div class="header">
        <h2>Thank You for Your Enquiry</h2>
        <p>${escCompany} Customer Support</p>
      </div>

      <div class="content">
        <p>Dear <strong>${escName}</strong>,</p>

        <p class="muted">Thank you for reaching <strong>${escCompany}</strong>. The message has been received and is under review by the team.</p>

        <p class="muted">Responses are typically provided within <strong>24 business hours</strong>. Relevant information or assistance will be sent promptly.</p>

        <div class="message-box">
          <strong style="display:block;margin-bottom:8px;">Your message:</strong>
          ${escMessage || '<em>(no message provided)</em>'}
        </div>

        <p class="muted">Appreciation for choosing <strong>${escCompany}</strong>. Support and guidance are available as needed.</p>

        <div class="footer">
          <p style="margin:0">Warm regards,<br><strong>${escCompany} Team</strong></p>
        </div>
      </div>
    </div>
  </body>
  </html>
  `;
}

// basic email format check (not exhaustive)
function isValidEmail(email) {
  return typeof email === 'string' && /\S+@\S+\.\S+/.test(email);
}

module.exports = {
  async afterCreate(event) {
    const { result } = event;

    // create transporter
    const transporter = await createTransporter();

    // verify transporter before sending (helps catch auth/network issues early)
    try {
      await transporter.verify();
      strapi.log.info('✅ Mail transporter verified');
    } catch (vErr) {
      strapi.log.error('❌ Mail transporter verification failed:', vErr && vErr.stack ? vErr.stack : vErr);
      // don't proceed if transporter isn't valid
      return;
    }

    // prepare company notification email (styled like your screenshot)
    const companyMail = {
      from: `"Website Contact" <${process.env.GMAIL_USER}>`,
      to: process.env.COMPANY_EMAIL,
      subject: `New Contact Form Submission - ${process.env.SITE_NAME}`,
      html: `
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <style>
          body { font-family: Arial, Helvetica, sans-serif; background-color: #f4f6f8; margin: 0; padding: 20px; }
          .container { max-width: 700px; margin: 0 auto; background: #fff; border: 1px solid #ddd; border-radius: 6px; overflow: hidden; }
          .header { background-color: #004080; color: #fff; padding: 20px; text-align: center; }
          .header h2 { margin: 0; font-size: 20px; }
          .header p { margin: 6px 0 0; font-size: 14px; opacity: 0.9; }
          .content { padding: 20px; color: #333; }
          .details-box { background: #fafafa; border-left: 4px solid #004080; padding: 16px; margin-top: 12px; border-radius: 4px; }
          .details-row { margin: 10px 0; font-size: 15px; color: #222; }
          .label { color: #004080; font-weight: 600; margin-right: 8px; }
          .footer { padding-top: 12px; color: #555; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h2>New Contact Form Submission</h2>
            <p>A client submitted an enquiry</p>
          </div>

          <div class="content">
            <p>Hello Team,</p>
            <p>A new enquiry has been submitted. The details are provided below:</p>

            <div class="details-box" role="region" aria-label="Customer Details">
              <div class="details-row"><span class="label">👤 Name:</span> ${escapeHtml(result.name || 'N/A')}</div>
              <div class="details-row"><span class="label">💬 Subject:</span> ${escapeHtml(result.subject || 'N/A')}</div>
              <div class="details-row"><span class="label">📧 Email:</span> ${escapeHtml(result.email || 'N/A')}</div>
              <div class="details-row"><span class="label">📝 Message:</span><div style="margin-top:6px;padding-left:8px;white-space:pre-wrap;color:#444;">${escapeHtml(result.message || '(no message)').replace(/\n/g, '<br>')}</div></div>
            </div>

            <p class="footer">Please review the enquiry and respond to the client promptly.</p>
          </div>
        </div>
      </body>
      </html>
      `,
      text: `
New Contact Form Submission
---------------------------
Name: ${result.name || 'N/A'}
Subject: ${result.subject || 'N/A'}
Email: ${result.email || 'N/A'}
Message:
${result.message || '(no message provided)'}

Please review and respond promptly.
      `
    };

    // prepare client auto-reply
    const clientMail = {
      from: `"${process.env.SITE_NAME}" <${process.env.GMAIL_USER}>`,
      to: result.email,
      subject: `Thank You for Your Enquiry - ${process.env.SITE_NAME} Support`,
      html: clientReplyHtml({ name: result.name, companyName: process.env.SITE_NAME, message: result.message }),
      text: `Dear ${result.name || 'Customer'},\n\nThank you for reaching ${process.env.SITE_NAME}. Your message has been received and is under review.\n\nResponses are typically provided within 24 business hours.\n\nWarm regards,\n${process.env.SITE_NAME} Team`
    };

    // if client email is missing/invalid, only send company notification and log
    const clientEmailValid = isValidEmail(result.email);
    if (!clientEmailValid) {
      strapi.log.warn(`⚠️ Skipping client auto-reply: invalid or missing email for inquiry id=${result.id} -> "${result.email}"`);
    }

    try {
      // send company email first
      const companyInfo = await transporter.sendMail(companyMail);
      strapi.log.info(`✅ Company notification sent for inquiry id=${result.id}`, {
        messageId: companyInfo && companyInfo.messageId,
        accepted: companyInfo && companyInfo.accepted,
        rejected: companyInfo && companyInfo.rejected,
      });

      // send client email if valid
      if (clientEmailValid) {
        const clientInfo = await transporter.sendMail(clientMail);
        strapi.log.info(`✅ Client auto-reply sent for inquiry id=${result.id}`, {
          to: clientMail.to,
          messageId: clientInfo && clientInfo.messageId,
          accepted: clientInfo && clientInfo.accepted,
          rejected: clientInfo && clientInfo.rejected,
        });
      }

      // optionally mark processed
      await strapi.entityService.update('api::inquiry.inquiry', result.id, {
        data: { status: 'processed' }
      });
    } catch (err) {
      // detailed logging helps diagnose SMTP rejections or other issues
      strapi.log.error('❌ Error sending inquiry emails:', err && err.stack ? err.stack : err);
    }
  }
};
