import nodemailer from "nodemailer";
export async function sendEmail(to: string, text: string) {
  const { EMAIL: user, PASS: pass } = process.env;
  if (!user || !pass) throw Error();
  const transport = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
    connectionTimeout: 5000,
    socketTimeout: 8000,
  });
  await transport.sendMail({
    from: user,
    to,
    subject: "Revibe",
    text,
    html:
      '<div style="padding:32px;background:#F6F5ED;color:#163934;font:18px Georgia"><h1>Revibe</h1>' +
      text +
      "</div>",
  });
}
