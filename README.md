Split Incoming Payment - Open Payments Demo

This project demonstrates how to split a single customer payment between multiple
recipients using the Open Payments protocol and the Interledger test network.

The scenario follows the official guide at:
https://openpayments.dev/guides/split-payments/


SCENARIO

A customer makes one payment that gets split behind the scenes:
  - The merchant receives 99% of the payment
  - The platform keeps 1% as a service fee

In this demo:
  - Customer and Platform = Learner wallet (ilp.interledger-test.dev/97793d39)
  - Merchant = Creator wallet (ilp.interledger-test.dev/olamide)


REQUIREMENTS

You need Node.js installed. All other dependencies are listed in package.json
and installed via npm install.

The .env file must contain your wallet addresses, key IDs, and key file paths.
The student.key and creator.key files must be present in the project root.


HOW TO RUN

Step 1 - Install dependencies (first time only or after deleting node_modules):

  npm install

Step 2 - Start the redirect callback server in one terminal:

  npm run server

  This runs a local server on http://localhost:3000 that captures the
  interact_ref from the Open Payments redirect after you approve the grant.

Step 3 - Run the split payment script in a second terminal:

  npm run split

  Follow the prompts. At Step 7 you will be given a URL to open in your
  browser. Approve the payment, then copy the interact_ref shown on the
  redirect page and paste it back into the terminal.


THE 10 STEPS

1.  Resolve wallet address info for the customer, merchant, and platform
2.  Request incoming payment grants from the merchant and platform auth servers
3.  Create two incoming payment resources (one per recipient)
4.  Request a quote grant from the customer auth server
5.  Create two quotes, one pointing at each incoming payment
6.  Request an interactive outgoing payment grant with the combined debit limit
7.  Open the redirect URL in your browser to start the approval interaction
8.  Approve the payment in the ILP test wallet interface
9.  Paste the interact_ref back into the terminal to finalize the grant
10. Create two outgoing payments - the split is complete


IMPORTANT NOTES

Each run of the script generates a brand new grant session. Always use the
interact_ref from the current run only. Do not reuse one from a previous run.

The two wallets use different currencies. The customer wallet is EUR and the
merchant wallet is USD. The ILP network handles the currency conversion live.

node_modules can be deleted to save space and restored anytime with npm install.
The .env file and key files should never be shared or committed to git.


FILES

  src/split-payment.ts   Main script implementing all 10 steps
  src/demo-server.ts     Local server that catches the redirect callback
  .env                   Wallet addresses, key IDs, and key file paths
  student.key            Private key for the Learner wallet
  creator.key            Private key for the Creator wallet
