/** MSG91 OTP flow API. In non-production without keys the OTP is logged for development. */
export async function sendSms(mobile: string, code: string) {
  if (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
    const r = await fetch('https://control.msg91.com/api/v5/otp', { method: 'POST', headers: { authkey: process.env.MSG91_AUTH_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ template_id: process.env.MSG91_TEMPLATE_ID, mobile: mobile.replace('+', ''), otp: code }) });
    if (!r.ok) throw new Error('SMS failed');
  } else if (process.env.NODE_ENV !== 'production') console.log(`[DEV OTP] ${mobile}: ${code}`);
  else throw new Error('SMS provider not configured');
}
