# Lesson 2.6: The 1Sat CLI

## Overview

`@1sat/cli` provides the `1sat` command for wallet setup, BSV payments,
ordinals, BSV21 tokens, BAP identity, and asset recovery. It is the quickest
way to exercise the 1Sat toolchain before writing application code.

The CLI requires Bun and network access to the configured BSV services.

## Install or Run Directly

Install the command globally when you use it regularly:

```bash
bun add -g @1sat/cli
1sat --version
```

For occasional use, run the package without a global install:

```bash
bunx @1sat/cli --help
```

Every example below uses the globally installed `1sat` command. Replace
`1sat` with `bunx @1sat/cli` when using the second form.

## Initialize a Wallet

Start with the interactive setup wizard:

```bash
1sat init
```

The wizard selects mainnet or testnet, creates or imports a private key,
encrypts the local key file, and writes the CLI configuration. Never paste a
WIF into shell history or commit the CLI's wallet data to a project.

## Wallet Commands

Inspect the wallet before sending funds:

```bash
1sat wallet balance
1sat wallet address
1sat wallet info
```

Send BSV with an explicit destination and satoshi amount:

```bash
1sat wallet send --to 1A... --sats 5000
```

The abbreviated address is a placeholder. Check the network, complete address,
amount, and confirmation prompt before approving a real payment.

## Ordinals

List inscriptions owned by the wallet:

```bash
1sat ordinals list
```

Mint a file as an inscription:

```bash
1sat ordinals mint --file image.png
```

The CLI detects the MIME type. Use `--type text/plain` only when you need to
override detection for a file such as a plain-text note.

## BSV21 Tokens

Show fungible-token balances grouped by token ID:

```bash
1sat tokens balances
```

Use `1sat tokens list` to inspect individual token UTXOs. BSV21 tokens are
fungible assets; NFTs are represented by 1Sat Ordinals.

## BAP Identity

Create and publish a BAP identity, inspect its identity key, and sign a
message with Bitcoin Signed Message format:

```bash
1sat identity create
1sat identity info
1sat identity sign --message "hello"
```

Identity creation publishes an on-chain record and therefore requires funded
wallet outputs. `identity sign` signs message bytes; it does not create a
transaction signature or an AIP/SIGMA script signature.

## Sweep Assets from a WIF

Scan before importing:

```bash
1sat sweep scan --wif <key>
1sat sweep import --wif <key>
```

The sweep path detects BSV, ordinals, and BSV21 outputs. Supplying a WIF on the
command line can expose it through shell history or process inspection, so use
this only in an appropriate local environment and clear sensitive history.

## Script-Friendly Output

Most commands support `--json` for structured output:

```bash
1sat wallet balance --json
1sat ordinals list --json
1sat tokens balances --json
```

Use `--yes` only after your script has validated all payment or asset details;
it skips interactive confirmations.

## Practice Checklist

- [ ] Run `1sat init` on the intended network
- [ ] Check `wallet balance`, `wallet address`, and `wallet info`
- [ ] List ordinals and BSV21 token balances
- [ ] Read the help for `wallet send` before constructing a payment
- [ ] Read the help for `identity` and `sweep` before using private keys or funds

## Reference

The command surface changes as the toolchain evolves. Check the package's
[CLI README](https://github.com/b-open-io/1sat-sdk/tree/master/packages/cli#readme)
and `1sat <command> --help` before relying on a flag in production.

Continue to [Module 2 Workshop: Hello BSV →](./workshop-hello-bsv.md)
