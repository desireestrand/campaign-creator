import "server-only";

export async function sendAdminVerificationEmail(
  recipient: string,
  verificationUrl: string,
) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error("Resend email is not configured");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [recipient],
      subject: "Verifiera din admin-e-post för Flöda",
      text: `Verifiera att du äger e-postadressen för att slutföra admin-konfigurationen: ${verificationUrl}\n\nLänken går ut om 30 minuter och kan bara användas en gång.`,
      html: `<p>Verifiera att du äger e-postadressen för att slutföra admin-konfigurationen av Flöda.</p><p><a href="${verificationUrl}">Verifiera e-postadress</a></p><p>Länken går ut om 30 minuter och kan bara användas en gång.</p>`,
    }),
  });

  if (!response.ok) {
    throw new Error(`Resend email request failed (${response.status})`);
  }
}
