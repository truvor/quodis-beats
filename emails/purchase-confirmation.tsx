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
  orderNumber: string;
  mp3Url: string;
  wavUrl: string;
  licenseUrl?: string | null;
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
  orderNumber,
  mp3Url,
  wavUrl,
  licenseUrl,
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
            Your license for <strong>{beatName}</strong> is active. Order {orderNumber}.
          </Text>

          <Section style={{ margin: "24px 0" }}>
            <Button href={mp3Url} style={button}>
              Download MP3
            </Button>
            <Button href={wavUrl} style={button}>
              Download WAV
            </Button>
          </Section>

          {licenseUrl ? (
            <Text style={{ fontSize: "15px", color: "#374151" }}>
              <Link href={licenseUrl} style={{ color: "#2563eb" }}>
                Download your license (PDF)
              </Link>
            </Text>
          ) : null}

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
  orderNumber: "QB-1A2B3C4D",
  mp3Url: "http://localhost:3000/api/downloads/00000000-0000-0000-0000-000000000000/mp3",
  wavUrl: "http://localhost:3000/api/downloads/00000000-0000-0000-0000-000000000000/wav",
  licenseUrl: "https://www.dropbox.com/example/license.pdf",
  purchasesUrl: "http://localhost:3000/purchases",
} satisfies PurchaseConfirmationProps;
