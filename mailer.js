const nodemailer = require('nodemailer');

async function sendOrderConfirmation(userEmail, orderId, total, items) {
  try {
    // Generate test SMTP service account from ethereal.email
    const testAccount = await nodemailer.createTestAccount();
    const transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });

    const itemsList = items.map(i => `Product #${i.product_id} x ${i.quantity} @ $${i.price}`).join('\n');
    const info = await transporter.sendMail({
      from: '"e-Grocery" <no-reply@grocery.com>',
      to: userEmail,
      subject: `Order Confirmation #${orderId}`,
      text: `Thank you for your order!\nOrder ID: ${orderId}\nTotal: $${total}\nItems:\n${itemsList}\n\nWe will notify you when it ships.`,
    });

    console.log('Email preview URL:', nodemailer.getTestMessageUrl(info));
  } catch (error) {
    console.error('Email error:', error);
  }
}

module.exports = { sendOrderConfirmation };