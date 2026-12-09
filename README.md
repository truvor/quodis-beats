This application is a license store of the music compositions done by the producer [Quodis](https://www.beatstars.com/quodis)

Second part of the application that is responsible for generating license contracts according to the purchase is a FastAPI app located at https://github.com/truvor/contract-handler

## Getting Started

Basic commands to start:
```bash
# Run the development server
next dev

# Build the application for production
next build

# Start the production server
next start
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

### Local environment

All variables are listed in [`.env.example`](.env.example). Pull the real values from Vercel:

```bash
vercel link          # once, pick the quodis-beats project
vercel env pull .env.local
```

That includes `BLOB_READ_WRITE_TOKEN` for the private Blob store that holds the mp3/wav downloads.

To test purchase emails locally, forward Stripe test webhooks and put the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET` in `.env.local`:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Preview the confirmation email with `npm run email`.

## Sequence diagram of the designed system
![Sequence Diagram](docs/Sequence.jpg)
