import { ANCHORS, HUB_URL, QUICK_START_URL } from "../../links";
import { SectionHead } from "../components/SectionHead";

/**
 * The APIs that sell through this facilitator today, both ours and both on testnet: the Prices
 * API's sandbox (stellar-prices-api task 0356) and the Soroban Scan API (soroban-block-explorer
 * task 0684). Prices, scope and host as the Prices landing's FAQ and the hub's Soroban Scan API
 * section give them; each card goes to the page that shows how to pay.
 */
const SELLERS = [
  {
    title: "Prices API",
    text: "XLM and USDC prices, recent candles and small batches, from 0.001 testnet USDC a request. Every other asset stays with the free API key.",
    href: QUICK_START_URL,
    more: "See both ways in →",
  },
  {
    title: "Soroban Scan API",
    text: "Decoded transactions, contract events and contract interfaces from the explorer's testnet index, 0.001 testnet USDC a request, with no key at all.",
    href: `${HUB_URL}#${ANCHORS.sorobanScanApi}`,
    more: "See the routes →",
  },
];

export function Sellers() {
  return (
    <section aria-labelledby="sellers-title" className="wrap section">
      <SectionHead badge="Live on testnet" id="sellers-title" title="Already selling per request">
        Two of our own APIs take x402 payments through this facilitator. Any x402 client pays them,
        and the buyer needs no key and no XLM.
      </SectionHead>
      <div
        className="grid"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))" }}
      >
        {SELLERS.map((seller) => (
          <a key={seller.title} className="card roomy" href={seller.href}>
            <h3>{seller.title}</h3>
            <p>{seller.text}</p>
            <span className="more">{seller.more}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
