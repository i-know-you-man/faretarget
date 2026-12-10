import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/LegalShell";

export const metadata: Metadata = {
  title: "Impressum — FareTarget",
  description:
    "Rechtliche Angaben und Kontaktinformationen zu FareTarget (faretarget.com) — support@faretarget.com.",
  alternates: {
    canonical: "/de/impressum",
  },
};

export default function GermanImpressumPage() {
  return (
    <LegalShell title="Impressum" lang="de">
      <h2>Angaben gemäß Informationspflicht & Kontakt</h2>
      <p>
        <strong>Marke / Diensteanbieter:</strong> FareTarget (
        <a href="https://faretarget.com" style={{ color: "#0284C7", fontWeight: 600 }}>
          faretarget.com
        </a>
        )
      </p>
      <p>
        <strong>Offizielle Support-E-Mail:</strong>{" "}
        <a
          href="mailto:support@faretarget.com"
          style={{ color: "#0284C7", fontWeight: 700, textDecoration: "none" }}
        >
          support@faretarget.com
        </a>
      </p>
      <p>
        <strong>Website:</strong>{" "}
        <Link href="/de" style={{ color: "#0284C7", fontWeight: 600 }}>
          https://faretarget.com/de
        </Link>
      </p>

      <h2>Art des Angebots (Unabhängige Flug-Metasuche)</h2>
      <p>
        <strong>FareTarget</strong> ist eine kostenlose Multi-Airport-Flugpreis-Metasuchmaschine und
        Informationsplattform für Flugstrecken und Reisevorbereitung. FareTarget tritt nicht als
        Reiseveranstalter, Luftfahrtunternehmen oder Ticketverkäufer auf und wickelt keine eigenen
        Zahlungen oder Buchungen ab.
      </p>
      <p>
        Beim Klicken auf ein Flugangebot erfolgt die Weiterleitung an externe Buchungspartner
        (z. B. Aviasales / Travelpayouts, Google Flights, Skyscanner oder Klook). Vertrags-,
        Buchungs-, Stornierungs- oder Erstattungsanfragen richten sich ausschließlich an das
        jeweilige ausführende Buchungsportal oder die gebuchte Airline.
      </p>

      <h2>Preise &amp; Währungen</h2>
      <p>
        FareTarget ist eine Flugpreis-Vergleichsplattform und kein Reiseveranstalter oder Ticketverkäufer. Die in{" "}
        <code>EUR</code>, <code>CHF</code>, <code>USD</code> oder <code>THB</code> angezeigten Preise stammen von
        unseren Partnern. Maßgeblich für die Buchung sind stets der Endpreis und der Wechselkurs auf der Website
        der jeweiligen Airline oder Buchungsplattform.
      </p>

      <h2>Hinweis zu Affiliate-Links (Werbung)</h2>
      <p>
        Die Nutzung der Flugsuche auf FareTarget ist kostenlos. FareTarget nimmt an Partnerprogrammen (u. a.{" "}
        <strong>Travelpayouts, Aviasales, Kiwi.com, Klook, Airalo, EKTA und 12Go</strong>) teil. Wenn Sie über
        unsere Links eine Buchung abschließen, erhalten wir ggf. eine kleine Provision – für Sie entstehen dadurch
        keinerlei Mehrkosten. Weitere Details findest du in unserer{" "}
        <Link href="/affiliate-disclosure" style={{ color: "#0284C7", fontWeight: 600 }}>
          Affiliate-Offenlegung
        </Link>{" "}
        sowie in den{" "}
        <Link href="/de/datenschutz" style={{ color: "#0284C7", fontWeight: 600 }}>
          Datenschutzhinweisen (DSGVO)
        </Link>
        .
      </p>

      <h2>Haftung für Inhalte & externe Links</h2>
      <p>
        Flugpreise, Verfügbarkeiten sowie Einreisebestimmungen (z. B. Thailand Digital Arrival Card /
        TDAC) werden regelmäßig automatisiert und redaktionell gepflegt. Da Airline-Tarife und
        behördliche Vorschriften kurzfristig ändern können, übernehmen wir keine Gewähr für
        lückenlose Aktualität im Einzelfall. Für Inhalte verlinkter externer Websites sind stets die
        jeweiligen Betreiber verantwortlich. Hinweise auf fehlerhafte Angaben nehmen wir jederzeit
        unter{" "}
        <a href="mailto:support@faretarget.com" style={{ color: "#0284C7", fontWeight: 600 }}>
          support@faretarget.com
        </a>{" "}
        entgegen.
      </p>
    </LegalShell>
  );
}
