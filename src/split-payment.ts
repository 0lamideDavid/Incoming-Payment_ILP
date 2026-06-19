import "dotenv/config";
import {
  createAuthenticatedClient,
  isPendingGrant,
  isFinalizedGrantWithAccessToken,
} from "@interledger/open-payments";
import * as fs from "fs";
import * as readline from "readline";

const LEARNER_WALLET_ADDRESS = process.env.LEARNER_WALLET_ADDRESS!;
const LEARNER_KEY_ID = process.env.LEARNER_KEY_ID!;
const LEARNER_PRIVATE_KEY_PATH = process.env.LEARNER_PRIVATE_KEY_PATH!;

const CREATOR_WALLET_ADDRESS = process.env.CREATOR_WALLET_ADDRESS!;
const CREATOR_KEY_ID = process.env.CREATOR_KEY_ID!;
const CREATOR_PRIVATE_KEY_PATH = process.env.CREATOR_PRIVATE_KEY_PATH!;

const ASSET_CODE = process.env.ASSET_CODE ?? "USD";
const ASSET_SCALE = parseInt(process.env.ASSET_SCALE ?? "3"); // scale 3 = thousandths

const TOTAL_AMOUNT = 1000;
const MERCHANT_AMOUNT = 990; // 99%
const PLATFORM_AMOUNT = 10;  //  1%

const REDIRECT_URL = process.env.REDIRECT_URL ?? "http://localhost:3000/confirm";
const NONCE = `nonce-${Date.now()}`;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function log(step: number, msg: string, data?: unknown) {
  const divider = "─".repeat(70);
  console.log(`\n${divider}`);
  console.log(`STEP ${step}: ${msg}`);
  if (data !== undefined) {
    console.log(JSON.stringify(data, null, 2));
  }
}

function logInfo(label: string, data: unknown) {
  console.log(`\n  ▸ ${label}:`);
  console.log(JSON.stringify(data, null, 2));
}

async function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}


async function main() {
  console.log("SPLIT INCOMING PAYMENT DEMO (Open Payments)");
  console.log(`\n  Merchant will receive: 99 units (of wallet asset)`);
  console.log(`  Platform fee:          1 unit  (of wallet asset)`);

  const learnerClient = await createAuthenticatedClient({
    walletAddressUrl: LEARNER_WALLET_ADDRESS,
    privateKey: fs.readFileSync(LEARNER_PRIVATE_KEY_PATH),
    keyId: LEARNER_KEY_ID,
  });

  const creatorClient = await createAuthenticatedClient({
    walletAddressUrl: CREATOR_WALLET_ADDRESS,
    privateKey: fs.readFileSync(CREATOR_PRIVATE_KEY_PATH),
    keyId: CREATOR_KEY_ID,
  });

  log(1, "Get wallet address information");

  // Customer = Learner wallet
  const customerWA = await learnerClient.walletAddress.get({
    url: LEARNER_WALLET_ADDRESS,
  });
  logInfo("Customer (Learner) wallet", customerWA);

  // Merchant = Creator wallet
  const merchantWA = await creatorClient.walletAddress.get({
    url: CREATOR_WALLET_ADDRESS,
  });
  logInfo("Merchant (Creator) wallet", merchantWA);

  // Platform = Learner wallet (same as customer — we collect fee into same wallet)
  const platformWA = customerWA;
  logInfo("Platform wallet (same as customer for this demo)", { id: platformWA.id });

  log(2, "Request incoming payment grants (Merchant + Platform)");

  const merchantIPGrant = await creatorClient.grant.request(
    { url: merchantWA.authServer },
    {
      access_token: {
        access: [{ type: "incoming-payment", actions: ["create", "read", "list"] }],
      },
    }
  );
  if (!isFinalizedGrantWithAccessToken(merchantIPGrant)) {
    throw new Error("Expected finalized merchant incoming payment grant");
  }
  logInfo("Merchant incoming-payment grant", {
    token: merchantIPGrant.access_token.value.slice(0, 20) + "...",
  });

  const platformIPGrant = await learnerClient.grant.request(
    { url: platformWA.authServer },
    {
      access_token: {
        access: [{ type: "incoming-payment", actions: ["create", "read", "list"] }],
      },
    }
  );
  if (!isFinalizedGrantWithAccessToken(platformIPGrant)) {
    throw new Error("Expected finalized platform incoming payment grant");
  }
  logInfo("Platform incoming-payment grant", {
    token: platformIPGrant.access_token.value.slice(0, 20) + "...",
  });


  log(3, "Create incoming payment resources");

  // Use each wallet's own asset — merchant is USD scale 2, platform/customer is EUR scale 2
  const merchantAsset = { assetCode: merchantWA.assetCode, assetScale: merchantWA.assetScale };
  const platformAsset = { assetCode: platformWA.assetCode, assetScale: platformWA.assetScale };

  // Merchant receives 99 units of its asset (e.g. $0.99 if scale=2)
  const merchantReceiveValue = 99;
  // Platform receives 1 unit of its asset (e.g. €0.01 if scale=2)
  const platformReceiveValue = 1;

  console.log(`\n  Merchant asset : ${merchantReceiveValue} ${merchantAsset.assetCode} (scale ${merchantAsset.assetScale})`);
  console.log(`  Platform asset : ${platformReceiveValue} ${platformAsset.assetCode} (scale ${platformAsset.assetScale})`);

  // Merchant receives 99%
  const merchantIP = await creatorClient.incomingPayment.create(
    {
      url: merchantWA.resourceServer,
      accessToken: merchantIPGrant.access_token.value,
    },
    {
      walletAddress: merchantWA.id,
      incomingAmount: {
        value: String(merchantReceiveValue),
        assetCode: merchantAsset.assetCode,
        assetScale: merchantAsset.assetScale,
      },
    }
  );
  logInfo("Merchant incoming payment", {
    id: merchantIP.id,
    incomingAmount: merchantIP.incomingAmount,
  });

  // Platform receives 1% fee
  const platformIP = await learnerClient.incomingPayment.create(
    {
      url: platformWA.resourceServer,
      accessToken: platformIPGrant.access_token.value,
    },
    {
      walletAddress: platformWA.id,
      incomingAmount: {
        value: String(platformReceiveValue),
        assetCode: platformAsset.assetCode,
        assetScale: platformAsset.assetScale,
      },
    }
  );
  logInfo("Platform incoming payment", {
    id: platformIP.id,
    incomingAmount: platformIP.incomingAmount,
  });


  log(4, "Request quote grant (Customer wallet)");

  const customerQuoteGrant = await learnerClient.grant.request(
    { url: customerWA.authServer },
    {
      access_token: {
        access: [{ type: "quote", actions: ["create", "read"] }],
      },
    }
  );
  if (!isFinalizedGrantWithAccessToken(customerQuoteGrant)) {
    throw new Error("Expected finalized customer quote grant");
  }
  logInfo("Customer quote grant", {
    token: customerQuoteGrant.access_token.value.slice(0, 20) + "...",
  });

  log(5, "Create quote resources (Merchant + Platform)");

  // Quote for the merchant's incoming payment
  const merchantQuote = await learnerClient.quote.create(
    {
      url: customerWA.resourceServer,
      accessToken: customerQuoteGrant.access_token.value,
    },
    {
      method: "ilp",
      walletAddress: customerWA.id,
      receiver: merchantIP.id,
    }
  );
  logInfo("Merchant quote", {
    id: merchantQuote.id,
    debitAmount: merchantQuote.debitAmount,
    receiveAmount: merchantQuote.receiveAmount,
  });

  // Quote for the platform's incoming payment
  const platformQuote = await learnerClient.quote.create(
    {
      url: customerWA.resourceServer,
      accessToken: customerQuoteGrant.access_token.value,
    },
    {
      method: "ilp",
      walletAddress: customerWA.id,
      receiver: platformIP.id,
    }
  );
  logInfo("Platform quote", {
    id: platformQuote.id,
    debitAmount: platformQuote.debitAmount,
    receiveAmount: platformQuote.receiveAmount,
  });

  // Combined debit the customer must authorize — must use customer wallet's asset (EUR scale 2)
  const combinedDebit =
    parseInt(merchantQuote.debitAmount!.value) +
    parseInt(platformQuote.debitAmount!.value);

  // debitAmount asset MUST match the customer (sender) wallet's asset
  const customerAsset = { assetCode: customerWA.assetCode, assetScale: customerWA.assetScale };

  console.log(
    `\n  Combined debit for customer to approve: ${combinedDebit} ${customerAsset.assetCode} (scale ${customerAsset.assetScale})`
  );


  log(6, "Request interactive outgoing payment grant (Customer wallet)");

  const pendingOutgoingGrant = await learnerClient.grant.request(
    { url: customerWA.authServer },
    {
      access_token: {
        access: [
          {
            identifier: customerWA.id,
            type: "outgoing-payment",
            actions: ["create", "read", "list"],
            limits: {
              debitAmount: {
                assetCode: customerAsset.assetCode,
                assetScale: customerAsset.assetScale,
                value: String(combinedDebit),
              },
            },
          },
        ],
      },
      interact: {
        start: ["redirect"],
        finish: {
          method: "redirect",
          uri: REDIRECT_URL,
          nonce: NONCE,
        },
      },
    }
  );

  if (!isPendingGrant(pendingOutgoingGrant)) {
    throw new Error("Expected pending/interactive outgoing payment grant");
  }

  logInfo("Pending outgoing payment grant", {
    interact_redirect: pendingOutgoingGrant.interact.redirect,
    continue_uri: pendingOutgoingGrant.continue.uri,
  });

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 7: Start interaction — redirect customer to approve
  // ─────────────────────────────────────────────────────────────────────────
  log(7, "Start interaction with the customer");
  console.log("\n  🔐 The customer must APPROVE the payment.");
  console.log("  ▸ Open this URL in your browser:\n");
  // Use process.stdout.write to avoid terminal truncation of long URLs
  process.stdout.write(`    ${pendingOutgoingGrant.interact.redirect}\n\n`);
  console.log("  ⚠️  IMPORTANT: Each run generates a NEW grant URL — always use the");
  console.log("      interact_ref from THIS run's redirect, not a previous one.\n");

  await prompt("  ↩  Press ENTER after you have approved the grant in the browser...");

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 8: Finish interaction — customer approved
  // ─────────────────────────────────────────────────────────────────────────
  log(8, "Finish interaction with the customer");
  console.log("  ℹ  After approval, the auth server redirects back to your finish URI.");
  console.log("  ℹ  The redirect includes an interact_ref query parameter.\n");

  const interactRef = await prompt(
    "  ✏️  Paste the interact_ref from the redirect URL: "
  );

  if (!interactRef) {
    throw new Error("interact_ref is required to continue the grant.");
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 9: Request grant continuation
  // ─────────────────────────────────────────────────────────────────────────
  log(9, "Request grant continuation");

  // The auth server may ask us to wait before polling (continue.wait seconds)
  const waitSecs = (pendingOutgoingGrant.continue as { wait?: number }).wait ?? 0;
  if (waitSecs > 0) {
    console.log(`  ⏳ Waiting ${waitSecs}s as requested by auth server...`);
    await new Promise((r) => setTimeout(r, waitSecs * 1000));
  }

  let outgoingPaymentGrant;
  try {
    outgoingPaymentGrant = await learnerClient.grant.continue(
      {
        url: pendingOutgoingGrant.continue.uri,
        accessToken: pendingOutgoingGrant.continue.access_token.value,
      },
      { interact_ref: interactRef }
    );
  } catch (err: unknown) {
    const e = err as { description?: string; message?: string; status?: number };
    console.error("\n  ❌ Grant continuation failed.");
    console.error(`     Status  : ${e?.status ?? "unknown"}`);
    console.error(`     Message : ${e?.description ?? e?.message ?? String(err)}`);
    console.error("\n  Tip: The interact_ref must come from THIS run's redirect URL.");
    console.error("       Re-run the script and use the fresh interact_ref.\n");
    process.exit(1);
  }

  if (!isFinalizedGrantWithAccessToken(outgoingPaymentGrant)) {
    throw new Error("Expected finalized outgoing payment grant after continuation");
  }
  logInfo("Finalized outgoing payment grant", {
    token: outgoingPaymentGrant.access_token.value.slice(0, 20) + "...",
  });

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 10: Create outgoing payment resources (two payments — split!)
  // ─────────────────────────────────────────────────────────────────────────
  log(10, "Create outgoing payment resources (SPLIT!)");

  // Helper to create an outgoing payment with clear error output
  async function createOutgoing(label: string, quoteId: string) {
    try {
      return await learnerClient.outgoingPayment.create(
        { url: customerWA.resourceServer, accessToken: outgoingPaymentGrant.access_token.value },
        { walletAddress: customerWA.id, quoteId }
      );
    } catch (err: unknown) {
      const e = err as { description?: string; message?: string; status?: number };
      console.error(`\n  ❌ Outgoing payment to ${label} failed.`);
      console.error(`     Status  : ${e?.status ?? "unknown"}`);
      console.error(`     Message : ${e?.description ?? e?.message ?? String(err)}`);
      throw err;
    }
  }

  // Outgoing payment → Merchant (99%)
  const outgoingToMerchant = await createOutgoing("Merchant", merchantQuote.id);
  logInfo("Outgoing payment → Merchant", {
    id: outgoingToMerchant.id,
    debitAmount: outgoingToMerchant.debitAmount,
    receiveAmount: outgoingToMerchant.receiveAmount,
    sentAmount: outgoingToMerchant.sentAmount,
  });

  // Outgoing payment → Platform (1% fee)
  const outgoingToPlatform = await createOutgoing("Platform", platformQuote.id);
  logInfo("Outgoing payment → Platform fee", {
    id: outgoingToPlatform.id,
    debitAmount: outgoingToPlatform.debitAmount,
    receiveAmount: outgoingToPlatform.receiveAmount,
    sentAmount: outgoingToPlatform.sentAmount,
  });

  // ─────────────────────────────────────────────────────────────────────────
  // DONE! Summary
  // ─────────────────────────────────────────────────────────────────────────
  console.log("\n╔══════════════════════════════════════════════════════════════╗");
  console.log("║                   🎉  PAYMENT SPLIT COMPLETE!               ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(`\n  Customer wallet : ${customerWA.id}`);
  console.log(`  ├─ → Merchant   : ${outgoingToMerchant.debitAmount?.value} ${ASSET_CODE} (quote: ${merchantQuote.id.split("/").pop()})`);
  console.log(`  └─ → Platform   : ${outgoingToPlatform.debitAmount?.value} ${ASSET_CODE} (quote: ${platformQuote.id.split("/").pop()})`);
  console.log(`\n  Merchant wallet : ${merchantWA.id}`);
  console.log(`  └─ Incoming payment ID: ${merchantIP.id.split("/").pop()}`);
  console.log(`\n  Open Payments split payment guide: ✅ All 10 steps complete!\n`);
}

main().catch((err) => {
  console.error("\n❌ Error:", err?.message ?? err);
  process.exit(1);
});
