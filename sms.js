const twilio = require('twilio');

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhone = process.env.TWILIO_PHONE_NUMBER;

function sendSMS(to, body) {
  if (!accountSid || !authToken || !twilioPhone) {
    console.log(`[SMS MOCK] To: ${to} - ${body}`);
    return;
  }
  const client = twilio(accountSid, authToken);
  client.messages.create({ body, from: twilioPhone, to })
    .then(message => console.log('SMS sent:', message.sid))
    .catch(err => console.error('SMS error:', err));
}

module.exports = { sendSMS };