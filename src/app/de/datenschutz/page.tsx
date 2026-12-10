import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/LegalShell";

export const metadata: Metadata = {
  title: "Datenschutzerklärung (DSGVO) — FareTarget",
  description:
    "Informationen zur Verarbeitung personenbezogener Daten, Cookies, Währungsauswahl (ft_curr), Google AdSense und deinen Rechten nach DSGVO auf FareTarget.",
  alternates: {
    canonical: "/de/datenschutz",
  },
};

export default function GermanDatenschutzPage() {
  return (
    <LegalShell title="Datenschutzerklärung (DSGVO)" lang="de">
      <p style={{ color: "#64748B", fontSize: "0.86rem" }}>Stand: Dezember 2026</p>

      <p>
        Der Schutz deiner persönlichen Daten ist uns bei{" "}
        <strong>FareTarget (https://faretarget.com)</strong> ein zentrales Anliegen. Unsere
        Flugpreissuche sowie alle Strecken-Guides und Blog-Beiträge stehen dir{" "}
        <strong>ohne Registrierung</strong> zur Verfügung. Nachfolgend informieren wir gemäß
        Datenschutz-Grundverordnung (DSGVO) über Art, Umfang und Zwecke der Datenverarbeitung.
      </p>

      <h2>1. Verantwortlicher & Kontakt</h2>
      <p>
        <strong>FareTarget</strong> (faretarget.com)
        <br />
        E-Mail für Datenschutz- und Support-Anfragen:{" "}
        <a href="mailto:support@faretarget.com" style={{ color: "#0284C7", fontWeight: 700 }}>
          support@faretarget.com
        </a>
      </p>

      <h2>2. Verarbeitete Daten bei Nutzung der Flugsuche</h2>
      <ul>
        <li>
          <strong>Suchparameter & geteilte Deal-Links (anonymisiert):</strong> Abflug- und
          Zielflughäfen, Reisedaten, Passagierzahl, Stopp-Filter, gewählte Währung (THB, EUR, CHF,
          USD) sowie anonyme Deal-Codes (<code>/d/...</code>). Es werden keine Klarnamen,
          Kreditkartendaten oder Buchungscodes (PNR) gespeichert.
        </li>
        <li>
          <strong>Technische Komfort-Speicherung (Cookies & Local Storage):</strong> Zur Bewahrung
          deiner manuell gewählten Währung setzen wir <code>ft_curr</code> (Cookie &amp;{" "}
          <code>localStorage</code>, Laufzeit bis zu 1 Jahr) ein. Ohne gesetztes Währungs-Cookie
          wird das Landeskürzel aus dem Cloudflare-Header (<code>CF-IPCountry</code>, z. B. DE/AT →
          EUR, CH → CHF) rein flüchtig für die Standardanzeige herangezogen. Zusätzlich werden
          anonyme Sitzungs- und Missbrauchsschutz-IDs (<code>ft_sid</code>, <code>ft_vid</code>)
          genutzt.
        </li>
        <li>
          <strong>Sicherheits- & Edge-Telemetrie:</strong> Zur Abwehr von Bots und übermäßigen
          Anfragen (Rate Limiting) wird ein einseitig gesalzener SHA-256-Hash der IP-Adresse sowie
          eine grobe Länder-/Gerätekategorie verarbeitet; eine Speicherung der Klartext-IP in
          Analysedatenbanken findet nicht statt.
        </li>
      </ul>

      <h2>3. E-Mail-Benachrichtigungen (Newsletter &amp; Preisalarme)</h2>
      <p>
        Wenn Sie unseren Flugpreis-Alarm abonnieren (<code>/api/subscribe</code>), speichern wir Ihre
        E-Mail-Adresse, Ihre bevorzugte Reiseregion sowie die Herkunftsquelle (UTM) sicher in unserer Datenbank
        (Supabase), um Ihnen passende Flugangebote zuzusenden (Rechtsgrundlage Art. 6 Abs. 1 lit. a DSGVO). Eine
        Weitergabe an Dritte erfolgt nicht. Gemäß DSGVO (GDPR) haben Sie jederzeit das Recht auf Auskunft,
        Berichtigung oder Löschung Ihrer Daten. Zur Abmeldung oder Datenlöschung senden Sie bitte eine E-Mail an{" "}
        <a href="mailto:support@faretarget.com" style={{ color: "#0284C7", fontWeight: 600 }}>
          support@faretarget.com
        </a>
        .
      </p>

      <h2>4. Cookies &amp; Einstellungen, Werbung (Google AdSense) &amp; Partner-Weiterleitungen</h2>
      <ul>
        <li>
          <strong>Cookies &amp; Einstellungen:</strong> Wir verwenden Cookies und <code>localStorage</code>, um Ihre
          Sprach- und Währungseinstellungen zu speichern, sowie Google Analytics 4, Google Tag Manager und Google
          AdSense (Publisher-ID <code>ca-pub-3069465509378207</code>) zur Analyse und Werbeanzeige. Du kannst
          personalisierte Werbung jederzeit unter{" "}
          <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">
            Google Ads Settings
          </a>{" "}
          deaktivieren.
        </li>
        <li>
          <strong>Weiterleitung zu Buchungspartnern (Affiliate-Links):</strong> Beim Klick auf einen
          Flugpreis oder ein Reise-Extra über <code>/go/...</code> (z. B. zu Aviasales / Travelpayouts, Kiwi.com,
          Google Flights, Skyscanner, Klook, Airalo, EKTA oder 12Go) gelten ab dem Verlassen unserer Website die
          Datenschutzbestimmungen des jeweiligen Anbieters.
        </li>
      </ul>

      <h2>5. Deine Rechte nach DSGVO</h2>
      <p>
        Dir stehen nach der DSGVO grundsätzlich die Rechte auf Auskunft (Art. 15), Berichtigung
        (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18),
        Datenübertragbarkeit (Art. 20) sowie Widerspruch (Art. 21) und Widerruf erteilter
        Einwilligungen zu. Bitte wende dich hierzu jederzeit formlos an{" "}
        <a href="mailto:support@faretarget.com" style={{ color: "#0284C7", fontWeight: 700 }}>
          support@faretarget.com
        </a>
        . Darüber hinaus hast du das Recht auf Beschwerde bei einer zuständigen
        Datenschutz-Aufsichtsbehörde. Rechtliche Anbieterangaben findest du im{" "}
        <Link href="/de/impressum" style={{ color: "#0284C7", fontWeight: 600 }}>
          Impressum
        </Link>
        .
      </p>
    </LegalShell>
  );
}
