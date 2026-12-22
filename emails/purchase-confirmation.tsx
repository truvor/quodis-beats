import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export interface PurchaseConfirmationProps {
  beatName: string;
  /** "Contract QB-2026-000011", or "Order QB-1A2B3C4D" on old purchases. */
  reference: string;
  downloads: { label: string; url: string }[];
  contractUrl: string;
  purchasesUrl: string;
}

const button = {
  backgroundColor: "#111827",
  borderRadius: "6px",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: 600,
  padding: "12px 20px",
  textDecoration: "none",
  display: "inline-block",
  marginRight: "8px",
  marginBottom: "8px",
};

export default function PurchaseConfirmation({
  beatName,
  reference,
  downloads,
  contractUrl,
  purchasesUrl,
}: Readonly<PurchaseConfirmationProps>) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{`Your files for ${beatName} are ready to download`}</Preview>
      <Body style={{ backgroundColor: "#f6f6f6", fontFamily: "Helvetica, Arial, sans-serif" }}>
        <Container style={{ backgroundColor: "#ffffff", margin: "24px auto", padding: "32px", maxWidth: "560px", borderRadius: "8px" }}>
          <Heading as="h1" style={{ fontSize: "22px", color: "#111827", margin: "0 0 16px" }}>
            Thanks for your purchase
          </Heading>
          <Text style={{ fontSize: "15px", color: "#374151", lineHeight: "24px" }}>
            Your license for <strong>{beatName}</strong> is active. {reference}.
          </Text>

          <Section style={{ margin: "24px 0" }}>
            {downloads.map((download) => (
              <Button key={download.label} href={download.url} style={button}>
                Download {download.label}
              </Button>
            ))}
          </Section>

          <Text style={{ fontSize: "15px", color: "#374151" }}>
            <Link href={contractUrl} style={{ color: "#2563eb" }}>
              Open your contract (PDF)
            </Link>
          </Text>

          <Text style={{ fontSize: "14px", color: "#6b7280", lineHeight: "22px" }}>
            You&apos;ll need to sign in to download. You can download your files again any time from{" "}
            <Link href={purchasesUrl} style={{ color: "#2563eb" }}>
              My purchases
            </Link>
            .
          </Text>

          <Hr style={{ borderColor: "#e5e7eb", margin: "24px 0" }} />
          <Text style={{ fontSize: "12px", color: "#9ca3af" }}>
            Quodis Beats. Questions? Just reply to this email.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

PurchaseConfirmation.PreviewProps = {
  beatName: "GANG",
  reference: "Contract QB-2026-000011",
  downloads: [
    { label: "MP3", url: "http://localhost:3000/api/downloads/00000000-0000-0000-0000-000000000000/mp3" },
    { label: "WAV", url: "http://localhost:3000/api/downloads/00000000-0000-0000-0000-000000000000/wav" },
  ],
  contractUrl: "http://localhost:3000/api/licenses/00000000-0000-0000-0000-000000000000",
  purchasesUrl: "http://localhost:3000/purchases",
} satisfies PurchaseConfirmationProps;
